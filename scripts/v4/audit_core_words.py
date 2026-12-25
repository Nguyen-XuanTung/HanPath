"""Audit the words a learner on the HSK 3 book path meets first, and their characters.

Target set: every word of 新HSK教程3 (curriculum/textbook-2026/hsk3.json, book.words), the 225 HSK 1-2 bridge words
(curriculum/v4/background-hsk2.json) and a short list of hard function words (HARD). For each word the script checks
what the word page shows: pinyin, Hán Việt, the parts of a compound, the memory tip, senses, usage notes, phrases,
examples; for each character: reading, Hán Việt, the meaning/sound parts and the history note.

It only reports; nothing is written to public/data. Findings are leads for a human to read, not verdicts.

Run: python scripts/v4/audit_core_words.py [--cedict cedict_ts.u8] [--out report.txt] [--only CHECK,...]
--cedict: a CC-CEDICT text file (https://www.mdbg.net/chinese/dictionary?page=cedict) to compare word readings
with; without it the pinyin check uses only the data itself and pypinyin, if installed.
"""
import argparse
import collections
import json
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "data")
HAN = re.compile(r"[\u3400-\u9fff]")

HARD = ["以为", "认为", "觉得", "又", "再", "还", "才", "就", "该", "应该", "把", "被", "得", "行", "会", "能", "可以",
        "刚", "刚才", "一点儿", "有点儿", "要", "想", "次", "遍", "对", "从", "离", "往", "向", "了", "过", "着", "的", "地",
        "都", "也", "只", "一直", "已经", "正在", "在", "比", "跟", "和", "给", "让", "叫", "使"]

TONE = {"ā": ("a", 1), "á": ("a", 2), "ǎ": ("a", 3), "à": ("a", 4), "ē": ("e", 1), "é": ("e", 2), "ě": ("e", 3),
        "è": ("e", 4), "ī": ("i", 1), "í": ("i", 2), "ǐ": ("i", 3), "ì": ("i", 4), "ō": ("o", 1), "ó": ("o", 2),
        "ǒ": ("o", 3), "ò": ("o", 4), "ū": ("u", 1), "ú": ("u", 2), "ǔ": ("u", 3), "ù": ("u", 4), "ǖ": ("v", 1),
        "ǘ": ("v", 2), "ǚ": ("v", 3), "ǜ": ("v", 4), "ü": ("v", 5)}

# Measure words a noun entry may list; anything else in measureWords is suspicious.
CLASSIFIERS = set("个张本件条只块把双位家口辆台部首篇封杯瓶碗盘份段场次遍顿节层座棵朵颗支枝根片道门项种样位名头匹群"
                  "套副对批串堆排所间扇面幅架艘架届期笔顶棵粒滴阵声句页章册份栋户趟回番趟包盒袋箱斤公里米元角毛"
                  "分秒岁年月天周号点刻层楼级位尊根束")

SEPARABLE = {"见面", "睡觉", "洗澡", "帮忙", "生气", "结婚", "离婚", "散步", "跑步", "游泳", "唱歌", "跳舞", "上班",
             "下班", "考试", "毕业", "请假", "放假", "吃饭", "起床", "上课", "下课", "说话", "开车", "照相", "拍照",
             "聊天", "聊天儿", "排队", "出差", "加班", "发烧", "生病", "看病", "住院", "出院", "鼓掌", "握手", "道歉",
             "吵架", "打架", "报名", "签字", "理发", "洗手", "刷牙", "叹气", "操心", "伤心", "着急", "吃惊", "上网",
             "打针", "开会", "放心", "担心", "留学", "跑步", "爬山", "过年", "做饭", "做客", "录音", "生日", "开学",
             "放学", "上学", "下雨", "下雪", "打球", "看书", "听话", "问好", "点头", "摇头", "随便", "干杯", "买单"}
SEPARABLE_NOT = {"生日", "随便", "担心", "放心", "听话", "下雨", "下雪", "看书", "打球", "做饭", "问好", "点头", "摇头"}

HISTORY = re.compile(r"tượng hình|chữ cổ|vốn là|vốn mô phỏng|người xưa|xưa kia|thời xưa|nguyên nghĩa|nghĩa gốc|nghĩa ban đầu|"
                     r"giáp cốt|kim văn|thời cổ|cổ đại|ngày xưa|trong văn tự cổ|vốn chỉ|vốn dĩ là|bắt nguồn")
