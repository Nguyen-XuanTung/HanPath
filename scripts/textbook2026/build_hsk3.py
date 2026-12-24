"""Build public/data/curriculum/textbook-2026/hsk3.json from content/textbook-2026/hsk3-book.txt.

The book file holds only facts for mapping 新HSK教程3 (2026) to HanPath data: lesson titles and pages, the 63 language
points of the table of contents with their handbook ids, and each lesson's new words with their vocabulary ids. This
script checks every id, then writes the 18 lessons in the 3.0 lesson shape (so the lesson screen, practice sets and
Daily Chinese read them like other lessons), with the textbook facts beside it, and a coverage table.

Lesson ids: nhsk2026-h3-01 ... nhsk2026-h3-18. Word groups come from the 4.0 overlay of each lesson when it has one
(content/textbook-2026/hsk3-lessons.txt), else book order in groups of at most 10.

Run: python scripts/textbook2026/build_hsk3.py   (then compile_overlays.py textbook-hsk3, then build-sentence-bank.ts)
"""
from __future__ import annotations

import json
import os
import re
import sys

sys.stdout.reconfigure(encoding="utf-8")

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))
DATA = os.path.join(ROOT, "public", "data")
BOOK = os.path.join(ROOT, "content", "textbook-2026", "hsk3-book.txt")
OUT = os.path.join(DATA, "curriculum", "textbook-2026", "hsk3.json")
PREFIX = "nhsk2026-h3-"
STEPS = [("vocabulary", "Từ mới"), ("grammar", "Ngữ pháp"), ("speaking", "Hội thoại"), ("readingListening", "Bài đọc"), ("practice", "Tự nói")]
SOURCES = {
    "O": {"labelVi": "Mục lục và bài 1 trong bản xem thử chính thức của nhà sách (Browse Inside)",
          "url": "https://www.cypressbooks.com/samples/9787521368031.pdf", "checked": "2026-12-24"},
    "H": {"labelVi": "Danh sách từ theo bài của hanzipress.com (nguồn phụ)", "url": "https://www.hanzipress.com/textbook/nhsk/nhsk3", "checked": "2026-12-24"},
    "C": {"labelVi": "Trang bài học của chinesemocktest.com (nguồn phụ, có mẫu câu của từng điểm ngữ pháp)", "url": "https://chinesemocktest.com/course/hsk3", "checked": "2026-12-24"},
    "P": {"labelVi": "Giới thiệu của nhà xuất bản: 18 bài, 500 từ theo đề cương và một ít từ mở rộng, 63 điểm ngôn ngữ",
          "url": "https://heep.fltrp.com/contents/475469828451340288", "checked": "2026-12-24"},
    "S": {"labelVi": "Đề cương HSK 2025 (中外语言交流合作中心, áp dụng 07/2026): danh mục từ và ngữ pháp", "url": "https://www.chinesetest.cn/HSK", "checked": "2026-12-24"},
}


def load(p):
    with open(os.path.join(DATA, p), encoding="utf-8") as fh:
        return json.load(fh)


VOCAB = {v["id"]: v for n in range(1, 7) for v in load(f"vocab/hsk{n}.json")}
VOCAB.update({v["id"]: v for v in load("vocab/extra.json")})
HANDBOOK = {g["id"] for n in range(1, 7) for g in load(f"grammar/handbook-hsk{n}.json")}
COMPARISONS = {c["id"] for c in load("grammar/comparisons.json")}
OLD = {l.strip() for l in open(os.path.join(ROOT, "content", "v4", "hsk2-2010-levels-1-2.txt"), encoding="utf-8") if l.strip() and not l.startswith("#")}


