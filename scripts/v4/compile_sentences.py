"""Compile hand-written example sentences (content/v4/sentences/hskN.txt) into
content/v4/sentences.compiled.json, which scripts/build-sentence-bank.ts reads as
sentences of the word they are written for.

Source format, one sentence per line (blank lines and lines starting with # are ignored):
    v-501 | 我阿姨住在上海。 | Dì của tôi sống ở Thượng Hải.
    v-501 | 中文 | Việt || pinyin given by hand when the automatic reading is wrong

Pinyin comes from the overlay compiler (scripts/v4/compile_overlays.py: its segmenter,
reading table and polyphone list). Lines with a single-character polyphone are printed
as "check" for review. 一/不 tone change is applied by the bank builder (normalizeYiBu).
The bank builder reports sentences that miss the word, do not align with their pinyin,
or are not basic at the word's lesson.

Run: python scripts/v4/compile_sentences.py
"""
from __future__ import annotations

import glob
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import compile_overlays as co  # noqa: E402

SRC = os.path.join(co.SRC, "sentences")
OUT = os.path.join(co.SRC, "sentences.compiled.json")


def main() -> None:
    out, errors, checks = [], [], []
    for path in sorted(glob.glob(os.path.join(SRC, "hsk*.txt"))):
        with open(path, encoding="utf-8") as fh:
            for n, raw in enumerate(fh, 1):
                line = raw.strip()
                if not line or line.startswith("#"):
                    continue
                where = f"{os.path.basename(path)}:{n}"
                body, given = co.split_py(line)
                parts = [p.strip() for p in body.split("|")]
                if len(parts) != 3 or not all(parts):
                    errors.append(f"{where} needs: v-id | 中文 | Việt")
                    continue
                vid, zh, vi = parts
                v = co.BY_ID.get(vid)
                if not v:
                    errors.append(f"{where} unknown word id {vid}")
                    continue
                if v["simplified"] not in zh:
                    errors.append(f"{where} {vid} {v['simplified']} is not in: {zh}")
                    continue
                if "……" in zh or "..." in zh:
                    errors.append(f"{where} no ellipsis in example sentences: {zh}")
                    continue
                py = given or co.to_pinyin(zh)
                if not given:
                    singles = [w for w, p in co.segment(zh) if p == "" and w in co.POLY]
                    if singles:
                        checks.append(f"{where} {zh} => {py}  [{''.join(singles)}]")
                out.append({"v": vid, "zh": zh, "py": py, "vi": vi})
    for e in errors:
        print("ERROR", e)
    for c in checks:
        print("check", c)
    with open(OUT, "w", encoding="utf-8", newline="\n") as fh:
        json.dump({"reviewStatus": co.REVIEW, "note": "Câu viết mới cho từ thiếu câu cơ bản; chưa có người bản ngữ duyệt.", "sentences": out}, fh, ensure_ascii=False, indent=0)
        fh.write("\n")
    print(f"{len(out)} sentences -> {os.path.relpath(OUT, co.ROOT)}")
    if errors:
        sys.exit(1)


if __name__ == "__main__":
    main()
