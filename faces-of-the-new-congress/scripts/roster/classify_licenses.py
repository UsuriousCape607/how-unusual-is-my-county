"""Decide, per portrait file page, whether its license lets this project reuse it, and build credit text."""
import json, re, sys

def clean(s):
    s = re.sub(r"<!--.*?-->", "", s, flags=re.S)
    s = re.sub(r"</?bdi>", "", s)
    s = re.sub(r"\{\{\s*[Cc]onj-and\s*\}\}", " and ", s)
    s = re.sub(r"\{\{\s*(?:w|W)\|([^}|]+)(?:\|[^}]*)?\}\}", r"\1", s)
    s = re.sub(r"\{\{\s*(?:[Uu]|[Uu]ser)\|([^}|]+)\}\}", r"\1", s)
    s = re.sub(r"\{\{\s*[Cc]reator:([^}|]+)\}\}", r"\1", s)
    s = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", s)
    s = re.sub(r"\[https?://\S+\s+([^\]]+)\]", r"\1", s)
    s = re.sub(r"\[(https?://\S+)\]", r"\1", s)
    s = re.sub(r"\{\{[^{}]*\}\}", "", s)
    s = re.sub(r"'{2,}", "", s)
    s = re.sub(r"<[^>]+>", "", s)
    return re.sub(r"\s+", " ", s).strip(" .;,")

def field(text, name):
    m = re.search(r"^\s*\|\s*" + name + r"\s*=\s*(.*)$", text, re.I | re.M)
    return clean(m.group(1)) if m else ""

PD = [
    (r"pd-usgov-congress|pd-uscongress", "Public domain: work of the U.S. Congress"),
    (r"pd-usgov-military", "Public domain: work of the U.S. military"),
    (r"pd-usgov", "Public domain: work of the U.S. federal government"),
    (r"pd-cagov", "Public domain: California government record (Commons PD-CAGov)"),
    (r"pd-gahor|pd-gagov", "Public domain: Georgia government work (Commons PD-GAGov)"),
    (r"pd-ok-lsbpd", "Public domain: Oklahoma Legislative Service Bureau photo (Commons PD-OK-LSBPD)"),
    (r"pd-dcgov", "Public domain: District of Columbia government work (Commons PD-DCGov)"),
    (r"pd-author-flickrpdm|pd-because\|.*public domain mark", "Public domain: released by the author under the Public Domain Mark"),
    (r"pd-author|pd-self|pd-because", "Public domain: released by the author"),
]

def classify(text):
    lic_sec = text.split("license-header", 1)[-1] if "license-header" in text else text
    low = lic_sec.lower()
    notes = []
    if "permission pending" in low or "no permission since" in low or "no license since" in low:
        return None, "permission pending on Commons", notes
    if re.search(r"non-free|fair use", low):
        return None, "non-free file", notes
    if re.search(r"license ?review|youtubereview|flickrreview\}\}", low):
        notes.append("Commons license review pending")
    cands = []
    for m in re.finditer(r"cc-zero|cc0", low):
        cands.append((0, "CC0 1.0 (public domain dedication)", "https://creativecommons.org/publicdomain/zero/1.0/"))
    for pat, label in PD:
        if re.search(r"\{\{\s*(?:" + pat + r")", low):
            cands.append((0, label, None)); break
    if not cands:
        m = re.search(r"\{\{\s*(pd-[a-z0-9-]+)", low)
        if m: cands.append((0, f"Public domain per Commons template {{{{{m.group(1).upper()}}}}}", None))
    if "iowa general assembly official portrait permission" in low:
        cands.append((1, "Free use permitted by the Iowa General Assembly (Commons VRT permission 2010030210041811)", None))
    for m in re.finditer(r"cc[- ]by[- ](sa[- ])?(\d\.\d)", low):
        sa, ver = m.group(1), m.group(2)
        if sa: cands.append((3, f"CC BY-SA {ver}", f"https://creativecommons.org/licenses/by-sa/{ver}/"))
        else: cands.append((2, f"CC BY {ver}", f"https://creativecommons.org/licenses/by/{ver}/"))
    if not cands:
        return None, "no license template this project can rely on", notes
    cands.sort(key=lambda c: c[0])
    _, label, url = cands[0]
    return {"label": label, "url": url}, None, notes

if __name__ == "__main__":
    pages = json.load(open("data/roster-build/file_pages.json"))
    out = {}
    for name, v in pages.items():
        lic, why, notes = classify(v["text"])
        author = field(v["text"], "author") or field(v["text"], "artist") or field(v["text"], "photographer")
        source = field(v["text"], "source")
        if re.search(r"\{\{\s*unknown", v["text"], re.I) and not author: author = ""
        if not author:
            dom = re.match(r"https?://([^/]+)", source)
            author = f"Source: {dom.group(1)}" if dom else (f"Source: {source}" if source else "Author not stated")
        derived = re.findall(r"\{\{\s*[Ee]xtracted from\|(?:1=)?([^}|]+)", v["text"])
        out[name] = {"accept": bool(lic), "reject_reason": why, "license": lic, "notes": notes, "author": author, "source": source,
                     "derived_from": [d.strip() for d in derived], "commons_url": "https://commons.wikimedia.org/wiki/File:" + v["title"].replace(" ", "_")}
    json.dump(out, open("data/roster-build/licenses.json", "w"), indent=1)
    from collections import Counter
    print(Counter(v["license"]["label"] if v["license"] else "REJECT: " + v["reject_reason"] for v in out.values()).most_common())
    for k, v in out.items():
        if not v["author"]: print("NO AUTHOR:", k)