def parse():
    book, lessons, cur, errors = {"lines": []}, [], None, []
    with open(BOOK, encoding="utf-8") as fh:
        for n, raw in enumerate(fh, 1):
            line = raw.rstrip("\n").strip()
            if not line or line.startswith("#"):
                continue
            f = [x.strip() for x in line.split("|")]
            if line.startswith("=== "):
                num, zh, vi, en, page = [x.strip() for x in line[4:].split("|")]
                cur = {"n": int(num), "titleZh": zh, "titleVi": vi, "titleEn": en, "page": int(page), "goal": "", "points": [], "words": [], "names": []}
                lessons.append(cur)
            elif line.startswith("goal:"):
                cur["goal"] = line[5:].strip()
            elif line.startswith("point "):
                k = int(f[0].split()[1])
                ids = f[3].split()
                cur["points"].append({"n": k, "nameZh": f[1], "nameVi": f[2], "pattern": f[4],
                                      "grammarIds": [i for i in ids if i in HANDBOOK], "comparisonIds": [i for i in ids if i in COMPARISONS]})
                for i in ids:
                    if i not in HANDBOOK and i not in COMPARISONS:
                        errors.append(f"line {n}: unknown grammar id {i}")
            elif line.startswith("word |"):
                w, py, vid, kind, src = f[1], f[2], f[3], f[4], f[5]
                note = f[6] if len(f) > 6 else ""
                v = VOCAB.get(vid)
                if not v:
                    errors.append(f"line {n}: unknown word id {vid} ({w})")
                    continue
                if v["simplified"] != w:
                    errors.append(f"line {n}: {w} is not {vid} {v['simplified']}")
                if kind not in ("new", "ext", "old", "bridge", "add"):
                    errors.append(f"line {n}: kind {kind}")
                row = {"id": vid, "w": w, "py": v["pinyinDisplay"], "kind": kind, "src": src}
                m = re.search(r"sense=(\S+?)(;|$)", note)
                if m:
                    if all(s["senseId"] != m.group(1) for s in v.get("senses", [])):
                        errors.append(f"line {n}: {vid} has no sense {m.group(1)}")
                    row["sense"] = m.group(1)
                m = re.search(r"trong bài: (.+)$", note)
                if m:
                    row["noteVi"] = m.group(1).strip()
                cur["words"].append(row)
            elif line.startswith("name |"):
                cur["names"].append({"w": f[1], "py": f[2], "vi": f[3], "src": f[4]})
            else:
                errors.append(f"line {n}: unexpected {line[:40]}")
    return lessons, errors


def groups_from_overlay_source(lesson_id):
    """Word groups written in content/textbook-2026/hsk3-lessons.txt, if the lesson has a block there."""
    path = os.path.join(ROOT, "content", "textbook-2026", "hsk3-lessons.txt")
    if not os.path.exists(path):
        return None
    out, on = [], False
    for raw in open(path, encoding="utf-8"):
        line = raw.strip()
        if line.startswith("=== "):
            on = line[4:].strip() == lesson_id
        elif on and line.startswith("group "):
            head, ids = line[6:].split(":", 1)
            out.append(ids.split())
    return out or None


