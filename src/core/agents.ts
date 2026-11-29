import type { CharacterId, SubAgent } from "./types";

/** Hard ceiling of sub-agents in one mission. No setting or plan can go above it. */
export const MAX_AGENTS = 70;

/**
 * Team sizes offered in the composer. 1 means the orchestrator works alone,
 * without spawning sub-agents.
 */
export const TEAM_SIZES = [70, 50, 30, 10, 3, 1] as const;

export function clampAgents(n: number): number {
  if (!Number.isFinite(n)) return 1;
  return Math.min(MAX_AGENTS, Math.max(1, Math.round(n)));
}

/** Display name of a sub-agent: "engi 7 jr", "cyb 12 jr", "rob 3 jr". */
export function agentName(characterId: CharacterId, index: number): string {
  return `${characterId} ${index + 1} jr`;
}

export const BODY_SHAPES = ["round", "squircle", "egg", "pill", "drop", "dome", "wobble", "hex"] as const;
export type BodyShape = (typeof BODY_SHAPES)[number];

/** Saturated, friendly colors ordered so that neighbours contrast. */
export const BODY_COLORS = [
  "#ff8a3d", "#2bb3a3", "#8c6cf0", "#f2c230", "#e8508b", "#3d8bf5",
  "#7cc84a", "#ff6b6b", "#36c3e8", "#c48a52", "#b65bd6", "#58d6a0",
] as const;

export type EyeStyle = "close" | "wide" | "low" | "high";
const EYE_STYLES: EyeStyle[] = ["close", "wide", "low", "high"];

export interface AgentLook {
  shape: BodyShape;
  color: string;
  eyes: EyeStyle;
  /** Small tilt so a crowd of agents does not look stamped out. */
  tilt: number;
}

const COMBOS = BODY_SHAPES.length * BODY_COLORS.length; // 96
const CHARACTER_OFFSET: Record<CharacterId, number> = { engi: 0, cyb: 41, rob: 77 };

/**
 * Deterministic appearance for each sub-agent. Stepping by a number coprime
 * with the number of combinations gives every agent of a mission (up to 96)
 * its own shape + color pair, and consecutive agents always look different.
 */
export function agentLook(characterId: CharacterId, index: number): AgentLook {
  const combo = (index * 37 + CHARACTER_OFFSET[characterId]) % COMBOS;
  return {
    color: BODY_COLORS[combo % BODY_COLORS.length],
    shape: BODY_SHAPES[Math.floor(combo / BODY_COLORS.length)],
    eyes: EYE_STYLES[(index + CHARACTER_OFFSET[characterId]) % EYE_STYLES.length],
    tilt: ((index * 7) % 9) - 4,
  };
}

export type AgentMood = "sleeping" | "working" | "thinking" | "under-review" | "happy" | "meh" | "broken" | "off";

/**
 * How a sub-agent should look right now. Every status has its own expression,
 * so the state stays readable without relying on color alone.
 */
export function agentMood(a: Pick<SubAgent, "status" | "phase" | "checks">): AgentMood {
  switch (a.status) {
    case "queued":
      return "sleeping";
    case "running":
      return a.phase === "self-check" ? "thinking" : "working";
    case "error":
      return "broken";
    case "cancelled":
      return "off";
    case "done": {
      if (a.phase === "review") return "under-review";
      const lastPeer = a.checks?.filter((c) => c.kind === "peer").at(-1);
      return lastPeer && !lastPeer.ok ? "meh" : "happy";
    }
  }
}

export const MOOD_LABEL: Record<AgentMood, string> = {
  sleeping: "en cola",
  working: "trabajando",
  thinking: "revisando su trabajo",
  "under-review": "en evaluación",
  happy: "listo",
  meh: "rechazado por su evaluador",
  broken: "con error",
  off: "cancelado",
};
