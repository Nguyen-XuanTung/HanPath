#!/usr/bin/env python3
"""
VC07 Assembler:
  1. Assembles public/data/hanzi/component-families.json
  2. Assembles public/data/vocab/word-families.json
  3. Cross-links phoneticFamilyId, semanticFamilyId, relatedChars onto public/data/hanzi/hsk-all.json
  4. Saves .cache/vc_batches/vocab_family_links.json for VC08-VC14 vocab assembly
"""

from __future__ import annotations

import json
import subprocess
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

ROOT = Path(__file__).resolve().parent.parent.parent
DATA = ROOT / "public" / "data"
VC_CACHE = ROOT / ".cache" / "vc_batches"
FAM_OUT = VC_CACHE / "families"


def main() -> None:
    cfs: list[dict[str, Any]] = []
    for fp in sorted(FAM_OUT.glob("cf_*.json")):
        cfs.extend(json.loads(fp.read_text(encoding="utf-8")))

    wfs: list[dict[str, Any]] = []
    for fp in sorted(FAM_OUT.glob("wf_*.json")):
        wfs.extend(json.loads(fp.read_text(encoding="utf-8")))

    cf_path = DATA / "hanzi" / "component-families.json"
    wf_path = DATA / "vocab" / "word-families.json"
    cf_path.write_text(json.dumps(cfs, ensure_ascii=False, indent=2), encoding="utf-8")
    wf_path.write_text(json.dumps(wfs, ensure_ascii=False, indent=2), encoding="utf-8")

    # Link ComponentFamilies back onto hanzi/hsk-all.json
    phon_by_ch: dict[str, str] = {}
    sem_by_ch: dict[str, str] = {}
    related_by_ch: dict[str, list[str]] = defaultdict(list)
    for cf in cfs:
        fid = cf["id"]
        kind = cf["familyKind"]
        chars = [m["char"] for m in cf.get("members", [])]
        for ch in chars:
            if kind == "phonetic" and ch not in phon_by_ch:
                phon_by_ch[ch] = fid
            elif kind == "semantic" and ch not in sem_by_ch:
                sem_by_ch[ch] = fid
            for other in chars:
                if other != ch and other not in related_by_ch[ch]:
                    related_by_ch[ch].append(other)

    hz_path = DATA / "hanzi" / "hsk-all.json"
    hanzi_all = json.loads(hz_path.read_text(encoding="utf-8"))
    for h in hanzi_all:
        ch = h["char"]
        h["phoneticFamilyId"] = phon_by_ch.get(ch)
        h["semanticFamilyId"] = sem_by_ch.get(ch)
        h["relatedChars"] = related_by_ch.get(ch, [])[:10]
    hz_path.write_text(json.dumps(hanzi_all, ensure_ascii=False, indent=2), encoding="utf-8")

    # Build vocabId -> wordFamilyIds lookup
    wf_links: dict[str, list[str]] = defaultdict(list)
    for wf in wfs:
        for m in wf.get("members", []):
            vid = m.get("vocabId")
            if vid and wf["id"] not in wf_links[vid]:
                wf_links[vid].append(wf["id"])
    (VC_CACHE / "vocab_family_links.json").write_text(json.dumps(wf_links, ensure_ascii=False, indent=2), encoding="utf-8")

    for target in (cf_path, wf_path):
        res = subprocess.run(
            [sys.executable, str(ROOT / "scripts" / "validate_vocab_curriculum.py"), "--families-file", str(target)],
            capture_output=True,
            text=True,
        )
        print(target.name, "->", res.stdout.strip())
        if res.returncode != 0:
            print(res.stderr)
            sys.exit(1)

    print(f"Assembled {len(cfs)} ComponentFamilies, {len(wfs)} WordFamilies, linked {len(wf_links)} vocab entries.")


if __name__ == "__main__":
    main()
