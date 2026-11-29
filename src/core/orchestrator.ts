import { useStore, uid } from "../state/store";
import { agentName, clampAgents } from "./agents";
import { CHARACTERS } from "./characters";
import { parsePlan } from "./plan";
import { Semaphore } from "./pool";
import {
  chatSystem,
  guardrailFixRequest,
  plannerSystem,
  retryRequest,
  reviewerSystem,
  reviewRequest,
  selfCheckPrompt,
  synthesizerSystem,
  workerSystem,
} from "./prompts";
import { PROVIDERS } from "./providers";
import { enforceGuardrails, parseCustomRules, parsePeerReview, parseSelfCheck, reviewerFor, reviewPasses } from "./quality";
import type { AgentCheck, CharacterId, ChatMessage, Provider, ProviderConfig, ProviderId, SubAgent } from "./types";

/**
 * One limiter per character and provider: missions of the same character share
 * a budget, while each character keeps working even if another one is busy.
 */
const limiters = new Map<string, Semaphore>();
const controllers = new Map<string, AbortController>();

function limiter(provider: ProviderId, character: CharacterId): Semaphore {
  const limit = useStore.getState().settings.maxConcurrent;
  const key = `${provider}:${character}`;
  let s = limiters.get(key);
  if (!s) {
    s = new Semaphore(limit);
    limiters.set(key, s);
  }
  s.setLimit(limit);
  return s;
}

function resolveProvider(characterId: CharacterId): { provider: Provider; cfg: ProviderConfig } {
  const { settings } = useStore.getState();
  const provider = PROVIDERS[settings.characterProvider[characterId]];
  return { provider, cfg: settings.providers[provider.id] };
}

function missingKey(provider: Provider, cfg: ProviderConfig): string | null {
  return provider.needsKey && !cfg.apiKey.trim()
    ? `Falta la API key de ${provider.label}. Agregala en Ajustes o elegí otro proveedor para este personaje.`
    : null;
}

const isAbort = (e: unknown) => e instanceof DOMException && e.name === "AbortError";
const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

function recentContext(characterId: CharacterId): string {
  const thread = useStore.getState().threads[characterId];
  const lines = thread
    .filter((m) => m.role !== "mission")
    .slice(-6)
    .map((m) => `${m.role === "user" ? "Usuario" : CHARACTERS[characterId].name}: ${m.content}`);
  return lines.length ? `Conversación reciente:\n${lines.join("\n")}\n\n` : "";
}

/** Talk to the character without spawning sub-agents. */
export async function sendDirect(characterId: CharacterId, text: string) {
  const s = useStore.getState();
  const history: ChatMessage[] = s.threads[characterId]
    .filter((m) => m.role !== "mission")
    .map((m) => ({ role: m.role as ChatMessage["role"], content: m.content }));
  s.addThreadMessage(characterId, { id: uid(), role: "user", content: text, at: Date.now() });

  const { provider, cfg } = resolveProvider(characterId);
  const replyId = uid();
  s.addThreadMessage(characterId, { id: replyId, role: "assistant", content: "…", at: Date.now() });
  const problem = missingKey(provider, cfg);
  if (problem) return s.patchThreadMessage(characterId, replyId, { content: problem });

  try {
    const content = await provider.complete(
      {
        kind: "chat",
        system: chatSystem(CHARACTERS[characterId]),
        messages: [...history, { role: "user", content: text }],
        model: cfg.model,
        meta: { characterId, title: "charla directa" },
      },
      cfg,
    );
    useStore.getState().patchThreadMessage(characterId, replyId, { content, at: Date.now() });
  } catch (e) {
    useStore.getState().patchThreadMessage(characterId, replyId, { content: `No pude responder: ${errorText(e)}` });
  }
}

/**
 * Give a task to a character. The character plans it, spawns sub-agents that
 * work in parallel (each one its own session), then merges their results.
 * Several missions can run at the same time.
 */
