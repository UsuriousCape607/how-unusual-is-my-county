import json, re, unicodedata, yaml, hashlib
rows = [r for r in json.load(open("data/roster-build/rows.json")) if r.get("name")]
L = yaml.load(open("data/roster-build/legislators-current.yaml"), Loader=yaml.CSafeLoader)
H = yaml.load(open("data/roster-build/legislators-historical.yaml"), Loader=yaml.CSafeLoader)
def norm(s): return re.sub(r"[^a-z ]", "", unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()).strip()
by_wiki = {}
for src, data in (("current", L), ("historical", H)):
    for p in data:
        w = p["id"].get("wikipedia")
        if w: by_wiki[w.replace("_", " ")] = (src, p)
by_name = {}
for src, data in (("current", L), ("historical", H)):
    for p in data:
        n = p["name"]
        for key in {norm(f'{n.get("first","")} {n["last"]}'), norm(f'{n.get("nickname","")} {n["last"]}'), norm(n.get("official_full",""))}:
            if key.strip(): by_name.setdefault(key, []).append((src, p))
latest_end_current = max(t["end"] for p in L for t in p["terms"])
print("current file: members", len(L), "latest term end", latest_end_current)
out = {}
for r in rows:
    hit = by_wiki.get(r["wiki_title"])
    how = "wikipedia-id" if hit else None
    cands = by_name.get(norm(r["name"]), [])
    if not hit and cands:
        hit, how = cands[0], "name"
    status, detail, bioguide = "first-time", "", None
    if hit:
        src, p = hit
        bioguide = p["id"]["bioguide"]
        terms = p["terms"]
        served = sorted({("House" if t["type"] == "rep" else "Senate", t["start"][:4], t["end"][:4]) for t in terms})
        detail = "; ".join(f"{c} {a}-{b}" for c, a, b in served)
        if src == "current":
            last = terms[-1]
            status = "chamber-switch" if ("House" if last["type"] == "rep" else "Senate") != r["chamber"] else "CONTINUING?"
        else:
            status = "returning-after-gap" if max(t["end"] for t in terms) <= "2025-01-03" else "CHECK"
    out[r["name"]] = {"status": status, "how": how, "bioguide": bioguide, "served": detail, "name_cands": len(cands)}
    flag = "" if status == "first-time" else f"  [{how}] {bioguide} {detail}"
    if status != "first-time" or cands:
        print(f'{r["chamber"][:1]} {r["state"]}-{r["district"]} {r["name"]}: {status}{flag}{"  (name match only)" if how=="name" else ""}')
json.dump(out, open("data/roster-build/entry_status.json", "w"), indent=1)
from collections import Counter
print(Counter(v["status"] for v in out.values()))
for f in ("data/roster-build/legislators-current.yaml", "data/roster-build/legislators-historical.yaml"):
    print(f, hashlib.sha256(open(f, "rb").read()).hexdigest())
