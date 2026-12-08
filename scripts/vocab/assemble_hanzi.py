#!/usr/bin/env python3
"""
VC06 Assembler: Merges pilot_hanzi.json + .cache/vc_batches/hanzi/batch_*.json + hanzi_seeds.json
preserving exact HSK 3.0 syllabus invariants (recognitionLevel, writingLevel, strokeCount, vocabIds,
illustrationPath, illustrationKind) into public/data/hanzi/hsk-all.json and runs VC Quality Gate.
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path
from typing import Any

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

ROOT = Path(__file__).resolve().parent.parent.parent
DATA = ROOT / "public" / "data"
VC_CACHE = ROOT / ".cache" / "vc_batches"


def main() -> None:
    seeds: list[dict[str, Any]] = json.loads((VC_CACHE / "hanzi_seeds.json").read_text(encoding="utf-8"))
    by_ch: dict[str, dict[str, Any]] = {}

    pilot_p = VC_CACHE / "pilot" / "pilot_hanzi.json"
    if pilot_p.exists():
        for h in json.loads(pilot_p.read_text(encoding="utf-8")):
            by_ch[h["char"]] = h

    for fp in sorted((VC_CACHE / "hanzi").glob("batch_*.json")):
        for h in json.loads(fp.read_text(encoding="utf-8")):
            by_ch[h["char"]] = h

    merged: list[dict[str, Any]] = []
    missing: list[str] = []
    for s in seeds:
        ch = s["char"]
        item = by_ch.get(ch)
        if not item:
            missing.append(ch)
            continue
        # Enforce immutable seed invariants
        item["char"] = ch
        item["traditional"] = s["traditional"] or ch
        item["recognitionLevel"] = s["recognitionLevel"]
        item["writingLevel"] = s["writingLevel"]
        item["strokeCount"] = s["strokeCount"]
        item["radical"] = s["radical"]
        item["radicalMeaningVi"] = s["radicalMeaningVi"]
        item["vocabIds"] = s["vocabIds"]
        item["confusableDetails"] = [
            c for c in item.get("confusableDetails", [])
            if isinstance(c, dict)
            and len(str(c.get("char", ""))) == 1
            and c.get("char") != ch
            and str(c.get("pinyin", "")).strip()
            and str(c.get("viMeaning", "")).strip()
            and str(c.get("diffVi", "")).strip()
        ][:3]
        item["confusableChars"] = [c["char"] for c in item["confusableDetails"]]
        if s.get("illustrationPath"):
            item["illustrationPath"] = s["illustrationPath"]
            item["illustrationKind"] = s["illustrationKind"]
        item.setdefault("relatedChars", [])
        item.setdefault("phoneticFamilyId", None)
        item.setdefault("semanticFamilyId", None)
        merged.append(item)

    if missing:
        print(f"ERROR: Missing {len(missing)} Hanzi entries: {missing[:20]}")
        sys.exit(1)

    out_p = DATA / "hanzi" / "hsk-all.json"
    out_p.write_text(json.dumps(merged, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Assembled {len(merged)} Hanzi into {out_p.relative_to(ROOT)}")

    res = subprocess.run(
        [sys.executable, str(ROOT / "scripts" / "validate_vocab_curriculum.py"), "--hanzi-file", str(out_p)],
        capture_output=True,
        text=True,
    )
    print(res.stdout)
    if res.returncode != 0:
        print(res.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