export async function startMission(characterId: CharacterId, prompt: string, requested: number | "auto") {
  const store = useStore.getState();
  const character = CHARACTERS[characterId];
  const { provider, cfg } = resolveProvider(characterId);
  const max = clampAgents(store.settings.maxAgentsPerMission);
  if (requested !== "auto") requested = clampAgents(requested);
  const missionId = uid();
  const controller = new AbortController();
  controllers.set(missionId, controller);

  const context = recentContext(characterId);
  store.addThreadMessage(characterId, { id: uid(), role: "user", content: prompt, at: Date.now() });
  store.upsertMission({
    id: missionId,
    characterId,
    prompt,
    status: "planning",
    agentIds: [],
    requestedAgents: requested,
    createdAt: Date.now(),
  });
  store.addThreadMessage(characterId, { id: uid(), role: "mission", content: "", missionId, at: Date.now() });
  store.setUi({ focusMissionId: missionId, panel: "missions" });

  const fail = (error: string) => {
    useStore.getState().patchMission(missionId, { status: "error", error, endedAt: Date.now() });
    useStore.getState().addThreadMessage(characterId, { id: uid(), role: "assistant", content: error, at: Date.now() });
    controllers.delete(missionId);
  };

  const problem = missingKey(provider, cfg);
  if (problem) return fail(problem);

  // 1. Plan
  let planText: string;
  try {
    planText = await provider.complete(
      {
        kind: "plan",
        system: plannerSystem(character, max, requested),
        messages: [{ role: "user", content: context + prompt }],
        model: cfg.model,
        signal: controller.signal,
        meta: { characterId, agentCount: requested === "auto" ? undefined : requested, maxAgents: max },
      },
      cfg,
    );
  } catch (e) {
    if (isAbort(e)) return finishCancelled(missionId);
    return fail(`No pude planificar la misión: ${errorText(e)}`);
  }
  const plan = parsePlan(planText, prompt, requested === "auto" ? max : Math.min(requested, max));
  const rules = customRules();

  // 2. Spawn sub-agents
  const now = Date.now();
  const agents: SubAgent[] = plan.map((p, index) => ({
    id: uid(),
    missionId,
    characterId,
    index,
    title: p.title,
    objective: p.objective,
    status: "queued",
    activity: "en cola",
    messages: [{ role: "user", content: p.objective }],
    createdAt: now,
  }));
  useStore.getState().addAgents(agents);
  useStore.getState().patchMission(missionId, { status: "running", agentIds: agents.map((a) => a.id) });

  await Promise.all(
    agents.map((a) =>
      runAgentTurn(a.id, {
        system: workerSystem(character, a.title, prompt, a.index, agents.length, rules),
        signal: controller.signal,
      }),
    ),
  );
  if (controller.signal.aborted) return finishCancelled(missionId);

  // 3. Evals: every sub-agent is graded by a teammate; weak work is redone once.
  if (useStore.getState().settings.peerReview && agents.length > 1) {
    useStore.getState().patchMission(missionId, { status: "reviewing" });
    await Promise.all(
      agents.map((a) =>
        peerReview(a.id, agents[reviewerFor(a.index, agents.length)!].id, {
          system: workerSystem(character, a.title, prompt, a.index, agents.length, rules),
          signal: controller.signal,
        }),
      ),
    );
    if (controller.signal.aborted) return finishCancelled(missionId);
  }

  // 4. Synthesize
  useStore.getState().patchMission(missionId, { status: "synthesizing" });
  const finished = agents.map((a) => useStore.getState().agents[a.id]);
  const report = finished
    .map((a) => {
      const last = a.messages.at(-1);
      const body = a.status === "done" && last?.role === "assistant" ? last.content : `(sin resultado: ${a.error ?? a.status})`;
      const review = a.checks?.filter((c) => c.kind === "peer").at(-1);
      const grade = review ? ` (nota ${review.score}/5${review.ok ? "" : ", RECHAZADO"} por ${review.by})` : "";
      return `## ${agentName(a.characterId, a.index)}: ${a.title}${grade}\n${body}`;
    })
    .join("\n\n");
  try {
    const summary = await provider.complete(
      {
        kind: "synthesize",
        system: synthesizerSystem(character),
        messages: [{ role: "user", content: `Tarea original: ${prompt}\n\nResultados:\n\n${report}` }],
        model: cfg.model,
        signal: controller.signal,
        meta: { characterId },
      },
      cfg,
    );
    useStore.getState().patchMission(missionId, { status: "done", summary, endedAt: Date.now() });
    useStore.getState().addThreadMessage(characterId, { id: uid(), role: "assistant", content: summary, missionId, at: Date.now() });
  } catch (e) {
    if (isAbort(e)) return finishCancelled(missionId);
    return fail(`Los sub-agentes terminaron, pero no pude unir los resultados: ${errorText(e)}`);
  }
  controllers.delete(missionId);
}

