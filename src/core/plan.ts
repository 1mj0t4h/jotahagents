export interface PlannedAgent {
  title: string;
  objective: string;
}

/**
 * Reads the planner's answer. Models usually return JSON, sometimes wrapped in
 * a code fence or surrounded by prose; a bullet list is accepted as a fallback.
 */
export function parsePlan(text: string, fallbackPrompt: string, max: number): PlannedAgent[] {
  const agents = fromJson(text) ?? fromBullets(text);
  const clean = agents
    .map((a) => ({ title: a.title.trim().slice(0, 80), objective: a.objective.trim() }))
    .filter((a) => a.title && a.objective)
    .slice(0, Math.max(1, max));
  return clean.length ? clean : [{ title: "Tarea principal", objective: fallbackPrompt }];
}

function fromJson(text: string): PlannedAgent[] | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const data = JSON.parse(text.slice(start, end + 1)) as { agents?: unknown };
    if (!Array.isArray(data.agents)) return null;
    return data.agents.flatMap((a) => {
      if (typeof a === "string") return [{ title: a, objective: a }];
      if (a && typeof a === "object") {
        const o = a as Record<string, unknown>;
        const title = String(o.title ?? o.name ?? "");
        const objective = String(o.objective ?? o.task ?? o.description ?? title);
        return [{ title, objective }];
      }
      return [];
    });
  } catch {
    return null;
  }
}

function fromBullets(text: string): PlannedAgent[] {
  return text
    .split("\n")
    .map((l) => l.match(/^\s*(?:[-*•]|\d+[.)])\s+(.+)$/)?.[1])
    .filter((l): l is string => !!l)
    .map((l) => {
      const [title, ...rest] = l.split(/[:—-]\s+/);
      return { title, objective: rest.join(": ") || title };
    });
}