TEMPLATE_STARTS = ["Hãy tưởng tượng", "Cứ hễ", "Hình dung", "Tưởng tượng", "Nhớ rằng", "Ghi nhớ", "Hãy nhớ", "Mẹo:"]
SLOP = re.compile(r"cực kỳ phổ biến|vô cùng|đóng vai trò|một cách tự nhiên|không thể thiếu|then chốt|đa dạng|"
                  r"hết sức|tuyệt vời|hoàn hảo|rất quan trọng trong|mang lại|giúp bạn|nắm vững|thành thạo")


def load(rel):
    with open(os.path.join(ROOT, rel), encoding="utf-8") as f:
        return json.load(f)


def numbered_to_syllables(s):
    out = []
    for m in re.finditer(r"([a-zA-ZüÜv:]+)([1-5]?)", s or ""):
        base = m.group(1).lower().replace("u:", "v").replace("ü", "v")
        out.append((base, int(m.group(2) or 5)))
    return out


def marked_tones(s):
    """Tones of a marked pinyin string, one per vowel group: rough, used to compare tone sequences only."""
    tones = []
    for ch in s or "":
        if ch in TONE and TONE[ch][1] in (1, 2, 3, 4):
            tones.append(TONE[ch][1])
    return tones


def plain(s):
    return "".join(TONE.get(c, (c,))[0] for c in (s or "").lower())


def strip_sandhi(syls):
    """CEDICT writes 一 yi1 and 不 bu4 in citation form."""
    return syls


