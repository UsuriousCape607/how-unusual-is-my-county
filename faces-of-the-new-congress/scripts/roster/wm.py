"""Polite cached GET for Wikimedia with exponential backoff on 429/5xx."""
import hashlib, json, os, sys, time, urllib.request, urllib.error

UA = "FacesOfTheNewCongressStudyTool/0.1 (educational course prototype; https://github.com) python-urllib"
CACHE = os.path.join(os.path.dirname(__file__), "..", "..", "data", "roster-build", "cache")
os.makedirs(CACHE, exist_ok=True)

def get(url, binary=False, tries=8, base=15):
    key = hashlib.sha1(url.encode()).hexdigest()
    path = os.path.join(CACHE, key + (".bin" if binary else ".txt"))
    if os.path.exists(path):
        with open(path, "rb") as f:
            data = f.read()
        return data if binary else data.decode()
    for i in range(tries):
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Encoding": "identity"})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                data = r.read()
            with open(path, "wb") as f:
                f.write(data)
            time.sleep(1.5)
            return data if binary else data.decode()
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504):
                wait = base * (2 ** i)
                print(f"  {e.code} on {url[:90]}… waiting {wait}s", file=sys.stderr)
                time.sleep(wait)
                continue
            raise
    raise RuntimeError(f"gave up on {url}")

def get_json(url):
    return json.loads(get(url))
