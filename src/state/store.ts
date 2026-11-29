import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { clampAgents, MAX_AGENTS } from "../core/agents";
import { CHARACTER_ORDER } from "../core/characters";
import { PROVIDERS } from "../core/providers";
import type {
  CharacterId,
  Mission,
  ProviderConfig,
  ProviderId,
  SubAgent,
  ThreadMessage,
} from "../core/types";

const STORAGE_KEY = "jotahagents";
/** Key used before the project was renamed; read once so saved data survives. */
const LEGACY_STORAGE_KEY = "jotahit";

function migrateLegacyStorageKey() {
  try {
    if (localStorage.getItem(STORAGE_KEY) !== null) return;
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy === null) return;
    localStorage.setItem(STORAGE_KEY, legacy);
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // Storage unavailable (private mode, blocked): nothing to migrate.
  }
}

export interface Settings {
  providers: Record<ProviderId, ProviderConfig>;
  characterProvider: Record<CharacterId, ProviderId>;
  maxAgentsPerMission: number;
  maxConcurrent: number;
  /** Feedback loop: each sub-agent reviews its own result before handing it in. */
  selfCheck: boolean;
  /** Evals: each sub-agent is graded by a peer; low grades are redone once. */
  peerReview: boolean;
  /** Minimum peer grade (1-5) a result needs to pass. */
  minScore: number;
  /** User guardrails, one per line, added to every sub-agent and checked by reviewers. */
  customRules: string;
}

export type Panel = "missions" | "agent" | "settings";

interface UiState {
  selected: CharacterId;
  panel: Panel;
  panelOpen: boolean;
  focusMissionId?: string;
  focusAgentId?: string;
  mobileView: "list" | "chat";
}

interface State {
  settings: Settings;
  threads: Record<CharacterId, ThreadMessage[]>;
  missions: Record<string, Mission>;
  agents: Record<string, SubAgent>;
  ui: UiState;

  setUi: (patch: Partial<UiState>) => void;
  updateSettings: (fn: (s: Settings) => Settings) => void;
  addThreadMessage: (c: CharacterId, m: ThreadMessage) => void;
  patchThreadMessage: (c: CharacterId, id: string, patch: Partial<ThreadMessage>) => void;
  upsertMission: (m: Mission) => void;
  patchMission: (id: string, patch: Partial<Mission>) => void;
  addAgents: (agents: SubAgent[]) => void;
  patchAgent: (id: string, patch: Partial<SubAgent> | ((a: SubAgent) => Partial<SubAgent>)) => void;
  clearThread: (c: CharacterId) => void;
}

function defaultSettings(): Settings {
  const providers = Object.fromEntries(
    Object.values(PROVIDERS).map((p) => [p.id, { apiKey: "", ...p.defaults }]),
  ) as Record<ProviderId, ProviderConfig>;
  return {
    providers,
    characterProvider: { engi: "demo", cyb: "demo", rob: "demo" },
    maxAgentsPerMission: MAX_AGENTS,
    maxConcurrent: 24,
    selfCheck: true,
    peerReview: true,
    minScore: 3,
    customRules: "",
  };
}

const emptyThreads = () =>
  Object.fromEntries(CHARACTER_ORDER.map((c) => [c, []])) as unknown as Record<CharacterId, ThreadMessage[]>;

export const useStore = create<State>()(
  persist(
    (set) => ({
      settings: defaultSettings(),
      threads: emptyThreads(),
      missions: {},
      agents: {},
      ui: { selected: "engi", panel: "missions", panelOpen: !isNarrow(), mobileView: "list" },

      setUi: (patch) => set((s) => ({ ui: { ...s.ui, ...patch } })),
      updateSettings: (fn) => set((s) => ({ settings: fn(s.settings) })),
      addThreadMessage: (c, m) => set((s) => ({ threads: { ...s.threads, [c]: [...s.threads[c], m] } })),
      patchThreadMessage: (c, id, patch) =>
        set((s) => ({
          threads: { ...s.threads, [c]: s.threads[c].map((m) => (m.id === id ? { ...m, ...patch } : m)) },
        })),
      upsertMission: (m) => set((s) => ({ missions: { ...s.missions, [m.id]: m } })),
      patchMission: (id, patch) =>
        set((s) => (s.missions[id] ? { missions: { ...s.missions, [id]: { ...s.missions[id], ...patch } } } : s)),
      addAgents: (agents) =>
        set((s) => {
          const next = { ...s.agents };
          for (const a of agents) next[a.id] = a;
          return { agents: next };
        }),
      patchAgent: (id, patch) =>
        set((s) => {
          const a = s.agents[id];
          if (!a) return s;
          const p = typeof patch === "function" ? patch(a) : patch;
          return { agents: { ...s.agents, [id]: { ...a, ...p } } };
        }),
      clearThread: (c) =>
        set((s) => {
          const missionIds = new Set(Object.values(s.missions).filter((m) => m.characterId === c).map((m) => m.id));
          const missions = Object.fromEntries(Object.entries(s.missions).filter(([id]) => !missionIds.has(id)));
          const agents = Object.fromEntries(Object.entries(s.agents).filter(([, a]) => !missionIds.has(a.missionId)));
          return { threads: { ...s.threads, [c]: [] }, missions, agents };
        }),
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => {
        migrateLegacyStorageKey();
        return localStorage;
      }),
      partialize: (s) => ({
        settings: s.settings,
        threads: s.threads,
        missions: s.missions,
        agents: s.agents,
        ui: { selected: s.ui.selected },
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>;
        const base = defaultSettings();
        const settings: Settings = {
          ...base,
          ...p.settings,
          providers: { ...base.providers, ...p.settings?.providers },
          characterProvider: { ...base.characterProvider, ...p.settings?.characterProvider },
        };
        // Older versions allowed up to 500 sub-agents: keep saved values inside the current limits.
        settings.maxAgentsPerMission = clampAgents(settings.maxAgentsPerMission);
        settings.maxConcurrent = clampAgents(settings.maxConcurrent);
        settings.minScore = Math.min(5, Math.max(1, Math.round(settings.minScore)));
        // Work in flight cannot survive a reload: mark it as interrupted.
        const missions = Object.fromEntries(
          Object.entries(p.missions ?? {}).map(([id, m]) => [
            id,
            ["done", "error", "cancelled"].includes(m.status) ? m : { ...m, status: "cancelled" as const },
          ]),
        );
        const agents = Object.fromEntries(
          Object.entries(p.agents ?? {}).map(([id, a]) => [
            id,
            a.status === "queued" || a.status === "running"
              ? { ...a, status: "cancelled" as const, phase: undefined, activity: "interrumpido al cerrar la app" }
              : { ...a, phase: undefined },
          ]),
        );
        return {
          ...current,
          settings,
          threads: { ...current.threads, ...p.threads },
          missions,
          agents,
          ui: { ...current.ui, ...p.ui },
        };
      },
    },
  ),
);

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

function isNarrow() {
  return typeof window !== "undefined" && window.matchMedia("(max-width: 860px)").matches;
}
