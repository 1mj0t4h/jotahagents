import { describe, expect, it } from "vitest";
import {
  enforceGuardrails,
  parseCustomRules,
  parsePeerReview,
  parseSelfCheck,
  qualityStats,
  reviewerFor,
  reviewPasses,
} from "../src/core/quality";

describe("guardrails", () => {
  it("redacts secrets automatically", () => {
    const r = enforceGuardrails("Usá la clave sk-ant-abcdefghijklmnopqrstuvwx para probar el cliente.");
    expect(r.text).not.toContain("sk-ant-");
    expect(r.text).toContain("[oculto por guardrail]");
    expect(r.autoFixed).toHaveLength(1);
    expect(r.violations).toEqual([]);
  });

  it("rejects empty and oversized results", () => {
    expect(enforceGuardrails("  ok ").violations[0]).toMatch(/^not-empty/);
    expect(enforceGuardrails("x".repeat(30_001)).violations[0]).toMatch(/^max-length/);
  });

  it("passes a normal result untouched", () => {
    const text = "Plan de hardening: deshabilitar login por contraseña en SSH.";
    expect(enforceGuardrails(text)).toEqual({ text, violations: [], autoFixed: [] });
  });

  it("reads custom rules one per line", () => {
    expect(parseCustomRules("- Responder en español\n\n2. Sin servicios pagos\n")).toEqual([
      "Responder en español",
      "Sin servicios pagos",
    ]);
  });
});

describe("feedback loop", () => {
  it("reads an ok self-check", () => {
    expect(parseSelfCheck('```json\n{"ok":true}\n```')).toEqual({ ok: true, issues: [], fixed: undefined });
  });

  it("reads a self-check with a fix", () => {
    expect(parseSelfCheck('{"ok":false,"issues":["faltan pruebas"],"fixed":"versión nueva"}')).toEqual({
      ok: false,
      issues: ["faltan pruebas"],
      fixed: "versión nueva",
    });
  });

  it("keeps the work when the answer is unreadable", () => {
    expect(parseSelfCheck("todo bien").ok).toBe(true);
  });
});

describe("evals", () => {
  it("reads and clamps a peer review", () => {
    expect(parsePeerReview('{"score":7,"notes":"bien"}')).toEqual({ score: 5, notes: "bien", violations: [] });
    expect(parsePeerReview("Le doy 2/5, le falta todo")?.score).toBe(2);
    expect(parsePeerReview("sin nota")).toBeNull();
  });

  it("fails on low score or any broken rule", () => {
    expect(reviewPasses({ score: 3, notes: "", violations: [] }, 3)).toBe(true);
    expect(reviewPasses({ score: 2, notes: "", violations: [] }, 3)).toBe(false);
    expect(reviewPasses({ score: 5, notes: "", violations: ["en inglés"] }, 3)).toBe(false);
  });

  it("never asks an agent to review itself and spreads the load", () => {
    expect(reviewerFor(0, 1)).toBeNull();
    for (const total of [2, 3, 10, 30, 50, 70]) {
      const reviewers = Array.from({ length: total }, (_, i) => reviewerFor(i, total)!);
      reviewers.forEach((r, i) => expect(r).not.toBe(i));
      expect(new Set(reviewers).size).toBe(total);
    }
  });

  it("summarises quality", () => {
    const stats = qualityStats([
      { retries: 1, checks: [{ kind: "peer", ok: false, score: 2, notes: "", at: 1 }, { kind: "peer", ok: true, score: 4, notes: "", at: 2 }] },
      { checks: [{ kind: "self", ok: false, notes: "", at: 1 }, { kind: "peer", ok: true, score: 5, notes: "", at: 2 }] },
      { checks: [{ kind: "guardrail", ok: true, notes: "", at: 1 }] },
    ]);
    expect(stats).toEqual({ reviewed: 2, avgScore: 4.5, rejected: 0, retries: 1, selfFixes: 1, guardrailHits: 1 });
  });
});
