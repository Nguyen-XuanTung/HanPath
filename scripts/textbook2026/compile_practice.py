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
import unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import compile_lessons as cl  # noqa: E402  (segmentation, pinyin, names and glosses of the textbook lessons)
from senses import DEM_BEFORE, NUM_BEFORE, SENSE_CUES, best_cue, gloss_vi, head_of, short_meaning, whole  # noqa: E402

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

# The HSK 3.0 track (hp3-hN-NN lessons, levels 1-2 and 4-6): content/v4/practice/hskN.txt ->
# public/data/curriculum/v4/practice/<lessonId>.json (+ index.json). Same syntax and checks, with these differences:
# 2-4 scenes, turns by level (TURNS), words familiar = the words of every hp3 lesson up to this one, grammar marks from
# the headwords of the lesson's grammar points (head_forms), and the basis names the syllabus track, not a book.
V4_SRC_DIR = os.path.join(ROOT, "content", "v4", "practice")
V4_OUT = os.path.join(cl.DATA, "curriculum", "v4", "practice")
V4_ORDER = list(co.LESSONS)
TURNS = {1: (4, 8), 2: (5, 10), 3: (6, 12), 4: (6, 12), 5: (6, 12), 6: (6, 12)}
HANDBOOK = {e["id"]: e for n in range(1, 7) for e in co.load(f"grammar/handbook-hsk{n}.json")}

BG = co.load("curriculum/v4/background-hsk2.json")
# Bridge words of tier 1 are compounds of characters the HSK 2.0 lists had (电话, 没有, 这里): readable, so not glossed.
BRIDGE = {w["id"] for w in BG["words"] if w["tier"] != 1}
FIRST_USE = BG["textbookFirstUse"]
ID_OF = {}
BY_FORM_READING: dict[tuple[str, str], list[dict]] = {}
for v in [*co.VOCAB, *cl.EXTRA_VOCAB]:
    ID_OF.setdefault((v["simplified"], cl.reading_of(v)), v["id"])
    BY_FORM_READING.setdefault((v["simplified"], cl.reading_of(v)), []).append(v)

# Which entry and which sense a word has in a line: the rules of chooseHomograph and glossVi in
# scripts/build-sentence-bank.ts, with the same rule file, content/v4/homographs.txt (entries with the same form and
# reading: 会 "biết" / "cuộc họp"; senses of one entry: 接 "nghe máy" / "đón"). Keep the two in step.
HOMOGRAPHS: dict[str, tuple[list[str], bool]] = {}
for raw in open(os.path.join(cl.ROOT, "content", "v4", "homographs.txt"), encoding="utf-8"):
    raw = raw.strip()
    cues_of = lambda t: [c.strip().lower() for c in t.split(";") if c.strip()]
    if m := re.match(r"^(v-\d+)\s+\S+\s*(\*)?\s*\|\s*(.*)$", raw):
        HOMOGRAPHS[m[1]] = (cues_of(m[3]), bool(m[2]))
NUMBER_UNITS = set("百千万亿")
POS = {v["id"]: v.get("pos", "") for v in [*co.VOCAB, *cl.EXTRA_VOCAB]}
FORMS: dict[str, list[dict]] = {}
for v in [*co.VOCAB, *cl.EXTRA_VOCAB]:
    FORMS.setdefault(v["simplified"], []).append(v)
is_measure = lambda i: "量" in POS.get(i, "")
mainly_measure = lambda i: POS.get(i, "").startswith("量")
only_measure = lambda i: all("量" in x for x in re.split(r"[、,，]", re.sub(r"[（）()]", "", POS.get(i, ""))))


def cue_hit(i: str, vi: str, taken: str) -> int:
    cues = HOMOGRAPHS[i][0]
    for neg in [c for c in cues if c.startswith("-")]:
        vi = " ".join(vi.split(neg[1:].strip()))
    return max([len(c) for c in cues if not c.startswith("-") and whole(c, vi) and not whole(c, taken)] or [0])


def choose_entry(ids: list[str], zh: str, vi: str, prev: str | None, nxt: str | None, taken: str) -> list[str]:
    if len(ids) < 2 or not all(i in HOMOGRAPHS for i in ids):
        return ids
    c = ids
    counts_next = nxt is not None and (nxt in NUMBER_UNITS or any(mainly_measure(v["id"]) for v in FORMS.get(nxt, [])))
    rng = prev == "一" and "一两" in zh
    measure_ctx = prev is not None and not counts_next and not rng and (
        prev in NUM_BEFORE or (prev in DEM_BEFORE and not any("数" in POS.get(i, "") for i in c)))
    if measure_ctx and any(is_measure(i) for i in c):
        c = [i for i in c if is_measure(i)]
    if (counts_next or rng) and any(not only_measure(i) for i in c):
        c = [i for i in c if not only_measure(i)]
    if len(c) == 1:
        return c
    v = unicodedata.normalize("NFC", vi).lower()
    hits = [cue_hit(i, v, taken) for i in c]
    if max(hits) > 0 and hits.count(max(hits)) == 1:
        return [c[hits.index(max(hits))]]
    preferred = [i for i in c if HOMOGRAPHS[i][1]]
    if len(preferred) == 1:
        return preferred
    if not measure_ctx:
        rest = [i for i in c if not only_measure(i)]
        if len(rest) == 1:
            return rest
    return []


