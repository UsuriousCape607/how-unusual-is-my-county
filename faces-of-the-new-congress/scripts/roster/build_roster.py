"""Assemble public/data/roster.json from the parsed list, entry-status matches, licenses and downloaded portraits.

Every record is "called": sourced to a race call reported by a news organization (as cited on the Wikipedia list),
not yet certified. Nothing here is typed in by hand except the deck-level text and the documented overrides below.
"""
import json, re, sys, unicodedata
from datetime import date

RESEARCH = sys.argv[1] if len(sys.argv) > 1 else "data/roster-build"
OUT = sys.argv[2] if len(sys.argv) > 2 else "public/data/roster.json"
CHECKED = sys.argv[3] if len(sys.argv) > 3 else date.today().isoformat()

LIST_TITLE = "List of new members of the 120th United States Congress"
LIST_REVID = 1388323074  # revision saved 2026-11-27 16:19 UTC; the snapshot in data/roster-build/new-members.wiki
LIST_URL = f"https://en.wikipedia.org/w/index.php?title={LIST_TITLE.replace(' ', '_')}&oldid={LIST_REVID}"
LEGISLATORS_URL = "https://github.com/unitedstates/congress-legislators"
PARTY = {"R": "Republican", "D": "Democratic", "DFL": "Democratic–Farmer–Labor", "I": "Independent"}

# Name-only matches against congress-legislators that are clearly a different, historical person.
ENTRY_OVERRIDES = {"William Lawrence": ("first-time", "Name matches an 1847–1849 representative, a different person.")}

named = {}

def cite(raw):
    """First citation in a row: (url, title, publisher, date); follows <ref name=x/> reuse."""
    body = raw
    if not re.search(r"url\s*=", raw):
        m = re.search(r'<ref name\s*=\s*"?([^">/]+?)"?\s*/>', raw)
        if m and m.group(1).strip() in named: body = named[m.group(1).strip()]
    url = re.search(r"url\s*=\s*(https?://[^\s|}]+)", body)
    title = re.search(r"\|\s*title\s*=\s*([^|}]+)", body)
    pub = re.search(r"\|\s*(?:website|work|newspaper|publisher)\s*=\s*([^|}]+)", body)
    dt = re.search(r"\|\s*date\s*=\s*([^|}]+)", body)
    clean = lambda s: re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", s).replace("''", "").strip() if s else None
    return (url.group(1) if url else None, clean(title.group(1)) if title else None, clean(pub.group(1)) if pub else None, clean(dt.group(1)) if dt else None)

def drop_templates(s, names):
    """Remove {{name|...}} templates including nested braces (a regex can't match nesting)."""
    out, i, low = [], 0, s.lower()
    while i < len(s):
        if s.startswith("{{", i) and any(low.startswith("{{" + n, i) for n in names):
            depth, j = 0, i
            while j < len(s):
                if s.startswith("{{", j): depth += 1; j += 2; continue
                if s.startswith("}}", j):
                    depth -= 1; j += 2
                    if depth == 0: break
                    continue
                j += 1
            i = j
            continue
        out.append(s[i]); i += 1
    return "".join(out)

def strip(s):
    s = re.sub(r"<ref[^>]*>.*?</ref>|<ref[^>]*/>", "", s, flags=re.S)
    s = drop_templates(s, ["efn"])
    s = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", s)
    s = re.sub(r"\{\{small\|(.*?)\}\}", r"\1", s)
    s = re.sub(r"<br\s*/?>", "; ", s)
    s = re.sub(r"\{\{[^}]*\}\}", "", s)
    s = re.sub(r"<!--.*?-->", "", s, flags=re.S)
    return re.sub(r"\s+", " ", s).strip(" ;|")

def background(r):
    lines = [ln for ln in r["raw"].split("\n")[1:] if ln.startswith("|") and not ln.startswith("|-")]
    idx = next((i for i, ln in enumerate(lines) if re.search(r"\|(Yes|No)\]\]", ln)), None)
    if idx is None or idx + 1 >= len(lines): return None
    parts = [p.strip() for p in strip(lines[idx + 1]).split(";") if p.strip()]
    parts = [p.replace("United States House of Representatives", "U.S. House").replace("U.S. House of Representatives", "U.S. House") for p in parts]
    out = ""
    for p in parts:
        nxt = f"{out}; {p}" if out else p
        if len("Background: " + nxt) > 160: break
        out = nxt
    return f"Background: {out}" if out else None

def seat_note(r):
    n = r.get("note")
    if not n: return None
    n = n.replace("Open seat; replacing", "Open seat, replacing")
    return n[:160]

def slug(s): return re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()).strip("-")
def rec_id(r):
    seat = "sen" if r["chamber"] == "Senate" else ("al" if r["district"] == "AL" else f'{r["district"]:02d}')
    return f'{slug(r["name"])}-{r["state"].lower()}-{seat}'

