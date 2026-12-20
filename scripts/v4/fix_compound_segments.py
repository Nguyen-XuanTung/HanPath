"""Fix compoundAnalysis parts of multi-character words whose segment is not a character of the word.

Some HSK 6 entries name the traditional form (结实 -> 結, 发育 -> 發, 摆脱 -> "脫/脱") or a different character
(图像 -> 象). A segment is replaced only when the word proves the right one: the "a/b" alternative that occurs in
the word, the single character of the word that no other part covers, or the character at the same position when
the parts are the word's characters one by one. Anything else is reported, not guessed.
Single-character words are left alone: their parts are components (又 and 寸 in 对), not characters of the word.

Run: python scripts/v4/fix_compound_segments.py   (idempotent; keeps each file's JSON layout)
"""
import json
import os
import sys

DATA = os.path.join(os.path.dirname(__file__), "..", "..", "public", "data", "vocab")


def layout(raw: str, d):
    for dump in (lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":")),
                 lambda x: json.dumps(x, ensure_ascii=False, indent=2)):
        if dump(d) == raw:
            return dump
    return None


def main() -> int:
    fixed, unresolved = [], []
    for level in range(1, 7):
        path = os.path.join(DATA, f"hsk{level}.json")
        with open(path, encoding="utf-8") as f:
            raw = f.read()
        words = json.loads(raw)
        dump = layout(raw, words)
        if dump is None:
            print(f"{path}: unknown JSON layout, not touched")
            return 1
        changed = False
        for v in words:
            word = v["simplified"]
            parts = (v.get("compoundAnalysis") or {}).get("parts") or []
            if len(word) < 2:
                continue
            for part in parts:
                seg = part.get("segment") or ""
                if not seg or seg in word:
                    continue
                choice = None
                alts = [a for a in seg.split("/") if a and a in word]
                if "/" in seg and len(alts) == 1:
                    choice = alts[0]
                elif len(seg) == 1:
                    covered = "".join(p.get("segment") or "" for p in parts if p is not part)
                    left = [c for c in word if c not in covered]
                    if len(left) == 1:
                        choice = left[0]
                    elif len(parts) == len(word) and all(len(p.get("segment") or "") == 1 for p in parts):
                        choice = word[parts.index(part)]  # one part per character, in order (结实 -> 結 實)
                if choice:
                    fixed.append(f"{v['id']} {word}: {seg} -> {choice}")
                    part["segment"] = choice
                    changed = True
                else:
                    unresolved.append(f"{v['id']} {word}: {seg}")
        if changed:
            with open(path, "w", encoding="utf-8", newline="") as f:
                f.write(dump(words))
    for line in fixed:
        print("fixed", line)
    for line in unresolved:
        print("unresolved", line)
    print(f"fixed {len(fixed)}, unresolved {len(unresolved)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
