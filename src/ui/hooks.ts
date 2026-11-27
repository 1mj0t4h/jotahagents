import { useEffect, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { isMissionActive } from "../core/orchestrator";
import type { AgentStatus, CharacterId, Mission, SubAgent } from "../core/types";
import { useStore } from "../state/store";

export type Counts = Record<AgentStatus, number> & { total: number };

export function countAgents(agents: (SubAgent | undefined)[]): Counts {
  const c: Counts = { queued: 0, running: 0, done: 0, error: 0, cancelled: 0, total: 0 };
  for (const a of agents) {
    if (!a) continue;
    c[a.status]++;
    c.total++;
  }
  return c;
}

export function useMissionAgents(mission?: Mission): SubAgent[] {
  return useStore(useShallow((s) => (mission ? mission.agentIds.map((id) => s.agents[id]).filter(Boolean) : [])));
}

export function useCharacterMissions(c: CharacterId): Mission[] {
  return useStore(
    useShallow((s) =>
      Object.values(s.missions)
        .filter((m) => m.characterId === c)
        .sort((a, b) => b.createdAt - a.createdAt),
    ),
  );
}

/** Live number of sub-agents working right now, per character. */
export function useLiveCount(c?: CharacterId): number {
  return useStore((s) => {
    let n = 0;
    for (const a of Object.values(s.agents)) {
      if ((!c || a.characterId === c) && a.status === "running") n++;
    }
    return n;
  });
}

export function useActiveMissionCount(c: CharacterId): number {
  return useStore((s) => Object.values(s.missions).filter((m) => m.characterId === c && isMissionActive(m.status)).length);
}

/** Re-renders every second while `active`, for elapsed-time labels. */
export function useTicker(active: boolean) {
  const [, setT] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setT((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [active]);
}