interface TurnOptions {
  system: string;
  signal?: AbortSignal;
}

function customRules(): string[] {
  return parseCustomRules(useStore.getState().settings.customRules);
}

function addCheck(agentId: string, check: Omit<AgentCheck, "at">) {
  useStore.getState().patchAgent(agentId, (a) => ({ checks: [...(a.checks ?? []), { ...check, at: Date.now() }] }));
}

class GuardrailError extends Error {}

/**
 * One working turn of a sub-agent: do the work, check it (feedback loop),
 * then run the guardrails. Only a result that passes the guardrails is kept.
 */
async function runAgentTurn(agentId: string, opts: TurnOptions) {
  const get = () => useStore.getState().agents[agentId];
  const patch = (p: Partial<SubAgent>) => useStore.getState().patchAgent(agentId, p);
  const agent = get();
  const { provider, cfg } = resolveProvider(agent.characterId);
  const model = cfg.subAgentModel || cfg.model;
  const meta = { characterId: agent.characterId, title: agent.title };
  const ask = (messages: ChatMessage[], kind: "work" | "verify") =>
    provider.complete(
      { kind, system: opts.system, messages, model, signal: opts.signal, onActivity: (activity) => patch({ activity }), meta },
      cfg,
    );

  let release: (() => void) | undefined;
  try {
    release = await limiter(provider.id, agent.characterId).acquire(opts.signal);
    patch({
      status: "running",
      phase: undefined,
      activity: "arrancando…",
      startedAt: get().startedAt ?? Date.now(),
      endedAt: undefined,
      error: undefined,
    });
    let messages = get().messages;
    let content = await ask(messages, "work");
    const rules = customRules();

    // Feedback loop: the agent reviews its own work before handing it in.
    if (useStore.getState().settings.selfCheck) {
      patch({ phase: "self-check", activity: "revisando su propio trabajo…" });
      const verdict = parseSelfCheck(
        await ask([...messages, { role: "assistant", content }, { role: "user", content: selfCheckPrompt(agent.objective, rules) }], "verify"),
      );
      if (!verdict.ok && verdict.fixed) {
        messages = [
          ...messages,
          { role: "assistant", content },
          { role: "user", content: `Auto-verificación: ${verdict.issues.join("; ") || "corregir"}` },
        ];
        content = verdict.fixed;
      }
      addCheck(agentId, {
        kind: "self",
        ok: verdict.ok,
        notes: verdict.ok ? "Revisó su trabajo y no encontró problemas." : `Corrigió: ${verdict.issues.join("; ") || "detalles"}`,
      });
    }

    // Guardrails: enforced in code, they cannot be skipped. One chance to fix.
    let guard = enforceGuardrails(content);
    if (guard.violations.length) {
      addCheck(agentId, { kind: "guardrail", ok: false, notes: guard.violations.join("; ") });
      patch({ phase: "retry", activity: "corrigiendo un guardrail…" });
      messages = [...messages, { role: "assistant", content: guard.text }, { role: "user", content: guardrailFixRequest(guard.violations) }];
      guard = enforceGuardrails(await ask(messages, "work"));
      if (guard.violations.length) throw new GuardrailError(`Bloqueado por guardrail: ${guard.violations.join("; ")}`);
    }
    if (guard.autoFixed.length) addCheck(agentId, { kind: "guardrail", ok: true, notes: guard.autoFixed.join("; ") });

    useStore.getState().patchAgent(agentId, () => ({
      status: "done",
      phase: undefined,
      activity: "terminado",
      endedAt: Date.now(),
      messages: [...messages, { role: "assistant", content: guard.text }],
    }));
  } catch (e) {
    if (isAbort(e)) patch({ status: "cancelled", phase: undefined, activity: "cancelado", endedAt: Date.now() });
    else {
      if (e instanceof GuardrailError) addCheck(agentId, { kind: "guardrail", ok: false, notes: e.message });
      patch({ status: "error", phase: undefined, activity: "falló", error: errorText(e), endedAt: Date.now() });
    }
  } finally {
    release?.();
  }
}

