import { describe, expect, it } from "vitest";
import { parsePlan } from "../src/core/plan";

describe("parsePlan", () => {
  it("reads JSON wrapped in a code fence", () => {
    const text = '```json\n{"agents":[{"title":"A","objective":"hacer A"},{"title":"B","objective":"hacer B"}]}\n```';
    expect(parsePlan(text, "x", 10)).toEqual([
      { title: "A", objective: "hacer A" },
      { title: "B", objective: "hacer B" },
    ]);
  });

  it("caps the number of agents", () => {
    const agents = Array.from({ length: 30 }, (_, i) => ({ title: `T${i}`, objective: `O${i}` }));
    expect(parsePlan(JSON.stringify({ agents }), "x", 5)).toHaveLength(5);
  });

  it("falls back to a bullet list", () => {
    expect(parsePlan("- Uno: primero\n- Dos: segundo", "x", 10)).toEqual([
      { title: "Uno", objective: "primero" },
      { title: "Dos", objective: "segundo" },
    ]);
  });

  it("falls back to a single agent with the original prompt", () => {
    expect(parsePlan("no sé", "la tarea", 10)).toEqual([{ title: "Tarea principal", objective: "la tarea" }]);
  });
});
