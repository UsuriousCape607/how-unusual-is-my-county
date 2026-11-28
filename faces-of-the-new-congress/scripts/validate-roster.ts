// Curator report for the roster files: `npm run validate` (add `-- --strict` to fail on any held-back record).
// Uses the same rules as the page (src/lib/validate.ts) and also checks that local portrait files exist.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { DeckKind } from "../src/types";
import { DeckError, todayIso, validateDeck } from "../src/lib/validate";
import { seatLabel } from "../src/lib/states";

const ROOT = resolve(import.meta.dirname ?? new URL(".", import.meta.url).pathname, "..");
const FILES: [string, DeckKind][] = [["public/data/roster.json", "real"], ["public/data/demo-roster.json", "demo"]];
const strict = process.argv.includes("--strict");
const today = todayIso();
let failed = false;

for (const [file, kind] of FILES) {
  console.log(`\n${file}  (${kind === "real" ? "real study deck" : "synthetic demo deck"})`);
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(resolve(ROOT, file), "utf8"));
  } catch (e) {
    console.log(`  ✗ cannot read: ${(e as Error).message}`);
    failed = true;
    continue;
  }
  try {
    const deck = validateDeck(raw, kind, today);
    const total = deck.people.length + deck.heldBack.length;
    console.log(`  deck_id ${deck.meta.deck_id} · verified_through ${deck.meta.verified_through ?? "not set"} · entry statuses: ${deck.meta.include_entry_statuses.join(", ")}`);
    console.log(`  ${total} record(s): ${deck.people.length} in the deck, ${deck.heldBack.length} held back`);
    for (const w of deck.warnings) console.log(`  ! ${w}`);

    const missingFiles = deck.people.filter((p) => !/^https:\/\//i.test(p.portrait_url) && !existsSync(resolve(ROOT, "public", p.portrait_url)));
    const remote = deck.people.filter((p) => /^https:\/\//i.test(p.portrait_url));
    for (const p of missingFiles) console.log(`  ✗ ${p.id}: portrait file public/${p.portrait_url} not found (the page will show "Portrait unavailable")`);
    if (remote.length) console.log(`  ! ${remote.length} portrait(s) load from another site at runtime; prefer a local copy in public/portraits/: ${remote.map((p) => p.id).join(", ")}`);
    if (deck.people.length && !missingFiles.length) console.log(`  ✓ all ${deck.people.length - remote.length} local portrait files found`);

    for (const h of deck.heldBack) {
      console.log(`  – held back ${h.id}:`);
      for (const r of h.reasons) console.log(`      · ${r}`);
    }
    if (kind === "real" && deck.people.length) {
      console.log("  In the deck:");
      for (const p of deck.people) console.log(`    ${p.id.padEnd(34)} ${p.full_name} — ${seatLabel(p)} (verified ${p.verified_on})`);
    }
    if (kind === "real" && total === 0) console.log("  (empty: the page shows “Awaiting verified roster”)");
    if (missingFiles.length || (strict && deck.heldBack.length)) failed = true;
  } catch (e) {
    if (!(e instanceof DeckError)) throw e;
    console.log(`  ✗ ${e.message}`);
    failed = true;
  }
}

console.log(failed ? "\nRoster check FAILED." : "\nRoster check passed.");
process.exit(failed ? 1 : 0);
