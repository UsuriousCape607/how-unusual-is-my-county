// Shapes of the roster files in public/data/ and of what the app uses after validation (src/lib/validate.ts).
// Field names follow the product brief's content model so a curator can read the JSON against it.

export type Chamber = "House" | "Senate";

/** How the person enters the 120th Congress. Kept separate so groups are never silently merged. */
export type EntryStatus =
  | "first-time" // has never served in Congress
  | "returning-after-gap" // served in an earlier Congress, but not in the 119th
  | "chamber-switch"; // served in the 119th in the other chamber (excluded from the default deck)

/** Only "verified" records reach the real study deck; "synthetic-demo" records only the demo deck. */
export type RecordStatus = "verified" | "provisional" | "synthetic-demo";

/** What a source is cited for. A verified record needs a source for every claim it shows. */
export type SourceClaim = "election" | "office" | "entry_status" | "party" | "portrait" | "context_fact";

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
  verified_through: string | null;
}

/** A record kept out of the deck, with the reasons. Only the ID is shown on the page, never an unverified name. */
export interface HeldBack {
  id: string;
  reasons: string[];
}

export interface LoadedDeck {
  meta: DeckMeta;
  people: Person[];
  heldBack: HeldBack[];
  warnings: string[];
}

export type CardStatus = "known" | "review";