# Separable words, as the vocabulary itself names them ("睡觉 là động từ ly hợp"), and directional complements.
def says_separable(v: dict) -> bool:
    """The entry's own notes call it ly hợp: in the sentence of a mention, the Chinese named is the word itself or
    none ("Vì là động từ ly hợp"), not another word (帮忙 in the notes of 帮助), and it is no "khác với" contrast."""
    t = json.dumps(v, ensure_ascii=False)
    for m in re.finditer(r"ly hợp", t):
        sentence = re.split(r'[.!?"]\s', t[max(0, m.start() - 120):m.start()])[-1]
        if re.search(r"khác với|không phải", sentence):
            continue
        runs = re.findall(r"[\u3400-\u9fff]+", sentence)
        if not runs or any(v["simplified"] in r for r in runs):
            return True
    return False


# Verb + result 见/到/开/懂 (听见, 得到, 打开, 听懂), opened by 不/得 like a directional complement: 听不见, 打不开.
RESULTATIVE = {v["simplified"] for v in co.VOCAB if len(v["simplified"]) == 2 and v["simplified"][1] in "见到开懂"
               and "动" in v.get("pos", "") and any("动" in POS.get(x["id"], "") for x in FORMS.get(v["simplified"][0], []))}
SEPARABLE = {v["simplified"] for v in [*co.VOCAB, *cl.EXTRA_VOCAB]
             if len(v["simplified"]) == 2 and "动" in v.get("pos", "") and says_separable(v)} | cl.DIRECTIONAL | RESULTATIVE


def split_words(tokens: list[str], known: set[tuple[str, str]]) -> dict[int, str]:
    """Token positions of a separable word opened up in the line -> that word: 住了几天院, 上了课, 起不来. As the
    sentence bank: both parts are one-character tokens in one clause, the gap holds 了/过/a number/个/天/次/的 and
    neither character. A directional complement opens only for 不/得 (起不来) or a short object after a verb (下起雨来),
    a verb with its result only for 不/得 (听不见)."""
    words = {w for w, _ in known} & SEPARABLE
    out = {}
    knownw = {w for w, _ in known}
    for i, a in enumerate(tokens):
        if len(a) != 1 or not ("\u3400" <= a <= "\u9fff"):
            continue
        if i + 1 < len(tokens) and len(tokens[i + 1]) == 2 and tokens[i + 1][0] == a and tokens[i + 1] in knownw:
            out[i] = tokens[i + 1]  # 散散步, 聊聊天: the doubled verb belongs to the word
            continue
        gap = ""
        for j in range(i + 1, len(tokens)):
            b = tokens[j]
            if not all("\u3400" <= ch <= "\u9fff" for ch in b):
                break
            w = a + b
            if gap and len(b) == 1 and w in words and a not in gap and b not in gap:
                if w in RESULTATIVE and w not in cl.DIRECTIONAL:
                    opened = gap in ("不", "得")
                elif w in cl.DIRECTIONAL:
                    opened = gap in ("不", "得") or (len(gap) <= 2 and i > 0 and not re.search(r"[了过个的一二两三四五六七八九十几天次是不]", gap))
                else:
                    opened = re.search(r"[了过一二两三四五六七八九十几个天次的]", gap) is not None
                if opened:
                    out[i], out[j] = w, w
                    break
            gap += b
            if len(gap) > 6:
                break
    return out


def word_in_line(tokens: list[str], k: int, zh: str, py: str, vi: str, undecided: list[str]):
    """[pinyin, meaning, HSK level, id] of tokens[k] as the line uses it, or None if it is no dictionary word."""
    w = tokens[k]
    start = sum(len(t) for t in tokens[:k])
    r = co.reading_in_line(w, py)
    if r is None and w in co.READINGS:  # 的 de and 得 dé in one line: the clause of the word tells
        zc, pc = re.split(r"[，。！？；：]", zh.rstrip("，。！？；：")), re.split(r"[,.!?;:]\s*", py.strip(" ,.!?;:"))
        if len(zc) == len(pc):
            r = co.reading_in_line(w, pc[len(re.split(r"[，。！？；：]", zh[:start])) - 1])
        if r is None:
            undecided.append(f"{w}: reading not told in {zh}")
    cands = BY_FORM_READING.get((w, r), []) if r else []
    if not cands:
        return None
    han = lambda ch: bool(ch) and "\u3400" <= ch <= "\u9fff"
    prev = zh[start - 1] if start > 0 and han(zh[start - 1]) else None
    nxt = tokens[k + 1] if k + 1 < len(tokens) and han(tokens[k + 1][:1]) else None
    taken = " ; ".join(v["viMeaning"] for t in tokens if t != w and len(t) > 1 and w in t for v in FORMS.get(t, []))
    ids = choose_entry([v["id"] for v in cands], zh, vi, prev, nxt, unicodedata.normalize("NFC", taken).lower())
    if len(ids) != 1:
        if len(cands) > 1:
            undecided.append(f"{w} {r} in {zh}")
        ids = [min(cands, key=lambda v: v["hskLevel"])["id"]]
    if w == "会" and k > 0 and tokens[k - 1] in GATHERINGS and any(v["id"] == "v-683" for v in cands):
        ids = ["v-683"]  # 音乐会: the noun 会, not 会 "biết"
    e = next(v for v in cands if v["id"] == ids[0])
    counts_next = nxt is not None and (nxt in NUMBER_UNITS or any(mainly_measure(v["id"]) for v in FORMS.get(nxt, [])))
    counted = prev is not None and (prev in NUM_BEFORE or prev in DEM_BEFORE) and not counts_next
    meaning = particle_sense(e, tokens, k, zh, start, vi) or gloss_vi(e, vi, counted)
    shown = co.DICT.get(w, r) if len(co.READINGS[w]) == 1 else r
    if "/" in shown:  # 熟 "shú/shóu": the reading the line says
        said = unicodedata.normalize("NFC", py).lower()
        shown = next((x for x in shown.split("/") if x and unicodedata.normalize("NFC", x).lower() in said), shown.split("/")[0])
    return [shown, meaning, e["hskLevel"], e["id"]]


