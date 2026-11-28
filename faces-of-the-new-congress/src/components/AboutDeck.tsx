import type { LoadedDeck } from "../types";
import { ENTRY_LABEL, formatDate, plural } from "../lib/format";

/** Scope, cutoff and trust rules for the loaded deck. Records that failed checks are listed by ID only. */
export default function AboutDeck({ deck }: { deck: LoadedDeck }) {
  const { meta, people, heldBack } = deck;
  const demo = meta.kind === "demo";
  const called = people.some((p) => p.record_status === "called");
  const noPortrait = heldBack.filter((h) => h.person);
  const failed = heldBack.filter((h) => !h.person);
  const counts = (["first-time", "returning-after-gap", "chamber-switch"] as const)
    .map((s) => [s, people.filter((p) => p.entry_status === s).length] as const).filter(([, n]) => n > 0);

  return (
    <details className="about" id="about">
      <summary>About this deck: scope, sources and data date</summary>
      <div className="about-body">
        <dl>
          <dt>Scope</dt>
          <dd>{meta.scope}{meta.scope_note ? ` ${meta.scope_note}` : ""}</dd>
          <dt>In this deck</dt>
          <dd>
            {plural(people.length, "person", "people")}
            {counts.length > 0 && <> ({counts.map(([s, n]) => `${n} ${ENTRY_LABEL[s].toLowerCase()}`).join("; ")})</>}
          </dd>
          <dt>{demo ? "Data" : called ? "Status" : "Roster verified through"}</dt>
          <dd>
            {demo ? "Invented for practice; nothing here is verified because nothing here is real."
              : called ? `Unofficial: race calls checked ${meta.verified_through ? formatDate(meta.verified_through, "long") : "(date not recorded)"}; not yet certified.`
              : meta.verified_through ? formatDate(meta.verified_through, "long") : people.length ? "Date not recorded" : "Not yet: awaiting verified roster"}
          </dd>
          <dt>Congress convenes</dt>
          <dd>{formatDate(meta.convenes, "long")}</dd>
        </dl>

        {(meta.pending_seats.length > 0 || noPortrait.length > 0) && (
          <div className="not-yet">
            <h3>Not in the cards yet</h3>
            {meta.pending_seats.length > 0 && (
              <>
                <p className="small">Seats with no winner to show yet:</p>
                <ul className="small">{meta.pending_seats.map((s) => <li key={s.label}><strong>{s.label}</strong>{s.note ? ` — ${s.note}` : ""}</li>)}</ul>
              </>
            )}
            {noPortrait.length > 0 && (
              <>
                <p className="small">Elected, but no portrait we may reuse was found yet, so there is no card to practise with:</p>
                <ul className="small">
                  {noPortrait.map((h) => <li key={h.id}><strong>{h.person!.full_name}</strong> — {h.person!.seat}{h.person!.party ? `, ${h.person!.party}` : ""}</li>)}
                </ul>
              </>
            )}
          </div>
        )}

        {failed.length > 0 && (
          <div className="held-back">
            <h3>Held back</h3>
            <p className="small muted">These records failed a check, so they are not shown or quizzed. Names are not displayed until a record passes. Curators: run <code>npm run validate</code> for details.</p>
            <ul className="small">
              {failed.map((h, i) => <li key={`${h.id}-${i}`}><code>{h.id}</code>: {h.reasons.join("; ")}</li>)}
            </ul>
          </div>
        )}

        <h3>How cards are checked</h3>
        {demo ? (
          <p className="small">Every person in the synthetic demo is made up and labeled that way on each card. The portraits are drawings, not photos of anyone. Demo progress is saved separately from the real deck.</p>
        ) : called ? (
          <ul className="small">
            <li><strong>Who won:</strong> each card cites a news report of the race call (mostly AP-based reporting), as compiled on Wikipedia’s list of new members. A sample of entries was cross-checked against other outlets. These are <em>unofficial</em> until states certify.</li>
            <li><strong>First-time vs. returning:</strong> checked against the congress-legislators dataset, which lists everyone who has served. Former members are linked to their Biographical Directory entry.</li>
            <li><strong>Portraits:</strong> only Wikimedia Commons files whose license or permission allows reuse, credited on every card and on the credits page. A broken portrait shows “Portrait unavailable”, never someone else’s photo.</li>
            <li>When official results and member profiles are published, records move from <em>race called</em> to <em>verified</em>.</li>
          </ul>
        ) : (
          <ul className="small">
            <li>Only records marked <em>verified</em> are shown. Each one cites a source for the election result, the seat and the entry status, plus party and any extra line if shown, each with the date it was checked.</li>
            <li>Portraits are used only with a recorded credit and a reason we may reuse them. A missing or broken portrait shows “Portrait unavailable”, never someone else’s photo.</li>
          </ul>
        )}
        <h3>What this tool does not do</h3>
        <p className="small">No political opinions, rankings or issue positions. No AI features: cards, quiz questions and scoring are fixed rules over the roster file. No accounts or tracking.</p>
      </div>
    </details>
  );
}
