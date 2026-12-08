#!/usr/bin/env python3
"""
VC04 Content Quality Gate for HanPath HSK 1-6 Vocabulary, Hanzi, Families, and Redesigned Curriculum.
Supports:
  --all                     Validate the complete production datasets under public/data/
  --hanzi-file PATH         Validate a Hanzi JSON array batch/file
  --families-file PATH      Validate component-families or word-families JSON array
  --vocab-file PATH         Validate a Vocab JSON array batch/file
  --lesson-file PATH        Validate a LessonRich JSON array batch/file
  --fixture-dir DIR         Run against a negative regression fixture directory
"""

from __future__ import annotations

import argparse
import functools
import json
import math
import re
import sys
from collections import Counter
from pathlib import Path
from typing import Any

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

try:
    from pypinyin import Style, pinyin as pypinyin_fn
except Exception:
    pypinyin_fn = None

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "public" / "data"

MAX_FILE_BYTES = int(14.5 * 1024 * 1024)

VI_DIACRITIC_RE = re.compile(
    r"[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ"
    r"ÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ]"
)
EMOJI_RE = re.compile(r"[\U0001F300-\U0001FAFF\u2600-\u27BF]")
TONE_NUM_RE = re.compile(r"\b[A-Za-züÜ]+[1-5]\b")
ACRONYM_CODE_RE = re.compile(r"^(?:HSK|HSKK|V|S|N|O|A|C|M|B|T)[1-9]?$")
CEDICT_LEAK_RE = re.compile(
    r"(CL:|LT:|viết tắt của|tiền tố|dạng biến thể|biến thể cũ|biến thể của|[\u4e00-\u9fff]\|[\u4e00-\u9fff]|\[[a-z]+\d\])"
)
ASCII_VI_RE = re.compile(
    r"\b(Nghe hieu|Doc hieu|tieng Trung|nguoi Viet|De cuong|Cau hoi|Bai tap|Tu vung|Ngu phap)\b",
    re.I,
)
TEMPLATE_SLOP_RE = re.compile(
    r"(这家街角老店里的|我正在学习|这个词很重要|在日常生活中经常使用|Tôi đang học từ|Từ này rất quan trọng|thường được sử dụng trong cuộc sống|Nhóm âm .{1,3}: ghép với bộ)"
)
COMMON_ACTORS_RE = re.compile(r"我|你|他|她|您|我们|你们|他们|小明|小李|小王|小陈|小张|小刘|小宋|小周|阿明|林晨|陈思|张明|周雨")

BAD_POLYPHONES = [
    ("银行", "yínxíng"),
    ("行走", "hángzǒu"),
    ("音乐", "yīnlè"),
    ("快乐", "kuàiyuè"),
    ("重要", "chóngyào"),
    ("觉得", "juéděi"),
    ("方便", "fāngpián"),
    ("归还", "guīhái"),
    ("还有", "huányǒu"),
    ("差不多", "chàbùdōu"),
    ("认真地", "rènzhēndì"),
    ("说得", "shuōdé"),
    ("看着", "kànzhuó"),
]

TONE_STRIP = str.maketrans(
    "āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜńňǹḿĀÁǍÀĒÉĚÈĪÍǏÌŌÓǑÒŪÚǓÙǕǗǙǛŃŇǸḾ",
    "aaaaeeeeiiiioooouuuuüüüünnnmAAAAEEEEIIIIOOOOUUUUÜÜÜÜNNNM",
)

LESSON_VOCAB_BOUNDS = {
    1: (10, 14),
    2: (12, 16),
    3: (15, 20),
    4: (18, 24),
    5: (20, 26),
    6: (22, 30),
}

READING_MIN_CHARS = {1: 45, 2: 75, 3: 130, 4: 200, 5: 300, 6: 400}

# Separable verb-object compounds that naturally split in real Chinese sentences
SEPARABLE_WORDS = {
    "帮忙", "见面", "聊天", "散步", "睡觉", "起床", "洗澡", "唱歌", "跳舞",
    "结婚", "离婚", "生气", "放心", "考试", "毕业", "出差", "请假", "上课",
    "下课", "上班", "下班", "回家", "游泳", "跑步", "打球", "看病", "照相",
    "画画", "做饭", "点菜", "买单", "付钱", "道歉", "鼓掌", "握手", "签名",
    "加班", "开会", "发言", "报道", "参加", "报名", "留学", "打电话", "踢足球",
    "打篮球", "玩游戏", "吃晚饭", "吃早饭", "吃午饭",
}


