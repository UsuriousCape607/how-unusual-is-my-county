# Roster guide: adding verified people and portraits

This guide is for whoever curates the deck. The page reads two files and nothing else:

| File | What goes in it |
| --- | --- |
| `public/data/roster.json` | **The real deck.** People entering the 120th Congress. Today: an unofficial roster built from race calls by `scripts/roster/` (see its README). If it has no records, the page shows “Awaiting verified roster”. |
| `public/data/demo-roster.json` | **The synthetic demo.** Invented people only (`record_status: "synthetic-demo"`). Never put a real person here. |
| `public/portraits/congress-120/` | Portrait files for the real deck. |
| `public/portraits/demo/` | Drawn demo portraits, made by `npm run portraits:demo`. |

The two decks are kept apart on purpose. A synthetic record in `roster.json`, or a real one in `demo-roster.json`,
is held back and reported. Progress is also saved separately for each deck.

## 1. Who belongs in the real deck

The working scope comes from the product brief. It covers **people entering the 120th Congress after the November 3, 2026
elections, in either chamber.** People continuing directly from the 119th Congress are excluded by default.

Each record has an `entry_status`:

| `entry_status` | Meaning | In the default deck? |
| --- | --- | --- |
| `first-time` | Has never served in either chamber of Congress | Yes |
| `returning-after-gap` | Served in an earlier Congress, but not in the 119th | Yes |
| `chamber-switch` | Served in the 119th in the other chamber (e.g. a House member elected to the Senate) | No; add it to `include_entry_statuses` if the course wants these people |

Some edge cases need a decision recorded in `scope_note`. Example: someone sworn in during the 119th Congress after a
2026 special election is continuing, not entering. If the class wants a narrower set, such as one state, one chamber or
chosen races, include only those records and say so in `scope_note`. The page shows the scope and the note.

## 2. Sources and verification

A record reaches the deck only when its `record_status` is listed in the deck's `accept_record_statuses` and every claim
the card shows has a dated source:

| `record_status` | Meaning | Card label |
| --- | --- | --- |
| `verified` | Checked against official certification or official member profiles | “Verified record” |
| `called` | Race called by news organizations and sourced, not yet certified (accepted only if the deck lists `"called"`) | “Unofficial · race called” |
| `provisional` | Still being checked; never shown | — |

The current roster accepts `["verified", "called"]` and sets `basis_note`, which the home page shows as the “Unofficial
roster” notice. To go official-only, set `accept_record_statuses` to `["verified"]`. Each source lists what it `supports`:

| Claim | Needed when | Good sources |
| --- | --- | --- |
| `election` | always | The state's official certification of results (secretary of state or election board). An AP or news call is **not** certification. |
| `office` | always | Same certification, or the House Clerk's or Senate's official list for the 120th Congress once published. |
| `entry_status` | always | The Biographical Directory of the U.S. Congress (bioguide.congress.gov) for any earlier service. A first-time member has no earlier entry. |
| `party` | only if you fill in `party` | The official ballot or certification, or the official member profile. |
| `portrait` | always | The page the portrait file came from (see section 3). |
| `seat_note` | only if you fill in `seat_note` (e.g. “Defeated Dan Sullivan (R)”, max 160 characters) | The race-call report or a results page. |
| `context_fact` | only if you fill in `context_fact` (one short background line, max 160 characters) | A source you would cite in class. Leave it out if the source is weak. |

Today's official House and Senate member lists describe the **119th** Congress. Don't use them as the incoming
roster. Once the 120th Congress is sworn in (January 3, 2027), switch names, offices and portraits to official member
profiles and update the `checked` dates.

Set `verified_on` on each record and `verified_through` at the top of the file. The page header shows
“roster verified through <date>”, so update it every time you re-check.

## 3. Portraits and permission

A portrait being viewable online **does not** make it reusable. Each record needs:

- `portrait_url`: a file you saved in `public/portraits/congress-120/` (e.g. `portraits/congress-120/firstname-lastname-oh-07.jpg`).
  An `https://` URL also works, but then the page loads it from another site, and `npm run validate` warns about that.
- `portrait_credit`: who made it, e.g. “Official portrait, Office of the Clerk, U.S. House of Representatives”.
- `portrait_use_rights`: why you may use it, e.g. “U.S. government work, public domain” or “CC BY 4.0”. If it
  was used with permission, say so and when.

Notes:

- Official congressional photos are often U.S. government works in the public domain. Some members send in their own
  photos, which may be under copyright. Check the rights statement for each photo, and don't assume.
- On Wikimedia Commons, use the license on the specific file page, and credit the author it names.
- Campaign photos are usually copyrighted. Use one only with written permission, and record that in `portrait_use_rights`.
- Never retouch, stylize or AI-edit a face. The page crops to a 3:4 frame by itself (`object-fit: cover`). A
  head-and-shoulders photo on a plain background looks most consistent.
- If a portrait is missing, leave the person out until you have one: a record with no portrait is held back. If a file
  fails to load, the card shows “Portrait unavailable”, never another person's photo.

## 4. Record format

Copy this template into the `records` list in `roster.json`. Every angle-bracket value is a placeholder: replace them
all, or the checks will fail.

```json
{
  "id": "<lowercase-id-with-hyphens, e.g. firstname-lastname-oh-07>",
  "full_name": "<Name exactly as officially listed>",
  "chamber": "House",
  "state": "<two-letter USPS code>",
  "district": 7,
  "party": "<optional; only with a party source>",
  "entry_status": "first-time",
  "portrait_url": "portraits/congress-120/<file>.jpg",
  "portrait_credit": "<who made the photo>",
  "portrait_use_rights": "<license or permission>",
  "context_fact": "<optional one short sourced line>",
  "sources": [
    { "title": "<State> certified results, <date>", "url": "https://<official site>", "supports": ["election", "office"], "checked": "2026-12-01" },
    { "title": "Biographical Directory of the U.S. Congress", "url": "https://bioguide.congress.gov/…", "supports": ["entry_status"], "checked": "2026-12-01" },
    { "title": "<Portrait page>", "url": "https://…", "supports": ["portrait"], "checked": "2026-12-01" }
  ],
  "record_status": "verified",
  "verified_on": "2026-12-01"
}
```

Field rules (enforced by `src/lib/validate.ts`):

- `id`: unique; lowercase letters, digits and hyphens. Keep it stable, because saved progress is keyed to it.
- `full_name`: unique in the deck. If two people share a name, use the official middle initial or suffix.
- `chamber`: `"House"` or `"Senate"`.
- `district`: `null` for the Senate. In the House: a number from 1 to the state's seat count (2020 apportionment),
  or `"AL"` for one-seat states (AK, DE, ND, SD, VT, WY), DC and the territories (delegates / resident commissioner).
- `record_status`: `"provisional"` while you are still checking. Provisional records stay out of the deck, and the
  page shows only their ID. A record that passes everything except the portrait is named under *About this deck* (“not in
  the cards yet”) without a card.
- `portrait_position` (optional): where the 3:4 frame sits on the photo, e.g. `"50% 20%"`. It moves the crop and never edits the image.
- `pending_seats` (deck level): seats with no winner to show yet, e.g. `{ "label": "House: LA-5", "note": "No winner listed yet." }`.
- Dates are `YYYY-MM-DD` and can't be in the future.

## 5. Check before publishing

```bash
npm run validate            # report for both decks: what is in, what is held back and why
npm run validate -- --strict  # also fail if any record is held back (use before a release)
npm test                    # unit tests, including a check that both shipped files pass validation
```

The page runs the same checks when it loads. Anything that fails is left out, and **About this deck** lists the held-back IDs
with reasons. Names are never shown for records that haven't passed.
