import type { DeckKind } from "../types";

export type View = "home" | "study" | "quiz" | "browse" | "credits";
export interface Route { deck: DeckKind; view: View }
const VIEWS: View[] = ["study", "quiz", "browse", "credits"];

/**
 * Plain hash names (they survive being shared as links): "#congress", "#congress-study", "#demo", "#demo-quiz" …
 * Older "#/demo/quiz" links still work. Anything else (e.g. "#about") is the real deck's home.
 */
export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, "").split(/[/-]/).filter(Boolean);
  const deck: DeckKind = parts[0] === "demo" ? "demo" : "real";
  const v = parts[0] === "demo" || parts[0] === "congress" ? parts[1] : parts[0];
  return { deck, view: VIEWS.includes(v as View) ? (v as View) : "home" };
}

export const toHash = (r: Route) => `#${r.deck === "demo" ? "demo" : "congress"}${r.view === "home" ? "" : `-${r.view}`}`;
