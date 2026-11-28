import { forwardRef } from "react";
import type { Person } from "../types";
import { ENTRY_LABEL } from "../lib/format";
import { seatLabel } from "../lib/states";

/** The answer side, in the brief's order: name, then chamber and seat, then entry status, party and one context line. */
const PersonFacts = forwardRef<HTMLHeadingElement, { person: Person; headingLevel?: 2 | 3 }>(function PersonFacts({ person, headingLevel = 2 }, ref) {
  const H = headingLevel === 2 ? "h2" : "h3";
  return (
    <div className="facts">
      <H className="person-name" ref={ref} tabIndex={-1}>{person.full_name}</H>
      <p className="seat">{seatLabel(person)}</p>
      <ul className="fact-list">
        <li>{ENTRY_LABEL[person.entry_status]}</li>
        {person.party && <li>Party: {person.party}</li>}
      </ul>
      {person.context_fact && <p className="context-fact">{person.context_fact}</p>}
    </div>
  );
});

export default PersonFacts;