def read_cedict(path):
    out = collections.defaultdict(list)
    if not path:
        return out
    with open(path, encoding="utf-8") as f:
        for line in f:
            if line.startswith("#"):
                continue
            m = re.match(r"(\S+) (\S+) \[([^\]]+)\] /(.*)/", line)
            if m:
                out[m.group(2)].append((m.group(3), m.group(4)))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cedict")
    ap.add_argument("--out")
    ap.add_argument("--only", default="")
    args = ap.parse_args()
    only = set(filter(None, args.only.split(",")))

    vocab = {}
    by_word = collections.defaultdict(list)
    for n in range(1, 7):
        for v in load(f"vocab/hsk{n}.json"):
            vocab[v["id"]] = v
            by_word[v["simplified"]].append(v)
    for v in load("vocab/extra.json"):
        vocab[v["id"]] = v
        by_word[v["simplified"]].append(v)
    hanzi = {h["char"]: h for h in load("hanzi/hsk-all.json")}

    book = load("curriculum/textbook-2026/hsk3.json")
    bridge = load("curriculum/v4/background-hsk2.json")
    target = collections.OrderedDict()
    for les in book["lessons"]:
        for w in les["book"]["words"]:
            target.setdefault(w["id"], f"book L{les['ordinal']} {w['kind']}" + (f" sense={w['sense']}" if w.get("sense") else ""))
    for w in bridge["words"]:
        target.setdefault(w["id"], f"bridge tier{w['tier']}")
    for word in HARD:
        for v in by_word.get(word, []):
            target.setdefault(v["id"], "hard")
    cedict = read_cedict(args.cedict)
    try:
        from pypinyin import pinyin as pyp, Style
    except Exception:  # noqa: BLE001
        pyp = None

    # Char-level Hán Việt from the large Vietnamese CEDICT (multi-character entries, one hv syllable per character).
    hv_votes = collections.defaultdict(collections.Counter)
    try:
        for e in load("dict/cedict-vi-extended.json"):
            hv = (e.get("hv") or "").split()
            if len(hv) == len(e["s"]):
                for c, r in zip(e["s"], hv):
                    hv_votes[c][r.lower()] += 1
    except FileNotFoundError:
        pass

    all_hv = {r for cc in hv_votes.values() for r in cc}
    findings = collections.defaultdict(list)

    def flag(check, vid, msg):
        if only and check not in only:
            return
        v = vocab.get(vid)
        head = f"{vid} {v['simplified']} [{v['pinyinDisplay']}]" if v else vid
        findings[check].append(f"{head} ({target.get(vid, '')}): {msg}")

    # Template phrases across all memory tips, to spot tips that repeat a mould.
    tip_ngrams = collections.Counter()
    for v in vocab.values():
        t = v.get("memoryTipVi") or ""
        words = re.findall(r"\w+", t.lower())
        for i in range(len(words) - 4):
            tip_ngrams[" ".join(words[i:i + 5])] += 1

    chars_seen = collections.OrderedDict()
    for vid in target:
        v = vocab.get(vid)
        if not v:
            flag("missing", vid, "not in vocab")
            continue
        w = v["simplified"]
        chars = [c for c in w if HAN.match(c)]
        for c in chars:
            chars_seen.setdefault(c, []).append(vid)

        # --- pinyin
        syl = numbered_to_syllables(v.get("pinyinNumbered"))
        disp = v.get("pinyinDisplay") or ""
        if plain(disp).replace(" ", "").replace("'", "") != "".join(s for s, _ in syl).replace("v", "ü").replace("ü", "u") \
                and plain(disp).replace(" ", "").replace("'", "").replace("ü", "u") != "".join(s for s, _ in syl).replace("v", "u"):
            flag("pinyin.display_vs_numbered", vid, f"display {disp!r} vs numbered {v.get('pinyinNumbered')!r}")
        dt = marked_tones(disp)
        nt = [t for _, t in syl if t != 5]
        if dt != nt and not ("一" in w or "不" in w):
            flag("pinyin.display_vs_numbered", vid, f"tones display {dt} vs numbered {nt}")
        if len(syl) != len(chars) and not w.endswith("儿"):
            flag("pinyin.syllables", vid, f"{len(syl)} syllables for {len(chars)} characters")
        if cedict.get(w):
            ours = " ".join(f"{s}{t}" for s, t in syl)
            theirs = [p.lower().replace("u:", "v") for p, _ in cedict[w]]
            if ours not in theirs:
                # 一/不 citation vs sandhi, and erhua spellings, are not errors in themselves.
                norm = lambda s: re.sub(r"\b(yi|bu)[1-5]", r"\g<1>", s)  # noqa: E731
                if norm(ours) not in [norm(t) for t in theirs]:
                    same_letters = [t for t in theirs if re.sub(r"[1-5]", "", t) == re.sub(r"[1-5]", "", ours)]
                    kind = "pinyin.cedict_tone" if same_letters else "pinyin.cedict_other"
                    flag(kind, vid, f"ours {ours} | CEDICT {', '.join(sorted(set(theirs)))}")
                else:
                    flag("pinyin.yibu_headword", vid, f"ours {ours} | CEDICT {', '.join(sorted(set(theirs)))}")
        elif args.cedict and len(chars) > 1:
            flag("pinyin.not_in_cedict", vid, "word not in CEDICT")
        # each syllable is a reading of its character
        if len(syl) == len(chars):
            for c, (s, t) in zip(chars, syl):
                h = hanzi.get(c)
                if not h:
                    continue
                readings = {(plain(p).replace("ü", "v"), (marked_tones(p) or [5])[0]) for p in h.get("pinyin") or []}
                if readings and (s, t) not in readings and t != 5 and c not in "一不":
                    flag("pinyin.char_reading", vid, f"{c} read {s}{t}, character data has {sorted(h.get('pinyin') or [])}")

        # --- Hán Việt
        hv = v.get("hanViet")
        char_hv = [(hanzi.get(c) or {}).get("hanViet") for c in chars]
        if hv is None:
            if all(char_hv) and (v.get("compoundAnalysis") or {}).get("kind") != "loanword":
                flag("hanviet.missing", vid, "word has no hanViet; characters give " + " ".join(char_hv))
        else:
            parts = hv.lower().split()
            if len(parts) != len(chars):
                flag("hanviet.shape", vid, f"{hv!r} for {len(chars)} characters")
            else:
                for c, p, ch in zip(chars, parts, char_hv):
                    alt = set()
                    if ch:
                        alt |= {x.strip().lower() for x in re.split(r"[,;/]", ch)}
                    alt |= set(hv_votes.get(c, {}).keys())
                    if alt and p not in alt:
                        flag("hanviet.char_mismatch", vid, f"{c}: word has {p!r}, character data {ch!r}, CEDICT-vi {dict(hv_votes.get(c, collections.Counter()).most_common(3))}")
        meaning = " ".join([v.get("viMeaning") or ""] + [s.get("viMeaning") or "" for s in v.get("senses") or []]).lower()
        if hv and len(chars) > 1 and hv.lower() not in meaning and not v.get("hanVietWarning"):
            flag("hanviet.trap_candidate", vid, f"Hán Việt {hv!r} not in meaning {v.get('viMeaning')!r}")

        # --- compound parts
        ca = v.get("compoundAnalysis") or {}
        parts = ca.get("parts") or []
        if len(chars) > 1 and ca.get("kind") not in ("loanword", "idiomatic") and parts:
            segs = "".join(p.get("segment", "") for p in parts)
            if segs != w and segs != w.rstrip("儿"):
                flag("compound.segments", vid, f"parts {[p.get('segment') for p in parts]} do not spell the word")
            for p in parts:
                if not p.get("meaningVi"):
                    flag("compound.part_meaning", vid, f"part {p.get('segment')} has no meaning")
        if ca.get("kind") == "single_char" and len(chars) > 1:
            flag("compound.kind", vid, "multi-character word marked single_char")
        summ = ca.get("summaryVi") or ""
        if HISTORY.search(summ) and ca.get("kind") in ("semi_compositional", "reduplication", "compositional"):
            flag("compound.history_summary", vid, summ)

        # --- memory tip
        tip = v.get("memoryTipVi") or ""
        if not tip:
            flag("tip.missing", vid, "no memory tip")
        else:
            if HISTORY.search(tip):
                flag("tip.history", vid, tip)
            mw = set(re.findall(r"\w+", meaning)) - {"là", "và", "của", "cho", "một", "có", "không", "được", "người"}
            tw = re.findall(r"\w+", tip.lower())
            if len(tw) < 14:
                flag("tip.short", vid, tip)
            new_words = [x for x in tw if x not in mw and not HAN.match(x)]
            if len(tw) and len(new_words) / len(tw) < 0.45:
                flag("tip.restates", vid, tip)
            for start in TEMPLATE_STARTS:
                if tip.startswith(start):
                    flag("tip.template_start", vid, start)
            words = re.findall(r"\w+", tip.lower())
            common = [" ".join(words[i:i + 5]) for i in range(len(words) - 4) if tip_ngrams[" ".join(words[i:i + 5])] >= 25]
            if common:
                flag("tip.mould", vid, f"{common[0]!r} ×{tip_ngrams[common[0]]}")
            # "像 (tượng: giống)": the Hán Việt named in the tip must be a reading of that character.
            for m in re.finditer(r"([\u3400-\u9fff])\s*\(([^),:;]+)", tip):
                c, said = m.group(1), m.group(2).strip().lower().split()
                h = hanzi.get(c)
                if not h or not h.get("hanViet") or len(said) != 1:
                    continue
                known = {x.strip().lower() for x in re.split(r"[,;/]", h["hanViet"])} | set(hv_votes.get(c, {}))
                if said[0] not in known and said[0] in all_hv:
                    flag("tip.hanviet", vid, f"{c} ({said[0]}) but {c} reads {h['hanViet']}: {tip}")

        # --- senses
        senses = v.get("senses") or []
        vis = [s.get("viMeaning") for s in senses]
        if len(set(vis)) != len(vis):
            flag("senses.duplicate", vid, str(vis))
        for s in senses:
            if not s.get("usageContext"):
                flag("senses.no_context", vid, f"{s.get('senseId')} {s.get('viMeaning')}")
            if SLOP.search(s.get("usageContext") or ""):
                flag("slop", vid, f"usageContext: {s.get('usageContext')}")
        if len(senses) > 1:
            ex_by_sense = {s["senseId"]: len(s.get("examples") or []) for s in senses}
            empty = [k for k, n in ex_by_sense.items() if n == 0]
            if empty:
                flag("senses.no_example", vid, f"senses without examples: {empty} of {list(ex_by_sense)}")

        # --- usage
        ud = v.get("usageDetails") or {}
        for k in ("sentencePositionVi", "nuanceVi", "spokenVsWrittenVi"):
            if SLOP.search(ud.get(k) or ""):
                flag("slop", vid, f"{k}: {ud.get(k)}")
        if SLOP.search(v.get("commonMistake") or ""):
            flag("slop", vid, f"commonMistake: {v.get('commonMistake')}")
        mws = ud.get("measureWords") or []
        for m in mws:
            core = re.sub(r"[（(].*", "", m).strip()
            if core and not all(ch in CLASSIFIERS for ch in core if HAN.match(ch)):
                flag("usage.measure_odd", vid, f"measure word {m!r}")
        if v.get("pos") == "名" and not mws and len(chars) > 0:
            flag("usage.noun_no_measure", vid, "noun without measure word")
        if w in SEPARABLE and w not in SEPARABLE_NOT:
            text = json.dumps([ud, v.get("commonMistake"), v.get("memoryTipVi"), [s.get("usageContext") for s in senses]], ensure_ascii=False)
            if not re.search(r"ly hợp|tách|chen|xen|chèn", text):
                flag("usage.separable_unmarked", vid, "separable verb, no note that it splits")
        if not v.get("collocationItems"):
            flag("usage.no_collocations", vid, "no phrases")
        for c in v.get("collocationItems") or []:
            if w.rstrip("儿") not in c.get("zh", "") and not any(ch in c.get("zh", "") for ch in chars[:1]):
                flag("usage.colloc_without_word", vid, f"{c.get('zh')}")

        # --- near synonyms / antonyms
        for s in (v.get("nearSynonyms") or []) + (v.get("antonyms") or []):
            hz = re.match(r"([\u3400-\u9fff…]+)", s)
            if hz and hz.group(1) not in by_word and "…" not in hz.group(1):
                flag("syn.not_in_vocab", vid, s)
        if target.get(vid) == "hard" and not v.get("nearSynonyms"):
            flag("syn.hard_without", vid, "hard word without near synonyms")

        # --- examples
        exs = v.get("examples") or []
        for e in exs:
            zh = e.get("zh") or ""
            if w.rstrip("儿") not in zh and not all(c in zh for c in chars):
                flag("example.no_word", vid, f"{e.get('id')} {zh}")
            hz = [c for c in zh if HAN.match(c)]
            py = re.findall(r"[a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]+", e.get("pinyin") or "")
            if not e.get("vi"):
                flag("example.no_translation", vid, e.get("id"))
            if SLOP.search(e.get("vi") or ""):
                flag("slop", vid, f"example vi: {e.get('vi')}")
        be = v.get("basicExample") or {}
        if be and (be.get("level") or 0) > max(3, v["hskLevel"]):
            flag("example.basic_over_level", vid, f"{be.get('zh')} level {be.get('level')}")

    # --- characters
    for c, vids in chars_seen.items():
        h = hanzi.get(c)
        if not h:
            findings["char.missing"].append(f"{c}: no character entry (words {vids[:3]})")
            continue
        tag = f"{c} ({h.get('hanViet')}, {'/'.join(h.get('pinyin') or [])})"
        hv = (h.get("hanViet") or "").lower()
        votes = hv_votes.get(c)
        if hv and votes:
            hvs = {x.strip() for x in re.split(r"[,;/]", hv)}
            top, n = votes.most_common(1)[0]
            if not hvs & set(votes) and n >= 3:
                findings["char.hanviet"].append(f"{tag}: data {hv!r}, CEDICT-vi words read {dict(votes.most_common(3))}")
        elif not hv:
            findings["char.no_hanviet"].append(f"{tag}: CEDICT-vi {dict((votes or {}).most_common(3)) if votes else '-'}")
        verified = h.get("etymologyConfidence") == "verified_source"
        dec = h.get("decomposition") or ""
        for role in ("semanticComponent", "phoneticComponent"):
            comp = h.get(role)
            if comp and comp not in dec:
                findings["char.component_not_in_decomposition"].append(f"{tag}: {role} {comp} not in {dec}")
        pho = h.get("phoneticComponent")
        if pho and h.get("etymologyType") == "pictophonetic":
            ph = hanzi.get(pho)
            ppy = [plain(p).replace("ü", "v") for p in (ph.get("pinyin") if ph else []) or []]
            if not ppy and pyp:
                ppy = [plain(x[0]).replace("ü", "v") for x in pyp(pho, style=Style.TONE, heteronym=True)[0]] if pyp else []
            cpy = [plain(p).replace("ü", "v") for p in h.get("pinyin") or []]

            def fin(s):
                return re.sub(r"^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])", "", s)
            ok = any(a == b or fin(a) == fin(b) or a[:1] == b[:1] or fin(a).lstrip("iu") == fin(b).lstrip("iu") for a in cpy for b in ppy)
            if ppy and not ok:
                findings["char.phonetic_far"].append(f"{tag}: sound part {pho} ({'/'.join(ppy)}), {'shown' if verified else 'not shown'}")
        if verified and h.get("etymologyNoteVi"):
            findings["char.history_shown"].append(f"{tag} [{h.get('etymologyType')}]: {h['etymologyNoteVi']}")
        mn = h.get("pedagogicalMnemonic") or ""
        if HISTORY.search(mn):
            findings["char.mnemonic_history"].append(f"{tag}: {mn}")
        trad = h.get("traditional") or ""
        if trad and len(trad) == 1 and ord(trad) >= 0x3400 and ord(trad) < 0x4e00:
            findings["char.traditional_extA"].append(f"{tag}: traditional {trad} (CJK Ext A, likely a variant)")
        if h.get("etymologyType") == "pictophonetic" and verified and not h.get("phoneticComponent"):
            findings["char.pictophonetic_no_sound"].append(f"{tag}")

    lines = [f"targets: {len(target)} words, {len(chars_seen)} characters"]
    for k in sorted(findings):
        lines.append(f"\n== {k}: {len(findings[k])}")
        lines.extend("  " + x for x in findings[k])
    text = "\n".join(lines) + "\n"
    if args.out:
        with open(args.out, "w", encoding="utf-8") as f:
            f.write(text)
        print("\n".join(l for l in lines if l.startswith("==") or l.startswith("targets")))
    else:
        sys.stdout.write(text)
    return 0


if __name__ == "__main__":
    sys.exit(main())
