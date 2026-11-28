"""Step 1: download the pinned revision of Wikipedia's new-members list and the congress-legislators dataset."""
import hashlib, os, sys, urllib.request
sys.path.insert(0, "scripts/roster")
from wm import get, UA
from build_roster import LIST_REVID, LIST_TITLE

OUT = "data/roster-build"
os.makedirs(OUT, exist_ok=True)
text = get(f"https://en.wikipedia.org/w/index.php?title={LIST_TITLE.replace(' ', '_')}&oldid={LIST_REVID}&action=raw")
open(f"{OUT}/new-members.wiki", "w").write(text)
print(f"new-members.wiki: revision {LIST_REVID}, {len(text)} characters")
for name in ("legislators-current", "legislators-historical"):
    path = f"{OUT}/{name}.yaml"
    if not os.path.exists(path):
        req = urllib.request.Request(f"https://raw.githubusercontent.com/unitedstates/congress-legislators/main/{name}.yaml", headers={"User-Agent": UA})
        open(path, "wb").write(urllib.request.urlopen(req, timeout=120).read())
    print(f"{name}.yaml sha256 {hashlib.sha256(open(path, 'rb').read()).hexdigest()}")
