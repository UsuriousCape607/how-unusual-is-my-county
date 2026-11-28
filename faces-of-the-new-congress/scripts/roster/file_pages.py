"""Fetch raw wikitext of each portrait's file page (Commons, else English Wikipedia), following redirects."""
import json, re, sys, urllib.parse, urllib.error
sys.path.insert(0, "scripts/roster")
from wm import get
rows = [r for r in json.load(open("data/roster-build/rows.json")) if r.get("name") and r.get("image")]
out = json.load(open("data/roster-build/file_pages.json")) if __import__("os").path.exists("data/roster-build/file_pages.json") else {}
for n, r in enumerate(rows):
    name = r["image"].replace("_", " ").strip()
    if name in out: continue
    title = name
    rec = None
    for hop in range(3):
        for site in ("commons.wikimedia.org", "en.wikipedia.org"):
            url = f"https://{site}/w/index.php?title={urllib.parse.quote('File:' + title.replace(' ', '_'))}&action=raw"
            try:
                text = get(url, base=10)
            except urllib.error.HTTPError as e:
                if e.code == 404: continue
                raise
            rec = {"site": site, "title": title, "text": text}
            break
        m = rec and re.match(r"\s*#REDIRECT\s*\[\[(?:File|Image):([^\]|]+)", rec["text"], re.I)
        if m:
            title = m.group(1).strip(); rec = None; continue
        break
    out[name] = rec
    print(n, name, rec["site"] if rec else "NOT FOUND", flush=True)
    json.dump(out, open("data/roster-build/file_pages.json", "w"), indent=1)
print("done", len(out), sum(1 for v in out.values() if not v), "not found")
