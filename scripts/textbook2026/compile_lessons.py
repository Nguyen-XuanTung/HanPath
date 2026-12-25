"""Compile the HanPath lessons written for 新HSK教程3 (content/textbook-2026/hsk3-lessons.txt) into
public/data/curriculum/textbook-2026/lessons/<lessonId>.json, then run scripts/v4/finalize.ts on them.

The source uses the 4.0 lesson language (scripts/v4/compile_overlays.py) with these additions:

  === nhsk2026-h3-01
  group g1 Tiêu đề: v-1 v-2 ...            groups in book order, at most 10 words, covering the lesson's words once
  point 1: Vietnamese note for language point 1 of the book (numbers follow the book's contents page)
  - 中文 | Việt                            an example of the point (after a point line)
  wrong: 错句 | 对句 | Việt của câu đúng | vì sao sai
  vs: 中文 | Việt | what this sentence shows next to the point (a contrast)
  order: 我 / 昨天 / 去了 / 图书馆。 | Việt     pieces in the right order; they are shuffled for the exercise
  choose: 他七点___到了。 | *就 / 才 | Việt | why     one gap, options separated by "/", the right one starred
  translate: Việt | 中文 | note
  ask: 问题？ | 答案。 | Việt của câu trả lời        a question on the dialogue or reading

Every line is HanPath's own writing: nothing is copied from the book. A word is glossed when the learner has not met
it by this lesson: known words are HSK 1-2 (the base the course builds on) and the words of this and earlier
textbook lessons; the bridge words for HSK 2.0 learners are shown before the lesson, so they are not glossed.

Run: python scripts/textbook2026/compile_lessons.py [nhsk2026-h3-01 ...]
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "scripts", "v4"))
import compile_overlays as co  # noqa: E402  (pinyin, segmentation and glosses of the 4.0 compiler)

sys.stdout.reconfigure(encoding="utf-8")
DATA = os.path.join(ROOT, "public", "data")
SRC = os.path.join(ROOT, "content", "textbook-2026", "hsk3-lessons.txt")
OUT_DIR = os.path.join(DATA, "curriculum", "textbook-2026", "lessons")
REVIEW = co.REVIEW

# Entries HanPath added for the course (服务台, 哈哈...) take part in segmentation and pinyin like HSK words.
EXTRA_VOCAB = co.load("vocab/extra.json")
for v in EXTRA_VOCAB:
    w = v["simplified"]
    r = re.sub(r"\s+", " ", v["pinyinDisplay"].replace("…", "")).strip()
    co.READINGS.setdefault(w, set()).add(r)
    co.BY_READING.setdefault((w, r), (v["hskLevel"], co.short_meaning(v["viMeaning"])))
    co.ENTRY_BY_READING.setdefault((w, r), v)
    co.LEVEL.setdefault(w, v["hskLevel"])
    co.MEANING.setdefault(w, co.short_meaning(v["viMeaning"]))
    if len(w) > 1 and len(co.READINGS[w]) == 1:
        co.DICT[w] = r
    co.BY_ID[v["id"]] = v
co.MAXLEN = max(co.MAXLEN, max(len(v["simplified"]) for v in EXTRA_VOCAB))


# The sentence bank's segmentation rules (content/v4/segmentation.txt) apply here too, so pinyin and glosses
# split 才能说好 as 才 + 能, 不得以任何理由 as 不得 + 以, like the bank does. Same reading of the rule file as
# build-sentence-bank.ts; a kept word that is no entry only blocks a boundary when an entry owns it.
def _load_seg_rules():
    rules = []
    with open(os.path.join(ROOT, "content", "v4", "segmentation.txt"), encoding="utf-8") as f:
        for raw in f:
            for item in re.sub(r"#.*", "", raw).split():
                src, units, opened, cuts, keeps = "", 0, -1, [], []
                i = 0
                while i < len(item):
                    c = item[i]
                    if c == "|":
                        cuts.append(units)
                    elif c == "{":
                        opened = units
                    elif c == "}":
                        keeps.append((opened, units))
                        opened = -1
                    elif c == "[":
                        j = item.index("]", i)
                        src += item[i:j + 1]
                        i = j
                        units += 1
                    elif c == "^" and i == 0:
                        src += "^"
                    elif c == "$" and i == len(item) - 1:
                        src += "$"
                    else:
                        src += re.escape(c)
                        units += 1
                    i += 1
                weight = units + (1 if src.startswith("^") else 0) + (1 if src.endswith("$") else 0)
                rules.append((re.compile(src), cuts, keeps, weight))
    return rules


SEG_RULES = _load_seg_rules()


def _constraints(text: str):
    before, h = [], 0
    for ch in text:
        before.append(h)
        if co.HAN.match(ch):
            h += 1
    before.append(h)
    cut_w, inner_w = {}, {}
    for rx, cuts, keeps, weight in SEG_RULES:
        pos = 0
        while True:
            m = rx.search(text, pos)
            if not m:
                break
            at = m.start()
            for c in cuts:
                p = before[at + c]
                cut_w[p] = max(cut_w.get(p, 0), weight)
            for a, b in keeps:
                for p in range(before[at + a] + 1, before[at + b]):
                    inner_w[p] = max(inner_w.get(p, 0), weight)
            pos = at + 1
    cut = {p for p, w in cut_w.items() if w >= inner_w.get(p, 0)}
    inner = {p for p, w in inner_w.items() if w > cut_w.get(p, 0)}
    return cut, inner


def _best_ruled(run: str, off: int, cut: set, inner: set):
    """co._best with the rule boundaries: no word crosses a cut, no word boundary falls inside a kept word."""
    n = len(run)
    best = [0.0] + [float("inf")] * n
    back = [0] * (n + 1)
    for j in range(1, n + 1):
        if off + j in inner and j < n:
            continue
        for i in range(max(0, j - co.MAXLEN), j):
            if i > 0 and off + i in inner:
                continue
            w = run[i:j]
            if len(w) > 1:
                if w not in co.DICT or any(off + p in cut for p in range(i + 1, j)):
                    continue
                if w[0] == "个" and i > 0 and run[i - 1] in "零一二三四五六七八九十百千万多两几这那每哪":
                    continue
                if w[0] in "一二" and i > 0 and run[i - 1] in "零十百千万":
                    continue
                # After a numeral these are numbers, not adverbs (几千万 is 几 千 万), as in the sentence bank.
                if w in ("十分", "千万", "万一") and i > 0 and run[i - 1] in "零一二三四五六七八九十百千万两几":
                    continue
            cost = (1.0 if len(w) > 1 else 1.2) + 0.15 * co.LEVEL.get(w, 1)
            if best[i] + cost < best[j]:
                best[j], back[j] = best[i] + cost, i
    if best[n] == float("inf"):
        return co._best(run)
    out, j = [], n
    while j > 0:
        out.insert(0, run[back[j]:j])
        j = back[j]
    return out


def segment_ruled(text: str):
    cut, inner = _constraints(text)
    out, run, start, h = [], "", 0, 0

    def flush():
        nonlocal run
        if run:
            out.extend((w, co.DICT[w] if len(w) > 1 else "") for w in _best_ruled(run, start, cut, inner))
            run = ""
    for ch in text:
        if co.HAN.match(ch):
            if not run:
                start = h
            run += ch
            h += 1
        else:
            flush()
            out.append((ch, None))
    flush()
    return out


co.segment = segment_ruled


# 不 inside a potential complement is neutral: 听不懂 tīng bu dǒng, 看不清楚 kàn bu qīngchu, 吃不完 chī bu wán.
POTENTIAL_VERB = set("听看吃买找做走回坐拿搬用打写说记想睡起爬放修开关住等来去学读穿离包跑进出猜醒带认")
POTENTIAL_COMP = {"懂", "见", "完", "到", "了", "动", "清楚", "上", "下", "好", "出", "开", "起", "住", "惯", "着",
                  "下去", "下来", "上来", "上去", "回来", "回去", "过来", "进去", "出来", "出去", "起来"}
_char_reading = co.char_reading


def char_reading_potential(tokens, k):
    w = tokens[k][0]
    t = lambda i: tokens[i][0] if 0 <= i < len(tokens) else ""
    # 一段一段地, 一个一个地: the second 一 is the numeral (yí duàn yí duàn), not 看一看's neutral yi, and 地 is de.
    if w == "一" and t(k - 2) == "一" and t(k - 1) == t(k + 1):
        return "yī"
    if w == "地" and t(k - 4) == "一" and t(k - 2) == "一" and t(k - 3) == t(k - 1):
        return "de"
    if w == "不" and 0 < k < len(tokens) - 1:
        prev, nxt = tokens[k - 1][0], tokens[k + 1][0]
        if prev and prev[-1] in POTENTIAL_VERB and nxt in POTENTIAL_COMP:
            return "bu"
    return _char_reading(tokens, k)


co.char_reading = char_reading_potential

BOOK = co.load("curriculum/textbook-2026/hsk3.json")
LESSONS = {l["id"]: l for l in BOOK["lessons"]}
ORDER = [l["id"] for l in BOOK["lessons"]]
# The book's proper names (刘长春, 奥运会, 北京南站) are one token with their own capitalised pinyin and are never
# glossed (they have no LEVEL entry).
for _l in BOOK["lessons"]:
    for _n in _l["book"].get("names", []):
        if len(_n["w"]) > 1:
            co.DICT[_n["w"]] = _n["py"]
            co.MAXLEN = max(co.MAXLEN, len(_n["w"]))
HANDBOOK = {g["id"]: g for n in range(1, 7) for g in co.load(f"grammar/handbook-hsk{n}.json")}


def reading_of(v) -> str:
    return re.sub(r"\s+", " ", v["pinyinDisplay"].replace("…", "")).strip()


BASE = {(v["simplified"], reading_of(v)) for v in co.VOCAB if v["hskLevel"] <= 2}


def known_at(lid: str) -> set[tuple[str, str]]:
    out = set(BASE)
    for x in ORDER[:ORDER.index(lid) + 1]:
        for i in LESSONS[x]["newVocabIds"]:
            v = co.BY_ID[i]
            out.add((v["simplified"], reading_of(v)))
    return out


# A separable word opened up (发了两天烧, 住了一个星期的院) is the word the learner knows: its two characters are
# not glossed as words of their own (发 "gửi", 烧 "nấu"). Gap of 1-6 characters inside one clause.
DIRECTIONAL = {"起来", "下来", "上来", "过来", "回来", "进来", "出来", "下去", "上去", "过去", "回去", "进去", "出去"}


def split_parts(zh: str, known: set[tuple[str, str]]) -> set[str]:
    out = set()
    for w, _ in known:
        if len(w) == 2 and w[0] in zh and w[1] in zh:
            for m in re.finditer(re.escape(w[0]) + r"([\u3400-\u9fff]{1,6}?)" + re.escape(w[1]), zh):
                gap = m.group(1)
                if w[0] in gap or w[1] in gap:  # 照了一张照片 is 照 + 照片, not 照……片
                    continue
                if any(c in "了过一二两三四五六七八九十几个天次的" for c in gap) or (w in DIRECTIONAL and len(gap) <= 3):
                    out.update((w[0], w[1]))
    return out


def gloss(zh: str, py: str, known: set[tuple[str, str]], vi: str | None = None):
    seen, gl, at = set(), [], 0
    inside = split_parts(zh, known)
    for w, _ in co.segment(zh):
        start, at = at, at + len(w)
        if w in seen or w not in co.LEVEL or w in inside:
            continue
        r = co.reading_in_line(w, py)
        if r is None or (w, r) in known:
            continue
        lv, meaning = co.BY_READING[(w, r)][0], co.meaning_here(w, r, zh, start, vi)
        seen.add(w)
        gl.append([w, co.DICT.get(w, r) if len(co.READINGS[w]) == 1 else r, meaning, lv])
    return gl


def shuffled(pieces: list[str]) -> list[str]:
    """A fixed order that differs from the answer (the same every build)."""
    key = lambda p: hashlib.sha1(("|".join(pieces) + p).encode("utf-8")).hexdigest()
    out = sorted(pieces, key=key)
    if out == pieces and len(pieces) > 1:
        out = out[1:] + out[:1]
    return out


def compile_block(b):
    lid = b["id"]
    lesson = LESSONS.get(lid)
    if not lesson:
        raise SystemExit(f"unknown textbook lesson {lid}")
    known = known_at(lid)
    o = {"id": lid, "reviewStatus": REVIEW,
         "provenance": {"author": "HanPath", "basis": f"Từ và điểm ngôn ngữ của bài {lesson['ordinal']} sách 新HSK教程3 (2026); câu, hội thoại và bài đọc HanPath viết mới, không chép từ sách", "nativeReview": False},
         "sessions": [], "points": [], "dialogues": [], "reflexes": [], "frames": [], "exercises": [], "questions": [], "sentences": []}
    report = {"poly": [], "above": set(), "errors": []}
    mode, target = None, None

    def make_line(zh: str, vi: str, sp: str | None = None, given: str | None = None):
        py = given or co.to_pinyin(zh)
        line = {"sp": sp, "zh": zh, "py": py, "vi": vi} if sp else {"zh": zh, "py": py, "vi": vi}
        gl = gloss(zh, py, known, vi)
        if gl:
            line["gl"] = gl
            report["above"].update(g[0] for g in gl)
        if not given and any(c in co.POLY for c in zh):
            singles = [w for w, p in co.segment(zh) if p == "" and w in co.POLY]
            if singles:
                report["poly"].append(f"{zh} => {py}  [{''.join(singles)}]")
        return line

    for n, line in b["lines"]:
        where = f"hsk3-lessons.txt:{n}"
        if line.startswith("group "):
            h, ids = line[6:].split(":", 1)
            gid, title = h.split(" ", 1)
            o["sessions"].append({"id": gid, "titleVi": title.strip(), "vocabIds": ids.split()})
            mode = None
        elif re.match(r"^point \d+:", line):
            num, note = line[6:].split(":", 1)
            target = {"n": int(num), "noteVi": note.strip(), "examples": [], "wrong": [], "contrast": []}
            o["points"].append(target)
            mode = "point"
        elif line.startswith("- ") and mode == "point":
            body, given = co.split_py(line[2:])
            zh, _, vi = body.partition("|")
            target["examples"].append(make_line(zh.strip(), vi.strip(), None, given))
        elif line.startswith("wrong:") and mode == "point":
            body, given = co.split_py(line.split(":", 1)[1])
            parts = [p.strip() for p in body.split("|")]
            if len(parts) != 4:
                report["errors"].append(f"{where} wrong needs 错句 | 对句 | Việt | vì sao")
                continue
            target["wrong"].append({"bad": parts[0], **make_line(parts[1], parts[2], None, given), "whyVi": parts[3]})
        elif line.startswith("vs:") and mode == "point":
            body, given = co.split_py(line.split(":", 1)[1])
            parts = [p.strip() for p in body.split("|")]
            if len(parts) != 3:
                report["errors"].append(f"{where} vs needs 中文 | Việt | ghi chú")
                continue
            target["contrast"].append({**make_line(parts[0], parts[1], None, given), "noteVi": parts[2]})
        elif line.startswith("dialogue:"):
            title, _, ctx = line.split(":", 1)[1].partition("|")
            target = {"titleVi": title.strip(), "contextVi": ctx.strip(), "lines": []}
            if not ctx.strip():
                target.pop("contextVi")
            o["dialogues"].append(target)
            mode = "dialogue"
        elif line.startswith("reading:"):
            o["reading"] = {"titleVi": line.split(":", 1)[1].strip(), "lines": []}
            target, mode = o["reading"], "reading"
        elif line.startswith("sentence:"):
            # An easy sentence for a word page (the bank attaches it to every word it contains); not shown in the lesson.
            body, given = co.split_py(line.split(":", 1)[1])
            parts = [p.strip() for p in body.split("|")]
            if len(parts) != 3 or parts[0] not in co.BY_ID:
                report["errors"].append(f"{where} sentence needs v-id | 中文 | Việt")
                continue
            if co.BY_ID[parts[0]]["simplified"] not in parts[1]:
                report["errors"].append(f"{where} sentence does not contain {co.BY_ID[parts[0]]['simplified']}")
            o["sentences"].append({"v": parts[0], **make_line(parts[1], parts[2], None, given)})
            mode = None
        elif line.startswith("reflex:"):
            body, given = co.split_py(line.split(":", 1)[1])
            parts = [p.strip() for p in body.split("|")]
            if len(parts) < 3:
                report["errors"].append(f"{where} reflex needs prompt | zh | vi")
                continue
            r = {"promptVi": parts[0], **make_line(parts[1], parts[2], None, given)}
            if len(parts) > 3 and parts[3]:
                r["noteVi"] = parts[3]
            o["reflexes"].append(r)
            mode = None
        elif line.startswith("frame:"):
            fz, _, fv = line.split(":", 1)[1].partition("|")
            target = {"frameZh": fz.strip(), "frameVi": fv.strip(), "slots": []}
            if target["frameZh"].count("___") != 1:
                report["errors"].append(f"{where} frame needs exactly one ___")
            o["frames"].append(target)
            mode = "frame"
        elif line.startswith("- ") and mode == "frame":
            body, given = co.split_py(line[2:])
            slot, _, vi = body.partition("|")
            ln = make_line(target["frameZh"].replace("___", slot.strip()), vi.strip(), None, given)
            target["slots"].append({"zh": slot.strip(), "py": ln["py"], "vi": ln["vi"], **({"gl": ln["gl"]} if "gl" in ln else {})})
        elif line.startswith("order:"):
            body, given = co.split_py(line.split(":", 1)[1])
            seq, _, vi = body.partition("|")
            pieces = [p.strip() for p in seq.split("/") if p.strip()]
            zh = "".join(pieces)
            pieces = [re.sub(r"[。！？，]+$", "", p) for p in pieces]
            if len(pieces) < 3 or not vi.strip():
                report["errors"].append(f"{where} order needs 3+ pieces and Việt")
                continue
            o["exercises"].append({"kind": "order", "pieces": shuffled(pieces), **make_line(zh, vi.strip(), None, given)})
            mode = None
        elif line.startswith("choose:"):
            body, given = co.split_py(line.split(":", 1)[1])
            parts = [p.strip() for p in body.split("|")]
            if len(parts) != 4 or parts[0].count("___") != 1:
                report["errors"].append(f"{where} choose needs 句子(___) | *A / B | Việt | vì sao")
                continue
            opts = [x.strip() for x in parts[1].split("/")]
            right = [k for k, x in enumerate(opts) if x.startswith("*")]
            if len(right) != 1 or len(opts) < 2:
                report["errors"].append(f"{where} choose needs exactly one starred option")
                continue
            opts = [x.lstrip("*") for x in opts]
            answer = opts[right[0]]
            # The source writes the right option first; the learner sees them in a fixed order that does not give it away.
            opts = sorted(opts, key=lambda x: hashlib.sha1((parts[0] + "|" + x).encode("utf-8")).hexdigest())
            full = parts[0].replace("___", answer)
            o["exercises"].append({"kind": "choose", "gapZh": parts[0], "options": opts, "correct": opts.index(answer),
                                   **make_line(full, parts[2], None, given), "whyVi": parts[3]})
            mode = None
        elif line.startswith("translate:"):
            body, given = co.split_py(line.split(":", 1)[1])
            parts = [p.strip() for p in body.split("|")]
            if len(parts) < 2:
                report["errors"].append(f"{where} translate needs Việt | 中文")
                continue
            ex = {"kind": "translate", "promptVi": parts[0], **make_line(parts[1], parts[0], None, given)}
            if len(parts) > 2 and parts[2]:
                ex["whyVi"] = parts[2]
            o["exercises"].append(ex)
            mode = None
        elif line.startswith("ask:"):
            body, given = co.split_py(line.split(":", 1)[1])
            parts = [p.strip() for p in body.split("|")]
            if len(parts) != 3:
                report["errors"].append(f"{where} ask needs 问题 | 答案 | Việt")
                continue
            q = make_line(parts[0], "", None, None)
            a = make_line(parts[1], parts[2], None, given)
            o["questions"].append({"qZh": q["zh"], "qPy": q["py"], **({"qGl": q["gl"]} if "gl" in q else {}), **a})
            mode = None
        elif mode == "dialogue":
            body, given = co.split_py(line)
            m = re.match(r"^([^:：|]{1,12})[:：]\s*(.+?)\s*\|\s*(.+)$", body)
            if not m:
                report["errors"].append(f"{where} dialogue line needs 'Speaker: 中文 | Việt'")
                continue
            target["lines"].append(make_line(m.group(2), m.group(3), m.group(1).strip(), given))
        elif mode == "reading":
            body, given = co.split_py(line)
            zh, _, vi = body.partition("|")
            if not vi.strip():
                report["errors"].append(f"{where} reading line needs '中文 | Việt'")
                continue
            target["lines"].append(make_line(zh.strip(), vi.strip(), None, given))
        else:
            report["errors"].append(f"{where} unexpected line: {line[:40]}")

    want = lesson["newVocabIds"]
    ids = [i for s in o["sessions"] for i in s["vocabIds"]]
    if ids != want:
        missing = [co.BY_ID[i]["simplified"] for i in want if i not in ids]
        extra = [i for i in ids if i not in want]
        report["errors"].append(f"groups must list the lesson words once, in book order: missing {missing} extra {extra}"
                                + ("" if missing or extra else " (order differs)"))
    for s in o["sessions"]:
        if len(s["vocabIds"]) > 10:
            report["errors"].append(f"group {s['id']} has {len(s['vocabIds'])} words")
    # Every language point of the book has a note and examples; with the handbook entries there are 4-8 or more.
    book_points = {p["n"]: p for p in lesson["book"]["points"]}
    have = {p["n"] for p in o["points"]}
    for n in book_points:
        if n not in have:
            report["errors"].append(f"point {n} ({book_points[n]['nameZh']}) has no note")
    for p in o["points"]:
        bp = book_points.get(p["n"])
        if not bp:
            report["errors"].append(f"point {p['n']} is not in the book's contents")
            continue
        hb = sum(len(u.get("examples", [])) for i in bp["grammarIds"] for u in HANDBOOK.get(i, {}).get("usages", []))
        if len(p["examples"]) < 2 or len(p["examples"]) + hb < 4:
            report["errors"].append(f"point {p['n']}: {len(p['examples'])} examples here and {hb} in the handbook")
        if not (p["wrong"] or p["contrast"] or any(HANDBOOK.get(i, {}).get("commonErrors") for i in bp["grammarIds"])):
            report["errors"].append(f"point {p['n']}: no wrong/contrast pair here or in the handbook")
    o["points"].sort(key=lambda p: p["n"])
    if not o["dialogues"] or "reading" not in o:
        report["errors"].append("needs at least one dialogue and a reading")
    text = " ".join(l["zh"] for d in o["dialogues"] for l in d["lines"]) + " " + " ".join(l["zh"] for l in o.get("reading", {}).get("lines", []))
    unused = [co.BY_ID[i]["simplified"] for i in want if co.BY_ID[i]["simplified"] not in text]
    for k in ("frames", "exercises", "questions", "reflexes", "sentences"):
        if not o[k]:
            o.pop(k)
    return o, report, unused, len(want)


def main(only):
    os.makedirs(OUT_DIR, exist_ok=True)
    written, failed = [], False
    for b in co.parse(SRC):
        if only and b["id"] not in only:
            continue
        o, rep, unused, total = compile_block(b)
        nex = sum(len(p["examples"]) for p in o["points"])
        print(f"--- {o['id']}: {len(o['sessions'])} groups, {len(o['points'])} points ({nex} examples), "
              f"{sum(len(d['lines']) for d in o['dialogues'])} dialogue lines, {len(o.get('reading', {}).get('lines', []))} reading lines, "
              f"{len(o.get('exercises', []))} exercises; lesson words in the texts {total - len(unused)}/{total}")
        for e in rep["errors"]:
            print("  ERROR", e)
            failed = True
        for p in rep["poly"]:
            print("  check", p)
        if rep["above"]:
            print("  glossed:", " ".join(sorted(rep["above"])))
        if unused:
            print("  not in dialogue/reading:", " ".join(unused))
        with open(os.path.join(OUT_DIR, o["id"] + ".json"), "w", encoding="utf-8", newline="\n") as fh:
            json.dump(o, fh, ensure_ascii=False, indent=1)
            fh.write("\n")
        written.append(o["id"])
    have = {f[:-5] for f in os.listdir(OUT_DIR) if f.endswith(".json") and f != "index.json"}
    with open(os.path.join(OUT_DIR, "index.json"), "w", encoding="utf-8", newline="\n") as fh:
        json.dump({"lessons": [l for l in ORDER if l in have]}, fh, ensure_ascii=False, indent=1)
        fh.write("\n")
    r = subprocess.run(["node", os.path.join(ROOT, "scripts", "v4", "finalize.ts"), "--dir=textbook-2026/lessons", *written], cwd=ROOT)
    if failed or r.returncode:
        sys.exit(1)


if __name__ == "__main__":
    main(set(sys.argv[1:]))
