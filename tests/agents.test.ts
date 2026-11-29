import { describe, expect, it } from "vitest";
import { agentLook, agentMood, agentName, clampAgents, MAX_AGENTS, TEAM_SIZES } from "../src/core/agents";

describe("team sizes", () => {
  it("offers 70, 50, 30, 10, 3 and 1, never above the ceiling", () => {
    expect([...TEAM_SIZES]).toEqual([70, 50, 30, 10, 3, 1]);
    expect(Math.max(...TEAM_SIZES)).toBe(MAX_AGENTS);
  });

  it("clamps any request to 1..70", () => {
    expect(clampAgents(500)).toBe(70);
    expect(clampAgents(0)).toBe(1);
    expect(clampAgents(NaN)).toBe(1);
    expect(clampAgents(29.6)).toBe(30);
  });
});

describe("agentName", () => {
  it("names sub-agents after their orchestrator and number", () => {
    expect(agentName("engi", 0)).toBe("engi 1 jr");
    expect(agentName("cyb", 11)).toBe("cyb 12 jr");
    expect(agentName("rob", 69)).toBe("rob 70 jr");
  });
});

describe("agentLook", () => {
  it("gives every agent of a full team its own shape and color", () => {
    for (const c of ["engi", "cyb", "rob"] as const) {
      const looks = Array.from({ length: MAX_AGENTS }, (_, i) => agentLook(c, i));
      expect(new Set(looks.map((l) => `${l.shape}/${l.color}`)).size).toBe(MAX_AGENTS);
    }
  });

  it("never repeats shape or color between neighbours", () => {
    for (let i = 0; i < MAX_AGENTS - 1; i++) {
      const a = agentLook("engi", i);
      const b = agentLook("engi", i + 1);
      expect(a.color).not.toBe(b.color);
      expect(a.shape).not.toBe(b.shape);
    }
  });

  it("is deterministic", () => {
    expect(agentLook("rob", 7)).toEqual(agentLook("rob", 7));
  });
});

describe("agentMood", () => {
  it("maps every state to its own expression", () => {
    expect(agentMood({ status: "queued" })).toBe("sleeping");
    expect(agentMood({ status: "running" })).toBe("working");
    expect(agentMood({ status: "running", phase: "self-check" })).toBe("thinking");
    expect(agentMood({ status: "done", phase: "review" })).toBe("under-review");
    expect(agentMood({ status: "done" })).toBe("happy");
    expect(agentMood({ status: "error" })).toBe("broken");
    expect(agentMood({ status: "cancelled" })).toBe("off");
  });

  it("looks unhappy when its last peer review failed", () => {
    const checks = [
      { kind: "peer" as const, ok: false, score: 2, notes: "", at: 1 },
      { kind: "peer" as const, ok: false, score: 2, notes: "", at: 2 },
    ];
    expect(agentMood({ status: "done", checks })).toBe("meh");
    expect(agentMood({ status: "done", checks: [...checks, { kind: "peer", ok: true, score: 4, notes: "", at: 3 }] })).toBe("happy");
  });
});
