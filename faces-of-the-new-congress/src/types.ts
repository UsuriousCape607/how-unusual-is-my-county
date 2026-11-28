// Shapes of the roster files in public/data/ and of what the app uses after validation (src/lib/validate.ts).
// Field names follow the product brief's content model so a curator can read the JSON against it.

export type Chamber = "House" | "Senate";

/** How the person enters the 120th Congress. Kept separate so groups are never silently merged. */
export type EntryStatus =
  | "first-time" // has never served in Congress
  | "returning-after-gap" // served in an earlier Congress, but not in the 119th
  | "chamber-switch"; // served in the 119th in the other chamber (excluded from the default deck)

/**
 * "verified": checked against official certification / member profiles.
 * "called": the race was called by news organizations and the record is sourced, but results are not yet certified.
 * A real deck accepts the statuses listed in its `accept_record_statuses`; "synthetic-demo" only ever reaches the demo deck.
 */
export type RecordStatus = "verified" | "called" | "provisional" | "synthetic-demo";

/** What a source is cited for. A verified record needs a source for every claim it shows. */
export type SourceClaim = "election" | "office" | "entry_status" | "party" | "portrait" | "context_fact" | "seat_note";

export interface Source {
  title: string;
  url: string | null; // null only for synthetic-demo records
  supports: SourceClaim[];
  checked: string | null; // YYYY-MM-DD the curator last checked it
}

/** "AL" = at-large seat (one-seat state) or a delegate/resident commissioner seat. null for the Senate. */
export type District = number | "AL" | null;

export interface Person {
  id: string;
  full_name: string;
  chamber: Chamber;
  state: string; // USPS code, e.g. "OH"
  district: District;
  party?: string;
  entry_status: EntryStatus;
  portrait_url: string;
  portrait_credit: string;
  portrait_use_rights: string;
  /** CSS object-position for the 3:4 crop, e.g. "50% 20%" (moves the frame; never alters the image). */
  portrait_position?: string;
  /** One short sourced line about the seat, e.g. "Defeated Dan Sullivan (R)". */
  seat_note?: string;
  /** One short sourced line of background, e.g. "Previously: Lieutenant Governor of Illinois". */
  context_fact?: string;
  sources: Source[];
  record_status: RecordStatus;
  verified_on?: string;
}

export type DeckKind = "real" | "demo";

/** Deck-level metadata from the top of a roster file. */
export interface DeckMeta {
  schema_version: number;
  deck_id: string;
  kind: DeckKind;
  title: string;
  election: string;
  congress: number;
  convenes: string;
  scope: string;
  scope_note?: string;
  include_entry_statuses: EntryStatus[];
  /** Which record statuses may appear in this deck (real decks: "verified" and optionally "called"). */
  accept_record_statuses: RecordStatus[];
  verified_through: string | null;
  /** Shown prominently when the deck includes unofficial ("called") records. */
  basis_note?: string;
  /** Seats with no winner to show yet (runoffs, appointments). */
  pending_seats: PendingSeat[];
}

export interface PendingSeat { label: string; note: string }

/**
 * A record kept out of the deck, with the reasons. Normally only the ID is shown, never an unverified name.
 * `person` is set only when the record passed every identity and sourcing check and lacks just a usable portrait,
 * so the page can still name them ("not in the cards yet").
 */
export interface HeldBack {
  id: string;
  reasons: string[];
  person?: { full_name: string; seat: string; party?: string; chamber: Chamber };
}

export interface LoadedDeck {
  meta: DeckMeta;
  people: Person[];
  heldBack: HeldBack[];
  warnings: string[];
}

export type CardStatus = "known" | "review";
