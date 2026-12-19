"""Fix two known pinyin errors in source data, only where the Chinese text proves the reading.

- 变得 is biàn de (得 is a neutral structural particle), not biàndé.
- 大都 as an adverb ("mostly") is dàdōu; dàdū is only the noun (大都市 = big city).

Run: python scripts/v4/fix_known_pinyin.py   (idempotent; scans public/data, keeps each file's JSON layout)
"""
import json, os, re

ROOT = "public/data"


def layout(raw, d):
    """Return a dump function that reproduces raw exactly, or None."""
    for ind in (None, 2, 1, 4):
        dump = (lambda x, i=ind: json.dumps(x, ensure_ascii=False, indent=i)) if ind else \
               (lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":")))
        if dump(d) == raw:
            return dump
    return None


HAN = re.compile(r"[\u4e00-\u9fff]")
counts = {"fields_changed": 0, "skipped_mixed": 0}

def fix_obj(o):
    texts = [v for v in o.values() if isinstance(v, str) and HAN.search(v)]
    zh = " ".join(texts)
    for k, v in list(o.items()):
        if not isinstance(v, str) or HAN.search(v):
            continue
        if "pinyin" not in k.lower() and k not in ("py",):
            continue
        new = v
        if "变得" in zh:
            new = new.replace("biàndé", "biànde").replace("Biàndé", "Biànde").replace("biàn dé", "biàn de").replace("Biàn dé", "Biàn de")
        adverb = re.search(r"大都(?!市)", zh)
        if adverb and "大都市" not in zh:
            new = new.replace("dàdū", "dàdōu").replace("Dàdū", "Dàdōu")
        elif adverb and ("dàdū" in new):
            counts["skipped_mixed"] += 1
        if k == "pinyinNumbered" and o.get("simplified") == "大都":
            new = new.replace("da4du1", "da4dou1")
        if k == "pinyinPlain" and o.get("simplified") == "大都":
            new = new.replace("dadu", "dadou")
        if new != v:
            counts["fields_changed"] += 1
            o[k] = new

def walk(x):
    if isinstance(x, dict):
        fix_obj(x)
        for v in x.values(): walk(v)
    elif isinstance(x, list):
        for v in x: walk(v)

unmatched = []
for dirpath, _, names in os.walk(ROOT):
    for name in names:
        if not name.endswith(".json"):
            continue
        f = os.path.join(dirpath, name)
        raw = open(f, encoding="utf-8").read()
        if "biàndé" not in raw and "Biàndé" not in raw and "biàn dé" not in raw and "dàdū" not in raw and "Dàdū" not in raw:
            continue
        d = json.loads(raw)
        dump = layout(raw, d)
        if dump is None:
            unmatched.append(f)
            continue
        walk(d)
        out = dump(d)
        if out != raw:
            open(f, "w", encoding="utf-8", newline="\n").write(out)
            print("updated", f)
if unmatched:
    print("layout not reproducible, left untouched:", unmatched)
print(counts)
