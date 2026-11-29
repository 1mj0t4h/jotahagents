import { memo, useId } from "react";
import { agentLook, agentMood, agentName, MOOD_LABEL, type AgentMood, type BodyShape } from "../core/agents";
import type { CharacterId, SubAgent } from "../core/types";

/**
 * A sub-agent drawn as a small colored creature with dot eyes. Shape and color
 * come from the agent's number, so every "jr" in a team looks different, and
 * its face and halo tell what it is doing.
 */

const INK = "#1c1d22";

/** Where the top of each body is, and how high the eyes sit. */
const GEOMETRY: Record<BodyShape, { top: number; eyeY: number }> = {
  round: { top: 7, eyeY: 21 },
  squircle: { top: 7, eyeY: 21 },
  egg: { top: 6.5, eyeY: 20 },
  pill: { top: 11, eyeY: 22 },
  drop: { top: 5, eyeY: 25.5 },
  dome: { top: 8, eyeY: 22 },
  wobble: { top: 7, eyeY: 21 },
  hex: { top: 8.5, eyeY: 22 },
};

const WOBBLE_PATH = (() => {
  const pts: string[] = [];
  for (let i = 0; i < 56; i++) {
    const t = (i / 56) * Math.PI * 2;
    const r = 14.4 + 1.3 * Math.sin(t * 7);
    pts.push(`${(20 + r * Math.cos(t)).toFixed(2)} ${(22 + r * Math.sin(t)).toFixed(2)}`);
  }
  return `M${pts.join("L")}Z`;
})();

function Body({ shape, fill }: { shape: BodyShape; fill: string }) {
  switch (shape) {
    case "round":
      return <circle cx="20" cy="22" r="15" fill={fill} />;
    case "squircle":
      return <rect x="5" y="7" width="30" height="30" rx="11" fill={fill} />;
    case "egg":
      return <ellipse cx="20" cy="22" rx="13" ry="15.5" fill={fill} />;
    case "pill":
      return <rect x="3" y="11" width="34" height="24" rx="12" fill={fill} />;
    case "drop":
      return <path d="M20 5C26 12 34 18 34 26a14 12 0 0 1-28 0C6 18 14 12 20 5Z" fill={fill} />;
    case "dome":
      return <path d="M5 35V23C5 13.5 11.7 8 20 8s15 5.5 15 15v12c0 1.1-.9 2-2 2H7c-1.1 0-2-.9-2-2Z" fill={fill} />;
    case "wobble":
      return <path d={WOBBLE_PATH} fill={fill} />;
    case "hex":
      return (
        <polygon
          points="33,22 26.5,33.3 13.5,33.3 7,22 13.5,10.7 26.5,10.7"
          fill={fill}
          stroke={fill}
          strokeWidth="5"
          strokeLinejoin="round"
        />
      );
  }
}

function Eye({ x, y, mood }: { x: number; y: number; mood: AgentMood }) {
  const line = { stroke: INK, strokeWidth: 1.7, strokeLinecap: "round" as const, fill: "none" };
  switch (mood) {
    case "sleeping":
      return <path d={`M${x - 2.4} ${y}Q${x} ${y + 1.8} ${x + 2.4} ${y}`} {...line} />;
    case "happy":
      return <path d={`M${x - 2.6} ${y + 1}Q${x} ${y - 2.6} ${x + 2.6} ${y + 1}`} {...line} />;
    case "broken":
      return <path d={`M${x - 2} ${y - 2}L${x + 2} ${y + 2}M${x + 2} ${y - 2}L${x - 2} ${y + 2}`} {...line} />;
    case "off":
      return <path d={`M${x - 2.4} ${y}H${x + 2.4}`} {...line} />;
    default: {
      const r = mood === "meh" ? 2 : 2.6;
      return (
        <g>
          <circle cx={x} cy={y} r={r} fill={INK} />
          <circle cx={x + 0.9} cy={y - 0.9} r={0.85} fill="#fff" />
        </g>
      );
    }
  }
}

function Mouth({ y, mood }: { y: number; mood: AgentMood }) {
  const line = { stroke: INK, strokeWidth: 1.5, strokeLinecap: "round" as const, fill: "none" };
  const m = y + 5.5;
  switch (mood) {
    case "happy":
      return <path d={`M17.6 ${m}Q20 ${m + 2.6} 22.4 ${m}`} {...line} />;
    case "working":
      return <ellipse cx="20" cy={m + 0.6} rx="1.2" ry="1.4" fill={INK} />;
    case "thinking":
    case "under-review":
      return <path d={`M18.4 ${m + 0.8}H21.6`} {...line} />;
    case "meh":
      return <path d={`M17.8 ${m + 1.4}Q20 ${m - 0.4} 22.2 ${m + 1.4}`} {...line} />;
    case "broken":
      return <path d={`M16.8 ${m + 1}q1.6-1.6 3.2 0t3.2 0`} {...line} />;
    default:
      return null;
  }
}

