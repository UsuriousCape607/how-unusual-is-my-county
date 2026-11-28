# Faces of the New Congress

A face-first study page. It helps students recognize the people joining Congress after the 2026 midterms, and recall each person's
name, chamber, and state or district. Built for GBUS-4409 (AI Prototype 2) from the product design brief.

**Status (2026-11-28):** the app works end to end. The **real 120th Congress deck is empty and shows
“Awaiting verified roster”**: no verified roster or licensed portraits have been added yet (see
[What's not done](#whats-not-done)). A clearly labeled **synthetic demo deck** has twelve invented people with drawn
portraits, so you can study, quiz and user-test now.

| Study card (synthetic demo) | Quiz feedback | Phone |
| --- | --- | --- |
| ![Study card with the answer shown](docs/screenshots/study-answer.png) | ![Quiz after a wrong answer](docs/screenshots/quiz-feedback.png) | ![Study card on a phone](docs/screenshots/phone-study.png) |

## Run it

Needs Node.js 18 or newer.

```bash
cd faces-of-the-new-congress
npm install
npm run dev          # http://localhost:5180/  (synthetic demo: http://localhost:5180/#/demo)
```

Production build (a static site that works from any folder or host path):

```bash
npm run build        # → dist/
npm run preview      # http://localhost:4180/
```

Checks:

```bash
npm test             # unit tests: validation rules, quiz answer key, progress storage, filters, seat labels
npm run validate     # curator report on both roster files (see ROSTER_GUIDE.md)
npm run build && npm run test:e2e   # 77 browser checks of the brief's acceptance criteria; refreshes docs/screenshots
```

`test:e2e` uses Playwright with Chromium. If you don't have it: `npm i --no-save playwright && npx playwright install chromium`.

## What it does

- **Home:** title, scope line (`2026 midterms · 120th Congress · roster verified through <date>` or `awaiting
  verified roster`), a switch between the **120th Congress deck** and the **Synthetic demo**, counts (people in deck,
  studied this session, in Review again), filters **All / House / Senate / Review again** (state and party under
  *More filters*), **Study cards** and **Quick quiz**, name lookup, **Reset progress…** with confirmation, and
  *About this deck* (scope, entry statuses, data date, held-back records, how cards are checked).
- **Study cards:** portrait first with “Who is this?”. **Show answer** reveals the name, then chamber and seat, entry
  status, party (only if sourced) and an optional one-line fact, plus a quiet **Sources** disclosure. **I know this** /
  **Review again** toggles. Previous/Next and a card count. Keys: ←/→, Space/Enter to reveal, K, R.
- **Quick quiz:** portrait → name, up to 10 questions, four names per question. Order and positions are shuffled each
  session, and answers are checked by record ID. After each answer: **Correct** or **Not quite**, the right name and
  details, then **Next question** (no auto-advance). Results show “X of Y correct”, the missed cards, **Review missed
  cards** and **Try again**. Misses go into Review again. Keys: 1–4 choose, Enter continue.
- **Progress** is saved in this browser only (`localStorage`, one entry per deck); “studied this session” uses
  `sessionStorage`. No accounts, backend, analytics or third-party requests.
- **Trust:** every card shows its record status (“Verified record” / “Synthetic demo · not a real person”). Records
  that fail a check are held back and listed by ID only, so an unverified name is never shown. A broken portrait shows
  “Portrait unavailable”, and the quiz offers an unscored **Skip question**.
- **Accessibility:** semantic headings and buttons, focus moved to each new view, visible focus rings, alt text that
  names the person only once the answer is shown (never in the quiz), live announcements for quiz feedback, text
  and icons as well as colour for every state, reduced-motion support, AA contrast, main controls at least 44 px tall, and no
  horizontal scrolling at 375 px. On a 375 × 700 phone, the portrait and **Show answer** fit on the first screen.

There is no AI in the product. Cards, questions and scoring follow fixed rules over the roster file. Claude Code was
the build tool only.

## Where things live

```
public/data/roster.json        real deck (empty → “Awaiting verified roster”)
public/data/demo-roster.json   synthetic demo deck (invented people only)
public/portraits/congress-120/ put real portraits here (see ROSTER_GUIDE.md)
public/portraits/demo/         drawn demo portraits (scripts/make-demo-portraits.mjs)
src/lib/validate.ts            load-time checks shared by the page and `npm run validate`
src/lib/quiz.ts                quiz builder: answer key = record ID
src/lib/progress.ts            browser storage (wrapped so private mode can't break the page)
src/lib/states.ts              state names, 2020-apportionment House seat counts, seat labels
src/components/                Home, StudyView, QuizView, Portrait, Sources, AboutDeck …
scripts/validate-roster.ts     curator report
tests/e2e/smoke.mjs            browser checks + screenshots
```

To replace the roster you only edit JSON and add image files. See **[ROSTER_GUIDE.md](ROSTER_GUIDE.md)** for where
the verified roster goes, which sources count, and how to record portrait credits and permission.

## Choices made while building (worth a look)

- **Wrong-answer label:** the brief says “Correct” or “Try again”. The quiz shows **“Not quite”** because it reveals
  the answer and moves on, so “Try again” would suggest a retry that doesn't happen. “Try again” is still the end-of-quiz button.
- **Wrong options come from the whole deck**, not only the filtered set, so small filters like *Review again* still
  get four names. Below four people in the whole deck, every question lists all of them, with a “Practice fixture” note.
- **Quiz length:** up to 10 questions (a “quick” session between classes).
- **Marking a card** never jumps to the next card. If the answer is hidden, marking shows it so you can check yourself.
- **`chamber-switch`** (e.g. House → Senate) is its own entry status, left out by default as “continuing from the
  119th”. One setting in `roster.json` adds those people.
- **Synthetic demo** uses real state names and districts as placeholders, so filters and seat labels behave
  realistically. Every screen and card labels it as invented, and it has no party field.

## What's not done

1. **Verified roster: missing.** `public/data/roster.json` has no records. As of Nov 28, 2026, results are still
   being certified state by state, and the official 120th Congress member lists don't exist yet (the Congress convenes
   Jan 3, 2027). The brief also says the course owner must confirm the roster and final scope before real cards go in.
   Nothing was filled in from memory or news reports.
2. **Portrait permissions: missing.** No real portraits are in the repo. Each one needs a saved file, a credit and a
   recorded basis for reuse. Official 120th Congress portraits are likely to come after members are sworn in.
3. **`verified_through`** is unset. Set it when the first verified records go in.
4. **User testing has not been run.** Nothing in this repo is evidence of user testing. The brief's review plan (organic
   browse, two structured task sessions, one change with before/after evidence) still needs real participants.
5. **Hosting:** not deployed. `npm run build` makes a static `dist/` folder for any static host (GitHub Pages,
   Netlify, a course server). This repo's existing GitHub Pages workflow deploys a different app, so it was left
   unchanged.

Dev-only note: `npm audit` reports advisories in the Vitest test runner, the same pinned major version the parent repo
uses. Vitest is never shipped in the built site.
