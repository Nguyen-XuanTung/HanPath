"""Second opinion on overlay pinyin: compares the letters (tones ignored) of each line
with pypinyin's reading of the whole sentence and prints the lines that differ, so a
person can decide which reading is right. Differences in tone are not reported.

python scripts/v4/crosscheck_pinyin.py [lessonId-prefix ...]   e.g. hp3-h1 hp3-h2-0
"""
from __future__ import annotations

import glob
import json
import os
import re
import sys
import unicodedata

from pypinyin import Style, pinyin

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
HAN = re.compile(r"[\u3400-\u9fff]")


def letters(s: str) -> str:
    s = re.sub("[üǖǘǚǜ]", "v", s.lower())
    s = unicodedata.normalize("NFD", s)
    return re.sub(r"[^a-z]", "", "".join(c for c in s if unicodedata.category(c) != "Mn").replace("ü", "v"))


prefixes = sys.argv[1:] or ["hp3-"]
count = 0
for path in sorted(glob.glob(os.path.join(ROOT, "public", "data", "curriculum", "v4", "lessons", "*.json"))):
    lid = os.path.basename(path)[:-5]
    if not any(lid.startswith(p) for p in prefixes):
        continue
    o = json.load(open(path, encoding="utf-8"))
    lines = [l for d in o.get("dialogues", []) for l in d["lines"]] + o.get("reading", {}).get("lines", []) + o.get("reflexes", [])
    for f in o.get("frames", []):
        lines += [{"zh": f["frameZh"].replace("___", x["zh"]), "py": x["py"]} for x in f["slots"]]
    for l in lines:
        han = "".join(HAN.findall(l["zh"]))
        sy = ["shei" if c == "谁" else p[0] for c, p in zip(han, pinyin(han, style=Style.NORMAL))]
        ref1 = letters("".join(sy))
        # erhua: 这儿 zhèr, 一点儿 yìdiǎnr
        ref2 = letters("".join("r" if c == "儿" and i else x for i, (c, x) in enumerate(zip(han, sy))))
        mine = letters(l["py"])
        if mine not in (ref1, ref2):
            count += 1
            print(f"{lid}: {l['zh']}\n   mine: {l['py']}\n   pypinyin: {' '.join(p[0] for p in pinyin(han, style=Style.TONE))}")
print(count, "line(s) differ")
