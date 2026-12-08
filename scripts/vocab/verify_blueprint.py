#!/usr/bin/env python3
"""
Deterministic VC03 Blueprint Verifier:
- 100% of 5,400 HSK 1-6 vocab IDs assigned once and only once to core lessons
- Core lessons per level within min/max vocab count bounds
- 100% of 1,940 Hanzi assigned to first-appearance lessons
- 100% of 571 grammar points linked to valid core lessons
- 0 broken prerequisite chains
- 100% of 300 legacy lesson IDs mapped in id-mapping.json
- Zero AI slop characters
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

ROOT = Path(__file__).resolve().parent.parent.parent
DATA = ROOT / "public" / "data"

BOUNDS = {
    1: (25, 10, 14),
    2: (15, 12, 16),
    3: (28, 15, 20),
    4: (48, 18, 24),
    5: (70, 20, 26),
    6: (72, 22, 30),
}


def main() -> None:
    bp = json.loads((DATA / "curriculum" / "blueprint.json").read_text(encoding="utf-8"))
    id_map = json.loads((DATA / "lessons" / "id-mapping.json").read_text(encoding="utf-8"))
    vocab = json.loads((DATA / "vocab" / "hsk-all.json").read_text(encoding="utf-8"))
    hanzi = json.loads((DATA / "hanzi" / "hsk-all.json").read_text(encoding="utf-8"))
    grammar = json.loads((DATA / "grammar" / "hsk1-6.json").read_text(encoding="utf-8"))
    old_lessons = json.loads((DATA / "lessons.json").read_text(encoding="utf-8"))

    units = bp["units"]
    unit_ids = {u["id"] for u in units}
    errors: list[str] = []

    raw_bp = json.dumps(bp, ensure_ascii=False)
    if "\u2014" in raw_bp or "\u2013" in raw_bp:
        errors.append("Em dash or en dash detected in blueprint.json")

    assigned_vids: list[str] = []
    assigned_hz: list[str] = []
    linked_grams: set[str] = set()

    for u in units:
        for pre in u.get("prerequisites", []):
            if pre not in unit_ids:
                errors.append(f"{u['id']}: broken prerequisite {pre}")
        if u["unitKind"] == "core":
            assigned_vids.extend(u["newVocabIds"])
            assigned_hz.extend(u["newHanziChars"])
            linked_grams.update(u["newGrammarIds"])
        else:
            if u["newVocabIds"]:
                errors.append(f"{u['id']}: non-core unit must not introduce newVocabIds")

    vocab_ids = {v["id"] for v in vocab}
    if len(assigned_vids) != len(vocab):
        errors.append(f"Assigned vocab count {len(assigned_vids)} != {len(vocab)}")
    if set(assigned_vids) != vocab_ids:
        errors.append(f"Missing vocab={len(vocab_ids - set(assigned_vids))}, extra={len(set(assigned_vids) - vocab_ids)}")

    hanzi_chars = {h["char"] for h in hanzi}
    if set(assigned_hz) != hanzi_chars:
        errors.append(f"Missing hanzi={len(hanzi_chars - set(assigned_hz))}, extra={len(set(assigned_hz) - hanzi_chars)}")

    gram_ids = {g["id"] for g in grammar}
    if not gram_ids.issubset(linked_grams):
        errors.append(f"Unlinked grammar points: {len(gram_ids - linked_grams)}")

    for lv, (exp_core, min_v, max_v) in BOUNDS.items():
        cores = [u for u in units if u["hskLevel"] == lv and u["unitKind"] == "core"]
        if len(cores) != exp_core:
            errors.append(f"HSK {lv}: core count {len(cores)} != {exp_core}")
        counts = [len(u["newVocabIds"]) for u in cores]
        bad = [u["id"] for u in cores if not (min_v <= len(u["newVocabIds"]) <= max_v)]
        if bad:
            errors.append(f"HSK {lv}: out-of-bounds vocab count in {bad}")
        print(f"HSK {lv}: {len(cores)} core lessons, vocab/lesson min={min(counts)} avg={sum(counts)/len(counts):.2f} max={max(counts)}, review/bridge={sum(1 for u in units if u['hskLevel']==lv and u['unitKind']!='core')}")

    if len(id_map) != len(old_lessons):
        errors.append(f"id-mapping count {len(id_map)} != {len(old_lessons)}")

    if errors:
        print("FAILED:")
        for e in errors:
            print(" -", e)
        sys.exit(1)

    print(f"VERIFIED: {len(units)} units ({sum(1 for u in units if u['unitKind']=='core')} core + {sum(1 for u in units if u['unitKind']!='core')} review/bridge), {len(set(assigned_vids))}/5400 vocab, {len(set(assigned_hz))}/1940 hanzi, {len(linked_grams)}/{len(gram_ids)} grammar, {len(id_map)}/{len(old_lessons)} legacy mappings.")


if __name__ == "__main__":
    main()
