"""Download a ~500px Wikimedia thumbnail for each accepted portrait and save a 480px-wide JPEG."""
import hashlib, io, json, re, sys, unicodedata, urllib.parse, urllib.error
sys.path.insert(0, "scripts/roster")
from wm import get
from PIL import Image

OUT = sys.argv[1]
rows = [r for r in json.load(open("data/roster-build/rows.json")) if r.get("name")]
pages = json.load(open("data/roster-build/file_pages.json"))
lic = json.load(open("data/roster-build/licenses.json"))

def slug(s): return re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()).strip("-")
def rec_id(r):
    seat = "sen" if r["chamber"] == "Senate" else ("al" if r["district"] == "AL" else f'{r["district"]:02d}')
    return f'{slug(r["name"])}-{r["state"].lower()}-{seat}'

# Tighter crops for photos cut from group shots, so one face fills the 3:4 frame. Fractions of the source image
# (left, top, right, bottom). Only for public-domain files; the record's use-rights line says it was cropped.
CROPS = {
    "sydney-gruters-fl-16": (0.268, 0.124, 0.714, 0.716),
    "jim-schwartzel-fl-19": (0.24, 0.07, 0.66, 0.53),
    "tom-sell-tx-19": (0.31, 0.17, 0.79, 0.74),
    "sean-mccann-mi-04": (0.08, 0.04, 0.86, 0.78),
}

result = {}
for r in rows:
    rid = rec_id(r)
    name = r["image"].replace("_", " ").strip()
    if not lic.get(name, {}).get("accept"):
        result[rid] = None; continue
    title = pages[name]["title"].replace(" ", "_")
    h = hashlib.md5(title.encode()).hexdigest()
    q = urllib.parse.quote(title)
    big = f"https://upload.wikimedia.org/wikipedia/commons/thumb/{h[0]}/{h[:2]}/{q}/960px-{q}"
    small = f"https://upload.wikimedia.org/wikipedia/commons/thumb/{h[0]}/{h[:2]}/{q}/330px-{q}"
    orig = f"https://upload.wikimedia.org/wikipedia/commons/{h[0]}/{h[:2]}/{q}"
    data, used = None, None
    for url in (big, small, orig):
        try:
            data = get(url, binary=True, base=5, tries=3); used = url; break
        except (urllib.error.HTTPError, RuntimeError) as e:
            print("  ", getattr(e, "code", e), url[:100], file=sys.stderr)
    if not data:
        result[rid] = None; print("FAILED", rid); continue
    im = Image.open(io.BytesIO(data))
    im.load()
    src_size = im.size
    if rid in CROPS:
        l, t, rr, b = CROPS[rid]
        im = im.crop((round(l * im.width), round(t * im.height), round(rr * im.width), round(b * im.height)))
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA"); bg = Image.new("RGB", im.size, (236, 230, 219)); bg.paste(im, mask=im.split()[-1]); im = bg
    else:
        im = im.convert("RGB")
    if im.width > 560:
        im = im.resize((560, round(im.height * 560 / im.width)), Image.LANCZOS)
    path = f"{OUT}/{rid}.jpg"
    im.save(path, "JPEG", quality=84, optimize=True, progressive=True)
    result[rid] = {"file": f"portraits/congress-120/{rid}.jpg", "downloaded_from": used, "source_size": src_size, "size": im.size, "cropped": rid in CROPS}
    print(rid, src_size, "->", im.size, flush=True)
json.dump(result, open("data/roster-build/portraits.json", "w"), indent=1)
print("done", sum(1 for v in result.values() if v), "saved;", sum(1 for v in result.values() if not v), "without portrait")