def is_cjk(ch: str) -> bool:
    cp = ord(ch)
    return 0x4E00 <= cp <= 0x9FFF


def norm_zh(text: str) -> str:
    return re.sub(r"[\s，。？！：、“”‘’「」【】《》（）().,?!:;/\-]", "", text or "")


def mask_actors(text: str) -> str:
    return norm_zh(COMMON_ACTORS_RE.sub("<S>", text or ""))


def ngrams(s: str, n: int = 3) -> set[str]:
    if len(s) < n:
        return {s} if s else set()
    return {s[i : i + n] for i in range(len(s) - n + 1)}


def jaccard(a: set[str], b: set[str]) -> float:
    if not a or not b:
        return 0.0
    return len(a & b) / len(a | b)


@functools.lru_cache(maxsize=4096)
def char_readings(ch: str) -> tuple[str, ...]:
    if pypinyin_fn is None:
        return ()
    return tuple(r.replace("v", "ü").lower() for r in pypinyin_fn(ch, style=Style.NORMAL, heteronym=True)[0])


def check_pinyin_pair(ctx: str, zh: str, py: str, errors: list[str]) -> None:
    if not zh or not py or pypinyin_fn is None:
        return
    if "..." in py or "……" in py or "{" in py:
        return
    zh_body = re.sub(r"[A-Za-z]\s*[:：]", " ", zh)
    py_body = re.sub(r"\b[A-Za-z]\s*[:：]", " ", py)
    for lat in sorted(set(re.findall(r"[A-Za-z]{2,}(?:[-'][A-Za-z]+)*", zh_body)), key=len, reverse=True):
        py_body = re.sub(r"\b" + re.escape(lat) + r"\b", " ", py_body, flags=re.I)
    cjk_body = [c for c in zh_body if is_cjk(c)]
    import unicodedata
    norm_py = unicodedata.normalize("NFC", py_body).translate(TONE_STRIP).lower().replace("v", "ü").replace("'", " ")
    norm_py = "".join(c for c in unicodedata.normalize("NFD", norm_py) if unicodedata.category(c) != "Mn" or c == "\u0308")
    norm_py = unicodedata.normalize("NFC", norm_py)
    syls = re.findall(r"[a-zü]+", norm_py)
    if not cjk_body or not syls:
        return
    joined = "".join(syls)
    cursor = 0
    for ch in cjk_body:
        if ch == "儿":
            continue
        rds = char_readings(ch)
        if not rds:
            continue
        best_pos = None
        best_len = 0
        for r in rds:
            pos = joined.find(r, cursor)
            if cursor <= pos <= cursor + 10:
                if best_pos is None or pos < best_pos or (pos == best_pos and len(r) > best_len):
                    best_pos = pos
                    best_len = len(r)
        if best_pos is None:
            errors.append(f"[PINYIN_MISMATCH] {ctx}: char '{ch}' ({rds}) not matched in '{zh}' -> '{py}'")
            return
        cursor = best_pos + best_len


def check_purity(ctx: str, text_zh: str | None, text_py: str | None, text_vi: str | None, errors: list[str]) -> None:
    for label, val in (("zh", text_zh), ("py", text_py), ("vi", text_vi)):
        if val is None:
            continue
        s = str(val).strip()
        if not s:
            errors.append(f"[EMPTY_{label.upper()}] {ctx}")
            continue
        if "\u2014" in s or "\u2013" in s:
            errors.append(f"[DASH_SLOP] {ctx}.{label}: em/en dash in '{s[:60]}'")
        if EMOJI_RE.search(s):
            errors.append(f"[EMOJI_SLOP] {ctx}.{label}: emoji in '{s[:60]}'")
        if CEDICT_LEAK_RE.search(s):
            errors.append(f"[CEDICT_LEAK] {ctx}.{label}: raw CEDICT token in '{s[:60]}'")
        if TEMPLATE_SLOP_RE.search(s):
            errors.append(f"[TEMPLATE_SLOP] {ctx}.{label}: template slop in '{s[:60]}'")

    if text_zh is not None:
        z = str(text_zh)
        if VI_DIACRITIC_RE.search(z):
            errors.append(f"[VI_IN_ZH] {ctx}: Vietnamese diacritics inside zh '{z[:60]}'")
    if text_py is not None:
        p = str(text_py)
        zh_s = str(text_zh or "")
        for tok in TONE_NUM_RE.findall(p):
            if tok not in zh_s and not ACRONYM_CODE_RE.match(tok):
                errors.append(f"[TONE_NUM] {ctx}: tone number in '{p[:60]}'")
                break
        if text_zh:
            compact = p.lower().replace(" ", "")
            for han, bad in BAD_POLYPHONES:
                if han in str(text_zh) and bad in compact:
                    errors.append(f"[POLYPHONE] {ctx}: '{han}' got '{bad}' in '{p[:60]}'")
            check_pinyin_pair(ctx, str(text_zh), p, errors)
    if text_vi is not None:
        if ASCII_VI_RE.search(str(text_vi)):
            errors.append(f"[ASCII_VI] {ctx}: unaccented Vietnamese '{str(text_vi)[:60]}'")


