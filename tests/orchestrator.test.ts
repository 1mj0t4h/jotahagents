import { beforeEach, describe, expect, it } from "vitest";
import { agentName } from "../src/core/agents";
import { startMission } from "../src/core/orchestrator";
import { PROVIDERS } from "../src/core/providers";
import type { CompletionRequest } from "../src/core/types";
import { useStore } from "../src/state/store";

/** A fast fake model: plans N agents, agent #2 writes a weak answer the first time. */
function fakeProvider(n: number, calls: CompletionRequest[]) {
  return async (req: CompletionRequest) => {
    calls.push(req);
    if (req.kind === "plan") {
      return JSON.stringify({ agents: Array.from({ length: n }, (_, i) => ({ title: `Parte ${i + 1}`, objective: `Hacer ${i + 1}` })) });
    }
    if (req.kind === "verify") return '{"ok":true}';
    if (req.kind === "review") {
      const body = req.messages.at(-1)!.content;
      return body.includes("borrador flojo") ? '{"score":2,"notes":"incompleto"}' : '{"score":4,"notes":"bien"}';
    }
    if (req.kind === "synthesize") return "Resumen final del equipo.";
    const last = req.messages.at(-1)!.content;
    if (req.meta?.title === "Parte 2" && !last.includes("Rehacé")) return "borrador flojo de la parte 2, sin detalle";
    if (req.meta?.title === "Parte 3") return "Resultado con la clave sk-proj-ABCDEFGHIJKLMNOPQRSTUV incluida por error.";
    return `Resultado completo de ${req.meta?.title}.`;
  };
}

describe("startMission", () => {
  const calls: CompletionRequest[] = [];

  beforeEach(() => {
    calls.length = 0;
    useStore.setState({ missions: {}, agents: {}, threads: { engi: [], cyb: [], rob: [] } });
    useStore.getState().updateSettings((s) => ({ ...s, characterProvider: { ...s.characterProvider, engi: "demo" } }));
  });

  it("never spawns more than 70 agents", async () => {
    PROVIDERS.demo.complete = fakeProvider(120, calls);
    await startMission("engi", "tarea enorme", 500);
    const mission = Object.values(useStore.getState().missions)[0];
    expect(mission.agentIds).toHaveLength(70);
    expect(mission.status).toBe("done");
  });

  it("runs self-checks, peer reviews and guardrails", async () => {
    PROVIDERS.demo.complete = fakeProvider(4, calls);
    await startMission("engi", "tarea", 4);
    const s = useStore.getState();
    const mission = Object.values(s.missions)[0];
    const agents = mission.agentIds.map((id) => s.agents[id]);

    expect(mission.status).toBe("done");
    expect(agents.map((a) => agentName(a.characterId, a.index))).toEqual(["engi 1 jr", "engi 2 jr", "engi 3 jr", "engi 4 jr"]);
    expect(agents.every((a) => a.status === "done")).toBe(true);
    expect(calls.filter((c) => c.kind === "verify").length).toBeGreaterThanOrEqual(4);

    // Agent 2 failed its review, redid the work and passed the second time.
    const second = agents[1];
    expect(second.retries).toBe(1);
    const peers = second.checks!.filter((c) => c.kind === "peer");
    expect(peers.map((c) => c.ok)).toEqual([false, true]);
    expect(peers[0].by).toBe("engi 4 jr");
    expect(second.messages.at(-1)!.content).toContain("Resultado completo");

    // Agent 3 leaked a key: the guardrail hid it before anyone saw it.
    const third = agents[2];
    expect(third.messages.at(-1)!.content).not.toContain("sk-proj-");
    expect(third.checks!.some((c) => c.kind === "guardrail" && c.ok)).toBe(true);

    // The synthesis receives names and grades.
    const synth = calls.find((c) => c.kind === "synthesize")!;
    expect(synth.messages[0].content).toContain("engi 2 jr: Parte 2 (nota 4/5 por engi 4 jr)");
  });

  it("skips peer review when disabled", async () => {
    useStore.getState().updateSettings((s) => ({ ...s, peerReview: false, selfCheck: false }));
    PROVIDERS.demo.complete = fakeProvider(3, calls);
    await startMission("engi", "tarea", 3);
    expect(calls.some((c) => c.kind === "review" || c.kind === "verify")).toBe(false);
    useStore.getState().updateSettings((s) => ({ ...s, peerReview: true, selfCheck: true }));
  });
});
