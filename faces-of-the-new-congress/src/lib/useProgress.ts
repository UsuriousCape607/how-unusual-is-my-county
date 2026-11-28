import { useCallback, useEffect, useMemo, useState } from "react";
import type { CardStatus, LoadedDeck } from "../types";
import { clearProgress, loadStatus, loadStudied, saveStatus, saveStudied } from "./progress";

export interface Progress {
  status: Record<string, CardStatus>;
  studied: ReadonlySet<string>;
  setStatus: (id: string, s: CardStatus | null) => void;
  markStudied: (id: string) => void;
  addToReview: (ids: readonly string[]) => void;
  reset: () => void;
}

export function useProgress(deck: LoadedDeck | undefined): Progress {
  const deckId = deck?.meta.deck_id ?? "";
  const ids = useMemo(() => new Set(deck?.people.map((p) => p.id) ?? []), [deck]);
  const [status, setStatusMap] = useState<Record<string, CardStatus>>({});
  const [studied, setStudied] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    if (!deckId) return;
    setStatusMap(loadStatus(deckId, ids));
    setStudied(new Set(loadStudied(deckId, ids)));
  }, [deckId, ids]);

  const setStatus = useCallback((id: string, s: CardStatus | null) => {
    setStatusMap((prev) => {
      const next = { ...prev };
      if (s) next[id] = s;
      else delete next[id];
      saveStatus(deckId, next);
      return next;
    });
  }, [deckId]);

  const addToReview = useCallback((add: readonly string[]) => {
    setStatusMap((prev) => {
      const next = { ...prev };
      for (const id of add) next[id] = "review";
      saveStatus(deckId, next);
      return next;
    });
  }, [deckId]);

  const markStudied = useCallback((id: string) => {
    setStudied((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev).add(id);
      saveStudied(deckId, [...next]);
      return next;
    });
  }, [deckId]);

  const reset = useCallback(() => {
    clearProgress(deckId);
    setStatusMap({});
    setStudied(new Set());
  }, [deckId]);

  return { status, studied, setStatus, markStudied, addToReview, reset };
}
