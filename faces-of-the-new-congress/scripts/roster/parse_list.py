"""Parse 'List of new members of the 120th United States Congress' wikitext into rows (JSON)."""
import json, re, sys

STATE_NAMES = {"Alabama":"AL","Alaska":"AK","Arizona":"AZ","Arkansas":"AR","California":"CA","Colorado":"CO","Connecticut":"CT","Delaware":"DE","Florida":"FL","Georgia":"GA","Hawaii":"HI","Idaho":"ID","Illinois":"IL","Indiana":"IN","Iowa":"IA","Kansas":"KS","Kentucky":"KY","Louisiana":"LA","Maine":"ME","Maryland":"MD","Massachusetts":"MA","Michigan":"MI","Minnesota":"MN","Mississippi":"MS","Missouri":"MO","Montana":"MT","Nebraska":"NE","Nevada":"NV","New Hampshire":"NH","New Jersey":"NJ","New Mexico":"NM","New York":"NY","North Carolina":"NC","North Dakota":"ND","Ohio":"OH","Oklahoma":"OK","Oregon":"OR","Pennsylvania":"PA","Rhode Island":"RI","South Carolina":"SC","South Dakota":"SD","Tennessee":"TN","Texas":"TX","Utah":"UT","Vermont":"VT","Virginia":"VA","Washington":"WA","West Virginia":"WV","Wisconsin":"WI","Wyoming":"WY"}

text = open(sys.argv[1]).read()
lines = text.split("\n")

def tables():
    out, cur, section = [], None, None
    for ln in lines:
        if ln.startswith("== Senate"): section = "Senate"
        elif ln.startswith("== House"): section = "House"
        if ln.startswith("{|"): cur = []
        elif ln.startswith("|}") and cur is not None: out.append((section, cur)); cur = None
        elif cur is not None: cur.append(ln)
    return out

def strip_links(s):
    s = re.sub(r"<ref[^>]*>.*?</ref>", "", s, flags=re.S)
    s = re.sub(r"\{\{efn\|.*?\}\}", "", s)
    s = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", s)
    s = re.sub(r"\{\{small\|(.*?)\}\}", r"\1", s)
    s = re.sub(r"<br\s*/?>", "; ", s)
    s = re.sub(r"\{\{[^}]*\}\}", "", s)
    return re.sub(r"\s+", " ", s).strip(" ;|")

rows = []
for section, tl in tables():
    body = "\n".join(tl)
    for chunk in body.split("\n|-")[1:]:
        raw = chunk.strip("\n")
        if not raw.strip():
            continue
        r = {"chamber": section, "raw": raw}
        head = raw.split("\n")[0]
        m = re.search(r"\{\{ushr\|([A-Z]{2})\|([A-Z0-9]+)", head)
        if m:
            r["state"], d = m.group(1), m.group(2)
            r["district"] = "AL" if d == "AL" else int(d)
        else:
            m = re.search(r"\[\[([A-Za-z ]+)'s (\d+)(?:st|nd|rd|th) congressional district", head)
            if m:
                r["state"], r["district"] = STATE_NAMES[m.group(1)], int(m.group(2))
            m2 = re.search(r"senators from ([A-Za-z ]+)\|", head)
            if m2:
                r["state"], r["district"] = STATE_NAMES[m2.group(1).strip()], None
        m = re.search(r"\[\[(?:File|Image):([^|\]]+)", raw)
        r["image"] = m.group(1).strip() if m else None
        m = re.search(r"\{\{sortname\|([^}]*)\}\}\s*\(([A-Z]+)\)", raw)
        if m:
            parts = [p.strip() for p in m.group(1).split("|")]
            named = {p.split("=",1)[0]: p.split("=",1)[1] for p in parts if "=" in p}
            pos = [p for p in parts if "=" not in p]
            first, last = pos[0], pos[1]
            r["name"] = f"{first} {last}"
            link = pos[2] if len(pos) > 2 and pos[2] else (f"{first} {last} ({named['dab']})" if "dab" in named else f"{first} {last}")
            r["wiki_title"] = link
            r["party_letter"] = m.group(2)
        cells = [c for c in re.split(r"\n\s*\|", "\n" + "\n".join(raw.split("\n")[1:]))]
        r["cells"] = [c.strip() for c in cells if c.strip()]
        refs = re.findall(r"url\s*=\s*(https?://[^\s|}]+)", raw)
        r["ref_urls"] = refs
        titles = re.findall(r"title\s*=\s*([^|}]+)", raw)
        r["ref_titles"] = [t.strip() for t in titles]
        dates = re.findall(r"\|\s*date\s*=\s*([^|}]+)", raw)
        r["ref_dates"] = [d.strip() for d in dates]
        pubs = re.findall(r"\|\s*(?:website|work|newspaper|publisher)\s*=\s*([^|}]+)", raw)
        r["ref_pubs"] = [strip_links(p) for p in pubs]
        r["switched"] = "Yes" if re.search(r"\|Yes\]\]", raw) else ("No" if re.search(r"\|No\]\]", raw) else None)
        sm = re.search(r"\{\{small\|(.*?)\}\}", raw)
        r["note"] = strip_links(sm.group(1)) if sm else None
        r["efn"] = re.findall(r"\{\{efn\|(.*?)\}\}", raw)
        rows.append(r)

json.dump(rows, open(sys.argv[2], "w"), indent=1)
print(len(rows), "rows;", sum(r["chamber"] == "Senate" for r in rows), "Senate;", sum(r["chamber"] == "House" for r in rows), "House")
bad = [r for r in rows if not r.get("name") or not r.get("state")]
print("unparsed:", len(bad))
for b in bad: print("  ", b["raw"][:200].replace("\n", " ⏎ "))
