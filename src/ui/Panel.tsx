import { useMemo, useState } from "react";
import { agentName } from "../core/agents";
import { CHARACTERS } from "../core/characters";
import { isMissionActive, messageAgent } from "../core/orchestrator";
import type { AgentCheck, AgentStatus, SubAgent } from "../core/types";
import { AgentBlob } from "./AgentBlob";
import { useStore } from "../state/store";
import { MissionCard } from "./Chat";
import { duration } from "./format";
import { countAgents, useCharacterMissions, useMissionAgents, useTicker } from "./hooks";
import { Icon } from "./Icon";
import { Markdown } from "./Markdown";
import { Settings } from "./Settings";

export function Panel() {
  const panel = useStore((s) => s.ui.panel);
  const setUi = useStore((s) => s.setUi);
  return (
    <aside className="panel">
      <header className="panel-head">
        {panel === "agent" && (
          <button className="icon-btn" onClick={() => setUi({ panel: "missions", focusAgentId: undefined })} title="Volver">
            <Icon name="back" />
          </button>
        )}
        <strong>{panel === "settings" ? "Ajustes" : panel === "agent" ? "Sesión del agente" : "Agentes"}</strong>
        <span className="spacer" />
        <button className="icon-btn" onClick={() => setUi({ panelOpen: false })} title="Cerrar">
          <Icon name="close" />
        </button>
      </header>
      <div className="panel-body">
        {panel === "settings" ? <Settings /> : panel === "agent" ? <AgentSession /> : <Missions />}
      </div>
    </aside>
  );
}

const FILTERS: { key: AgentStatus | "all"; label: string }[] = [
  { key: "all", label: "Todos" },
  { key: "running", label: "Trabajando" },
  { key: "queued", label: "En cola" },
  { key: "done", label: "Listos" },
  { key: "error", label: "Error" },
];

function Missions() {
  const selected = useStore((s) => s.ui.selected);
  const focusId = useStore((s) => s.ui.focusMissionId);
  const missions = useCharacterMissions(selected);
  const mission = missions.find((m) => m.id === focusId) ?? missions[0];
  const agents = useMissionAgents(mission);
  const [filter, setFilter] = useState<AgentStatus | "all">("all");
  const counts = countAgents(agents);
  const shown = useMemo(() => (filter === "all" ? agents : agents.filter((a) => a.status === filter)), [agents, filter]);
  const setUi = useStore((s) => s.setUi);

  if (!mission) {
    return (
      <div className="panel-empty muted">
        Cuando le des una tarea a {CHARACTERS[selected].name}, acá vas a ver cada agente jr que crea, en qué está trabajando y
        cómo lo evaluaron.
      </div>
    );
  }

  return (
    <>
      <MissionCard missionId={mission.id} compact />
      <p className="mission-prompt panel-prompt">{mission.prompt}</p>

      <div className="filters">
        {FILTERS.map((f) => (
          <button key={f.key} className={`chip ${filter === f.key ? "on" : ""}`} onClick={() => setFilter(f.key)}>
            {f.label} {f.key === "all" ? counts.total : counts[f.key]}
          </button>
        ))}
      </div>

      <ul className="agent-list">
        {shown.map((a) => (
          <AgentRow key={a.id} a={a} onOpen={() => setUi({ focusAgentId: a.id, panel: "agent" })} />
        ))}
      </ul>

      {missions.length > 1 && (
        <>
          <h4 className="section-title">Otras misiones de {CHARACTERS[selected].name}</h4>
          {missions
            .filter((m) => m.id !== mission.id)
            .map((m) => (
              <button key={m.id} className="mission-link" onClick={() => setUi({ focusMissionId: m.id })}>
                <span className={`status-dot ${m.status}`} />
                <span className="ellipsis">{m.prompt}</span>
                <span className="muted small">{m.agentIds.length}</span>
              </button>
            ))}
        </>
      )}
    </>
  );
}

function lastPeer(a: SubAgent): AgentCheck | undefined {
  return a.checks?.filter((c) => c.kind === "peer" && c.score !== undefined).at(-1);
}

