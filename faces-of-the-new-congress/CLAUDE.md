# Faces of the New Congress — agent notes

Separate project from the county app in the repo root (own package.json, build and tests). Product brief: a face-first
study page for people entering the 120th Congress after the 2026 midterms (GBUS-4409 AI Prototype 2).

## Stack
React 18 + TypeScript + Vite + Vitest (same versions as the parent repo), plain CSS (`src/styles.css` tokens), Inter and
Source Serif 4 bundled via @fontsource (no external requests). Hash routes: `#/congress[/study|/quiz]`, `#/demo[/study|/quiz]`.

## Settled decisions (do not reopen without the owner)
- No AI in the product. Deterministic cards, quiz and scoring. Do not write model identifiers into repo files.
- Never add real people from memory or unofficial sources. `public/data/roster.json` stays empty until the owner supplies
  verified records (certification sources, dated) and portraits with recorded credit and use rights. See ROSTER_GUIDE.md.
- Real and synthetic data never mix: `roster.json` (kind "real", only `record_status: "verified"` shown) vs
  `demo-roster.json` (kind "demo", only `synthetic-demo`). Progress is stored per `deck_id`.
- Held-back records show only their ID, never a name. Missing portrait → “Portrait unavailable”, never a substitute.
- Quiz answer key = record ID. Wrong options are drawn from the whole deck; four choices when ≥ 4 people.
- Wrong-answer feedback says “Not quite” (not “Try again”) because the answer is revealed; documented in README.
- Scope default: `first-time` + `returning-after-gap`; `chamber-switch` excluded unless `include_entry_statuses` adds it.
- Demo portraits are drawn SVGs from `scripts/make-demo-portraits.mjs` (no photos, no generated faces of real people).

## Checks
`npm test` (unit), `npm run validate` (curator report), `npm run build && npm run test:e2e` (77 browser checks,
refreshes `docs/screenshots/`).
