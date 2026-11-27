import type { Character } from "./characters";

export function plannerSystem(c: Character, max: number, requested: number | "auto"): string {
  const count =
    requested === "auto"
      ? `Decidí cuántos sub-agentes hacen falta según la complejidad (entre 1 y ${max}). Tareas grandes merecen muchos sub-agentes trabajando en paralelo.`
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

export function workerSystem(c: Character, title: string, missionPrompt: string, index: number, total: number): string {
  return [
    c.persona,
    `Sos el sub-agente #${index + 1} de ${total} que ${c.name} lanzó para esta misión.`,
    `Misión completa: ${missionPrompt}`,
    `Tu parte: ${title}.`,
    `Concentrate solo en tu parte y entregá un resultado concreto y autocontenido. Otros sub-agentes cubren el resto.`,
  ].join("\n");
}

export function synthesizerSystem(c: Character): string {
  return [
    c.persona,
    `Tus sub-agentes terminaron. Uní sus resultados en una sola respuesta clara para el usuario:`,
    `empezá por la conclusión, resolvé contradicciones entre sub-agentes y señalá lo que quedó pendiente o falló.`,
  ].join("\n");
}

export function chatSystem(c: Character): string {
  return `${c.persona}\nEstás hablando directamente con el usuario, sin lanzar sub-agentes.`;
}
