"""Compile "Thực hành giao tiếp" for the 新HSK教程3 lessons: two-person dialogues to practise with a classmate, and
guides for the kinds of exercise the book sets. Source: content/textbook-2026/hsk3-practice.txt. Output:
public/data/curriculum/textbook-2026/practice/<lessonId>.json (+ index.json), then scripts/v4/finalize.ts on them.

Everything here is HanPath's own writing. The book's own exercises are not checked against the book (no exercise
pages), so the guides are HanPath practice and say so; they never name a page or an exercise number of the book.

  === nhsk2026-h3-01
  scene: Tiêu đề | Bối cảnh tiếng Việt | vai A | vai B         a dialogue; the first one of a lesson must be the easiest
  A: 中文 | Việt [| mở|hỏi lại|đáp|kết]                       a turn; the last field marks how the turn works
  ~ 中文 | Việt                                                another way to say the turn above
  guide: pair|picture|qa|complete|fill|order|read|retell|grammar | Tiêu đề | Yêu cầu (HanPath viết)
  use: 词, 结构 ...                                            words and structures to use
  step: Cách làm, từng bước
  model: @2                                                    scene 2 of this lesson is the model, or lines:
  model: A: 中文 | Việt     model: 中文 | Việt
  why: vì sao trả lời như vậy
  also: 中文 | Việt | ghi chú                                  another right answer
  mistake: 错句 | 对句 | Việt | vì sao

Difficulty: a word is familiar when it is in the HSK 2.0 list the learner studied (HSK 1-2 of the new standard minus
the bridge words), a bridge word of tier 1 (a compound of characters the old lists had: 电话, 没有) or one the course
has shown by this lesson, or a word of this or an earlier textbook lesson.
Other words are glossed; a turn may have at most 2 of them and a lesson at most 2 words of HSK 5-6.

Run: python scripts/textbook2026/compile_practice.py [nhsk2026-h3-01 ...]
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import compile_lessons as cl  # noqa: E402  (segmentation, pinyin, names and glosses of the textbook lessons)

co = cl.co
ROOT = cl.ROOT
SRC = os.path.join(ROOT, "content", "textbook-2026", "hsk3-practice.txt")
OUT_DIR = os.path.join(cl.DATA, "curriculum", "textbook-2026", "practice")
LESSON_DIR = cl.OUT_DIR
FUNCS = {"mở": "open", "hỏi lại": "ask", "đáp": "answer", "kết": "close"}
TYPES = {"pair", "picture", "qa", "complete", "fill", "order", "read", "retell", "grammar"}

# People in the practice dialogues: one token with capitalised pinyin, never glossed.
NAMES = {"小林": "Xiǎo Lín", "小王": "Xiǎo Wáng", "小李": "Xiǎo Lǐ", "小张": "Xiǎo Zhāng", "小刘": "Xiǎo Liú",
         "小陈": "Xiǎo Chén", "大卫": "Dàwèi", "安娜": "Ānnà", "玛丽": "Mǎlì", "阿明": "Ā Míng", "阿兰": "Ā Lán", "小月": "Xiǎo Yuè"}
for _w, _p in NAMES.items():
    co.DICT[_w] = _p
    co.MAXLEN = max(co.MAXLEN, len(_w))

BG = co.load("curriculum/v4/background-hsk2.json")
# Bridge words of tier 1 are compounds of characters the HSK 2.0 lists had (电话, 没有, 这里): readable, so not glossed.
BRIDGE = {w["id"] for w in BG["words"] if w["tier"] != 1}
FIRST_USE = BG["textbookFirstUse"]
ID_OF = {}
for v in [*co.VOCAB, *cl.EXTRA_VOCAB]:
    ID_OF.setdefault((v["simplified"], cl.reading_of(v)), v["id"])


def familiar_at(lid: str) -> set[tuple[str, str]]:
    pos = cl.ORDER.index(lid)
    out = set()
    for v in co.VOCAB:
        if v["hskLevel"] > 2:
            continue
        if v["id"] in BRIDGE and not (FIRST_USE.get(v["id"]) in cl.ORDER and cl.ORDER.index(FIRST_USE[v["id"]]) <= pos):
            continue
        out.add((v["simplified"], cl.reading_of(v)))
    for x in cl.ORDER[:pos + 1]:
        for i in cl.LESSONS[x]["newVocabIds"]:
            v = co.BY_ID[i]
            out.add((v["simplified"], cl.reading_of(v)))
    return out


def grams(s: str, n: int = 3) -> set[str]:
    t = re.sub(r"[^\u3400-\u9fff]", "", s)
    for name in NAMES:
        t = t.replace(name, "")
    return {t[i:i + n] for i in range(len(t) - n + 1)}


def similarity(a: str, b: str) -> float:
    x, y = grams(a), grams(b)
    return len(x & y) / max(1, min(len(x), len(y)))


def compile_block(b, all_texts):
    lid = b["id"]
    lesson = cl.LESSONS.get(lid)
    if not lesson:
        raise SystemExit(f"unknown textbook lesson {lid}")
    known = familiar_at(lid)
    lesson_words = [co.BY_ID[i]["simplified"] for i in lesson["newVocabIds"]]
    marks = sorted({f for p in lesson["book"]["points"] for f in point_forms(p["nameZh"])}, key=lambda f: (-len(f), f))
    o = {"id": lid, "reviewStatus": cl.REVIEW,
         "provenance": {"author": "HanPath", "official": False, "nativeReview": False,
                        "basis": f"Tình huống và bài luyện HanPath soạn cho bài {lesson['ordinal']} sách 新HSK教程3 (2026), dùng từ và điểm ngữ pháp của bài; không chép hội thoại hay bài tập của sách"},
         "marks": {"words": lesson_words, "grammar": marks}, "dict": {}, "scenes": [], "guides": []}
    rep = {"errors": [], "warnings": [], "poly": [], "rare": set(), "above": set()}
    line_target, guide = None, None

    def line(zh: str, vi: str, given: str | None, sp: str | None = None, where: str = ""):
        zh, vi = zh.strip(), vi.strip()
        py = given or co.to_pinyin(zh)
        out = {"sp": sp, "zh": zh, "py": py, "vi": vi} if sp else {"zh": zh, "py": py, "vi": vi}
        gl = cl.gloss(zh, py, known)
        if gl:
            out["gl"] = gl
            rep["above"].update(g[0] for g in gl)
            if len(gl) > 2:
                rep["errors"].append(f"{where} {len(gl)} unfamiliar words in one turn: {' '.join(g[0] for g in gl)}")
            for g in gl:
                if g[3] >= 5:
                    rep["rare"].add(g[0])
        if not vi:
            rep["errors"].append(f"{where} no Vietnamese")
        tokens = [w for w, _ in co.segment(zh)]
        out["tk"] = tokens
        inside = cl.split_parts(zh, known)
        for w in tokens:
            if w in co.LEVEL and w not in o["dict"] and w not in inside:
                r = co.reading_in_line(w, py)
                if r and (w, r) in co.BY_READING:
                    lv, meaning = co.BY_READING[(w, r)]
                    entry = [co.DICT.get(w, r) if len(co.READINGS[w]) == 1 else r, meaning, lv]
                    if (w, r) in ID_OF:
                        entry.append(ID_OF[(w, r)])
                    o["dict"][w] = entry
        if not given and any(c in co.POLY for c in zh):
            singles = [w for w, p in co.segment(zh) if p == "" and w in co.POLY]
            if singles:
                rep["poly"].append(f"{zh} => {py}  [{''.join(singles)}]")
        return out

    for n, raw in b["lines"]:
        where = f"hsk3-practice.txt:{n}"
        body, given = co.split_py(raw)
        if raw.startswith("scene:"):
            parts = [p.strip() for p in raw.split(":", 1)[1].split("|")]
            if len(parts) != 4:
                rep["errors"].append(f"{where} scene needs Tiêu đề | Bối cảnh | vai A | vai B")
                continue
            o["scenes"].append({"titleVi": parts[0], "contextVi": parts[1], "roles": {"A": parts[2], "B": parts[3]}, "lines": []})
            line_target, guide = o["scenes"][-1]["lines"], None
        elif raw.startswith("guide:"):
            parts = [p.strip() for p in raw.split(":", 1)[1].split("|")]
            if len(parts) != 3 or parts[0] not in TYPES:
                rep["errors"].append(f"{where} guide needs type | Tiêu đề | Yêu cầu (type in {sorted(TYPES)})")
                continue
            guide = {"type": parts[0], "titleVi": parts[1], "taskVi": parts[2], "use": [], "steps": [], "model": [], "also": [], "mistakes": []}
            o["guides"].append(guide)
            line_target = None
        elif guide is not None and raw.startswith(("use:", "step:", "why:", "model:", "also:", "mistake:")):
            key, rest = raw.split(":", 1)
            rest = rest.strip()
            if key == "use":
                guide["use"] += [x.strip() for x in re.split(r"[,，]", rest) if x.strip()]
            elif key == "step":
                guide["steps"].append(rest)
            elif key == "why":
                guide["whyVi"] = rest
            elif key == "model":
                if re.fullmatch(r"@\d", rest):
                    guide["scene"] = int(rest[1:]) - 1
                else:
                    mb, mg = co.split_py(rest)
                    m = re.match(r"^([AB])[:：]\s*(.+)$", mb)
                    sp, text = (m.group(1), m.group(2)) if m else (None, mb)
                    zh, _, vi = text.partition("|")
                    guide["model"].append(line(zh, vi, mg, sp, where))
            elif key == "also":
                ab, ag = co.split_py(rest)
                p = [x.strip() for x in ab.split("|")]
                if len(p) != 3:
                    rep["errors"].append(f"{where} also needs 中文 | Việt | ghi chú")
                    continue
                guide["also"].append({**line(p[0], p[1], ag, None, where), "noteVi": p[2]})
            elif key == "mistake":
                mb, mg = co.split_py(rest)
                p = [x.strip() for x in mb.split("|")]
                if len(p) != 4:
                    rep["errors"].append(f"{where} mistake needs 错句 | 对句 | Việt | vì sao")
                    continue
                guide["mistakes"].append({"bad": p[0], **line(p[1], p[2], mg, None, where), "whyVi": p[3]})
        elif raw.startswith("~") and line_target:
            zh, _, vi = body[1:].partition("|")
            line_target[-1].setdefault("alt", []).append(line(zh, vi, given, None, where))
        elif line_target is not None and re.match(r"^[AB][:：]", raw):
            sp, text = body[0], body[2:]
            p = [x.strip() for x in text.split("|")]
            if len(p) not in (2, 3) or (len(p) == 3 and p[2] not in FUNCS):
                rep["errors"].append(f"{where} turn needs A: 中文 | Việt [| {' / '.join(FUNCS)}]")
                continue
            t = line(p[0], p[1], given, sp, where)
            if len(p) == 3:
                t["fn"] = FUNCS[p[2]]
            line_target.append(t)
        else:
            rep["errors"].append(f"{where} unexpected line: {raw[:40]}")

    # Checks of the lesson as a whole.
    if not 3 <= len(o["scenes"]) <= 5:
        rep["errors"].append(f"{len(o['scenes'])} scenes (3-5 wanted)")
    diff = []
    for k, s in enumerate(o["scenes"], 1):
        n = len(s["lines"])
        if not 6 <= n <= 12:
            rep["errors"].append(f"scene {k} has {n} turns (6-12)")
        if {l["sp"] for l in s["lines"]} != {"A", "B"}:
            rep["errors"].append(f"scene {k}: both A and B must speak")
        fns = {l.get("fn") for l in s["lines"]}
        if "open" not in fns or "close" not in fns:
            rep["errors"].append(f"scene {k}: mark one opening (mở) and one closing (kết) turn")
        unfamiliar = {g[0] for l in s["lines"] for g in l.get("gl", [])}
        chars = sum(len(re.sub(r"[^\u3400-\u9fff]", "", l["zh"])) for l in s["lines"]) / max(1, n)
        used = {w for w in lesson_words if any(w in t for l in s["lines"] for t in l["tk"])}
        if len(used) < 3:
            rep["errors"].append(f"scene {k} uses {len(used)} words of the lesson (3+ wanted)")
        s["unfamiliar"] = len(unfamiliar)
        diff.append((len(unfamiliar), chars, k))
    if diff and (diff[0][0] > min(d[0] for d in diff) or diff[0][1] > min(d[1] for d in diff[1:] or [diff[0]]) + 3):
        rep["errors"].append(f"scene 1 is not the easiest: (unfamiliar, chars/turn) = {[(d[0], round(d[1], 1)) for d in diff]}")
    if not any(l.get("fn") == "ask" for s in o["scenes"] for l in s["lines"]):
        rep["errors"].append("no turn marked hỏi lại (asking again / checking) in the lesson")
    if len(rep["rare"]) > 2:
        rep["errors"].append(f"HSK 5-6 words: {' '.join(sorted(rep['rare']))} (at most 2 a lesson)")
    texts = [" ".join(l["zh"] for l in s["lines"]) for s in o["scenes"]]
    for i in range(len(texts)):
        for j in range(i + 1, len(texts)):
            sim = similarity(texts[i], texts[j])
            if sim > 0.3:
                rep["errors"].append(f"scenes {i + 1} and {j + 1} share {sim:.0%} of their 3-character runs")
        for name, other in all_texts:
            sim = similarity(texts[i], other)
            if sim > 0.35:
                rep["errors"].append(f"scene {i + 1} repeats {name} ({sim:.0%})")
    for g in o["guides"]:
        if "scene" in g and not 0 <= g["scene"] < len(o["scenes"]):
            rep["errors"].append(f"guide {g['titleVi']}: no scene {g['scene'] + 1}")
        if not g["steps"] or not (g["model"] or "scene" in g) or "whyVi" not in g:
            rep["errors"].append(f"guide {g['titleVi']}: needs step, model and why")
        for k in ("model", "also", "mistakes", "use"):
            if not g[k]:
                g.pop(k)
    if len(o["guides"]) < 2:
        rep["errors"].append(f"{len(o['guides'])} guides (2+ wanted)")
    all_lines = [l["zh"] for s in o["scenes"] for l in s["lines"]]
    tokens = {w for s in o["scenes"] for l in s["lines"] for w in l["tk"]}
    # A lesson word inside a longer token counts (服务 in 服务员, 尝 in 尝尝); those tokens are marked too.
    unused = [w for w in lesson_words if not any(w in t for t in tokens)]
    o["marks"]["words"] = sorted({t for t in tokens if t in lesson_words or (len(t) > 1 and any(w in t and (len(w) > 1 or t == w * 2) for w in lesson_words))})
    points_used = [p["n"] for p in lesson["book"]["points"] if any(form_hits(t, point_forms(p["nameZh"])) for t in all_lines)]
    return o, rep, unused, points_used, diff


# Pieces too common to mark on their own: 就 or 在 alone is in almost every line, mostly not as the lesson's point.
STOP_ALONE = set("了的不没也都一还在上下中对吗啊就来起从再先前后又") | {"不是", "什么", "来说"}
GRAMMAR_TERMS = ("数词", "量词", "名词", "动词", "形容词")


def point_forms(name: str) -> list[str]:
    """The forms of a language point that a line can show, for the light grammar mark in the practice dialogues.

    A form is one word (看上去, 把) or pieces with a gap. "……" is a gap that may cross a comma, where the book's
    pattern has one (如果……，就……); "…" stays inside one clause (在…上, 了…就, 对…来说). Optional pieces (以外) give
    forms with and without them; a+b joins alternatives (也/都+不/没 gives 也不, 都没...). A piece that is not a
    common word also stands alone (如果, 的话, 以外); common ones (就, 在, 也不) only count inside their pattern."""
    common = lambda x: all(ch in STOP_ALONE for ch in x) or x in STOP_ALONE
    forms: set[str] = {"被"} if name.startswith("被动句") else set()  # the one point named without its word
    for m in re.finditer(r"“([^”]+)”", name):
        q = m.group(1)
        if any(t in q for t in GRAMMAR_TERMS):
            continue
        q = re.sub(r"[A-Za-z×]", "…", q)
        pieces, wide = [], False  # wide: a comma in the gap before the next piece
        for part in re.split(r"((?:…+|[，,？?])+)", q):
            if re.fullmatch(r"(?:…+|[，,？?])+", part or "x"):
                wide = wide or bool(re.search(r"[，,]", part))
                continue
            optional = bool(re.fullmatch(r"[（(][^）)]*[）)]", part.strip()))
            part = part.strip("（）()") if optional else re.sub(r"[（(][^）)]*[）)]", "", part)
            if not re.search(r"[\u3400-\u9fff]", part):
                continue
            alts = [""]
            for seg in re.split(r"[+＋]", part):
                choices = [c for c in re.split(r"[／/]", re.sub(r"[^\u3400-\u9fff／/]", "", seg)) if c]
                alts = [x + c for x in alts for c in choices] if choices else alts
            pieces.append((alts, optional, wide))
            wide = False
        combos = [[]]  # each: [(text, wide gap before it)]
        for alts, optional, w in pieces:
            taken = [c + [(a, w)] for c in combos for a in alts]
            # skipping an optional piece hands its comma on to the gap after it
            combos = taken + ([c + [None] for c in combos] if optional else [])
        for c in combos:
            out, carry = [], False
            for x in c:
                if x is None:
                    carry = True
                    continue
                out.append((x[0], x[1] or carry))
                carry = False
            if len(out) == 1:
                if not common(out[0][0]):
                    forms.add(out[0][0])
            elif out:
                forms.add(out[0][0] + "".join(("……" if w else "…") + t for t, w in out[1:]))
        for alts, _, _ in pieces:
            forms.update(a for a in alts if len(a) > 1 and not common(a))
    return sorted(forms)


def form_hits(zh: str, forms: list[str]) -> list[tuple[int, int]]:
    """Where the forms show in a line; the same rule as grammarMarks in PairPractice.tsx."""
    out = []
    for f in forms:
        bits = re.split(r"(……|…)", f)
        i = zh.find(bits[0])
        while i >= 0:
            hits, at = [(i, i + len(bits[0]))], i + len(bits[0])
            for k in range(1, len(bits), 2):
                wide, piece = bits[k] == "……", bits[k + 1]
                j = zh.find(piece, at)
                gap = zh[at:j] if j >= 0 else ""
                if j < 0 or len(gap) > (12 if wide else 8) or re.search(r"[。！？；!?;]" if wide else r"[，,。！？；!?;]", gap):
                    hits = []
                    break
                hits.append((j, j + len(piece)))
                at = j + len(piece)
            out += hits
            i = zh.find(bits[0], i + 1)
    return out


def main(only):
    os.makedirs(OUT_DIR, exist_ok=True)
    blocks = co.parse(SRC)
    # Texts the practice must not repeat: the lesson dialogues and readings of every textbook lesson.
    lesson_texts = []
    for f in sorted(os.listdir(LESSON_DIR)):
        if f.startswith("nhsk2026-"):
            ov = json.load(open(os.path.join(LESSON_DIR, f), encoding="utf-8"))
            for d in ov.get("dialogues", []):
                lesson_texts.append((f"{f[:-5]} dialogue {d['titleVi']}", " ".join(l["zh"] for l in d["lines"])))
            if ov.get("reading"):
                lesson_texts.append((f"{f[:-5]} reading", " ".join(l["zh"] for l in ov["reading"]["lines"])))
    written, failed, seen = [], False, []
    for b in blocks:
        if only and b["id"] not in only:
            continue
        o, rep, unused, points_used, diff = compile_block(b, lesson_texts + seen)
        seen += [(f"{o['id']} scene {k}", " ".join(l["zh"] for l in s["lines"])) for k, s in enumerate(o["scenes"], 1)]
        nturn = sum(len(s["lines"]) for s in o["scenes"])
        total = len(o["marks"]["words"])
        print(f"--- {o['id']}: {len(o['scenes'])} scenes ({nturn} turns), {len(o['guides'])} guides "
              f"[{', '.join(g['type'] for g in o['guides'])}]; lesson words used {total - len(unused)}/{total}; "
              f"points with a fixed word seen: {points_used}")
        print("  difficulty (unfamiliar words, chars/turn):", [(d[0], round(d[1], 1)) for d in diff])
        for k, s in enumerate(o["scenes"], 1):
            print(f"  scene {k}:", " ".join(sorted({g[0] for l in s["lines"] for g in l.get("gl", [])})) or "-")
        for e in rep["errors"]:
            print("  ERROR", e)
            failed = True
        for p in rep["poly"]:
            print("  check", p)
        if rep["above"]:
            print("  glossed:", " ".join(sorted(rep["above"])))
        if unused:
            print("  lesson words not used:", " ".join(unused))
        with open(os.path.join(OUT_DIR, o["id"] + ".json"), "w", encoding="utf-8", newline="\n") as fh:
            json.dump(o, fh, ensure_ascii=False, separators=(",", ":"))
            fh.write("\n")
        written.append(o["id"])
    have = {f[:-5] for f in os.listdir(OUT_DIR) if f.endswith(".json") and f != "index.json"}
    with open(os.path.join(OUT_DIR, "index.json"), "w", encoding="utf-8", newline="\n") as fh:
        json.dump({"lessons": [l for l in cl.ORDER if l in have]}, fh, ensure_ascii=False, indent=1)
        fh.write("\n")
    if written:
        r = subprocess.run(["node", os.path.join(ROOT, "scripts", "v4", "finalize.ts"), "--dir=textbook-2026/practice", "--compact", *written], cwd=ROOT)
        failed = failed or r.returncode != 0
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    main(set(sys.argv[1:]))
