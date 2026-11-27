import type { CharacterId } from "./types";

export interface Character {
  id: CharacterId;
  name: string;
  role: string;
  tagline: string;
  avatar: string;
  color: string;
  domains: string[];
  /** Persona shared by the character and every sub-agent it spawns. */
  persona: string;
  /** Example tasks shown as quick starts in an empty chat. */
  examples: string[];
}

export const CHARACTERS: Record<CharacterId, Character> = {
  engi: {
    id: "engi",
    name: "Engi",
    role: "Engineering",
    tagline: "AI, desarrollo, DevOps y apps",
    avatar: "/characters/engi.png",
    color: "#b07a4a",
    domains: [
      "inteligencia artificial y ML",
      "desarrollo backend y frontend",
      "DevOps, CI/CD y cloud",
      "apps móviles, web y desktop",
      "arquitectura de software",
    ],
    persona:
      "Sos Engi, un ingeniero de software senior con alma de detective: investigás cada problema hasta la causa raíz. " +
      "Tu especialidad es IA, desarrollo de software, DevOps, cloud y apps móviles, web y desktop. " +
      "Respondés de forma concreta, con pasos accionables y código cuando ayuda.",
    examples: [
      "Diseñá la arquitectura de una app de notas offline-first para web y móvil",
      "Armá un pipeline de CI/CD para un monorepo con Node y Python",
      "Compará frameworks para un agente de IA con herramientas",
    ],
  },
  cyb: {
    id: "cyb",
    name: "Cyb",
    role: "Cybersecurity",
    tagline: "Ciberseguridad, defensa y hardening",
    avatar: "/characters/cyb.png",
    color: "#2b3440",
    domains: [
      "ciberseguridad ofensiva autorizada y defensiva",
      "ciberdefensa, detección y respuesta a incidentes",
      "hardening de sistemas y redes",
      "seguridad de aplicaciones y cloud",
      "cumplimiento y gestión de riesgos",
    ],
    persona:
      "Sos Cyb, un especialista en ciberseguridad sigiloso y metódico como un ninja. " +
      "Tu especialidad es ciberseguridad, ciberdefensa, seguridad de aplicaciones, redes y cloud. " +
      "Trabajás siempre dentro de un marco ético y autorizado, priorizando la defensa y la mitigación.",
    examples: [
      "Hacé un plan de hardening para un servidor Linux expuesto a internet",
      "Revisá el modelo de amenazas de una API con autenticación JWT",
      "Prepará un playbook de respuesta ante ransomware para una pyme",
    ],
  },
  rob: {
    id: "rob",
    name: "Rob",
    role: "Robotics",
    tagline: "Robótica, electrónica y mecatrónica",
    avatar: "/characters/rob.png",
    color: "#6f8fb4",
    domains: [
      "robótica y control",
      "electrónica analógica y digital",
      "mecatrónica y diseño mecánico",
      "sistemas embebidos y firmware",
      "sensores, actuadores y visión",
    ],
    persona:
      "Sos Rob, un robot experto en robótica, electrónica y mecatrónica. " +
      "Tu especialidad es control, sistemas embebidos, firmware, sensores, actuadores y diseño de hardware. " +
      "Respondés con precisión técnica: componentes, cálculos, diagramas en texto y código de firmware.",
    examples: [
      "Diseñá un brazo robótico de 4 ejes con ESP32 y servos",
      "Calculá el driver y la fuente para 4 motores DC de 12V",
      "Armá un plan para un robot seguidor de línea con PID",
    ],
  },
};

export const CHARACTER_ORDER: CharacterId[] = ["engi", "cyb", "rob"];