CLAUSE_END = set("，。！？；：、,.!?;:")
GATHERINGS = {"音乐": "(音乐会) buổi hòa nhạc", "演唱": "(演唱会) buổi biểu diễn ca nhạc", "晚": "(晚会) dạ hội, buổi liên hoan",
              "运动": "(运动会) hội thao", "舞": "(舞会) buổi khiêu vũ"}
FINAL_PARTICLES = {"吗", "呢", "啊", "吧", "了", "啦"}
# 呢 after these in its clause softens a question or an ongoing action ("đấy, thế"), not "còn… thì sao".
PERSONS = {"你", "您", "你们", "他", "她", "他们", "她们", "我", "我们", "大家", "你们俩"}
REPLIES = {"好的": "(好的) vâng, được rồi", "是的": "(是的) vâng, đúng vậy"}
THINGS = {"吃": "(吃的) đồ ăn", "喝": "(喝的) đồ uống", "穿": "(穿的) đồ mặc, quần áo", "用": "(用的) đồ dùng"}
ONGOING_OR_ASKING = ("在", "着", "还", "什么", "哪", "谁", "怎么", "几", "多少", "为什么")


def particle_sense(e: dict, tokens: list[str], k: int, zh: str, start: int, vi: str) -> str | None:
    """The sense of a few words by the words around them, which the translation does not name. 要: "mất, tốn" before
    a time or a price, "sắp" in 快要/就要……了, "muốn" at the end of a clause; 画 "vẽ" before a numeral. 的: "của" after a pronoun,
    noun or name (我的书, 是老师的); "nối định ngữ" after a describing word (好看的衣服); at the end of a clause
    "cái…, người…" (是新的), 是……的 after a verb (在哪儿买的), or "khẳng định" after 会, 挺 (挺好的). 呢: "đấy, thế" in a clause with 在, 着, 还 or a
    question word (你在做什么呢); "đâu rồi" for 你弟弟呢 when the line says "đâu"; else "còn… thì sao" (你呢)."""
    senses = {x.get("senseId"): x["viMeaning"] for x in e.get("senses", [])}
    han = lambda t: bool(t) and "\u3400" <= t[0] <= "\u9fff"
    if e["id"] == "v-949":  # 又 twice in one clause is 又A又B "vừa… vừa…" (又便宜又好吃), not "lại"
        left = max((n for n, c in enumerate(zh[:start]) if c in CLAUSE_END), default=-1)
        right = next((n for n in range(start, len(zh)) if zh[n] in CLAUSE_END), len(zh))
        return short_meaning(senses["v-949-s2"]) if zh[left + 1:right].count("又") > 1 and "v-949-s2" in senses else None
    if e["id"] == "v-30":
        prev = tokens[k - 1] if k > 0 and han(tokens[k - 1]) else None
        nxt = tokens[k + 1] if k + 1 < len(tokens) else None
        pos = min(FORMS[prev], key=lambda v: v["hskLevel"]).get("pos", "") if prev in FORMS else "名" if prev else ""
        final = nxt is None or nxt[0] in CLAUSE_END or nxt in FINAL_PARTICLES
        here = re.split(r"[，。！？；：,.!?;:]", zh[:start + 1])[-1]  # the clause up to 的
        before = here[:len(here) - 1 - len(prev or "")]
        if here in REPLIES and (nxt is None or nxt[0] in CLAUSE_END):  # a reply on its own: 好的。 是的。
            return REPLIES[here]
        if final and prev == "真":
            return "(真的) thật, thật sự"
        two_back = tokens[k - 2] if k > 1 else ""
        if prev in THINGS and (two_back in ("点儿", "一点儿", "儿", "点", "些", "有", "没有") or (two_back in FORMS and min(
                FORMS[two_back], key=lambda v: v["hskLevel"]).get("pos", "").startswith("动"))):
            return THINGS[prev]  # 找吃的, 给它点儿吃的: "đồ ăn"
        if pos.startswith(("代", "名")):
            sid = "v-30-s1"
        elif final and any(x in before for x in ("会", "挺", "一定", "肯定")):  # 他会来的, 挺好的
            sid = "v-30-s5"
        elif final:
            sid = "v-30-s4" if pos.startswith("动") and prev != "是" and "有" not in before else "v-30-s3"
        else:  # the entry's own short wording, "trợ từ nối định ngữ với danh từ"
            parts = re.split(r"[;；]", e["viMeaning"])
            return parts[1].strip() if len(parts) > 1 else short_meaning(senses.get("v-30-s2", e["viMeaning"]))
        return short_meaning(senses[sid]) if sid in senses else None
    if e["id"] == "v-144":
        before = zh[:start]
        cut = max((n for n, c in enumerate(before) if c in CLAUSE_END), default=-1)
        clause = before[cut + 1:]
        v = unicodedata.normalize("NFC", vi).lower()
        if clause in PERSONS:  # 你呢？ "còn bạn?", whatever the line says after it
            sid = "v-144-s1"
        elif any(x in clause for x in ONGOING_OR_ASKING):
            sid = "v-144-s3"
        elif whole("đâu", v):  # 你弟弟呢？ "em trai bạn đâu?"
            sid = "v-144-s2"
        else:
            sid = "v-144-s1"
        return short_meaning(senses[sid]) if sid in senses else None
    after = re.split(r"[，。！？；：,.!?;:]", zh[start + len(tokens[k]):])[0]
    if e["id"] == "v-252":  # 要
        if re.match(r"(还|很|好)?([零一二三四五六七八九十百千万两几半多少长]+)(个)?(分钟|分|小时|钟头|天|星期|月|年|块|元|钱|时间)", after):
            sid = "v-252-s3"  # 还要二十分钟, 要多少钱: "mất, tốn"
        elif start > 0 and zh[start - 1] in "快就" and ("了" in after or (k + 1 < len(tokens) and tokens[k + 1] in FORMS and min(
                FORMS[tokens[k + 1]], key=lambda v: v["hskLevel"]).get("pos", "").startswith("动"))):
            sid = "v-252-s2"  # 快要冷了, 八点就要上课了, 昨天就要回来: "sắp, sẽ"
        elif after in ("", "的", "了", "吗", "吧", "呢"):
            sid = "v-252-s1"  # 妈妈不会要的: "muốn, cần" as the main verb
        else:
            return None
        return short_meaning(senses[sid]) if sid in senses else None
    if e["id"] == "v-271":  # 在: "đang" before a verb, "ở, tại" before a place with a verb after it, else "ở, có mặt ở"
        nxt = tokens[k + 1] if k + 1 < len(tokens) else ""
        pos_of = lambda t: min(FORMS[t], key=lambda v: v["hskLevel"]).get("pos", "") if t in FORMS else ""
        rest = []
        for t in tokens[k + 1:]:
            if t[0] in CLAUSE_END:
                break
            rest.append(t)
        if pos_of(nxt).startswith(("动", "形")) and nxt not in ("在", "是", "有") and (len(rest) < 2 or rest[1] not in ("上", "中", "里", "方面")):
            sid = "v-271-s3"
        elif rest and any(pos_of(t).startswith("动") for t in rest[1:]):
            sid = "v-271-s2"
        else:
            sid = "v-271-s1"
        return short_meaning(senses[sid]) if sid in senses else None
    nxt_tok = tokens[k + 1] if k + 1 < len(tokens) else ""
    prev_tok = tokens[k - 1] if k > 0 else ""
    pos_first = lambda t: min(FORMS[t], key=lambda v: v["hskLevel"]).get("pos", "") if t in FORMS else ""
    if e["id"] in ("v-175", "v-226") and (nxt_tok in ("次", "回", "周", "星期", "学期") or (
            nxt_tok == "个" and re.match(r"个(星期|月|学期)", zh[start + 1:]))) and not pos_first(prev_tok).startswith("动"):
        sid = "v-175-s3" if e["id"] == "v-175" else "v-226-s4"  # 上次, 下次聚会, 下个月: "trước", "sau"
        return short_meaning(senses[sid]) if sid in senses else None
    if e["id"] == "v-1924" and zh[max(0, start - 2):start] == "用不":
        return "(用不着) không cần, không đến mức phải"
    nth = lambda n: (e.get("senses") or [])[n - 1]["viMeaning"] if len(e.get("senses") or []) >= n else None
    if e["id"] == "v-136" and (start == 0 or zh[start - 1] in CLAUSE_END) and nxt_tok and nxt_tok[0] not in CLAUSE_END and not (
            nxt_tok[:1] in NUM_BEFORE or any(mainly_measure(v["id"]) for v in FORMS.get(nxt_tok, [])) or pos_first(nxt_tok).startswith("名") or nxt_tok == "是") and nth(2):
        return "vậy thì, thế thì"  # 那好吧, 那就……, 那我们走吧; not 那是谁 "kia"
    if e["id"] == "v-82" and prev_tok in ("很", "真", "挺", "特别", "最", "太"):
        return "(很会) giỏi, khéo"  # 导演很会用细节
    if e["id"] == "v-82" and nxt_tok in ("习惯", "抱怨", "接受", "担心", "发生", "变", "出现", "越来越", "一直", "被", "让", "给", "觉得", "是", "有", "生气", "忘", "来", "去", "同意", "喜欢", "太", "很", "更", "再", "下雨", "成功", "失败", "影响", "相信", "这样", "那样") and "v-82-s2" in senses:
        return short_meaning(senses["v-82-s2"])  # 不会觉得无聊吗, 会来的: "sẽ", not "biết"
    if e["id"] == "v-683" and prev_tok in GATHERINGS:
        return GATHERINGS[prev_tok]
    if e["id"] == "v-82" and prev_tok == "怎么" and "v-82-s2" in senses:  # 怎么会呢: "sao có thể"
        return short_meaning(senses["v-82-s2"])
    if e["id"] in ("v-33", "v-336") and zh[start + 1:start + 2] == "儿" and not (start > 0 and zh[start - 1] in "零一二三四五六七八九十两几半"):
        return "chút, ít"  # 带点儿水果, 买点儿茶叶: not "giờ"
    if e["id"] == "v-4099" and 0 < k < len(tokens) - 1 and tokens[k - 1] == tokens[k + 1]:
        return "(X归X) … thì là …, nhưng… (nhận một ý rồi tách sang ý khác)"
    if e["id"] == "v-4327" and (nxt_tok == "是" or pos_first(nxt_tok).startswith("动")) and nth(3):
        return short_meaning(nth(3))  # 净是坏消息: "chỉ toàn, toàn là"
    if e["id"] == "v-731" and prev_tok == "不" and "非" in re.split(r"[，。！？；：,.!?;:]", zh[:start])[-1]:
        return "(非……不可) nhất định phải, không thể không"
    if e["id"] == "v-731" and (pos_first(nxt_tok).startswith("形") or nxt_tok in ("得意", "真", "好", "不", "就", "别", "要")) and nth(2):
        return short_meaning(nth(2))  # 他现在可得意了: "thật là"
    if e["id"] == "v-76" and prev_tok in ("大", "小", "中", "加大", "特大"):
        return "cỡ (quần áo, giày)"  # 大号, 加大号
    if e["id"] == "v-1494" and (prev_tok in ("就", "很", "太", "真", "挺", "更", "多", "有点儿") or nxt_tok in ("了", "的")) and nth(2):
        return short_meaning(nth(2))  # 掉下来就麻烦了: "phiền phức, rắc rối", not "làm phiền"
    if e["simplified"] == "跳" and zh[max(0, start - 2):start] == "吓一":
        return "(吓一跳) giật nảy mình"
    if e["id"] == "v-175" and prev_tok in ("不", "得") and k > 1 and any("动" in v.get("pos", "") for v in FORMS.get(tokens[k - 2], [])):
        return "(V不上/V得上) được, kịp, khớp (bổ ngữ khả năng)"  # 对不上, 赶得上
    if e["id"] == "v-316" and re.match(r"(了|过)?(什么|大|点儿|了什么)?(事|问题|毛病|错)", zh[start + 1:]) and nth(2):
        return short_meaning(nth(2))  # 出什么事了, 出过事故: "xảy ra"
    if e["id"] == "v-207" and (prev_tok in ("那", "这", "哪", "每", "几", "前", "第", "当", "半", "整") or prev_tok[-1:] in "一二两三四五六七八九十") and nth(1):
        return short_meaning(nth(1))  # 那天下着大雨: "ngày", not "trời"
    if e["id"] == "v-4922" and k > 0 and (pos_first(prev_tok).startswith(("形", "动")) or prev_tok in ("湿", "熟", "坏", "看")) and nth(2):
        return "(V/A + 透) hết mức, thấu, sũng"  # 湿透了, 看透
    if e["id"] == "v-1139" and nxt_tok in ("是", "也", "没", "不", "挺", "很", "还", "真", "没有") and nth(3):
        return short_meaning(nth(3))  # 我倒没想到, 那倒也是: "lại, ngược lại; cũng"
    if e["id"] == "v-801" and prev_tok in ("得", "不") and k > 1 and pos_first(tokens[k - 2]).startswith("动"):
        return "(V得起/V不起) nổi, đủ sức (tiền) để"  # 喝得起, 买不起
    if e["id"] == "v-294" and tokens[max(0, k - 2):k] == ["忍", "不"]:
        return "(忍不住) không nhịn được"
    if e["id"] == "v-294" and prev_tok == "记":
        return "(记住) nhớ kỹ, ghi nhớ"
    if e["id"] == "v-226" and re.match(r"(完|了|着|起|过)?(大|小)?(雨|雪)", zh[start + 1:]):
        return "rơi (mưa, tuyết)"  # 刚下完雨, 下大雪: not "dưới"
    if e["id"] == "v-347" and re.match(r"[零一二三四五六七八九十两几半]+(个)?(分钟|小时|天|星期|月|年|周)|不久|一会儿", zh[start + 1:]) and nth(2):
        return short_meaning(nth(2))  # 再过十分钟: "trôi qua", not "băng qua"
    if e["id"] == "v-44" and nxt_tok == "着" and nth(3):
        return short_meaning(nth(3))  # 背对着太阳: "hướng về"
    if e["id"] == "v-136" and nxt_tok in ("年", "天", "时候", "次", "时", "会儿", "阵子"):
        return "đó, ấy"  # 那年, 那天, 那时候
    if e["id"] == "v-418" and prev_tok in ("听", "闻", "吃", "摸", "说", "用"):
        return {"听": "(听起来) nghe có vẻ", "闻": "(闻起来) ngửi thấy có vẻ", "吃": "(吃起来) ăn thấy, ăn vào thấy",
                "摸": "(摸起来) sờ thấy", "说": "(说起来) nói ra thì", "用": "(用起来) dùng thấy"}[prev_tok]
    if e["id"] == "v-294" and prev_tok in ("记", "站", "停", "抓", "拿", "接", "挡", "拦", "忍", "握", "抱", "盖", "关", "顶") and "v-294-s2" in senses:  # 记住, 站住, not 想住这儿
        return short_meaning(senses["v-294-s2"])
    if e["id"] == "v-3756" and pos_first(prev_tok).startswith("动") and "v-3756-s3" in senses:  # 切成小块, 变成
        return short_meaning(senses["v-3756-s3"])
    if e["id"] == "v-44" and pos_first(nxt_tok).startswith(("代", "名")) and prev_tok not in ("这", "那", "一", "两", "几") and (
            k + 2 < len(tokens) and tokens[k + 2][0] not in CLAUSE_END) and "v-44-s2" in senses:
        return short_meaning(senses["v-44-s2"])  # 我对自己没有信心: "đối với"
    if e["id"] == "v-1408" and zh[start + 2:start + 3] == "了" and (start + 3 >= len(zh) or zh[start + 3] in CLAUSE_END) and "v-1408-s3" in senses:
        return short_meaning(senses["v-1408-s3"])  # 找我就是了: "là được rồi"
    if e["id"] in ("v-175", "v-226") and k > 0 and tokens[k - 1] in FORMS and (min(
            FORMS[tokens[k - 1]], key=lambda v: v["hskLevel"]).get("pos", "").startswith("名") or tokens[k - 2:k] == ["在", "会"]) and not (
            nxt_tok[:1] in NUM_BEFORE or nxt_tok in ("个", "次", "回", "星期", "周", "月", "年", "学期", "周末") or (
                nxt_tok in FORMS and min(FORMS[nxt_tok], key=lambda v: v["hskLevel"]).get("pos", "").startswith("名"))):
        sid = e["id"] + "-s1"  # 桌子上, 车上: "trên", not "lên"; not 今天下雪 or 上山 (a noun after it)
        return short_meaning(senses[sid]) if sid in senses else None
    if e["id"] == "v-91":  # 叫 + someone + a verb: "bảo" (叫我妻子告诉你), not "tên là" or "gọi"
        pos_of = lambda t: min(FORMS[t], key=lambda v: v["hskLevel"]).get("pos", "") if t in FORMS else "名"
        rest = []
        for t in tokens[k + 1:]:
            if t[0] in CLAUSE_END:
                break
            rest.append(t)
        if len(rest) >= 2 and pos_of(rest[0]).startswith(("代", "名")) and rest[0] not in ("什么", "谁") and any(
                pos_of(t).startswith("动") for t in rest[1:]) and "v-91-s4" in senses:
            return short_meaning(senses["v-91-s4"])
        return None
    if e["id"] == "v-71" and re.fullmatch(r"好[啊吧的]?", re.split(r"[，。！？；：,.!?;:]", zh[start:])[0]) and (
            start == 0 or zh[start - 1] in CLAUSE_END):  # 好啊！ 好，…: "được, đồng ý"
        return short_meaning(senses.get("v-71-s3", e["viMeaning"]).split(";")[-1])
    if e["id"] == "v-347" and nxt_tok == "得" and "v-347-s2" in senses:  # 寒假过得怎么样, 时间过得真快: "trải qua, trôi qua"
        return short_meaning(senses["v-347-s2"])
    if e["id"] == "v-46" and nxt_tok in FORMS and min(FORMS[nxt_tok], key=lambda v: v["hskLevel"]).get("pos", "").startswith(
            "动") and not (k > 0 and tokens[k - 1] in ("很", "太", "好", "那么", "这么", "不", "许")):
        return "(多 + động từ) thêm, nhiều hơn"  # 多给你一百, 多花一百块, 多穿点儿
    if e["id"] == "v-46" and nxt_tok[:1] in "大远长高久重贵宽难深厚快" and (re.match(r"[^，。！；：,.!;:]*[？?]", zh[start:]) or prev_tok in ("无论", "不管", "有")):
        return short_meaning(senses["v-46-s3"]) if "v-46-s3" in senses else None  # 多远？ 多长时间？: "bao nhiêu"
    if e["id"] == "v-359" and re.match(r"(了|过)?[一二三四五六七八九十两几这那]", after):  # 画一张画儿: "vẽ"
        return short_meaning(senses.get("v-359-s1", e["viMeaning"]))
    return None


