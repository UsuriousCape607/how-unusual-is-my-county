/** Fisher–Yates shuffle into a new array. `rng` returns [0, 1); injectable so tests can be repeatable. */
export function shuffle<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Small seeded generator (mulberry32) for tests and reproducible fixtures. */
export function seededRng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** Study order: "Review again" cards first, then unseen, then known; shuffled within each group. */
export function studyOrder(ids: readonly string[], status: Record<string, "known" | "review">, rng: () => number = Math.random): string[] {
  const rank = (id: string) => (status[id] === "review" ? 0 : status[id] === "known" ? 2 : 1);
  return [0, 1, 2].flatMap((r) => shuffle(ids.filter((id) => rank(id) === r), rng));
}