def contains_target_word(word: str, sentence: str) -> bool:
    clean_w = re.sub(r"[（）()·\s]", "", word)
    if not clean_w:
        return True
    if clean_w in sentence:
        return True
    if clean_w in SEPARABLE_WORDS or (len(clean_w) == 2 and clean_w.endswith(("话", "步", "觉", "忙", "面", "天", "澡", "课", "班", "假", "病", "菜", "饭"))):
        chars = list(clean_w)
        pos = -1
        for c in chars:
            nxt = sentence.find(c, pos + 1)
            if nxt == -1 or (pos != -1 and nxt - pos > 6):
                return False
            pos = nxt
        return True
    return False


def validate_hanzi_list(items: list[dict[str, Any]], errors: list[str], require_full: bool = False) -> None:
    if require_full and len(items) != 1940:
        errors.append(f"[HANZI_COUNT] expected 1940, got {len(items)}")
    seen: set[str] = set()
    for h in items:
        ch = h.get("char", "?")
        if ch in seen:
            errors.append(f"[HANZI_DUP] duplicate char '{ch}'")
        seen.add(ch)
        prov = h.get("provenance", {})
        if prov.get("verificationStatus") == "human_reviewed":
            errors.append(f"[FAKE_HUMAN_REVIEW] hanzi:{ch}")
        rad = h.get("radical", "")
        rad_vi = h.get("radicalMeaningVi", "")
        if not rad or not rad_vi.strip():
            errors.append(f"[HANZI_RADICAL] {ch}: missing radical or radicalMeaningVi")
        if not h.get("structureType"):
            errors.append(f"[HANZI_STRUCT] {ch}: missing structureType")
        comps = h.get("components")
        if not isinstance(comps, list) or len(comps) == 0:
            errors.append(f"[HANZI_COMPS] {ch}: missing components[]")
        conf = h.get("etymologyConfidence")
        if conf not in ("verified_source", "modern_structure_only", "uncertain"):
            errors.append(f"[HANZI_CONF] {ch}: invalid etymologyConfidence '{conf}'")
        mkind = h.get("mnemonicKind")
        if mkind not in ("visual_story", "component_association", "phonetic_bridge", "none"):
            errors.append(f"[HANZI_MKIND] {ch}: invalid mnemonicKind '{mkind}'")
        mn = (h.get("pedagogicalMnemonic") or "").strip()
        if mkind != "none" and not mn:
            errors.append(f"[HANZI_MNEMONIC_EMPTY] {ch}: mnemonicKind={mkind} but pedagogicalMnemonic is empty")
        if mn and TEMPLATE_SLOP_RE.search(mn):
            errors.append(f"[HANZI_MNEMONIC_SLOP] {ch}: template mnemonic '{mn[:60]}'")
        check_purity(f"hanzi:{ch}", ch, " ".join(h.get("pinyin", [])), h.get("viMeaning", ""), errors)
        check_purity(f"hanzi:{ch}:analysis", None, None, f"{h.get('attestedAnalysis','')} {h.get('etymologyNoteVi','') or ''} {mn}", errors)


