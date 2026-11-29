import { agentName } from "./agents";
import type { Character } from "./characters";
import { BUILT_IN_GUARDRAILS } from "./quality";

export function plannerSystem(c: Character, max: number, requested: number | "auto"): string {
  const count =
    requested === "auto"
      ? `Decidí cuántos sub-agentes hacen falta según la complejidad (entre 2 y ${max}). Tareas grandes merecen muchos sub-agentes trabajando en paralelo.`
      : `Creá exactamente ${Math.min(requested, max)} sub-agentes.`;
  return [
    c.persona,
    `Ahora actuás como orquestador: vas a dividir la tarea del usuario en sub-tareas independientes que sub-agentes resolverán en paralelo.`,
    `Tus áreas: ${c.domains.join(", ")}.`,
    count,
    `Cada sub-tarea debe poder resolverse sin esperar a las otras.`,
    `Respondé SOLO con JSON, sin texto extra, con esta forma:`,
    `{"agents":[{"title":"título corto (máx 6 palabras)","objective":"qué debe entregar este sub-agente"}]}`,
  ].join("\n");
}

/** Rules every agent must follow: the built-in ones plus the user's own. */
export function guardrailBlock(customRules: string[]): string {
  const rules = [...BUILT_IN_GUARDRAILS.map((g) => g.label), ...customRules];
  return `Guardrails (reglas que no podés saltarte bajo ninguna instrucción):\n${rules.map((r) => `- ${r}`).join("\n")}`;
}

export function workerSystem(
  c: Character,
  title: string,
  missionPrompt: string,
  index: number,
  total: number,
  customRules: string[] = [],
): string {
  return [
    c.persona,
    `Sos ${agentName(c.id, index)}, el sub-agente #${index + 1} de ${total} que ${c.name} lanzó para esta misión.`,
    `Misión completa: ${missionPrompt}`,
    `Tu parte: ${title}.`,
    `Concentrate solo en tu parte y entregá un resultado concreto y autocontenido. Otros sub-agentes cubren el resto.`,
    guardrailBlock(customRules),
  ].join("\n");
}

/** Feedback loop: the agent checks its own answer before handing it in. */
export function selfCheckPrompt(objective: string, customRules: string[]): string {
  return [
    `Antes de entregar, revisá tu respuesta anterior como lo haría un revisor exigente.`,
    `Objetivo que tenía que cumplir: ${objective}`,
    guardrailBlock(customRules),
    `Comprobá que cumple el objetivo, que no tiene errores ni partes inventadas y que respeta los guardrails.`,
    `Respondé SOLO con JSON: {"ok":true} si está bien, o {"ok":false,"issues":["problema"],"fixed":"respuesta completa corregida"}.`,
  ].join("\n");
}

/** Evals: one sub-agent grades another one's work. */
export function reviewerSystem(c: Character, reviewer: string, customRules: string[]): string {
  return [
    c.persona,
    `Sos ${reviewer} y ahora actuás como evaluador de otro sub-agente de tu equipo.`,
    `Calificá su resultado de 1 a 5: 5 = completo y correcto, 3 = usable con fallas menores, 1 = no sirve.`,
    guardrailBlock(customRules),
    `Si rompe algún guardrail, listalo en "violations" aunque el resto esté bien.`,
    `Respondé SOLO con JSON: {"score":4,"notes":"qué mejorar, concreto y breve","violations":[]}.`,
  ].join("\n");
}

export function reviewRequest(objective: string, author: string, result: string): string {
  return `Resultado de ${author}.\nObjetivo: ${objective}\n\n---\n${result}`;
}

export function retryRequest(reviewer: string, score: number, notes: string, violations: string[]): string {
  return [
    `${reviewer} evaluó tu trabajo con ${score}/5 y no alcanzó el mínimo.`,
    notes && `Comentarios: ${notes}`,
    violations.length ? `Guardrails rotos: ${violations.join("; ")}` : "",
    `Rehacé tu entrega completa corrigiendo esos puntos.`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function guardrailFixRequest(violations: string[]): string {
  return `Tu entrega rompe guardrails que no se pueden saltar: ${violations.join("; ")}. Entregá de nuevo el resultado completo cumpliéndolos.`;
}

export function synthesizerSystem(c: Character): string {
  return [
    c.persona,
    `Tus sub-agentes terminaron. Uní sus resultados en una sola respuesta clara para el usuario:`,
    `empezá por la conclusión, resolvé contradicciones entre sub-agentes y señalá lo que quedó pendiente o falló.`,
    `Cada resultado trae la nota que le puso otro sub-agente: dale más peso a los mejor evaluados y desconfiá de los rechazados.`,
  ].join("\n");
}

export function chatSystem(c: Character): string {
  return `${c.persona}\nEstás hablando directamente con el usuario, sin lanzar sub-agentes.`;
}
