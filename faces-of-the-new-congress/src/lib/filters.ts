import type { CardStatus, Person } from "../types";
import { stateName } from "./states";
import { normalizeName } from "./validate";

export type ViewFilter = "all" | "House" | "Senate" | "review";
export interface Filters {
  view: ViewFilter;
  state: string;
  party: string;
  /** House members moving to the Senate are "continuing" members, so they are opt-in. */
  includeSwitch: boolean;
  /** Study only: leave out cards already marked “I know this”. */
  skipKnown: boolean;
  /** Quiz direction: show a face and pick the name (default), or show a name and pick the face. */
  quizDirection: QuizDirection;
}
export type QuizDirection = "face" | "name";
export const NO_FILTERS: Filters = { view: "all", state: "", party: "", includeSwitch: false, skipKnown: false, quizDirection: "face" };

/** The people the deck covers with the current scope choice (before chamber/state/party/review filters). */
export const inScope = (people: readonly Person[], f: Pick<Filters, "includeSwitch">): Person[] =>
  f.includeSwitch ? people.slice() : people.filter((p) => p.entry_status !== "chamber-switch");

export function applyFilters(people: readonly Person[], f: Filters, status: Record<string, CardStatus>): Person[] {
  return inScope(people, f).filter((p) =>
    (f.view === "all" || (f.view === "review" ? status[p.id] === "review" : p.chamber === f.view)) &&
    (!f.state || p.state === f.state) &&
    (!f.party || p.party === f.party));
}

export function filterLabel(f: Filters): string {
  const base = { all: "All", House: "House", Senate: "Senate", review: "Review again" }[f.view];
  return [base, f.state ? stateName(f.state) : "", f.party].filter(Boolean).join(" · ");
}

/** Name search for reference: every word of the query must start a word of the name (accents ignored). */
export function searchByName(people: readonly Person[], query: string, limit = 8): Person[] {
  const q = normalizeName(query).split(" ").filter(Boolean);
  if (!q.length) return [];
  return people
    .filter((p) => {
      const words = normalizeName(p.full_name).split(" ");
      return q.every((t) => words.some((w) => w.startsWith(t)));
    })
    .sort((a, b) => a.full_name.localeCompare(b.full_name))
    .slice(0, limit);
}