def main():
    lessons, errors = parse()
    if len(lessons) != 18:
        errors.append(f"{len(lessons)} lessons, expected 18")
    points = sum(len(l["points"]) for l in lessons)
    if points != 63:
        errors.append(f"{points} language points, expected 63 (table of contents)")
    out_lessons, rows = [], []
    syllabus3 = {i for i, v in VOCAB.items() if v["hskLevel"] == 3 and v.get("curriculumSource") != "textbook_2026_extension"}
    in_book = set()
    for l in lessons:
        lid = f"{PREFIX}{l['n']:02d}"
        if not l["goal"]:
            errors.append(f"{lid}: no goal")
        ids = []
        for w in l["words"]:
            if w["id"] not in ids:
                ids.append(w["id"])
            in_book.add(w["id"])
        written = groups_from_overlay_source(lid)
        if written:
            flat = [i for g in written for i in g]
            if sorted(flat) != sorted(ids):
                errors.append(f"{lid}: overlay groups do not cover the lesson words (missing {[i for i in ids if i not in flat]}, extra {[i for i in flat if i not in ids]})")
            sessions = [{"id": f"{lid}-v{k:02d}", "vocabIds": g} for k, g in enumerate(written, 1)]
        else:
            n = -(-len(ids) // 10)
            size = -(-len(ids) // n)
            sessions = [{"id": f"{lid}-v{k + 1:02d}", "vocabIds": ids[k * size:(k + 1) * size]} for k in range(n)]
        grammar_ids = [g for p in l["points"] for g in p["grammarIds"]]
        word_src = "O" if all("O" in w["src"] for w in l["words"]) else "HC"
        out_lessons.append({
            "id": lid, "level": 3, "ordinal": l["n"], "titleZh": l["titleZh"], "titleVi": l["titleVi"], "goalVi": l["goal"],
            "newVocabIds": ids, "hanziIds": [], "grammarIds": list(dict.fromkeys(grammar_ids)), "sourceUnitIds": [],
            "sections": [{"id": f"{lid}-s{k + 1}", "kind": kind, "titleVi": title, "references": []} for k, (kind, title) in enumerate(STEPS)],
            "sessions": sessions,
            "book": {
                "lesson": l["n"], "page": l["page"], "titleEn": l["titleEn"],
                "words": l["words"], "names": l["names"], "points": l["points"],
                "verification": {
                    "title": "official",
                    "points": "official",
                    "patterns": "official" if l["n"] == 1 else "secondary",
                    "words": "official" if word_src == "O" else "secondary",
                },
            },
        })
        kinds = {k: sum(1 for w in l["words"] if w["kind"] == k) for k in ("new", "ext", "old", "bridge", "add")}
        conflicts = [w["w"] for w in l["words"] if "C" in w["src"] and "H" not in w["src"]]
        rows.append({"lesson": l["n"], "words": len(l["words"]), "names": len(l["names"]), "points": len(l["points"]),
                     "pointsMapped": sum(1 for p in l["points"] if p["grammarIds"] or p["comparisonIds"]), **kinds,
                     "wordsVerified": "official" if word_src == "O" else "secondary", "conflicts": conflicts})
    not_in_book = sorted(syllabus3 - in_book, key=lambda i: VOCAB[i]["syllabusNumber"])
    coverage = {
        "bookWords": sum(r["words"] for r in rows), "bookNames": sum(r["names"] for r in rows),
        "mapped": sum(r["words"] for r in rows), "added": sum(r["add"] for r in rows),
        "bookPoints": points, "pointsMapped": sum(r["pointsMapped"] for r in rows),
        "syllabusLevel3": len(syllabus3), "syllabusLevel3InBook": len(syllabus3 & in_book),
        "syllabusLevel3NotInBook": not_in_book,
        "aboutCounts": "Nhà xuất bản ghi 500 từ theo đề cương cấp 3 và một ít từ mở rộng. Danh sách theo bài (2 nguồn phụ khớp nhau) có 483 từ, "
                       "trong đó có từ đã học với nghĩa mới, từ cấp 1–2 và từ cấp 4 trở lên. Các từ cấp 3 của đề cương mà danh sách không có nằm ở mục riêng.",
        "lessons": rows,
    }
    if errors:
        for e in errors:
            print("ERROR", e)
        sys.exit(1)
    doc = {"version": 1, "builtBy": "scripts/textbook2026/build_hsk3.py",
           "book": {"titleZh": "新HSK教程3", "titleEn": "New HSK Course 3", "publisher": "外语教学与研究出版社 (FLTRP)", "editor": "郭风岚",
                    "isbn": "9787521368031", "year": 2026, "printing": "2026-02, lần 1", "pages": 197, "lessons": 18, "points": 63},
           "sources": SOURCES,
           "verificationAbout": {"official": "đối chiếu với trang sách trong bản xem thử chính thức",
                                 "secondary": "hai nguồn phụ độc lập khớp nhau; chưa đối chiếu trang sách"},
           "lessons": out_lessons, "coverage": coverage}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    body = json.dumps(doc, ensure_ascii=False, indent=1) + "\n"
    with open(OUT, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(body)
    print(f"{len(out_lessons)} lessons, {coverage['bookWords']} words ({coverage['added']} added entries), {coverage['bookNames']} names, "
          f"{coverage['pointsMapped']}/{points} points mapped; syllabus level 3 in book {coverage['syllabusLevel3InBook']}/{coverage['syllabusLevel3']}")
    print("lesson words names points mapped new ext old bridge add verified conflicts")
    for r in rows:
        print(f"{r['lesson']:>6} {r['words']:>5} {r['names']:>5} {r['points']:>6} {r['pointsMapped']:>6} {r['new']:>3} {r['ext']:>3} {r['old']:>3} {r['bridge']:>6} {r['add']:>3} {r['wordsVerified']:>9} {' '.join(r['conflicts'])}")
    print("syllabus level 3 not in the book:", " ".join(VOCAB[i]["simplified"] for i in not_in_book))


if __name__ == "__main__":
    main()
