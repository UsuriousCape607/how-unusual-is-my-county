import { useState } from "react";
import type { CardStatus, Person } from "../types";
import { plural } from "../lib/format";
import { seatShort } from "../lib/states";
import Icon from "./Icon";
import Portrait from "./Portrait";

interface Props {
  people: Person[];
  label: string;
  status: Record<string, CardStatus>;
  onOpen: (id: string) => void;
  onHome: () => void;
}

/** A gallery of every face in the current selection. With “Hide names” on, each tile is a quick self-test. */
export default function BrowseView({ people, label, status, onOpen, onHome }: Props) {
  const [hide, setHide] = useState(false);
  const [shown, setShown] = useState<ReadonlySet<string>>(new Set());
  const sorted = [...people].sort((a, b) => a.full_name.split(" ").slice(-1)[0].localeCompare(b.full_name.split(" ").slice(-1)[0]) || a.full_name.localeCompare(b.full_name));
  const toggle = (id: string) => setShown((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <section className="browse" aria-labelledby="browse-title">
      <div className="view-head">
        <h2 id="browse-title" className="view-title view-focus" tabIndex={-1}>All faces <span className="muted">· {label} · {plural(people.length, "person", "people")}</span></h2>
        <label className="check">
          <input type="checkbox" checked={hide} onChange={(e) => { setHide(e.target.checked); setShown(new Set()); }} />
          <span>Hide names (tap a face to check yourself)</span>
        </label>
      </div>
      <p className="muted small">{hide ? "Say each name, then tap to check." : "Sorted by last name. Tap a face to open its card."}</p>
      <ul className="face-grid">
        {sorted.map((p) => {
          const revealed = !hide || shown.has(p.id);
          return (
            <li key={p.id}>
              <button className="face-tile" onClick={() => (hide ? toggle(p.id) : onOpen(p.id))}
                aria-label={revealed ? `${p.full_name}, ${seatShort(p)}. ${hide ? "Hide name" : "Open card"}` : `Face ${sorted.indexOf(p) + 1}: show name`}>
                <Portrait url={p.portrait_url} position={p.portrait_position} alt="" size="tile" />
                <span className="tile-name">{revealed ? p.full_name : "Who is this?"}</span>
                <span className="tile-seat">{revealed ? seatShort(p) : " "}</span>
                {status[p.id] === "review" && <span className="tile-flag"><Icon name="review" size={12} /> Review</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <p><button className="btn btn-quiet" onClick={onHome}><Icon name="home" /> Back to home</button></p>
    </section>
  );
}
