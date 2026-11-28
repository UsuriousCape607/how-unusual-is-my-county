import type { DeckKind } from "../types";

export type View = "home" | "study" | "quiz";
export interface Route { deck: DeckKind; view: View }

/** "#/congress", "#/congress/study", "#/demo", "#/demo/quiz". Anything else is the real deck's home. */
export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  const deck: DeckKind = parts[0] === "demo" ? "demo" : "real";
  const v = parts[0] === "demo" || parts[0] === "congress" ? parts[1] : parts[0];
  return { deck, view: v === "study" || v === "quiz" ? v : "home" };
}

export const toHash = (r: Route) => `#/${r.deck === "demo" ? "demo" : "congress"}${r.view === "home" ? "" : `/${r.view}`}`;