def validate_families_list(items: list[dict[str, Any]], errors: list[str]) -> None:
    seen: set[str] = set()
    for fam in items:
        fid = fam.get("id", "?")
        if fid in seen:
            errors.append(f"[FAM_DUP] duplicate {fid}")
        seen.add(fid)
        if fam.get("provenance", {}).get("verificationStatus") == "human_reviewed":
            errors.append(f"[FAKE_HUMAN_REVIEW] family:{fid}")
        members = fam.get("members", [])
        if len(members) < 2:
            errors.append(f"[FAM_SMALL] {fid}: < 2 members")
        check_purity(f"fam:{fid}", None, fam.get("basePinyin") or fam.get("anchorPinyin"), f"{fam.get('summaryVi') or fam.get('explanationVi','')} {fam.get('cautionVi','')}", errors)
        for m in members:
            zh = m.get("sampleWordZh") or m.get("simplified") or m.get("char", "")
            py = m.get("sampleWordPinyin") or m.get("pinyin", "")
            vi = m.get("sampleWordVi") or m.get("viMeaning", "")
            check_purity(f"fam:{fid}:{zh}", zh, py, vi, errors)


def validate_vocab_list(items: list[dict[str, Any]], errors: list[str], require_full: bool = False) -> None:
    if require_full and len(items) != 5400:
        errors.append(f"[VOCAB_COUNT] expected 5400, got {len(items)}")
    seen_ids: set[str] = set()
    global_ex_norm: dict[str, str] = {}
    for v in items:
        vid = v.get("id", "?")
        w = v.get("simplified", "")
        if vid in seen_ids:
            errors.append(f"[VOCAB_DUP_ID] {vid}")
        seen_ids.add(vid)
        if v.get("provenance", {}).get("verificationStatus") == "human_reviewed":
            errors.append(f"[FAKE_HUMAN_REVIEW] vocab:{vid}")
        check_purity(f"vocab:{vid}", w, v.get("pinyinDisplay", ""), v.get("viMeaning", ""), errors)
        if len(w) >= 2:
            ca = v.get("compoundAnalysis")
            if not isinstance(ca, dict) or not ca.get("summaryVi"):
                errors.append(f"[VOCAB_COMPOUND] {vid} ({w}): missing compoundAnalysis.summaryVi")
        if not v.get("collocations") and not v.get("collocationItems"):
            errors.append(f"[VOCAB_COLLOC] {vid} ({w}): empty collocations")
        for ci, col in enumerate(v.get("collocationItems", [])):
            check_purity(f"vocab:{vid}:col{ci}", col.get("zh"), col.get("pinyin"), col.get("vi"), errors)
        exs = v.get("examples") or []
        if len(exs) < 3:
            errors.append(f"[VOCAB_EX_COUNT] {vid} ({w}): {len(exs)} examples (< 3)")
            continue
        local_norms: list[tuple[str, set[str]]] = []
        for ei, ex in enumerate(exs):
            ez = ex.get("zh", "")
            ep = ex.get("pinyin", "")
            ev = ex.get("vi", "")
            check_purity(f"vocab:{vid}:ex{ei}", ez, ep, ev, errors)
            if not contains_target_word(w, ez):
                errors.append(f"[VOCAB_MISSING_TARGET] {vid} ({w}): target word absent in '{ez}'")
            nz = norm_zh(ez)
            if nz in global_ex_norm:
                errors.append(f"[VOCAB_EX_DUP] {vid}: '{ez}' duplicates {global_ex_norm[nz]}")
            else:
                global_ex_norm[nz] = vid
            mg = ngrams(mask_actors(ez), 3)
            for prev_id, prev_mg in local_norms:
                if jaccard(mg, prev_mg) >= 0.72:
                    errors.append(f"[VOCAB_SUBJECT_SWAP_CLONE] {vid} ({w}): examples '{prev_id}' and 'ex{ei}' too similar (Jaccard >= 0.72)")
                    break
            local_norms.append((f"ex{ei}", mg))


