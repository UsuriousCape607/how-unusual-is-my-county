# Roster pipeline

Builds `public/data/roster.json` and `public/portraits/congress-120/` from public sources. Run from the project root
with Python 3.11+ (`pip install pyyaml pillow`). Network access needed: `en.wikipedia.org`, `commons.wikimedia.org`,
`upload.wikimedia.org`, `raw.githubusercontent.com`. Every request is cached in `data/roster-build/cache/` (not committed)
and retried politely on HTTP 429, because Wikimedia rate-limits shared IPs hard. A full fresh run takes 15 to 40 minutes, mostly
portrait downloads; re-runs are instant from the cache.

```bash
python3 scripts/roster/fetch_list.py                 # 1. pinned Wikipedia revision + congress-legislators YAML
python3 scripts/roster/parse_list.py data/roster-build/new-members.wiki data/roster-build/rows.json   # 2. table rows
python3 scripts/roster/entry_status.py               # 3. first-time / returning / moving chambers
python3 scripts/roster/file_pages.py                 # 4. each portrait's Commons file page (license source)
python3 scripts/roster/classify_licenses.py          # 5. accept or reject each license; build the credit line
python3 scripts/roster/download_portraits.py public/portraits/congress-120   # 6. thumbnails → 560 px JPEGs
python3 scripts/roster/build_roster.py data/roster-build public/data/roster.json 2026-11-28   # 7. roster.json (last arg = check date)
npm run validate && npm test                         # 8. the page's own checks
```

To move to a newer revision of the list, change `LIST_REVID` in `build_roster.py`, re-run from step 1, and read the
diff of `data/roster-build/rows.json` before publishing. Re-run the spot checks in `data/roster-build/SPOT_CHECKS.md` for
anything new.

What each step decides, and where to look when something seems wrong:

| Step | Output | Rules |
| --- | --- | --- |
| parse | `rows.json` | One row per table row. Rows without a name (TBD) become `pending_seats`. |
| entry status | `entry_status.json` | Match by Wikipedia article in congress-legislators. Current member in the other chamber means `chamber-switch`; historical only means `returning-after-gap`; none means `first-time`. Name-only matches are printed for review; overrides live in `ENTRY_OVERRIDES`. |
| licenses | `licenses.json` | Accept PD-*, CC0, CC BY, CC BY-SA, and the Iowa General Assembly VRT permission. Reject *permission pending*, non-free, or no license. Note *license review pending*. |
| portraits | `portraits.json`, JPEGs | Wikimedia's 960 px (else 330 px) thumbnail, resized to 560 px wide. The file name is the record ID. |
| build | `roster.json` | `record_status: "called"`, sources for election/office/party/notes (race-call report + pinned Wikipedia revision), entry status (dataset/Biographical Directory) and portrait (Commons file page). |
