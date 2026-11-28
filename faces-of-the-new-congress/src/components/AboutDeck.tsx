import type { LoadedDeck } from "../types";
import { ENTRY_LABEL, formatDate, plural } from "../lib/format";

/** Scope, cutoff and trust rules for the loaded deck. Held-back records are listed by ID only. */
export default function AboutDeck({ deck }: { deck: LoadedDeck }) {
  const { meta, people, heldBack } = deck;
  const demo = meta.kind === "demo";
  return (
    <details className="about" id="about">
      <summary>About this deck: scope, sources and data date</summary>
      <div className="about-body">
        <dl>
          <dt>Scope</dt>
          <dd>{meta.scope}{meta.scope_note ? ` ${meta.scope_note}` : ""}</dd>
          <dt>Included</dt>
          <dd>{meta.include_entry_statuses.map((s) => ENTRY_LABEL[s]).join("; ")}</dd>
          <dt>Congress convenes</dt>
          <dd>{formatDate(meta.convenes, "long")}</dd>
          <dt>{demo ? "Data" : "Roster verified through"}</dt>
          <dd>{demo ? "Invented for practice; nothing here is verified because nothing here is real." : meta.verified_through ? formatDate(meta.verified_through, "long") : people.length ? "Date not recorded" : "Not yet: awaiting verified roster"}</dd>
          <dt>In this deck</dt>
          <dd>{plural(people.length, "person", "people")}{heldBack.length ? `; ${plural(heldBack.length, "record")} held back` : ""}</dd>
        </dl>

        {heldBack.length > 0 && (
          <div className="held-back">
            <h3>Held back</h3>
            <p className="small muted">These records failed a check, so they are not shown or quizzed. Names are not displayed until a record passes. Curators: run <code>npm run validate</code> for details.</p>
            <ul className="small">
              {heldBack.map((h, i) => <li key={`${h.id}-${i}`}><code>{h.id}</code>: {h.reasons.join("; ")}</li>)}
            </ul>
          </div>
        )}

        <h3>How cards are checked</h3>
        {demo ? (
          <p className="small">Every person in the synthetic demo is made up and labeled that way on each card. The portraits are drawings, not photos of anyone. Demo progress is saved separately from the real deck.</p>
        ) : (
          <ul className="small">
            <li>Only records marked <em>verified</em> are shown. Each one cites a source for the election result, the seat and the entry status, plus party and any extra line if shown, each with the date it was checked.</li>
            <li>Election results come from official certification records. Names, offices and portraits move to official member profiles once those are published.</li>
            <li>Portraits are used only with a recorded credit and a reason we may reuse them. A missing or broken portrait shows “Portrait unavailable”, never someone else’s photo.</li>
            <li>People continuing from the 119th Congress are left out by default, and first-time members are labeled separately from former members who are returning.</li>
          </ul>
        )}
        <h3>What this tool does not do</h3>
        <p className="small">No political opinions, rankings or issue positions. No AI features: cards, quiz questions and scoring are fixed rules over the roster file. No accounts or tracking.</p>
      </div>
    </details>
  );
}
