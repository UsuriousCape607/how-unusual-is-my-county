// Study/review status, saved only in this browser. One entry per deck, so synthetic-demo progress never mixes
// with the real deck. "Studied this session" lives in sessionStorage: it survives a refresh, not a new tab.
// Every storage call is wrapped: private windows and blocked site data must not break the page.

import type { CardStatus } from "../types";

const PREFIX = "faces-new-congress:v1";
export const progressKey = (deckId: string) => `${PREFIX}:progress:${deckId}`;
export const studiedKey = (deckId: string) => `${PREFIX}:studied:${deckId}`;

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function store(kind: "local" | "session"): StorageLike | null {
  try {
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

function readJson(s: StorageLike | null, key: string): unknown {
  if (!s) return null;
  try {
    const v = s.getItem(key);
    return v ? JSON.parse(v) : null;
  } catch {
    return null;
  }
}

function writeJson(s: StorageLike | null, key: string, value: unknown): void {
  try {
    s?.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: progress just won't persist */
  }
}

/** Status per record ID; entries for IDs no longer in the deck (roster updated) are dropped. */
export function loadStatus(deckId: string, validIds: ReadonlySet<string>, s: StorageLike | null = store("local")): Record<string, CardStatus> {
  const raw = readJson(s, progressKey(deckId));
  const out: Record<string, CardStatus> = {};
  const status = raw && typeof raw === "object" ? (raw as { status?: unknown }).status : null;
  if (status && typeof status === "object") {
    for (const [id, v] of Object.entries(status as Record<string, unknown>)) {
      if (validIds.has(id) && (v === "known" || v === "review")) out[id] = v;
    }
  }
  return out;
}

export function saveStatus(deckId: string, status: Record<string, CardStatus>, s: StorageLike | null = store("local")): void {
  writeJson(s, progressKey(deckId), { status, saved: new Date().toISOString() });
}

export function loadStudied(deckId: string, validIds: ReadonlySet<string>, s: StorageLike | null = store("session")): string[] {
  const raw = readJson(s, studiedKey(deckId));
  return Array.isArray(raw) ? raw.filter((id): id is string => typeof id === "string" && validIds.has(id)) : [];
}

export function saveStudied(deckId: string, ids: readonly string[], s: StorageLike | null = store("session")): void {
  writeJson(s, studiedKey(deckId), ids);
}

export function clearProgress(deckId: string, local: StorageLike | null = store("local"), session: StorageLike | null = store("session")): void {
  try { local?.removeItem(progressKey(deckId)); } catch { /* ignore */ }
  try { session?.removeItem(studiedKey(deckId)); } catch { /* ignore */ }
}
