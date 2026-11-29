export type ProviderId = "demo" | "claude" | "openai" | "gemini" | "grok" | "ollama";

export type CharacterId = "engi" | "cyb" | "rob";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ProviderConfig {
  apiKey: string;
  baseUrl: string;
  /** Model used by the character itself (planning and final synthesis). */
  model: string;
  /** Model used by each sub-agent. Usually a faster, cheaper one. */
  subAgentModel: string;
}

export interface CompletionRequest {
  system: string;
  messages: ChatMessage[];
  model: string;
  maxTokens?: number;
  signal?: AbortSignal;
  /** Optional live status updates ("leyendo…", "escribiendo…"). */
  onActivity?: (text: string) => void;
  /** Hint for the demo provider about what kind of step this is. */
  kind?: "plan" | "work" | "verify" | "review" | "synthesize" | "chat";
  /** Structured context, used by the offline demo provider. */
  meta?: { characterId?: CharacterId; agentCount?: number; maxAgents?: number; title?: string };
}

export interface Provider {
  id: ProviderId;
  label: string;
  needsKey: boolean;
  defaults: Pick<ProviderConfig, "baseUrl" | "model" | "subAgentModel">;
  complete(req: CompletionRequest, cfg: ProviderConfig): Promise<string>;
}

export type AgentStatus = "queued" | "running" | "done" | "error" | "cancelled";

/** One quality check run on a sub-agent's result. */
export interface AgentCheck {
  /** self: the agent reviewed its own work. peer: another agent graded it. guardrail: a hard rule ran. */
  kind: "self" | "peer" | "guardrail";
  ok: boolean;
  notes: string;
  /** Peer grade from 1 to 5. */
  score?: number;
  /** Name of the agent that ran the check, for peer reviews. */
  by?: string;
  at: number;
}

export interface SubAgent {
  id: string;
  missionId: string;
  characterId: CharacterId;
  index: number;
  title: string;
  objective: string;
  status: AgentStatus;
  activity: string;
  /** Each sub-agent is its own session: it keeps its own conversation. */
  messages: ChatMessage[];
  createdAt: number;
  startedAt?: number;
  endedAt?: number;
  error?: string;
  /** Self-checks, peer reviews and guardrail results, oldest first. */
  checks?: AgentCheck[];
  /** What a finished or running agent is doing besides plain work. */
  phase?: "self-check" | "review" | "retry";
  /** How many times the agent redid its work after a failed check. */
  retries?: number;
}

export type MissionStatus = "planning" | "running" | "reviewing" | "synthesizing" | "done" | "error" | "cancelled";

export interface Mission {
  id: string;
  characterId: CharacterId;
  prompt: string;
  status: MissionStatus;
  agentIds: string[];
  requestedAgents: number | "auto";
  createdAt: number;
  endedAt?: number;
  summary?: string;
  error?: string;
}

export interface ThreadMessage {
  id: string;
  role: "user" | "assistant" | "mission";
  content: string;
  missionId?: string;
  at: number;
}
