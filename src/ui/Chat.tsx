import { useEffect, useRef, useState } from "react";
import { MAX_AGENTS, TEAM_SIZES } from "../core/agents";
import { CHARACTERS } from "../core/characters";
import { cancelMission, isMissionActive, sendDirect, startMission } from "../core/orchestrator";
import { PROVIDERS } from "../core/providers";
import { qualityStats } from "../core/quality";
import type { CharacterId, ThreadMessage } from "../core/types";
import { useStore } from "../state/store";
import { AgentBlob, Blob } from "./AgentBlob";
import { Avatar } from "./Avatar";
import { duration, timeLabel } from "./format";
import { countAgents, useMissionAgents, useTicker } from "./hooks";
import { Icon } from "./Icon";
import { Markdown } from "./Markdown";

function teamOptions(c: CharacterId): { value: string; label: string }[] {
  const name = CHARACTERS[c].name;
  return [
    { value: "auto", label: `Auto (hasta ${MAX_AGENTS})` },
    ...TEAM_SIZES.map((n) => ({
      value: String(n),
      label: n === 1 ? `1 · solo ${name}` : `${n} agentes`,
    })),
  ];
}

export function Chat() {
  const selected = useStore((s) => s.ui.selected);
  const thread = useStore((s) => s.threads[selected]);
  const providerLabel = useStore((s) => PROVIDERS[s.settings.characterProvider[selected]].label);
  const panelOpen = useStore((s) => s.ui.panelOpen);
  const setUi = useStore((s) => s.setUi);
  const clearThread = useStore((s) => s.clearThread);
  const c = CHARACTERS[selected];
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [thread.length, selected]);

  return (
    <main className="chat">
      <header className="chat-head">
        <button className="icon-btn mobile-only" onClick={() => setUi({ mobileView: "list" })} title="Volver">
          <Icon name="back" />
        </button>
        <Avatar id={selected} size={28} />
        <div className="chat-title">
          <strong>{c.name}</strong>
          <span className="muted small">
            {c.role} · {providerLabel}
          </span>
        </div>
        <span className="spacer" />
        {thread.length > 0 && (
          <button className="icon-btn" title="Borrar conversación" onClick={() => clearThread(selected)}>
            <Icon name="trash" size={16} />
          </button>
        )}
        <button
          className={`icon-btn ${panelOpen ? "active" : ""}`}
          title="Sub-agentes"
          onClick={() => setUi({ panelOpen: !panelOpen, panel: "missions" })}
        >
          <Icon name="agents" />
        </button>
      </header>

      <div className="messages">
        {thread.length === 0 ? (
          <EmptyState />
        ) : (
          thread.map((m) => <MessageView key={m.id} m={m} />)
        )}
        <div ref={endRef} />
      </div>

      <Composer />
    </main>
  );
}

function EmptyState() {
  const selected = useStore((s) => s.ui.selected);
  const c = CHARACTERS[selected];
  return (
    <div className="empty">
      <img src={c.avatar} alt="" width={120} height={120} />
      <h2>{c.name}</h2>
      <p className="muted">{c.tagline}</p>
      <p className="muted small">
        Dale una tarea y {c.name} la reparte entre hasta {MAX_AGENTS} sub-agentes ({c.id} 1 jr, {c.id} 2 jr…) que trabajan en
        paralelo, revisan su propio trabajo y se evalúan entre ellos. Podés lanzar varias tareas a la vez.
      </p>
      <div className="examples">
        {c.examples.map((e) => (
          <button key={e} className="example" onClick={() => startMission(selected, e, "auto")}>
            {e}
          </button>
        ))}
      </div>
    </div>
  );
}

function MessageView({ m }: { m: ThreadMessage }) {
  if (m.role === "mission" && m.missionId) return <MissionCard missionId={m.missionId} />;
  return (
    <div className={`bubble-row ${m.role}`}>
      <div className={`bubble ${m.role}`}>
        {m.role === "assistant" ? <Markdown text={m.content} /> : m.content}
      </div>
    </div>
  );
}

const STATUS_LABEL: Record<string, string> = {
  planning: "Planificando",
  running: "Trabajando",
  reviewing: "Evaluando",
  synthesizing: "Uniendo resultados",
  done: "Terminada",
  error: "Con error",
  cancelled: "Cancelada",
};

