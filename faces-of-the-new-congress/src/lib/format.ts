import type { EntryStatus } from "../types";

/** "2026-11-28" → "Nov 28, 2026" (read as a calendar date, so no time-zone shift). */
export function formatDate(iso: string, month: "short" | "long" = "short"): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { year: "numeric", month, day: "numeric", timeZone: "UTC" });
}

export const ENTRY_LABEL: Record<EntryStatus, string> = {
  "first-time": "First-time member of Congress",
  "returning-after-gap": "Former member returning after a gap",
  "chamber-switch": "Moving from the other chamber",
};

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