/** A small hint of the orchestrator each sub-agent belongs to. */
function Accessory({ character, top, eyeY, clipId }: { character: CharacterId; top: number; eyeY: number; clipId: string }) {
  if (character === "engi") {
    // Little brimmed cap.
    return (
      <g>
        <path d={`M13.5 ${top + 2.2}Q20 ${top - 6.5} 26.5 ${top + 2.2}Z`} fill="#6b4a2f" />
        <path d={`M11 ${top + 2.2}H29`} stroke="#6b4a2f" strokeWidth="2.2" strokeLinecap="round" />
      </g>
    );
  }
  if (character === "cyb") {
    // Headband with loose ends.
    const y = eyeY - 7.2;
    return (
      <g>
        <rect x="0" y={y} width="40" height="3.4" fill="#1f2733" clipPath={`url(#${clipId})`} />
        <path d={`M34.5 ${y + 1.2}l4.2-2.6M34.5 ${y + 2.2}l4.4 1.6`} stroke="#1f2733" strokeWidth="1.6" strokeLinecap="round" />
      </g>
    );
  }
  // Antenna.
  return (
    <g>
      <path d={`M20 ${top + 0.5}V${top - 3.6}`} stroke="#56616e" strokeWidth="1.6" strokeLinecap="round" />
      <circle className="blob-led" cx="20" cy={top - 4.6} r="1.9" fill="#ff5a5a" />
    </g>
  );
}

function Badge({ mood }: { mood: AgentMood }) {
  if (mood === "happy")
    return (
      <g>
        <circle cx="34" cy="34" r="5" fill="var(--done)" stroke="var(--surface)" strokeWidth="1.5" />
        <path d="M31.8 34.1l1.5 1.5 2.9-3" stroke="#fff" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    );
  if (mood === "broken" || mood === "meh")
    return (
      <g>
        <circle cx="34" cy="34" r="5" fill={mood === "broken" ? "var(--error)" : "var(--warn)"} stroke="var(--surface)" strokeWidth="1.5" />
        <path d="M34 31.4v3.2M34 36.4v.1" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
      </g>
    );
  return null;
}

interface BlobProps {
  characterId: CharacterId;
  index: number;
  mood: AgentMood;
  size?: number;
  title?: string;
}

export const Blob = memo(function Blob({ characterId, index, mood, size = 28, title }: BlobProps) {
  const look = agentLook(characterId, index);
  const { top, eyeY } = GEOMETRY[look.shape];
  const clipId = useId().replace(/:/g, "");
  const spread = look.eyes === "close" ? 4 : look.eyes === "wide" ? 6.5 : 5;
  const ey = eyeY + (look.eyes === "low" ? 1.5 : look.eyes === "high" ? -1.5 : 0);
  // Stagger animations so a crowd does not move in lockstep.
  const delay = `${-((index * 0.37) % 2).toFixed(2)}s`;

  return (
    <svg
      className={`blob mood-${mood}`}
      width={size}
      height={size}
      viewBox="-2 -4 44 44"
      role="img"
      aria-label={title ?? `${agentName(characterId, index)}, ${MOOD_LABEL[mood]}`}
      style={{ animationDelay: delay }}
    >
      {title && <title>{title}</title>}
      <defs>
        <clipPath id={clipId}>
          <Body shape={look.shape} fill="#000" />
        </clipPath>
      </defs>
      {(mood === "working" || mood === "thinking" || mood === "under-review") && (
        <circle className="blob-halo" cx="20" cy="21" r="19.5" style={{ animationDelay: delay }} />
      )}
      <ellipse cx="20" cy="38.5" rx="11" ry="1.6" fill="#000" opacity="0.12" />
      <g className="blob-body" style={{ animationDelay: delay }}>
        <g transform={`rotate(${look.tilt} 20 22)`}>
          <g className="blob-skin">
            <Body shape={look.shape} fill={look.color} />
            <ellipse cx="14" cy={top + 7} rx="5" ry="3" fill="#fff" opacity="0.28" transform={`rotate(-25 14 ${top + 7})`} />
          </g>
          {mood === "happy" && (
            <g fill="#ff7a9a" opacity="0.35">
              <ellipse cx={20 - spread - 2.4} cy={ey + 3.6} rx="2.2" ry="1.3" />
              <ellipse cx={20 + spread + 2.4} cy={ey + 3.6} rx="2.2" ry="1.3" />
            </g>
          )}
          <g className="blob-eyes">
            <Eye x={20 - spread} y={ey} mood={mood} />
            <Eye x={20 + spread} y={ey} mood={mood} />
          </g>
          <Mouth y={ey} mood={mood} />
          <Accessory character={characterId} top={top} eyeY={ey} clipId={clipId} />
        </g>
      </g>
      {mood === "sleeping" && (
        <text className="blob-z" x="31" y="6" fontSize="8" fontWeight="700" fill="var(--muted)">
          z
        </text>
      )}
      <Badge mood={mood} />
    </svg>
  );
});

/** Convenience wrapper for a live sub-agent. */
export function AgentBlob({ agent, size }: { agent: SubAgent; size?: number }) {
  const mood = agentMood(agent);
  const name = agentName(agent.characterId, agent.index);
  return (
    <Blob
      characterId={agent.characterId}
      index={agent.index}
      mood={mood}
      size={size}
      title={`${name} · ${agent.title} · ${MOOD_LABEL[mood]}`}
    />
  );
}
