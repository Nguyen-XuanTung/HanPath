"""Correct memory tips that state something wrong about a character's history or structure.

The tips are shown as "Mẹo liên tưởng (để nhớ, không phải lịch sử chữ)", but a tip must still not name a wrong
structure: 像 is a phono-semantic character, not "tượng hình"; 众 is three 人 put together. Customs of "người xưa"
given as fact without a source become plain memory aids. Each fix replaces one exact phrase of one word's tip,
in vocab/hskN.json and vocab/hsk-all.json alike, so running it again changes nothing.

Run: python scripts/v4/fix_history_tips.py, then node scripts/build-sentence-bank.ts (lesson vocab shards).
Found with a scan of memoryTipVi for "tượng hình|chữ cổ|vốn là|người xưa|xưa kia|nguyên nghĩa|giáp cốt|kim văn";
the other hits were ordinary words ("tưởng tượng hình ảnh", "giữ nguyên nghĩa") or claims the data supports.
"""
import json
import os
import sys

DATA = os.path.join(os.path.dirname(__file__), "..", "..", "public", "data", "vocab")

FIXES = {
    "v-517": ("người xưa thường ngồi quay mặt về phía nam ấm áp nên phía sau lưng chính là phía bắc.",
              "nghĩa ban đầu là quay lưng, nay viết 背. Để nhớ: nhà quay mặt về hướng nam đón nắng thì sau lưng là phía bắc."),
    "v-665": ("(tượng hình rất giống)", "(像 tượng: giống)"),
    "v-2920": ("cần ăn uống, nên người xưa đếm 'nhân khẩu' (人口) để tính dân số của cả gia đình hay một địa phương.",
               "cần ăn uống: đếm 'nhân khẩu' (人口) là đếm số người của một gia đình hay một địa phương."),
    "v-4980": ("Nhớ cặp chữ cổ 此 (này)", "Nhớ 此 (này, sắc thái văn viết)"),
    "v-5332": ("(tượng hình ba người tụ họp cùng nhau)", "(ba chữ 人 ghép lại: nhiều người)"),
}


def layout(raw: str, d):
    for dump in (lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":")),
                 lambda x: json.dumps(x, ensure_ascii=False, indent=2)):
        if dump(d) == raw:
            return dump
    return None


def main() -> int:
    done = set()
    for name in [f"hsk{n}.json" for n in range(1, 7)] + ["hsk-all.json"]:
        path = os.path.join(DATA, name)
        with open(path, encoding="utf-8") as f:
            raw = f.read()
        words = json.loads(raw)
        dump = layout(raw, words)
        if dump is None:
            print(f"{name}: unknown JSON layout, not touched")
            return 1
        changed = 0
        for v in words:
            fix = FIXES.get(v.get("id"))
            tip = v.get("memoryTipVi") or ""
            if not fix:
                continue
            old, new = fix
            if old in tip:
                v["memoryTipVi"] = tip.replace(old, new)
                changed += 1
            if new in v.get("memoryTipVi", ""):
                done.add(v["id"])
        if changed:
            with open(path, "w", encoding="utf-8", newline="") as f:
                f.write(dump(words))
        print(f"{name}: {changed} tips corrected")
    missing = sorted(set(FIXES) - done)
    if missing:
        print("not found:", ", ".join(missing))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