/** Evals: `reviewerId` grades `authorId`. A failing grade sends the work back once. */
async function peerReview(authorId: string, reviewerId: string, retry: TurnOptions) {
  const get = () => useStore.getState().agents[authorId];
  const author = get();
  const reviewer = useStore.getState().agents[reviewerId];
  if (!author || !reviewer || author.status !== "done") return;
  const { provider, cfg } = resolveProvider(author.characterId);
  const { minScore } = useStore.getState().settings;
  const rules = customRules();
  const authorName = agentName(author.characterId, author.index);
  const reviewerName = agentName(reviewer.characterId, reviewer.index);
  const character = CHARACTERS[author.characterId];

  for (let round = 0; round < 2; round++) {
    const current = get();
    if (current.status !== "done") return;
    const result = current.messages.at(-1)?.content ?? "";
    let release: (() => void) | undefined;
    let text: string;
    try {
      release = await limiter(provider.id, author.characterId).acquire(retry.signal);
      useStore.getState().patchAgent(authorId, { phase: "review", activity: `evaluado por ${reviewerName}…` });
      text = await provider.complete(
        {
          kind: "review",
          system: reviewerSystem(character, reviewerName, rules),
          messages: [{ role: "user", content: reviewRequest(current.objective, authorName, result) }],
          model: cfg.subAgentModel || cfg.model,
          signal: retry.signal,
          meta: { characterId: author.characterId, title: current.title },
        },
        cfg,
      );
    } catch (e) {
      useStore.getState().patchAgent(authorId, { phase: undefined, activity: "terminado" });
      if (!isAbort(e)) addCheck(authorId, { kind: "peer", ok: true, by: reviewerName, notes: `No se pudo evaluar: ${errorText(e)}` });
      return;
    } finally {
      release?.();
    }

    const review = parsePeerReview(text);
    if (!review) {
      useStore.getState().patchAgent(authorId, { phase: undefined, activity: "terminado" });
      addCheck(authorId, { kind: "peer", ok: true, by: reviewerName, notes: "La evaluación no se pudo leer; se acepta el resultado." });
      return;
    }
    const ok = reviewPasses(review, minScore);
    addCheck(authorId, { kind: "peer", ok, score: review.score, by: reviewerName, notes: review.notes || (ok ? "Aprobado." : "Rechazado.") });
    if (ok || round > 0) {
      useStore.getState().patchAgent(authorId, { phase: undefined, activity: ok ? "aprobado" : "rechazado tras reintento" });
      return;
    }

    // Send the work back with the reviewer's notes, then grade it again.
    useStore.getState().patchAgent(authorId, (a) => ({
      status: "queued",
      phase: "retry",
      activity: `rehaciendo según ${reviewerName}`,
      retries: (a.retries ?? 0) + 1,
      messages: [...a.messages, { role: "user", content: retryRequest(reviewerName, review.score, review.notes, review.violations) }],
    }));
    await runAgentTurn(authorId, retry);
  }
}

/** Continue the conversation with a single sub-agent, like any other session. */
export async function messageAgent(agentId: string, text: string) {
  const s = useStore.getState();
  const agent = s.agents[agentId];
  if (!agent || agent.status === "running" || agent.status === "queued") return;
  const mission = s.missions[agent.missionId];
  const character = CHARACTERS[agent.characterId];
  const total = mission?.agentIds.length ?? 1;
  s.patchAgent(agentId, (a) => ({
    messages: [...a.messages, { role: "user", content: text }],
    status: "queued",
    activity: "en cola",
  }));
  await runAgentTurn(agentId, {
    system: workerSystem(character, agent.title, mission?.prompt ?? agent.objective, agent.index, total, customRules()),
  });
}

export function cancelMission(missionId: string) {
  controllers.get(missionId)?.abort();
}

function finishCancelled(missionId: string) {
  const s = useStore.getState();
  const mission = s.missions[missionId];
  for (const id of mission?.agentIds ?? []) {
    const a = s.agents[id];
    if (a && (a.status === "queued" || a.status === "running")) {
      s.patchAgent(id, { status: "cancelled", phase: undefined, activity: "cancelado", endedAt: Date.now() });
    } else if (a?.phase) {
      s.patchAgent(id, { phase: undefined });
    }
  }
  s.patchMission(missionId, { status: "cancelled", endedAt: Date.now() });
  controllers.delete(missionId);
}

export function isMissionActive(status: string) {
  return status === "planning" || status === "running" || status === "reviewing" || status === "synthesizing";
}