def validate_lessons_list(
    items: list[dict[str, Any]],
    vocab_by_id: dict[str, dict[str, Any]],
    errors: list[str],
    require_full: bool = False,
) -> None:
    seen_ids: set[str] = set()
    seen_dlgs: dict[str, str] = {}
    seen_reads: dict[str, str] = {}
    seen_new_vocab: dict[str, str] = {}

    for ls in items:
        lid = ls.get("id", "?")
        lv = int(ls.get("hskLevel", 1))
        kind = ls.get("unitKind", "core")
        if lid in seen_ids:
            errors.append(f"[LESSON_DUP_ID] {lid}")
        seen_ids.add(lid)
        if ls.get("provenance", {}).get("verificationStatus") == "human_reviewed":
            errors.append(f"[FAKE_HUMAN_REVIEW] lesson:{lid}")

        new_vids = ls.get("newVocabIds", [])
        if kind == "core":
            min_v, max_v = LESSON_VOCAB_BOUNDS.get(lv, (10, 30))
            if not (min_v <= len(new_vids) <= max_v):
                errors.append(f"[LESSON_BOUNDS] {lid}: {len(new_vids)} newVocabIds outside [{min_v}, {max_v}]")
            for vid in new_vids:
                if vid in seen_new_vocab:
                    errors.append(f"[VOCAB_REINTRODUCED] {vid} in both {seen_new_vocab[vid]} and {lid}")
                else:
                    seen_new_vocab[vid] = lid

        # Dialogues
        dlgs = ls.get("dialogues") or []
        if not dlgs:
            errors.append(f"[LESSON_NO_DIALOGUES] {lid}")
        dlg_norm_full = ""
        for di, d in enumerate(dlgs):
            lines = d.get("lines", [])
            if len(lines) < 3:
                errors.append(f"[LESSON_SHORT_DLG] {lid}:d{di} has < 3 lines")
            dlg_text = "".join(ln.get("zh", "") for ln in lines)
            dlg_norm = norm_zh(dlg_text)
            dlg_norm_full += dlg_norm
            if dlg_norm in seen_dlgs:
                errors.append(f"[LESSON_DUP_DLG] {lid}:d{di} duplicates {seen_dlgs[dlg_norm]}")
            else:
                seen_dlgs[dlg_norm] = f"{lid}:d{di}"
            for li, ln in enumerate(lines):
                check_purity(f"lesson:{lid}:d{di}:L{li}", ln.get("zh"), ln.get("pinyin"), ln.get("vi"), errors)

        # Listening
        lst = ls.get("listeningSection") or {}
        if lst.get("audioType") != "tts" or len(lst.get("items", [])) < 3:
            errors.append(f"[LESSON_LISTENING] {lid}: must have audioType='tts' and >=3 items")
        for li, it in enumerate(lst.get("items", [])):
            check_purity(f"lesson:{lid}:lst{li}", it.get("audioTextZh"), it.get("audioPinyin"), it.get("audioVi"), errors)

        # Speaking
        spk = ls.get("speakingSection") or {}
        prompts = spk.get("prompts", [])
        min_spk = 6 if kind == "core" else 4
        if not (min_spk <= len(prompts) <= 12):
            errors.append(f"[LESSON_SPEAKING_COUNT] {lid}: {len(prompts)} prompts (need {min_spk}..12)")
        for si, sp in enumerate(prompts):
            check_purity(f"lesson:{lid}:spk{si}", sp.get("zh"), sp.get("pinyin"), sp.get("vi"), errors)
            sm = sp.get("simpleModel", {})
            check_purity(f"lesson:{lid}:spk{si}:model", sm.get("zh"), sm.get("pinyin"), sm.get("vi"), errors)

        # Reading
        rd = ls.get("readingSection") or {}
        sents = rd.get("sentences", [])
        if not sents:
            errors.append(f"[LESSON_NO_READING] {lid}")
        else:
            r_zh = "".join(s.get("zh", "") for s in sents)
            r_cjk_len = sum(1 for c in r_zh if is_cjk(c))
            min_r = READING_MIN_CHARS.get(lv, 60) if kind == "core" else 45
            if r_cjk_len < min_r:
                errors.append(f"[LESSON_READING_SHORT] {lid}: {r_cjk_len} CJK chars < {min_r}")
            r_norm = norm_zh(r_zh)
            if r_norm in seen_reads:
                errors.append(f"[LESSON_DUP_READING] {lid} duplicates {seen_reads[r_norm]}")
            else:
                seen_reads[r_norm] = lid
            if dlg_norm_full and jaccard(ngrams(r_norm, 4), ngrams(dlg_norm_full, 4)) >= 0.45:
                errors.append(f"[READING_COPIED_DIALOGUE] {lid}: reading overlaps too heavily with dialogue")
            if kind == "core" and vocab_by_id and new_vids:
                hits = 0
                for vid in new_vids:
                    v_item = vocab_by_id.get(vid)
                    if v_item and contains_target_word(v_item["simplified"], r_zh):
                        hits += 1
                req_hits = min(4, max(2, math.ceil(0.30 * len(new_vids))))
                if hits < req_hits:
                    errors.append(f"[READING_LOW_COVERAGE] {lid}: uses only {hits}/{len(new_vids)} new vocab words (min {req_hits})")
            for si, s in enumerate(sents):
                check_purity(f"lesson:{lid}:rd#s{si}", s.get("zh"), s.get("pinyin"), s.get("vi"), errors)
            if len(rd.get("questions", [])) < 2:
                errors.append(f"[LESSON_READING_QS] {lid}: needs >= 2 questions")

        # Writing
        wr = ls.get("writingSection") or {}
        if len(wr.get("tasks", [])) < 1:
            errors.append(f"[LESSON_WRITING] {lid}: needs >= 1 writing task")

    if require_full:
        if len(seen_new_vocab) != 5400:
            errors.append(f"[FULL_VOCAB_COVERAGE] {len(seen_new_vocab)}/5400 newVocabIds covered across lessons")