function ScoreChip({ a }: { a: SubAgent }) {
  const review = lastPeer(a);
  if (!review) return null;
  return (
    <span className={`score ${review.ok ? "good" : "bad"}`} title={`Evaluado por ${review.by}: ${review.notes}`}>
      {review.score}/5
    </span>
  );
}

function AgentRow({ a, onOpen }: { a: SubAgent; onOpen: () => void }) {
  useTicker(a.status === "running");
  const elapsed = a.startedAt ? (a.endedAt ?? Date.now()) - a.startedAt : 0;
  return (
    <li>
      <button className="agent-row" onClick={onOpen}>
        <AgentBlob agent={a} size={34} />
        <span className="agent-main">
          <span className="agent-title-line">
            <span className="ellipsis">{a.title}</span>
            <ScoreChip a={a} />
          </span>
          <span className="small ellipsis">
            <span className="agent-name">{agentName(a.characterId, a.index)}</span>
            <span className="muted"> · {a.status === "error" ? a.error : a.activity}</span>
          </span>
        </span>
        <span className="muted small">{elapsed ? duration(elapsed) : ""}</span>
      </button>
    </li>
  );
}

const CHECK_LABEL: Record<AgentCheck["kind"], string> = {
  self: "Auto-verificación",
  peer: "Evaluación",
  guardrail: "Guardrail",
};

function Checks({ checks }: { checks?: AgentCheck[] }) {
  if (!checks?.length) return null;
  return (
    <ul className="checks">
      {checks.map((c, i) => (
        <li key={i}>
          <span className={`tag ${c.ok ? "ok" : "ko"}`}>
            {c.ok ? "✓" : "!"} {CHECK_LABEL[c.kind]}
            {c.score !== undefined ? ` ${c.score}/5` : ""}
          </span>
          <span className="muted">
            {c.by ? `${c.by}: ` : ""}
            {c.notes}
          </span>
        </li>
      ))}
    </ul>
  );
}

function AgentSession() {
  const id = useStore((s) => s.ui.focusAgentId);
  const agent = useStore((s) => (id ? s.agents[id] : undefined));
  const mission = useStore((s) => (agent ? s.missions[agent.missionId] : undefined));
  const [text, setText] = useState("");
  useTicker(agent?.status === "running");
  if (!agent) return <div className="panel-empty muted">Elegí un sub-agente.</div>;

  const busy = agent.status === "running" || agent.status === "queued";
  const missionLive = !!mission && isMissionActive(mission.status);
  const elapsed = agent.startedAt ? (agent.endedAt ?? Date.now()) - agent.startedAt : 0;

  return (
    <div className="session">
      <div className="session-meta">
        <AgentBlob agent={agent} size={44} />
        <div className="agent-main">
          <strong>{agentName(agent.characterId, agent.index)}</strong>
          <span className="ellipsis">{agent.title}</span>
        </div>
        <ScoreChip a={agent} />
      </div>
      <p className="muted small">
        Equipo de {CHARACTERS[agent.characterId].name} · {agent.activity}
        {elapsed ? ` · ${duration(elapsed)}` : ""}
        {agent.retries ? ` · rehecho ${agent.retries} vez` : ""}
      </p>
      <Checks checks={agent.checks} />
      <div className="session-log">
        {agent.messages.map((m, i) => (
          <div key={i} className={`bubble-row ${m.role}`}>
            <div className={`bubble ${m.role} small-bubble`}>
              {m.role === "assistant" ? <Markdown text={m.content} /> : m.content}
            </div>
          </div>
        ))}
        {busy && <div className="typing">{agent.activity}</div>}
        {agent.error && <div className="error-text small">{agent.error}</div>}
      </div>
      <form
        className="composer mini"
        onSubmit={(e) => {
          e.preventDefault();
          const t = text.trim();
          if (!t || busy) return;
          setText("");
          void messageAgent(agent.id, t);
        }}
      >
        <textarea
          rows={1}
          value={text}
          disabled={busy}
          placeholder={busy ? "Trabajando…" : missionLive ? `Escribile a ${agentName(agent.characterId, agent.index)}` : "Seguir la sesión"}
          onChange={(e) => setText(e.target.value)}
        />
        <button className="send" type="submit" disabled={busy || !text.trim()}>
          <Icon name="send" />
        </button>
      </form>
    </div>
  );
}
