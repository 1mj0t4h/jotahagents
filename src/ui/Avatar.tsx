import { CHARACTERS } from "../core/characters";
import type { CharacterId } from "../core/types";

export function Avatar({ id, size = 40, live = 0 }: { id: CharacterId; size?: number; live?: number }) {
  const c = CHARACTERS[id];
  return (
    <span className="avatar" style={{ width: size, height: size }}>
      <img src={c.avatar} alt={c.name} width={size} height={size} />
      {live > 0 && <span className="avatar-live" title={`${live} sub-agentes trabajando`}>{live > 99 ? "99+" : live}</span>}
    </span>
  );
}