def check_file_sizes(errors: list[str]) -> None:
    for p in DATA.rglob("*.json"):
        sz = p.stat().st_size
        if sz > MAX_FILE_BYTES:
            errors.append(f"[FILE_SIZE_LIMIT] {p.relative_to(ROOT)} is {sz / 1024 / 1024:.2f} MiB > 14.5 MiB")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--hanzi-file", type=Path)
    ap.add_argument("--families-file", type=Path)
    ap.add_argument("--vocab-file", type=Path)
    ap.add_argument("--lesson-file", type=Path)
    ap.add_argument("--fixture-dir", type=Path)
    args = ap.parse_args()

    errors: list[str] = []
    vocab_by_id: dict[str, dict[str, Any]] = {}
    if (DATA / "vocab" / "hsk-all.json").exists():
        vocab_by_id = {v["id"]: v for v in json.loads((DATA / "vocab" / "hsk-all.json").read_text(encoding="utf-8"))}

    if args.hanzi_file:
        items = json.loads(args.hanzi_file.read_text(encoding="utf-8"))
        validate_hanzi_list(items, errors)
    if args.families_file:
        items = json.loads(args.families_file.read_text(encoding="utf-8"))
        validate_families_list(items, errors)
    if args.vocab_file:
        items = json.loads(args.vocab_file.read_text(encoding="utf-8"))
        validate_vocab_list(items, errors)
    if args.lesson_file:
        items = json.loads(args.lesson_file.read_text(encoding="utf-8"))
        validate_lessons_list(items, vocab_by_id, errors)

    if args.fixture_dir:
        for fn, fn_val in [
            ("hanzi.json", lambda d: validate_hanzi_list(d, errors)),
            ("vocab.json", lambda d: validate_vocab_list(d, errors)),
            ("lessons.json", lambda d: validate_lessons_list(d, vocab_by_id, errors)),
            ("families.json", lambda d: validate_families_list(d, errors)),
        ]:
            fp = args.fixture_dir / fn
            if fp.exists():
                fn_val(json.loads(fp.read_text(encoding="utf-8")))

    if args.all:
        hanzi_all = json.loads((DATA / "hanzi" / "hsk-all.json").read_text(encoding="utf-8"))
        validate_hanzi_list(hanzi_all, errors, require_full=True)
        for fp_rel in ("hanzi/component-families.json", "vocab/word-families.json"):
            fp = DATA / fp_rel
            if not fp.exists():
                errors.append(f"[MISSING_FILE] {fp_rel}")
            else:
                validate_families_list(json.loads(fp.read_text(encoding="utf-8")), errors)
        all_rich_vocab: list[dict[str, Any]] = []
        for lv in range(1, 7):
            vp = DATA / "vocab" / f"hsk{lv}.json"
            if not vp.exists():
                errors.append(f"[MISSING_FILE] vocab/hsk{lv}.json")
                continue
            all_rich_vocab.extend(json.loads(vp.read_text(encoding="utf-8")))
        validate_vocab_list(all_rich_vocab, errors, require_full=True)
        all_rich_lessons: list[dict[str, Any]] = []
        for lv in range(1, 7):
            lp = DATA / "lessons" / f"hsk{lv}.json"
            if not lp.exists():
                errors.append(f"[MISSING_FILE] lessons/hsk{lv}.json")
                continue
            all_rich_lessons.extend(json.loads(lp.read_text(encoding="utf-8")))
        validate_lessons_list(all_rich_lessons, {v["id"]: v for v in all_rich_vocab}, errors, require_full=True)
        check_file_sizes(errors)

    if errors:
        print(f"VC QUALITY GATE FAILED ({len(errors)} error(s)):")
        for e in errors[:50]:
            print(" -", e)
        sys.exit(1)

    print("VC QUALITY GATE PASSED: 0 errors.")


if __name__ == "__main__":
    main()