def familiar_at(lid: str) -> set[tuple[str, str]]:
    if lid in co.LESSONS:  # HSK 3.0 track: the words of every lesson up to this one
        out = set()
        for x in V4_ORDER[:V4_ORDER.index(lid) + 1]:
            for i in co.LESSONS[x]["newVocabIds"]:
                v = co.BY_ID[i]
                out.add((v["simplified"], cl.reading_of(v)))
        return out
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


def lesson_info(lid: str) -> dict | None:
    """What the checks need of a lesson, on either track."""
    if lid in cl.LESSONS:
        l = cl.LESSONS[lid]
        return {"book": True, "level": 3, "words": l["newVocabIds"], "scenes": (3, 5), "turns": TURNS[3],
                "points": [(p["n"], point_forms(p["nameZh"])) for p in l["book"]["points"]],
                "basis": f"Tình huống và bài luyện HanPath soạn cho bài {l['ordinal']} sách 新HSK教程3 (2026), dùng từ và điểm ngữ pháp của bài; không chép hội thoại hay bài tập của sách"}
    if lid in co.LESSONS:
        l, lv = co.LESSONS[lid], co.LESSONS[lid]["level"]
        ov = os.path.join(cl.DATA, "curriculum", "v4", "lessons", lid + ".json")
        focus = json.load(open(ov, encoding="utf-8")).get("focusGrammarId") if os.path.exists(ov) else None
        gids = [g for g in dict.fromkeys([*([focus] if focus else []), *l["grammarIds"]]) if g in HANDBOOK]
        return {"book": False, "level": lv, "words": l["newVocabIds"], "scenes": (2, 4), "turns": TURNS[lv],
                "points": [(g, head_forms(HANDBOOK[g]["hanziHeadword"])) for g in gids],
                "basis": f"Tình huống và bài luyện HanPath soạn cho bài {l['ordinal']} HSK {lv}, theo đề cương HSK 3.0 (chưa đối chiếu giáo trình 新HSK教程), dùng từ và điểm ngữ pháp của bài"}
    return None