export function MissionCard({ missionId, compact = false }: { missionId: string; compact?: boolean }) {
  const mission = useStore((s) => s.missions[missionId]);
  const agents = useMissionAgents(mission);
  const setUi = useStore((s) => s.setUi);
  const active = !!mission && isMissionActive(mission.status);
  useTicker(active);
  if (!mission) return <div className="mission-card muted small">Misión de una sesión anterior.</div>;

  const counts = countAgents(agents);
  const name = CHARACTERS[mission.characterId].name;
  const elapsed = (mission.endedAt ?? Date.now()) - mission.createdAt;
  const pct = counts.total ? Math.round(((counts.done + counts.error + counts.cancelled) / counts.total) * 100) : 0;

  return (
    <div
      className={`mission-card ${active ? "active" : ""}`}
      onClick={() => setUi({ focusMissionId: missionId, focusAgentId: undefined, panel: "missions", panelOpen: true })}
      role="button"
    >
      <div className="mission-head">
        <span className={`status-dot ${mission.status}`} />
        <strong>
          {mission.status === "planning"
            ? `${name} está planificando…`
            : `${name} lanzó ${counts.total} agente${counts.total === 1 ? "" : "s"} jr`}
        </strong>
        <span className="spacer" />
        <span className="muted small">
          {STATUS_LABEL[mission.status]} · {duration(elapsed)}
        </span>
        {active && (
          <button
            className="icon-btn small"
            title="Cancelar misión"
            onClick={(e) => {
              e.stopPropagation();
              cancelMission(missionId);
            }}
          >
            <Icon name="stop" size={14} />
          </button>
        )}
      </div>
      {!compact && <div className="mission-prompt">{mission.prompt}</div>}
      {counts.total > 0 && (
        <>
          <div className={`agent-crowd ${counts.total > 30 ? "dense" : ""}`}>
            {agents.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setUi({ focusMissionId: missionId, focusAgentId: a.id, panel: "agent", panelOpen: true });
                }}
              >
                <AgentBlob agent={a} size={30} />
              </button>
            ))}
          </div>
          <div className="progress">
            <span style={{ width: `${pct}%` }} />
          </div>
          <div className="mission-counts small">
            <span>
              <Blob characterId={mission.characterId} index={0} mood="working" /> {counts.running} trabajando
            </span>
            <span>
              <Blob characterId={mission.characterId} index={1} mood="sleeping" /> {counts.queued} en cola
            </span>
            <span>
              <Blob characterId={mission.characterId} index={2} mood="happy" /> {counts.done} listos
            </span>
            {counts.error > 0 && (
              <span>
                <Blob characterId={mission.characterId} index={3} mood="broken" /> {counts.error} con error
              </span>
            )}
          </div>
          <QualityLine agents={agents} />
        </>
      )}
      {mission.error && <div className="error-text small">{mission.error}</div>}
      {!compact && <div className="muted tiny">{timeLabel(mission.createdAt)}</div>}
    </div>
  );
}

function QualityLine({ agents }: { agents: Parameters<typeof qualityStats>[0] }) {
  const q = qualityStats(agents);
  if (!q.reviewed && !q.selfFixes && !q.guardrailHits) return null;
  return (
    <div className="quality-line small">
      {q.avgScore !== null && (
        <span>
          Nota media <b>{q.avgScore.toFixed(1)}/5</b> ({q.reviewed} evaluados)
        </span>
      )}
      {q.selfFixes > 0 && <span>{q.selfFixes} auto-corregidos</span>}
      {q.retries > 0 && <span>{q.retries} rehechos</span>}
      {q.rejected > 0 && <span>{q.rejected} rechazados</span>}
      {q.guardrailHits > 0 && <span>{q.guardrailHits} guardrails activados</span>}
    </div>
  );
}

function Composer() {
  const selected = useStore((s) => s.ui.selected);
  const [text, setText] = useState("");
  const [mode, setMode] = useState("auto");
  const c = CHARACTERS[selected];

  const submit = () => {
    const t = text.trim();
    if (!t) return;
    setText("");
    if (mode === "1") void sendDirect(selected, t);
    else void startMission(selected, t, mode === "auto" ? "auto" : Number(mode));
  };

  return (
    <form
      className="composer"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <select value={mode} onChange={(e) => setMode(e.target.value)} title="Cuántos agentes trabajan en esta tarea">
        {teamOptions(selected).map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <textarea
        rows={1}
        value={text}
        placeholder={`Pedile algo a ${c.name}`}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
        }}
      />
      <button className="send" type="submit" disabled={!text.trim()} title="Enviar">
        <Icon name="send" />
      </button>
    </form>
  );
}
