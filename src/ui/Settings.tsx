import { MAX_AGENTS } from "../core/agents";
import { CHARACTER_ORDER, CHARACTERS } from "../core/characters";
import { PROVIDER_ORDER, PROVIDERS } from "../core/providers";
import { isNativeShell } from "../core/providers/http";
import { BUILT_IN_GUARDRAILS } from "../core/quality";
import type { ProviderConfig, ProviderId } from "../core/types";
import { useStore } from "../state/store";
import { Avatar } from "./Avatar";

export function Settings() {
  const settings = useStore((s) => s.settings);
  const update = useStore((s) => s.updateSettings);

  const setProvider = (id: ProviderId, patch: Partial<ProviderConfig>) =>
    update((s) => ({ ...s, providers: { ...s.providers, [id]: { ...s.providers[id], ...patch } } }));

  return (
    <div className="settings">
      <h4 className="section-title">Personajes</h4>
      {CHARACTER_ORDER.map((c) => (
        <label key={c} className="field row">
          <Avatar id={c} size={28} />
          <span className="grow">{CHARACTERS[c].name}</span>
          <select
            value={settings.characterProvider[c]}
            onChange={(e) =>
              update((s) => ({ ...s, characterProvider: { ...s.characterProvider, [c]: e.target.value as ProviderId } }))
            }
          >
            {PROVIDER_ORDER.map((p) => (
              <option key={p} value={p}>
                {PROVIDERS[p].label}
              </option>
            ))}
          </select>
        </label>
      ))}

      <h4 className="section-title">Orquestación</h4>
      <label className="field">
        <span>Máximo de agentes por misión: {settings.maxAgentsPerMission}</span>
        <input
          type="range"
          min={1}
          max={MAX_AGENTS}
          value={settings.maxAgentsPerMission}
          onChange={(e) => update((s) => ({ ...s, maxAgentsPerMission: Number(e.target.value) }))}
        />
      </label>
      <label className="field">
        <span>Agentes en simultáneo por personaje: {settings.maxConcurrent}</span>
        <input
          type="range"
          min={1}
          max={MAX_AGENTS}
          value={settings.maxConcurrent}
          onChange={(e) => update((s) => ({ ...s, maxConcurrent: Number(e.target.value) }))}
        />
        <span className="muted tiny">El resto espera en cola. Bajalo si tu proveedor limita la cantidad de pedidos.</span>
      </label>

      <h4 className="section-title">Calidad</h4>
      <label className="field row">
        <input
          type="checkbox"
          checked={settings.selfCheck}
          onChange={(e) => update((s) => ({ ...s, selfCheck: e.target.checked }))}
        />
        <span className="grow">
          Auto-verificación
          <span className="muted tiny"> · cada agente revisa su propio trabajo antes de entregarlo</span>
        </span>
      </label>
      <label className="field row">
        <input
          type="checkbox"
          checked={settings.peerReview}
          onChange={(e) => update((s) => ({ ...s, peerReview: e.target.checked }))}
        />
        <span className="grow">
          Evaluación entre agentes
          <span className="muted tiny"> · otro agente le pone nota; si no alcanza, se rehace una vez</span>
        </span>
      </label>
      {settings.peerReview && (
        <label className="field">
          <span>Nota mínima para aprobar: {settings.minScore}/5</span>
          <input
            type="range"
            min={1}
            max={5}
            value={settings.minScore}
            onChange={(e) => update((s) => ({ ...s, minScore: Number(e.target.value) }))}
          />
        </label>
      )}
      <label className="field">
        <span>Guardrails propios (uno por línea)</span>
        <textarea
          className="rules"
          rows={3}
          placeholder={"Ej.: Responder siempre en español\nNo proponer servicios pagos"}
          value={settings.customRules}
          onChange={(e) => update((s) => ({ ...s, customRules: e.target.value }))}
        />
        <span className="muted tiny">
          Se suman a las reglas fijas, que siempre se aplican: {BUILT_IN_GUARDRAILS.map((g) => g.label.toLowerCase()).join("; ")}.
        </span>
      </label>

      <h4 className="section-title">Proveedores</h4>
      <p className="muted tiny">
        Las claves se guardan solo en este dispositivo.
        {!isNativeShell() && " En la versión web, algunos proveedores pueden bloquear pedidos desde el navegador; la app de escritorio no tiene esa limitación."}
      </p>
      {PROVIDER_ORDER.filter((p) => p !== "demo").map((p) => {
        const meta = PROVIDERS[p];
        const cfg = settings.providers[p];
        const connected = !meta.needsKey || !!cfg.apiKey;
        return (
          <details key={p} className="provider">
            <summary>
              <strong>{meta.label}</strong>
              <span className={`chip tiny ${connected ? "on" : ""}`}>{connected ? "listo" : "sin clave"}</span>
            </summary>
            {meta.needsKey && (
              <label className="field">
                <span>API key</span>
                <input
                  type="password"
                  autoComplete="off"
                  value={cfg.apiKey}
                  onChange={(e) => setProvider(p, { apiKey: e.target.value })}
                />
              </label>
            )}
            <label className="field">
              <span>URL base</span>
              <input value={cfg.baseUrl} onChange={(e) => setProvider(p, { baseUrl: e.target.value })} />
            </label>
            <label className="field">
              <span>Modelo del personaje</span>
              <input value={cfg.model} onChange={(e) => setProvider(p, { model: e.target.value })} />
            </label>
            <label className="field">
              <span>Modelo de los sub-agentes</span>
              <input value={cfg.subAgentModel} onChange={(e) => setProvider(p, { subAgentModel: e.target.value })} />
            </label>
            <button className="link" onClick={() => setProvider(p, { ...meta.defaults })}>
              Restaurar valores por defecto
            </button>
          </details>
        );
      })}
    </div>
  );
}
