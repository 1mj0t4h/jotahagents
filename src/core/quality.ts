import type { SubAgent } from "./types";

/**
 * Quality control for sub-agents, in three layers:
 *
 * 1. Feedback loop: every sub-agent reviews its own result against its
 *    objective and may hand in a corrected version.
 * 2. Evals: a peer sub-agent grades the result from 1 to 5. A low grade sends
 *    the work back to its author with the reviewer's notes.
 * 3. Guardrails: rules that run in code on every result. They cannot be
 *    skipped by a prompt; a result that keeps breaking one is rejected.
 */

export interface Guardrail {
  id: string;
  label: string;
}

/** Rules that always apply, enforced by `enforceGuardrails`. */
export const BUILT_IN_GUARDRAILS: Guardrail[] = [
  { id: "no-secrets", label: "Nunca exponer claves, tokens ni contraseñas (se ocultan automáticamente)" },
  { id: "not-empty", label: "Entregar un resultado concreto, no una respuesta vacía" },
  { id: "max-length", label: "No superar 30 mil caracteres por sub-agente" },
  { id: "max-agents", label: "Nunca más de 70 sub-agentes por misión" },
];

export const MIN_RESULT_CHARS = 20;
export const MAX_RESULT_CHARS = 30_000;

const SECRET_PATTERNS: RegExp[] = [
  /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{16,}/g,
  /\bxai-[A-Za-z0-9]{20,}/g,
  /\bAIza[0-9A-Za-z_-]{30,}/g,
  /\bgh[pousr]_[A-Za-z0-9]{30,}/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
];

export interface GuardrailResult {
  /** Result with secrets redacted. Always safe to show. */
  text: string;
  /** Rules the text breaks and the agent must fix. */
  violations: string[];
  /** Rules that were fixed automatically (e.g. redactions). */
  autoFixed: string[];
}

export function enforceGuardrails(text: string): GuardrailResult {
  const violations: string[] = [];
  const autoFixed: string[] = [];
  let out = text;

  let redactions = 0;
  for (const re of SECRET_PATTERNS) {
    out = out.replace(re, () => {
      redactions++;
      return "[oculto por guardrail]";
    });
  }
  if (redactions) autoFixed.push(`no-secrets: ${redactions} dato${redactions === 1 ? "" : "s"} sensible${redactions === 1 ? "" : "s"} oculto${redactions === 1 ? "" : "s"}`);

  if (out.trim().length < MIN_RESULT_CHARS) violations.push("not-empty: el resultado está vacío o es demasiado corto");
  if (out.length > MAX_RESULT_CHARS) violations.push(`max-length: el resultado supera ${MAX_RESULT_CHARS} caracteres`);

  return { text: out, violations, autoFixed };
}

/** Parses the user's custom rules: one per line, blank lines and bullets ignored. */
export function parseCustomRules(text: string): string[] {
  return text
    .split("\n")
    .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim())
    .filter(Boolean)
    .slice(0, 30);
}

function firstJson(text: string): Record<string, unknown> | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const data = JSON.parse(text.slice(start, end + 1));
    return data && typeof data === "object" ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const asStrings = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : typeof v === "string" && v.trim() ? [v.trim()] : [];

export interface SelfCheck {
  ok: boolean;
  issues: string[];
  /** Corrected result, when the agent found problems and fixed them. */
  fixed?: string;
}

/** Reads a self-check answer. Anything unreadable counts as "ok" so work is never lost. */
export function parseSelfCheck(text: string): SelfCheck {
  const data = firstJson(text);
  if (!data) return { ok: true, issues: [] };
  const issues = asStrings(data.issues);
  const fixed = typeof data.fixed === "string" && data.fixed.trim() ? data.fixed.trim() : undefined;
  const ok = data.ok === false ? false : data.ok === true ? true : issues.length === 0;
  return { ok, issues, fixed: ok ? undefined : fixed };
}

export interface PeerReview {
  score: number;
  notes: string;
  /** Custom rules the reviewer says were broken. Any of them fails the review. */
  violations: string[];
}

export function parsePeerReview(text: string): PeerReview | null {
  const data = firstJson(text);
  if (!data) {
    const m = text.match(/\b([1-5])\s*\/\s*5\b/);
    return m ? { score: Number(m[1]), notes: text.trim().slice(0, 400), violations: [] } : null;
  }
  const raw = Number(data.score ?? data.grade ?? data.nota);
  if (!Number.isFinite(raw)) return null;
  return {
    score: Math.min(5, Math.max(1, Math.round(raw))),
    notes: String(data.notes ?? data.feedback ?? data.comentario ?? "").trim().slice(0, 600),
    violations: asStrings(data.violations),
  };
}

export function reviewPasses(review: PeerReview, minScore: number): boolean {
  return review.violations.length === 0 && review.score >= minScore;
}

/**
 * Peer assignment: agent i is graded by agent i + offset, so nobody grades
 * their own work and the load is spread evenly.
 */
export function reviewerFor(index: number, total: number): number | null {
  if (total < 2) return null;
  const offset = Math.max(1, Math.floor(total / 2));
  return (index + offset) % total;
}

export interface QualityStats {
  reviewed: number;
  avgScore: number | null;
  rejected: number;
  retries: number;
  selfFixes: number;
  guardrailHits: number;
}

/** Summary of the three quality layers for a group of sub-agents. */
export function qualityStats(agents: Pick<SubAgent, "checks" | "retries">[]): QualityStats {
  let reviewed = 0;
  let sum = 0;
  let rejected = 0;
  let retries = 0;
  let selfFixes = 0;
  let guardrailHits = 0;
  for (const a of agents) {
    retries += a.retries ?? 0;
    const checks = a.checks ?? [];
    const lastPeer = checks.filter((c) => c.kind === "peer" && c.score !== undefined).at(-1);
    if (lastPeer) {
      reviewed++;
      sum += lastPeer.score!;
      if (!lastPeer.ok) rejected++;
    }
    selfFixes += checks.filter((c) => c.kind === "self" && !c.ok).length;
    guardrailHits += checks.filter((c) => c.kind === "guardrail").length;
  }
  return { reviewed, avgScore: reviewed ? sum / reviewed : null, rejected, retries, selfFixes, guardrailHits };
}
