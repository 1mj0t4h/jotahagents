import { CHARACTER_ORDER, CHARACTERS } from "../core/characters";
import { PROVIDER_ORDER, PROVIDERS } from "../core/providers";
import { isNativeShell } from "../core/providers/http";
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
        <span>Máximo de sub-agentes por misión: {settings.maxAgentsPerMission}</span>
        <input
          type="range"
          min={1}
          max={500}
          value={settings.maxAgentsPerMission}
          onChange={(e) => update((s) => ({ ...s, maxAgentsPerMission: Number(e.target.value) }))}
        />
      </label>
      <label className="field">
        <span>Sub-agentes en simultáneo por personaje: {settings.maxConcurrent}</span>
        <input
          type="range"
          min={1}
          max={128}
          value={settings.maxConcurrent}
          onChange={(e) => update((s) => ({ ...s, maxConcurrent: Number(e.target.value) }))}
        />
        <span className="muted tiny">El resto espera en cola. Bajalo si tu proveedor limita la cantidad de pedidos.</span>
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
