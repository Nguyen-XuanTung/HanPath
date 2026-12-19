"""Print a compact brief of 3.0 lessons for writing 4.0 overlays.

python scripts/v4/lesson_brief.py hp3-h3-01 [hp3-h3-02 ...]
Shows: title and goal, the lesson's words (id, word, pinyin, short meaning, part of
speech), its grammar ids with handbook title and pattern, and the 3.0 scene lines.
"""
from __future__ import annotations

import json
import os
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "public", "data")


def load(p: str):
    with open(os.path.join(ROOT, p), encoding="utf-8") as fh:
        return json.load(fh)


vocab = {v["id"]: v for n in range(1, 7) for v in load(f"vocab/hsk{n}.json")}
hand = {g["id"]: g for n in range(1, 7) for g in load(f"grammar/handbook-hsk{n}.json")}
lessons = {l["id"]: l for n in range(1, 7) for l in load(f"curriculum/v3/hsk{n}.json")["lessons"]}


def short(s: str, n: int = 28) -> str:
    s = (s or "").split(";")[0].split("；")[0].strip()
    return s if len(s) <= n else s[: n - 1] + "…"


for lid in sys.argv[1:]:
    l = lessons[lid]
    print(f"=== {lid} · {l['titleVi']} · {l['titleZh']}")
    print("goal:", l["goalVi"])
    print("words:", len(l["newVocabIds"]))
    for vid in l["newVocabIds"]:
        v = vocab[vid]
        print(f"  {vid} {v['simplified']} {v['pinyinDisplay']} | {short(v['viMeaning'])} | {v.get('pos','')}")
    print("grammar:")
    for gid in l["grammarIds"]:
        g = hand.get(gid)
        if g:
            print(f"  {gid}: {g['titleVi']} | {g['pattern'][:70]}")
    for s in l["sections"]:
        if s["kind"] == "speaking":
            print("3.0 dialogue:", " / ".join(f"{t['speaker']}:{t['zh']}" for t in s.get("turns", [])))
        if s["kind"] == "readingListening":
            print("3.0 reading:", " / ".join(p["zh"] for p in s.get("passages", [])))
        if s["kind"] == "grammar" and s.get("explanationVi"):
            print("3.0 grammar note:", s["explanationVi"][:160])
    print()
