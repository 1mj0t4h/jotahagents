import { useStore, uid } from "../state/store";
import { CHARACTERS } from "./characters";
import { parsePlan } from "./plan";
import { Semaphore } from "./pool";
import { chatSystem, plannerSystem, synthesizerSystem, workerSystem } from "./prompts";
import { PROVIDERS } from "./providers";
import type { CharacterId, ChatMessage, Provider, ProviderConfig, ProviderId, SubAgent } from "./types";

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
  const max = store.settings.maxAgentsPerMission;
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
        system: workerSystem(character, a.title, prompt, a.index, agents.length),
        signal: controller.signal,
      }),
    ),
  );
  if (controller.signal.aborted) return finishCancelled(missionId);

  // 3. Synthesize
  useStore.getState().patchMission(missionId, { status: "synthesizing" });
  const finished = agents.map((a) => useStore.getState().agents[a.id]);
  const report = finished
    .map((a) => {
      const last = a.messages.at(-1);
      const body = a.status === "done" && last?.role === "assistant" ? last.content : `(sin resultado: ${a.error ?? a.status})`;
      return `## Sub-agente ${a.index + 1}: ${a.title}\n${body}`;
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

async function runAgentTurn(agentId: string, opts: TurnOptions) {
  const get = () => useStore.getState().agents[agentId];
  const patch = (p: Partial<SubAgent>) => useStore.getState().patchAgent(agentId, p);
  const agent = get();
  const { provider, cfg } = resolveProvider(agent.characterId);

  let release: (() => void) | undefined;
  try {
    release = await limiter(provider.id, agent.characterId).acquire(opts.signal);
    patch({ status: "running", activity: "arrancando…", startedAt: get().startedAt ?? Date.now(), error: undefined });
    const content = await provider.complete(
      {
        kind: "work",
        system: opts.system,
        messages: get().messages,
        model: cfg.subAgentModel || cfg.model,
        signal: opts.signal,
        onActivity: (activity) => patch({ activity }),
        meta: { characterId: agent.characterId, title: agent.title },
      },
      cfg,
    );
    useStore.getState().patchAgent(agentId, (a) => ({
      status: "done",
      activity: "terminado",
      endedAt: Date.now(),
      messages: [...a.messages, { role: "assistant", content }],
    }));
  } catch (e) {
    if (isAbort(e)) patch({ status: "cancelled", activity: "cancelado", endedAt: Date.now() });
    else patch({ status: "error", activity: "falló", error: errorText(e), endedAt: Date.now() });
  } finally {
    release?.();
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
    system: workerSystem(character, agent.title, mission?.prompt ?? agent.objective, agent.index, total),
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
      s.patchAgent(id, { status: "cancelled", activity: "cancelado", endedAt: Date.now() });
    }
  }
  s.patchMission(missionId, { status: "cancelled", endedAt: Date.now() });
  controllers.delete(missionId);
}

export function isMissionActive(status: string) {
  return status === "planning" || status === "running" || status === "synthesizing";
}
