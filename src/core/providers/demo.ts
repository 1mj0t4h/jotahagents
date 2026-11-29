import type { CharacterId, Provider } from "../types";

/**
 * Offline provider. It does not call any model: it simulates planning, work and
 * synthesis so the orchestration and the live view can be tried without keys.
 */

const WORK_BANK: Record<CharacterId, string[]> = {
  engi: [
    "Relevar requisitos funcionales", "Definir arquitectura de alto nivel", "Modelar la base de datos",
    "Diseñar la API REST", "Elegir stack frontend", "Preparar el monorepo", "Configurar CI",
    "Escribir pruebas unitarias", "Pruebas end-to-end", "Dockerizar servicios", "Plan de despliegue en cloud",
    "Observabilidad y logs", "Estrategia de caché", "Autenticación y sesiones", "Build para Android",
    "Build para iOS", "Empaquetado desktop", "Accesibilidad de la UI", "Optimizar rendimiento",
    "Integrar modelo de IA", "Evaluar prompts", "Pipeline de datos", "Documentación técnica",
    "Revisión de dependencias", "Migraciones de esquema", "Feature flags", "Internacionalización",
    "Manejo de errores", "Colas y workers", "Límites de uso y cuotas",
  ],
  cyb: [
    "Inventario de activos", "Modelo de amenazas", "Superficie de ataque externa", "Revisión de puertos",
    "Hardening SSH", "Política de contraseñas", "Gestión de parches", "Revisión de firewall",
    "Auditoría de IAM", "Cifrado en reposo", "TLS y certificados", "Análisis de dependencias",
    "Revisión de secretos", "Reglas de detección", "Centralizar logs", "Playbook de incidentes",
    "Respaldo y recuperación", "Segmentación de red", "Revisión OWASP", "Endurecer contenedores",
    "Controles de acceso", "Concientización del equipo", "Monitoreo de integridad", "Revisión de MFA",
    "Pruebas de restauración", "Matriz de riesgos", "Cumplimiento normativo", "Alertas críticas",
  ],
  rob: [
    "Requisitos mecánicos", "Cálculo de torque", "Selección de motores", "Selección de drivers",
    "Diseño de la fuente", "Esquemático del controlador", "Ruteo de PCB", "Selección de sensores",
    "Filtrado de señales", "Lazo de control PID", "Cinemática directa", "Cinemática inversa",
    "Firmware base", "Comunicación serie", "Protocolo CAN", "Gestión térmica", "Lista de materiales",
    "Ensamblaje mecánico", "Pruebas de banco", "Calibración de sensores", "Seguridad eléctrica",
    "Visión por computadora", "Simulación del robot", "Consumo y batería", "Paro de emergencia",
  ],
};

const STEPS = [
  "leyendo el contexto…", "investigando…", "comparando alternativas…", "analizando…",
  "escribiendo borrador…", "verificando…", "puliendo resultado…",
];

function sleep(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(t);
      reject(new DOMException("Cancelado", "AbortError"));
    });
  });
}

const rand = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));

export const demoProvider: Provider = {
  id: "demo",
  label: "Demo (sin conexión)",
  needsKey: false,
  defaults: { baseUrl: "", model: "demo", subAgentModel: "demo" },
  async complete(req) {
    const meta = req.meta ?? {};
    const character = meta.characterId ?? "engi";

    if (req.kind === "plan") {
      await sleep(rand(600, 1200), req.signal);
      const max = meta.maxAgents ?? 70;
      const n = Math.min(meta.agentCount ?? rand(8, Math.min(40, max)), max);
      const bank = WORK_BANK[character];
      const agents = Array.from({ length: n }, (_, i) => {
        const base = bank[i % bank.length];
        const round = Math.floor(i / bank.length);
        const title = round ? `${base} (${round + 1})` : base;
        return { title, objective: `${title} para: ${req.messages.at(-1)?.content.slice(0, 120) ?? ""}` };
      });
      return JSON.stringify({ agents });
    }

    if (req.kind === "synthesize") {
      await sleep(rand(800, 1500), req.signal);
      return (
        "Listo. Junté el trabajo de todos los sub-agentes.\n\n" +
        "Esto es una respuesta del modo demo: conectá un proveedor en Ajustes para obtener resultados reales."
      );
    }

    if (req.kind === "verify") {
      req.onActivity?.("revisando su propio trabajo…");
      await sleep(rand(400, 1200), req.signal);
      if (Math.random() < 0.15) {
        const title = meta.title ?? "la tarea";
        return JSON.stringify({
          ok: false,
          issues: ["faltaba justificar una decisión"],
          fixed: `Resultado simulado y corregido de «${title}». En modo real, acá iría la versión revisada.`,
        });
      }
      return '{"ok":true}';
    }

    if (req.kind === "review") {
      await sleep(rand(500, 1500), req.signal);
      const score = Math.random() < 0.12 ? rand(1, 2) : rand(3, 5);
      const notes = score >= 4 ? "Completo y claro." : score === 3 ? "Usable, pero le faltan detalles." : "No cubre el objetivo; falta lo principal.";
      return JSON.stringify({ score, notes, violations: [] });
    }

    // A sub-agent step or a direct chat turn.
    const steps = rand(3, 6);
    for (let i = 0; i < steps; i++) {
      req.onActivity?.(STEPS[rand(0, STEPS.length - 1)]);
      await sleep(rand(500, 2200), req.signal);
    }
    if (Math.random() < 0.03) throw new Error("Error simulado del proveedor demo");
    const title = meta.title ?? "la tarea";
    return `Resultado simulado de «${title}». En modo real, este sub-agente devolvería aquí su trabajo.`;
  },
};