def main():
    global named
    rows = [r for r in json.load(open(f"{RESEARCH}/rows.json")) if r.get("name")]
    entry = json.load(open(f"{RESEARCH}/entry_status.json"))
    lic = json.load(open(f"{RESEARCH}/licenses.json"))
    pages = json.load(open(f"{RESEARCH}/file_pages.json"))
    portraits = json.load(open(f"{RESEARCH}/portraits.json"))
    positions = json.load(open(f"{RESEARCH}/portrait_positions.json")) if __import__("os").path.exists(f"{RESEARCH}/portrait_positions.json") else {}
    wiki = open(f"{RESEARCH}/new-members.wiki").read()

    for m in re.finditer(r'<ref name\s*=\s*"?([^">/]+?)"?\s*>(.*?)</ref>', wiki, re.S):
        named[m.group(1).strip()] = m.group(2)


    records, problems = [], []
    for r in rows:
        rid = rec_id(r)
        e = entry[r["name"]]
        status = e["status"]
        if r["name"] in ENTRY_OVERRIDES:
            status = ENTRY_OVERRIDES[r["name"]][0]
        if status not in ("first-time", "returning-after-gap", "chamber-switch"):
            problems.append(f"{rid}: entry status {status}"); continue
        url, title, pub, dt = cite(r["raw"])
        sources = []
        if url:
            label = " — ".join(x for x in [f"“{title}”" if title else None, pub, dt] if x)
            sources.append({"title": f"Race call: {label}", "url": url, "supports": ["election", "office"], "checked": CHECKED})
        sources.append({"title": f"Wikipedia, “{LIST_TITLE}” (revision {LIST_REVID}, Nov 27, 2026)", "url": LIST_URL,
                        "supports": ["election", "office", "party", "seat_note", "context_fact"], "checked": CHECKED})
        if status == "first-time":
            sources.append({"title": "congress-legislators dataset (unitedstates project): no earlier House or Senate service on record", "url": LEGISLATORS_URL,
                            "supports": ["entry_status"], "checked": CHECKED})
        else:
            sources.append({"title": f"Biographical Directory of the U.S. Congress ({e['bioguide']}): {e['served']}", "url": f"https://bioguide.congress.gov/search/bio/{e['bioguide']}",
                            "supports": ["entry_status"], "checked": CHECKED})
        img = r["image"].replace("_", " ").strip() if r.get("image") else None
        p = portraits.get(rid)
        L = lic.get(img) if img else None
        rec = {"id": rid, "full_name": r["name"], "chamber": r["chamber"], "state": r["state"], "district": r["district"],
               "party": PARTY.get(r["party_letter"], r["party_letter"]), "entry_status": status}
        if p and L and L["accept"]:
            rights = L["license"]["label"] + (f" ({L['license']['url']})" if L["license"]["url"] else "") + ("; cropped to the subject and resized for this site" if p.get("cropped") else "; resized for this site")
            if L["notes"]: rights += "; " + "; ".join(L["notes"])
            rec.update({"portrait_url": p["file"], "portrait_credit": f"{L['author']}, via Wikimedia Commons", "portrait_use_rights": rights})
            if rid in positions: rec["portrait_position"] = positions[rid]
            sources.append({"title": f"Wikimedia Commons: File:{pages[img]['title']}", "url": L["commons_url"], "supports": ["portrait"], "checked": CHECKED})
        else:
            why = (L or {}).get("reject_reason") or "download failed"
            rec.update({"portrait_url": None, "portrait_credit": None, "portrait_use_rights": None, "portrait_missing_reason": why})
        sn, bg = seat_note(r), background(r)
        if sn: rec["seat_note"] = sn
        if bg: rec["context_fact"] = bg
        rec.update({"sources": sources, "record_status": "called", "verified_on": CHECKED})
        records.append(rec)

    pending = []
    for r in json.load(open(f"{RESEARCH}/rows.json")):
        if r.get("name"): continue
        head = r["raw"].split("\n")[0]
        note = strip(re.search(r"\{\{small\|(.*?)\}\}", r["raw"]).group(1)) if "{{small|" in r["raw"] else ""
        m = re.search(r"\{\{ushr\|([A-Z]{2})\|(\d+)", head)
        if m:
            pending.append({"label": f"House: {m.group(1)}-{int(m.group(2))}", "note": f"No winner listed yet. {note}.".replace("..", ".")})
        else:
            st = re.search(r"senators from ([A-Za-z ]+)\|", head).group(1)
            pending.append({"label": f"Senate: {st}", "note": f"{note}; appointee not yet named.".replace("Appointed; ", "To be filled by appointment, ")})

    deck = {
        "schema_version": 1,
        "deck_id": "congress-120-entrants",
        "kind": "real",
        "title": "People joining the 120th Congress",
        "election": "2026 midterms",
        "congress": 120,
        "convenes": "2027-01-03",
        "scope": "People entering the 120th Congress after the November 3, 2026 elections, in either chamber: first-time members and former members returning after a gap. House members moving to the Senate are included only if you switch them on.",
        "scope_note": "Built from Wikipedia's list of new members (each race call cited to a news report), with prior service checked against the congress-legislators dataset. People seated during the 119th Congress through special elections are not on that list.",
        "basis_note": f"Unofficial roster. These are race calls reported by news organizations, checked on {date.fromisoformat(CHECKED).strftime('%B %-d, %Y')}. States are still certifying results, and official 120th Congress member lists come out after January 3, 2027.",
        "include_entry_statuses": ["first-time", "returning-after-gap", "chamber-switch"],
        "accept_record_statuses": ["verified", "called"],
        "verified_through": CHECKED,
        "pending_seats": pending,
        "records": records,
    }
    json.dump(deck, open(OUT, "w"), indent=1, ensure_ascii=False)
    open(OUT, "a").write("\n")
    from collections import Counter
    print(len(records), "records;", sum(1 for x in records if x["portrait_url"]), "with portraits;", Counter(x["entry_status"] for x in records))
    print("pending:", pending)
    for p in problems: print("PROBLEM", p)
    for x in records:
        if not x["portrait_url"]: print("no portrait:", x["id"], x.get("portrait_missing_reason"))
        if not x.get("context_fact"): print("no background:", x["id"])


if __name__ == "__main__":
    main()
