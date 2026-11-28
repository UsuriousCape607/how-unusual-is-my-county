import type { Person, SourceClaim } from "../types";
import { formatDate } from "../lib/format";

const CLAIM: Record<SourceClaim, string> = {
  election: "election result",
  office: "chamber and seat",
  entry_status: "entry status",
  party: "party",
  portrait: "portrait",
  context_fact: "background line",
  seat_note: "seat note",
};

/** Quiet disclosure on the answer side: what each source supports, when it was checked, and the portrait's rights. */
export default function Sources({ person }: { person: Person }) {
  const demo = person.record_status === "synthetic-demo";
  return (
    <details className="sources">
      <summary>Sources</summary>
      <div className="sources-body">
        {demo ? (
          <p>Synthetic record invented for this demo. It describes no real person and has no real-world source.</p>
        ) : (
          <>
            {person.verified_on && <p>Record verified {formatDate(person.verified_on, "long")}.</p>}
            <ul>
              {person.sources.map((s, i) => (
                <li key={i}>
                  {s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a> : s.title}
                  <span className="muted"> — supports {s.supports.map((c) => CLAIM[c]).join(", ")}
                    {s.checked ? `; checked ${formatDate(s.checked)}` : ""}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="portrait-rights"><strong>Portrait:</strong> {person.portrait_credit}. <span className="muted">Use: {person.portrait_use_rights}.</span></p>
      </div>
    </details>
  );
}
