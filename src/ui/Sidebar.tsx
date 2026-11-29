import { useState } from "react";
import { CHARACTER_ORDER, CHARACTERS } from "../core/characters";
import { isMissionActive } from "../core/orchestrator";
import { PROVIDERS } from "../core/providers";
import type { CharacterId } from "../core/types";
import { useStore } from "../state/store";
import { Avatar } from "./Avatar";
import { timeLabel } from "./format";
import { useActiveMissionCount, useLiveCount } from "./hooks";
import { Icon } from "./Icon";

export function Sidebar() {
  const [query, setQuery] = useState("");
  const setUi = useStore((s) => s.setUi);
  const totalLive = useLiveCount();
  const q = query.trim().toLowerCase();
  const visible = CHARACTER_ORDER.filter((id) => {
    const c = CHARACTERS[id];
    return !q || [c.name, c.role, c.tagline, ...c.domains].join(" ").toLowerCase().includes(q);
  });

  return (
    <aside className="sidebar">
      <div className="sidebar-top">
        <span className="brand">jotahagents</span>
        <button className="icon-btn" title="Ajustes" onClick={() => setUi({ panel: "settings", panelOpen: true })}>
          <Icon name="settings" />
        </button>
      </div>

      <div className="hero-row">
        {CHARACTER_ORDER.map((id) => (
          <HeroButton key={id} id={id} />
        ))}
      </div>

      <label className="search">
        <Icon name="search" size={16} />
        <input placeholder="Buscar" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>

      <nav className="char-list">
        {visible.map((id) => (
          <CharacterRow key={id} id={id} />
        ))}
      </nav>

      <div className="sidebar-foot">
        <div className="live-total">
          <span className={totalLive ? "pulse" : "pulse idle"} />
          {totalLive ? `${totalLive} sub-agentes trabajando` : "Sin sub-agentes activos"}
        </div>
        <button className="foot-btn" onClick={() => setUi({ panel: "settings", panelOpen: true })}>
          <Icon name="plug" size={16} /> Proveedores
        </button>
      </div>
    </aside>
  );
}

function HeroButton({ id }: { id: CharacterId }) {
  const live = useLiveCount(id);
  const selectCharacter = useSelectCharacter();
  return (
    <button className="hero" onClick={() => selectCharacter(id)}>
      <Avatar id={id} size={64} live={live} />
      <span>{CHARACTERS[id].name}</span>
    </button>
  );
}

function CharacterRow({ id }: { id: CharacterId }) {
  const c = CHARACTERS[id];
  const selected = useStore((s) => s.ui.selected === id);
  const last = useStore((s) => s.threads[id].filter((m) => m.role !== "mission").at(-1));
  const lastMission = useStore((s) =>
    Object.values(s.missions)
      .filter((m) => m.characterId === id)
      .sort((a, b) => b.createdAt - a.createdAt)[0],
  );
  const providerLabel = useStore((s) => PROVIDERS[s.settings.characterProvider[id]].label);
  const live = useLiveCount(id);
  const activeMissions = useActiveMissionCount(id);
  const selectCharacter = useSelectCharacter();

  let preview = last?.content ?? c.tagline;
  if (lastMission && isMissionActive(lastMission.status)) {
    preview = `${activeMissions} ${activeMissions === 1 ? "misión" : "misiones"} en curso · ${live} trabajando`;
  }

  return (
    <button className={`char-row ${selected ? "selected" : ""}`} onClick={() => selectCharacter(id)}>
      <Avatar id={id} size={40} live={live} />
      <span className="char-row-body">
        <span className="char-row-head">
          <strong>{c.name}</strong>
          <span className="muted small">{last ? timeLabel(last.at) : c.role}</span>
        </span>
        <span className="char-row-preview">{preview}</span>
        <span className="chip tiny">{providerLabel}</span>
      </span>
    </button>
  );
}

function useSelectCharacter() {
  const setUi = useStore((s) => s.setUi);
  return (id: CharacterId) => setUi({ selected: id, mobileView: "chat", focusAgentId: undefined, panel: "missions" });
}
