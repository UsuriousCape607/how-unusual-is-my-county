import type { Person } from "../types";
import { formatDate } from "../lib/format";

/** Every card shows what kind of record it is, on the front too (it reveals nothing about who it is). */
export default function RecordChip({ person, withDate = false }: { person: Person; withDate?: boolean }) {
  if (person.record_status === "synthetic-demo") {
    return <span className="chip chip-demo">Synthetic demo · not a real person</span>;
  }
  const date = withDate && person.verified_on ? formatDate(person.verified_on) : null;
  if (person.record_status === "called") {
    return (
      <span className="chip chip-called" title="Race called by news organizations; results not yet certified">
        {date ? `Race called · unofficial · checked ${date}` : "Unofficial · race called"}
      </span>
    );
  }
  return <span className="chip chip-verified">{date ? `Verified ${date}` : "Verified record"}</span>;
}
