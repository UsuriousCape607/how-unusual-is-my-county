import type { Person } from "../types";
import { formatDate } from "../lib/format";

/** Every card shows what kind of record it is, on the front too (it reveals nothing about who it is). */
export default function RecordChip({ person, withDate = false }: { person: Person; withDate?: boolean }) {
  if (person.record_status === "synthetic-demo") {
    return <span className="chip chip-demo">Synthetic demo · not a real person</span>;
  }
  return (
    <span className="chip chip-verified">
      {withDate && person.verified_on ? `Verified ${formatDate(person.verified_on)}` : "Verified record"}
    </span>
  );
}