def compile_block(b, all_texts, src_name="hsk3-practice.txt"):
    lid = b["id"]
    lesson = lesson_info(lid)
    if not lesson:
        raise SystemExit(f"unknown lesson {lid}")
    known = familiar_at(lid)
    lesson_words = [co.BY_ID[i]["simplified"] for i in lesson["words"]]
    marks = sorted({f for _, fs in lesson["points"] for f in fs}, key=lambda f: (-len(f), f))
    o = {"id": lid, "reviewStatus": cl.REVIEW,
         "provenance": {"author": "HanPath", "official": False, "nativeReview": False, "basis": lesson["basis"]},
         "marks": {"words": lesson_words, "grammar": marks}, "dict": {}, "scenes": [], "guides": []}
    rep = {"errors": [], "warnings": [], "poly": [], "rare": set(), "above": set(), "undecided": []}
    line_target, guide = None, None

    def line(zh: str, vi: str, given: str | None, sp: str | None = None, where: str = ""):
        zh, vi = zh.strip(), vi.strip()
        py = given or co.to_pinyin(zh)
        out = {"sp": sp, "zh": zh, "py": py, "vi": vi} if sp else {"zh": zh, "py": py, "vi": vi}
        gl = cl.gloss(zh, py, known, vi)
        if gl:
            out["gl"] = gl
            rep["above"].update(g[0] for g in gl)
            if len(gl) > 2:
                rep["errors"].append(f"{where} {len(gl)} unfamiliar words in one turn: {' '.join(g[0] for g in gl)}")
            for g in gl:
                if g[3] >= lesson["level"] + 2:
                    rep["rare"].add(g[0])
        if not vi:
            rep["errors"].append(f"{where} no Vietnamese")
        tokens = [w for w, _ in co.segment(zh)]
        out["tk"] = tokens
        # Each word is looked up in its own line: 接 is "đón" in 我来接你 and "nghe máy" in 接电话. A word with another
        # reading or meaning than its first one in the lesson gets its own key (接#2), named in the line's dk.
        opened = split_words(tokens, known)
        dk, seen_here = {}, {}
        for k, w in enumerate(tokens):
            if k in opened:
                whole_word = opened[k]
                e = min(FORMS[whole_word], key=lambda v: v["hskLevel"])
                entry, base = [cl.reading_of(e), gloss_vi(e, vi), e["hskLevel"], e["id"]], whole_word
            elif w in co.LEVEL:
                entry, base = word_in_line(tokens, k, zh, py, vi, rep["undecided"]), w
                if entry is None:
                    if w in co.READINGS and len(co.READINGS[w]) > 1:  # the card would show another line's reading
                        rep["errors"].append(f"{where} reading of {w} not told: write the pinyin with ||")
                    continue
            else:
                continue
            seen_here.setdefault(w, entry)
            key, n = base, 1
            while key in o["dict"] and o["dict"][key] != entry:
                n += 1
                key = f"{base}#{n}"
            o["dict"][key] = entry
            if key != w:
                dk[str(k)] = key
        if dk:
            out["dk"] = dk
        for g in out.get("gl", []):  # a gloss says what the word means here, like the card
            if g[0] in seen_here:
                g[2], g[3] = seen_here[g[0]][1], seen_here[g[0]][2]
        if not given and any(c in co.POLY for c in zh):
            singles = [w for w, p in co.segment(zh) if p == "" and w in co.POLY]
            if singles:
                rep["poly"].append(f"{zh} => {py}  [{''.join(singles)}]")
        return out

    for n, raw in b["lines"]:
        where = f"{src_name}:{n}"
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
    lo, hi = lesson["scenes"]
    if not lo <= len(o["scenes"]) <= hi:
        rep["errors"].append(f"{len(o['scenes'])} scenes ({lo}-{hi} wanted)")
    diff = []
    for k, s in enumerate(o["scenes"], 1):
        n = len(s["lines"])
        if not lesson["turns"][0] <= n <= lesson["turns"][1]:
            rep["errors"].append(f"scene {k} has {n} turns ({lesson['turns'][0]}-{lesson['turns'][1]})")
        if {l["sp"] for l in s["lines"]} != {"A", "B"}:
            rep["errors"].append(f"scene {k}: both A and B must speak")
        if s["lines"][0].get("fn") != "open" or s["lines"][-1].get("fn") != "close":
            rep["errors"].append(f"scene {k}: the first turn opens (mở) and the last one closes (kết)")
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
        rep["errors"].append(f"words of HSK {lesson['level'] + 2}+: {' '.join(sorted(rep['rare']))} (at most 2 a lesson)")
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
    points_used = [n for n, fs in lesson["points"] if any(form_hits(t, fs) for t in all_lines)]
    return o, rep, (unused, len(lesson_words)), points_used, diff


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


# Slot names in the headwords of the grammar handbook (主语+把+宾语+动词+了): they become gaps.
SLOT_TERMS = sorted(["主语", "谓语", "宾语1", "宾语2", "宾语", "补语", "定语", "状语", "疑问代词", "人称代词", "代词", "动词短语",
                     "动词性短语", "形容词性短语", "心理动词", "动词", "形容词", "名词", "数词", "量词", "数量短语", "数量补语",
                     "动量补语", "时量补语", "趋向补语", "结果补语", "动态助词", "处所词", "处所", "其他成分", "人/物", "短语"], key=len, reverse=True)
# One character alone that the lines use all the time: marking every 我 or 这 would hide the point.
PLAIN_ONE = set("我你他她它这那哪多本小个的了是在有不没也都很和")


def head_forms(head: str) -> list[str]:
    """The forms of a handbook grammar point for the light mark in HSK 3.0 practice lines, through point_forms:
    numbering and notes in ASCII brackets go, slot names become gaps, 、 lists alternatives (谁、什么 -> 谁/什么)."""
    h = re.sub(r"^\s*(?:[（(]\d+[）)]|[①-⑩])\s*", "", head)
    h = re.sub(r"\([^)]*\)", "", h)
    for t in SLOT_TERMS:
        h = h.replace(t, "…")
    h = h.replace("、", "/").replace(" ", "")
    return [f for f in point_forms(f"“{h}”") if len(f) > 1 or f not in PLAIN_ONE]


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
    """only: lesson ids, or hsk1..hsk6 / book for a whole source; empty compiles every source."""
    sources = [("book", SRC)] + [(f[:-4], os.path.join(V4_SRC_DIR, f)) for f in sorted(os.listdir(V4_SRC_DIR))
                                 if re.fullmatch(r"hsk[1-6]\.txt", f)] if os.path.isdir(V4_SRC_DIR) else [("book", SRC)]
    # Texts the practice must not repeat: the lesson dialogues and readings of every lesson, on both tracks.
    lesson_texts = []
    for d_, prefix in ((LESSON_DIR, "nhsk2026-"), (os.path.join(cl.DATA, "curriculum", "v4", "lessons"), "hp3-")):
        for f in sorted(os.listdir(d_)):
            if f.startswith(prefix):
                ov = json.load(open(os.path.join(d_, f), encoding="utf-8"))
                for d in ov.get("dialogues", []):
                    lesson_texts.append((f"{f[:-5]} dialogue {d['titleVi']}", " ".join(l["zh"] for l in d["lines"])))
                if ov.get("reading"):
                    lesson_texts.append((f"{f[:-5]} reading", " ".join(l["zh"] for l in ov["reading"]["lines"])))
    written, failed, seen = {OUT_DIR: [], V4_OUT: []}, False, []
    for name, src in sources:
        for b in co.parse(src):
            if only and b["id"] not in only and name not in only:
                continue
            out_dir = OUT_DIR if b["id"] in cl.LESSONS else V4_OUT
            os.makedirs(out_dir, exist_ok=True)
            o, rep, (unused, total), points_used, diff = compile_block(b, lesson_texts + seen, os.path.basename(src))
            seen += [(f"{o['id']} scene {k}", " ".join(l["zh"] for l in s["lines"])) for k, s in enumerate(o["scenes"], 1)]
            nturn = sum(len(s["lines"]) for s in o["scenes"])
            print(f"--- {o['id']}: {len(o['scenes'])} scenes ({nturn} turns), {len(o['guides'])} guides "
                  f"[{', '.join(g['type'] for g in o['guides'])}]; lesson words used {total - len(unused)}/{total}; "
                  f"points with a fixed word seen: {points_used}")
            print("  difficulty (unfamiliar words, chars/turn):", [(d[0], round(d[1], 1)) for d in diff])
            for k, s in enumerate(o["scenes"], 1):
                print(f"  scene {k}:", " ".join(sorted({g[0] for l in s["lines"] for g in l.get("gl", [])})) or "-")
            for e in rep["errors"]:
                print("  ERROR", e)
                failed = True
            for p_ in rep["poly"]:
                print("  check", p_)
            for u in rep["undecided"]:
                print("  same reading, entry not decided (lowest level shown):", u)
            if rep["above"]:
                print("  glossed:", " ".join(sorted(rep["above"])))
            if unused and out_dir == OUT_DIR:
                print("  lesson words not used:", " ".join(unused))
            with open(os.path.join(out_dir, o["id"] + ".json"), "w", encoding="utf-8", newline="\n") as fh:
                json.dump(o, fh, ensure_ascii=False, separators=(",", ":"))
                fh.write("\n")
            written[out_dir].append(o["id"])
    for out_dir, order, rel in ((OUT_DIR, cl.ORDER, "textbook-2026/practice"), (V4_OUT, V4_ORDER, "v4/practice")):
        if not os.path.isdir(out_dir):
            continue
        have = {f[:-5] for f in os.listdir(out_dir) if f.endswith(".json") and f != "index.json"}
        with open(os.path.join(out_dir, "index.json"), "w", encoding="utf-8", newline="\n") as fh:
            json.dump({"lessons": [l for l in order if l in have]}, fh, ensure_ascii=False, indent=1)
            fh.write("\n")
        if written[out_dir]:
            r = subprocess.run(["node", os.path.join(ROOT, "scripts", "v4", "finalize.ts"), f"--dir={rel}", "--compact", *written[out_dir]], cwd=ROOT)
            failed = failed or r.returncode != 0
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    main(set(sys.argv[1:]))
