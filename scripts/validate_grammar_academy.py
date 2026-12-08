#!/usr/bin/env python3
"""
GA04/GA13: Independent Content & Linguistic Quality Gate for HanPath Grammar Academy.
Checks:
- Zero AI slop (em/en dash, emoji, unaccented Vietnamese, CC-CEDICT leaks, boilerplate stubs)
- Zero bogus absolute grammar claims without nuance
- Zero verificationStatus == "human_reviewed"
- Zero exact duplicate or pronoun/actor-swapped examples across handbook entries
- Contextual polyphone & pypinyin syllable verification on every Chinese sentence + Pinyin
- Usage example token alignment & highlight token verification
- Balanced MCQ correctIndex distribution & valid cross-references
- Structural uniqueness of SVG grammar diagrams
"""

from __future__ import annotations

import argparse
import functools
import hashlib
import json
import re
import sys
from collections import Counter
from pathlib import Path
from typing import Any

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

from pypinyin import Style, pinyin

VALID_FUNCTIONAL_GROUPS = {
    "word_order",
    "pronouns_questions",
    "numbers_measure",
    "time_frequency",
    "degree",
    "negation",
    "particles",
    "modal_verbs",
    "comparison",
    "complements",
    "special_sentences",
    "clause_relations",
    "phrases_register",
}

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "public" / "data"
GRAM_DIR = DATA_DIR / "grammar"
BATCH_DIR = ROOT / ".cache" / "grammar_batches"

VI_DIACRITIC_RE = re.compile(
    r"[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ"
    r"ÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ]"
)
EMOJI_RE = re.compile(r"[\U0001F300-\U0001FAFF\u2600-\u27BF]")
TONE_NUM_RE = re.compile(r"\b[A-Za-züÜ]+[1-5]\b")
ACRONYM_CODE_RE = re.compile(r"^[A-Z]{1,4}[1-5]$")
ASCII_VI_SLOP_RE = re.compile(
    r"\b(Nghe hieu|Doc hieu|tieng Trung|nguoi Viet|De cuong|khong co|chuan HSK|Cau hoi|Bai tap|Tu vung|Ngu phap|hoan thanh|kiem tra)\b",
    re.I,
)
CEDICT_LEAK_RE = re.compile(
    r"(CL:|LT:|viết tắt của|tiền tố|dạng biến thể|biến thể cũ|biến thể er|biến thể của|[\u4e00-\u9fff]\|[\u4e00-\u9fff]|\[[a-z]+\d\]|Tứ thư|Shadowsocks|cây diên vĩ)"
)
BOILERPLATE_RE = re.compile(
    r"(Mục ngữ pháp chính thức HSK|Điểm ngữ pháp HSK \d|Dùng khi muốn nêu rõ ý liên quan tới|tách rời sai vị trí trước/sau chủ ngữ|Tham khảo từ điển và bài học HSK|\[Lượt\s*\d+\]|\(biến thể\s*\d+\)|\(Mẫu\s*\d+\)|在实际交流中，大家常常自然说出|\},\{pinyin:|\}\],promptPinyin:|,promptVi:)"
)
BOGUS_ABS_RE = re.compile(
    r"(bắt buộc luôn có 了|không bao giờ được xuất hiện trong câu quá khứ|tuyệt đối không thể đi với quá khứ|mọi câu đều phải có 了)",
    re.I,
)

PRONOUN_ACTOR_RE = re.compile(
    r"(我们|你们|他们|她们|大家|同学|老师|朋友|姐姐|妹妹|哥哥|弟弟|爸爸|妈妈|小明|小李|小王|小张|小陈|陈阿姨|阿明|林安|林晨|陈思|张明|周雨|赵阳|我|你|您|他|她)"
)

POLY_RULES: list[tuple[str, str, list[str]]] = [
    ("银行", r"\byín\s*háng\b", ["xíng"]),
    ("行走", r"\bxíng\s*zǒu\b", ["háng"]),
    ("音乐", r"\byīn\s*yuè\b", ["lè"]),
    ("快乐", r"\bkuài\s*lè\b", ["yuè"]),
    ("重新", r"\bchóng\s*xīn\b", ["zhòng"]),
    ("重要", r"\bzhòng\s*yào\b", ["chóng"]),
    ("睡觉", r"\bshuì\s*jiào\b", ["jué"]),
    ("觉得", r"\bjué\s*de\b", ["jiào", "dé"]),
    ("便宜", r"\bpián\s*yi\b", ["biàn"]),
    ("方便", r"\bfāng\s*biàn\b", ["pián"]),
    ("会计", r"\bkuài\s*jì\b", ["huì"]),
    ("首都", r"\bshǒu\s*dū\b", ["dōu"]),
    ("成长", r"\bchéng\s*zhǎng\b", ["cháng"]),
    ("长城", r"\bcháng\s*chéng\b", ["zhǎng"]),
    ("归还", r"\bguī\s*huán\b", ["hái"]),
    ("还有", r"\bhái\s*yǒu\b", ["huán"]),
    ("还书", r"\bhuán\s*shū\b", ["hái"]),
    ("还没", r"\bhái\s*méi\b", ["huán"]),
    ("每天都", r"\bměi\s*tiān\s*dōu\b", ["dū"]),
    ("都会", r"\bdōu\s*huì\b", ["dū"]),
    ("呼吸着", r"\bhū\s*xī\s*zhe\b", ["zhuó"]),
    ("认真地", r"\brèn\s*zhēn\s*de\b", ["dì"]),
    ("差不多", r"\bchà\s*bu\s*duō\b", ["chā", "dōu"]),
    ("一点儿", r"\byì\s*diǎn\s*r|yìdiǎnr", ["yī"]),
    ("有点儿", r"\byǒu\s*diǎn\s*r|yǒudiǎnr", []),
    ("不得不", r"\bbù\s*dé\s*bù\b", ["děi"]),
    ("着凉", r"\bzháo\s*liáng\b", ["zhe", "zhuó"]),
    ("着急", r"\bzháo\s*jí\b", ["zhe", "zhuó"]),
    ("睡着", r"\bshuì\s*zháo\b", ["zhe", "zhuó"]),
    ("得到", r"\bdé\s*dào\b", ["děi"]),
    ("获得", r"\bhuò\s*dé\b", ["děi"]),
    ("来不及", r"\blái\s*bu\s*jí\b", []),
]

TONE_STRIP = str.maketrans(
    "āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜĀÁǍÀĒÉĚÈĪÍǏÌŌÓǑÒŪÚǓÙǕǗǙǛ",
    "aaaaeeeeiiiioooouuuuüüüüAAAAEEEEIIIIOOOOUUUUÜÜÜÜ",
)


def strip_tones(s: str) -> str:
    return s.translate(TONE_STRIP).lower().replace("v", "ü").replace("'", " ")


@functools.lru_cache(maxsize=8192)
def get_char_readings(ch: str) -> tuple[str, ...]:
    return tuple(r.replace("v", "ü").lower() for r in pinyin(ch, style=Style.NORMAL, heteronym=True)[0])


def check_pinyin_alignment(ctx: str, zh: str, py: str, errors: list[str]) -> None:
    if not zh or not py:
        return
    if "..." in py or "……" in py or "…" in py:
        return
    # Skip speaker prefix before colon & multi-letter Latin tokens (e.g., Python, HSK, App, Wi-Fi) cleanly
    py_body = re.sub(r"\b[A-Za-z]\s*[:：]", " ", py)
    zh_body = re.sub(r"[A-Za-z]\s*[:：]", " ", zh)
    for lat in sorted(set(re.findall(r"[A-Za-z]{2,}(?:[-'][A-Za-z]+)*", zh_body)), key=len, reverse=True):
        py_body = re.sub(
            r"(?<![A-Za-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ])" + re.escape(lat) + r"(?![A-Za-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ])",
            " ",
            py_body,
            flags=re.I,
        )
    cjk_body = [c for c in zh_body if 0x4E00 <= ord(c) <= 0x9FFF]
    if not cjk_body:
        return
    syls = re.findall(r"[a-zü]+", strip_tones(py_body))
    if not syls:
        errors.append(f"[PINYIN_EMPTY_SYLS] {ctx}: '{zh}' -> '{py}'")
        return
    joined_syl = "".join(syls)
    cursor = 0
    for ch in cjk_body:
        if ch == "儿":
            continue
        readings = get_char_readings(ch)
        best_pos: int | None = None
        best_len = 0
        for r in readings:
            pos = joined_syl.find(r, cursor)
            if cursor <= pos <= cursor + 10:
                if best_pos is None or pos < best_pos or (pos == best_pos and len(r) > best_len):
                    best_pos = pos
                    best_len = len(r)
        if best_pos is not None:
            cursor = best_pos + best_len
        else:
            errors.append(f"[PINYIN_CHAR_MISMATCH] {ctx}: char '{ch}' (expected {readings}) in '{zh_body}' -> '{py_body}'")
            break


def check_text_purity(
    ctx: str,
    zh: str | None,
    py: str | None,
    vi: str | None,
    errors: list[str],
    allow_mixed_label: bool = False,
) -> None:
    for label, val in [("zh", zh), ("py", py), ("vi", vi)]:
        if val is None:
            continue
        s = str(val)
        if "\u2014" in s or "\u2013" in s:
            errors.append(f"[SLOP_DASH] {ctx}.{label}: em/en dash in '{s[:60]}'")
        if EMOJI_RE.search(s):
            errors.append(f"[SLOP_EMOJI] {ctx}.{label}: emoji in '{s[:60]}'")
        if ASCII_VI_SLOP_RE.search(s):
            errors.append(f"[SLOP_ASCII_VI] {ctx}.{label}: unaccented Vietnamese in '{s[:60]}'")
        if CEDICT_LEAK_RE.search(s):
            errors.append(f"[SLOP_CEDICT_LEAK] {ctx}.{label}: '{s[:60]}'")
        if BOILERPLATE_RE.search(s):
            errors.append(f"[SLOP_BOILERPLATE] {ctx}.{label}: '{s[:60]}'")

    if zh is not None:
        z = str(zh).strip()
        if not z:
            errors.append(f"[EMPTY_ZH] {ctx}")
        elif not allow_mixed_label and VI_DIACRITIC_RE.search(z):
            errors.append(f"[VI_IN_ZH] {ctx}: '{z[:60]}'")

    if py is not None:
        p = str(py).strip()
        if not p:
            errors.append(f"[EMPTY_PY] {ctx}")
        else:
            zh_s = str(zh or "")
            for tok in TONE_NUM_RE.findall(p):
                if tok not in zh_s and not ACRONYM_CODE_RE.match(tok):
                    errors.append(f"[PINYIN_TONE_NUM] {ctx}: '{p[:60]}'")
                    break
            if zh:
                py_low = p.lower()
                for word, expected_pat, bad_syls in POLY_RULES:
                    if word in zh:
                        if not re.search(expected_pat, py_low):
                            for bad in bad_syls:
                                if re.search(r"\b" + re.escape(bad) + r"\b", py_low):
                                    errors.append(f"[PINYIN_POLYPHONE] {ctx}: '{word}' in '{zh[:30]}' -> '{p[:50]}'")
                                    break
                check_pinyin_alignment(ctx, zh, p, errors)

    if vi is not None:
        v = str(vi).strip()
        if not v:
            errors.append(f"[EMPTY_VI] {ctx}")


def norm_zh(text: str) -> str:
    return re.sub(r"[\s，。？！：、“”‘’「」【】《》（）().,?!:-]", "", text or "")


def mask_subject(text: str) -> str:
    return norm_zh(PRONOUN_ACTOR_RE.sub("<SUBJ>", text or ""))


def validate_handbook_items(
    items: list[dict[str, Any]],
    errors: list[str],
    seen_exact: dict[str, str],
    seen_masked: dict[str, str],
) -> dict[str, int]:
    total_usages = 0
    total_examples = 0
    for hb in items:
        gid = hb.get("id", "?")
        if hb.get("functionalGroup") not in VALID_FUNCTIONAL_GROUPS:
            errors.append(f"[BAD_FUNCTIONAL_GROUP] {gid}: '{hb.get('functionalGroup')}'")
        prov = hb.get("provenance", {})
        if prov.get("verificationStatus") == "human_reviewed":
            errors.append(f"[FAKE_HUMAN_REVIEW] {gid}: provenance cannot mark human_reviewed")

        check_text_purity(f"{gid}:quick", None, None, hb.get("quickUnderstandingVi"), errors)
        check_text_purity(f"{gid}:title", hb.get("hanziHeadword"), None, hb.get("titleVi"), errors, allow_mixed_label=True)

        notes = hb.get("notes", {})
        notes_blob = " ".join(
            notes.get("commonCasesVi", [])
            + notes.get("inappropriateCasesVi", [])
            + [notes.get("nuanceAndRegisterVi", "")]
            + notes.get("importantExceptionsVi", [])
            + notes.get("vietnameseTrapsVi", [])
        )
        check_text_purity(f"{gid}:notes", None, None, notes_blob, errors)
        if BOGUS_ABS_RE.search(notes_blob):
            errors.append(f"[BOGUS_ABSOLUTE] {gid}: unhedged absolute rule in notes")

        for qi, qm in enumerate(hb.get("quickMemoryVi", [])):
            check_text_purity(f"{gid}:qm{qi}", None, None, qm, errors)

        for ci, ce in enumerate(hb.get("commonErrors", [])):
            check_text_purity(f"{gid}:err{ci}:w", ce.get("wrongZh"), ce.get("wrongPinyin"), ce.get("wrongVi"), errors)
            check_text_purity(f"{gid}:err{ci}:c", ce.get("correctZh"), ce.get("correctPinyin"), ce.get("correctVi"), errors)
            check_text_purity(f"{gid}:err{ci}:why", None, None, ce.get("whyWrongVi"), errors)

        for ui, usage in enumerate(hb.get("usages", [])):
            total_usages += 1
            check_text_purity(f"{gid}:u{ui}", None, None, f"{usage.get('titleVi','')} {usage.get('meaningVi','')} {usage.get('situationVi','')} {usage.get('conditionsVi','')} {usage.get('specialNoteVi','')}", errors)
            f_text = usage.get("formula", {}).get("formulaText", "")
            check_text_purity(f"{gid}:u{ui}:formula", None, None, f_text, errors)

            for ex in usage.get("examples", []):
                total_examples += 1
                ex_id = ex.get("id", f"{gid}:u{ui}:ex{total_examples}")
                zh = ex.get("zh", "")
                check_text_purity(ex_id, zh, ex.get("pinyin"), ex.get("vi"), errors)
                for tok in ex.get("highlightTokens", []):
                    if tok and tok not in zh:
                        errors.append(f"[HIGHLIGHT_MISSING] {ex_id}: highlightToken '{tok}' not in '{zh}'")

                nk = norm_zh(zh)
                if nk in seen_exact:
                    errors.append(f"[GRAMMAR_EXACT_DUP] {ex_id} duplicates {seen_exact[nk]}: '{zh}'")
                else:
                    seen_exact[nk] = ex_id

                mk = mask_subject(zh)
                if len(mk) >= 4:
                    if mk in seen_masked:
                        errors.append(f"[GRAMMAR_SUBJECT_SWAP_DUP] {ex_id} matches masked {seen_masked[mk]}: '{zh}'")
                    else:
                        seen_masked[mk] = ex_id

        for di, dlg in enumerate(hb.get("dialogues", [])):
            for li, ln in enumerate(dlg.get("lines", [])):
                check_text_purity(f"{gid}:dlg{di}:L{li}", ln.get("zh"), ln.get("pinyin"), ln.get("vi"), errors)

        if not str(hb.get("pinyin") or "").strip():
            errors.append(f"[EMPTY_HEADWORD_PINYIN] {gid}: missing headword pinyin")
        for ui, usage in enumerate(hb.get("usages", [])):
            for ex in usage.get("examples", []):
                if "\\n" in str(ex.get("zh", "")) or "\\n" in str(ex.get("pinyin", "")) or "\\n" in str(ex.get("vi", "")):
                    errors.append(f"[LITERAL_ESCAPED_NL] {gid}:u{ui}:{ex.get('id','?')}: contains literal \\\\n")
        for ci, cmp_item in enumerate(hb.get("comparisons", [])):
            ce = cmp_item.get("correctExample", {})
            ce_py = str(ce.get("pinyin") or "").strip()
            cp_py = str(cmp_item.get("correctPinyin") or "").strip()
            if cp_py and ce_py != cp_py:
                errors.append(f"[HB_CMP_MISMATCH] {gid}:cmp{ci}: correctExample.pinyin != correctPinyin")

    return {"points": len(items), "usages": total_usages, "examples": total_examples}


def validate_exercises(
    items: list[dict[str, Any]],
    errors: list[str],
    require_balance: bool = True,
) -> dict[str, Any]:
    seen_prompts: dict[str, str] = {}
    idx_counts: Counter[int] = Counter()
    mcq_total = 0

    for ex in items:
        ex_id = ex.get("id", "?")
        if ex.get("functionalGroup") not in VALID_FUNCTIONAL_GROUPS:
            errors.append(f"[BAD_FUNCTIONAL_GROUP] {ex_id}: '{ex.get('functionalGroup')}'")
        if ex.get("provenance", {}).get("verificationStatus") == "human_reviewed":
            errors.append(f"[FAKE_HUMAN_REVIEW] {ex_id}")
        check_text_purity(ex_id, ex.get("fullSentenceZh"), ex.get("fullSentencePinyin"), ex.get("fullSentenceVi"), errors)
        check_text_purity(f"{ex_id}:prompt", ex.get("stimulusZh") or ex.get("promptZh"), ex.get("stimulusPinyin") or ex.get("promptPinyin"), ex.get("promptVi"), errors)
        check_text_purity(f"{ex_id}:expl", None, None, f"{ex.get('ruleToRememberVi','')} {ex.get('explanationVi','')}", errors)
        sim = ex.get("similarExample", {})
        if sim:
            check_text_purity(f"{ex_id}:sim", sim.get("zh"), sim.get("pinyin"), sim.get("vi"), errors)

        opts = ex.get("options") or []
        cidx = ex.get("correctIndex")
        if opts and cidx is not None:
            mcq_total += 1
            idx_counts[cidx] += 1
            if not (0 <= cidx < len(opts)):
                errors.append(f"[EX_MCQ_IDX] {ex_id}: bad correctIndex {cidx}")
            om = ex.get("optionsMeta") or []
            if om:
                if len(om) != len(opts):
                    errors.append(f"[EX_META_LEN] {ex_id}: optionsMeta({len(om)}) != options({len(opts)})")
                else:
                    for oi, opt_val in enumerate(opts):
                        if om[oi].get("text") != opt_val:
                            errors.append(f"[EX_META_MISMATCH] {ex_id}: optionsMeta[{oi}] != options[{oi}]")

        body_key = f"{ex.get('exerciseType')}|{norm_zh(ex.get('fullSentenceZh',''))}|{ex.get('promptVi','')}"
        if body_key in seen_prompts:
            errors.append(f"[EX_EXACT_DUP] {ex_id} duplicates {seen_prompts[body_key]}")
        else:
            seen_prompts[body_key] = ex_id

    if require_balance and mcq_total >= 20:
        for k, cnt in idx_counts.items():
            if cnt / mcq_total > 0.45:
                errors.append(f"[EX_MCQ_IMBALANCE] correctIndex={k} has {cnt}/{mcq_total} ({cnt/mcq_total:.1%})")
        if len(idx_counts) < 2:
            errors.append(f"[EX_MCQ_IMBALANCE] only 1 correctIndex value used: {dict(idx_counts)}")

    return {"exercises": len(items), "mcq": mcq_total}


def validate_comparisons(items: list[dict[str, Any]], errors: list[str]) -> dict[str, Any]:
    drill_idx: Counter[int] = Counter()
    total_drills = 0
    for cmp_g in items:
        cid = cmp_g.get("id", "?")
        if cmp_g.get("functionalGroup") not in VALID_FUNCTIONAL_GROUPS:
            errors.append(f"[BAD_FUNCTIONAL_GROUP] {cid}: '{cmp_g.get('functionalGroup')}'")
        if cmp_g.get("provenance", {}).get("verificationStatus") == "human_reviewed":
            errors.append(f"[FAKE_HUMAN_REVIEW] {cid}")
        check_text_purity(
            f"{cid}:prose",
            None,
            None,
            " ".join([
                cmp_g.get("titleVi", ""),
                cmp_g.get("similarityVi", ""),
                cmp_g.get("differencesVi", ""),
                cmp_g.get("wordOrderComparisonVi", ""),
                cmp_g.get("nuanceAndRegisterVi", ""),
                cmp_g.get("interchangeableCasesVi", ""),
                cmp_g.get("nonInterchangeableCasesVi", ""),
                cmp_g.get("exceptionsNoteVi", ""),
            ]),
            errors,
        )
        for pi, cp in enumerate(cmp_g.get("contrastPairs", [])):
            for si, sent in enumerate(cp.get("sentences", [])):
                check_text_purity(f"{cid}:cp{pi}:s{si}", sent.get("zh"), sent.get("pinyin"), sent.get("vi"), errors)
        for di, dr in enumerate(cmp_g.get("drills", [])):
            total_drills += 1
            check_text_purity(f"{cid}:dr{di}", dr.get("fullSentenceZh"), dr.get("fullSentencePinyin"), dr.get("fullSentenceVi"), errors)
            cidx = dr.get("correctIndex", 0)
            drill_idx[cidx] += 1
            opts = dr.get("options", [])
            if not (0 <= cidx < len(opts)):
                errors.append(f"[CMP_MCQ_IDX] {cid}:dr{di} invalid correctIndex {cidx}")
            om = dr.get("optionsMeta") or []
            if len(om) != len(opts):
                errors.append(f"[CMP_META_LEN] {cid}:dr{di}: optionsMeta({len(om)}) != options({len(opts)})")
            else:
                for oi, opt_val in enumerate(opts):
                    if om[oi].get("text") != opt_val:
                        errors.append(f"[CMP_META_MISMATCH] {cid}:dr{di}: optionsMeta[{oi}] != options[{oi}]")
                    check_text_purity(f"{cid}:dr{di}:om{oi}", None, om[oi].get("pinyin"), f"{om[oi].get('vi','')} {om[oi].get('whyWrongVi','')}", errors)

    if total_drills >= 20 and len(drill_idx) < 2:
        errors.append(f"[CMP_MCQ_IMBALANCE] single correctIndex {dict(drill_idx)}")
    return {"comparisons": len(items), "drills": total_drills}


def validate_grammar_svgs(svg_dir: Path, errors: list[str]) -> dict[str, Any]:
    if not svg_dir.exists():
        return {"total": 0, "families": 0, "unique_files": 0}
    files = sorted(svg_dir.glob("*.svg"))
    file_hashes: dict[str, list[str]] = {}
    families: set[str] = set()
    boilerplate_svg = ("我们每天认真复习汉语", "render_structural_fingerprint")
    diag_path = DATA_DIR / "visual" / "grammar-diagrams.json"
    diag_by_asset: dict[str, dict[str, Any]] = {}
    if diag_path.exists():
        for d in json.loads(diag_path.read_text(encoding="utf-8")):
            ap = Path(d.get("assetPath", "")).name
            if ap:
                diag_by_asset[ap] = d

    for p in files:
        raw = p.read_text(encoding="utf-8")
        h = hashlib.sha1(raw.encode("utf-8")).hexdigest()[:16]
        file_hashes.setdefault(h, []).append(p.name)
        m_fam = re.search(r'data-family="([^"]+)"', raw)
        if m_fam:
            families.add(m_fam.group(1))
        for bp in boilerplate_svg:
            if bp in raw:
                errors.append(f"[GRAMMAR_SVG_BOILERPLATE] {p.name}: contains '{bp}'")
        if "data-family=" not in raw:
            errors.append(f"[GRAMMAR_SVG_MISSING_FAMILY] {p.name}: missing conceptual data-family attribute")
        diag = diag_by_asset.get(p.name)
        if diag:
            cjk_toks = [t for t in diag.get("targetWords", []) if t]
            if cjk_toks and not any(tok in raw for tok in cjk_toks):
                errors.append(f"[GRAMMAR_SVG_NO_HEADWORD] {p.name}: missing targetWords {cjk_toks[:2]}")
        for txt_body in re.findall(r"<text[^>]*>(.*?)</text>", raw, flags=re.S):
            plain = re.sub(r"<[^>]+>", "", txt_body)
            if plain.count("(") != plain.count(")") or plain.count("[") != plain.count("]"):
                errors.append(f"[GRAMMAR_SVG_UNCLOSED_BRACKET] {p.name}: unbalanced brackets in '{plain[:60]}'")

    for h, names in file_hashes.items():
        if len(names) > 1:
            errors.append(f"[GRAMMAR_SVG_EXACT_DUP] {len(names)} identical SVGs: {names[:4]}")
    if files and len(families) < 8:
        errors.append(f"[GRAMMAR_SVG_LOW_DIVERSITY] only {len(families)} conceptual families (< 8): {sorted(families)}")
    return {"total": len(files), "families": len(families), "unique_files": len(file_hashes)}


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--pilot", action="store_true", help="Validate pilot batch in .cache/grammar_batches/pilot")
    parser.add_argument("--level", type=int, choices=[1, 2, 3, 4, 5, 6], help="Validate a level batch directory")
    parser.add_argument("--target", type=str, help="Validate a specific fixture/target directory")
    parser.add_argument("--file", type=str, help="Validate a single JSON batch file (infer or detect handbooks/exercises/comparisons)")
    parser.add_argument("--all", action="store_true", help="Validate assembled public/data/grammar datasets")
    args = parser.parse_args()

    errors: list[str] = []
    summary: dict[str, Any] = {}
    seen_exact: dict[str, str] = {}
    seen_masked: dict[str, str] = {}

    if args.file:
        fp = Path(args.file)
        if not fp.exists():
            print(f"[validate-grammar] File not found: {fp}")
            sys.exit(1)
        obj = json.loads(fp.read_text(encoding="utf-8"))
        hb_items: list[dict[str, Any]] = []
        ex_items: list[dict[str, Any]] = []
        cmp_items: list[dict[str, Any]] = []
        if isinstance(obj, dict):
            hb_items.extend(obj.get("handbooks", []))
            ex_items.extend(obj.get("exercises", []))
            cmp_items.extend(obj.get("comparisons", []))
        elif isinstance(obj, list):
            if "handbook" in fp.name or (obj and isinstance(obj[0], dict) and "usages" in obj[0]):
                hb_items.extend(obj)
            elif "exercise" in fp.name or (obj and isinstance(obj[0], dict) and "exerciseType" in obj[0]):
                ex_items.extend(obj)
            elif "comparison" in fp.name or (obj and isinstance(obj[0], dict) and "contrastPairs" in obj[0]):
                cmp_items.extend(obj)
        if hb_items:
            summary["handbooks"] = validate_handbook_items(hb_items, errors, seen_exact, seen_masked)
        if ex_items:
            summary["exercises"] = validate_exercises(ex_items, errors, require_balance=len(ex_items) >= 20)
        if cmp_items:
            summary["comparisons"] = validate_comparisons(cmp_items, errors)
    elif args.pilot or args.level or args.target:
        tdir = Path(args.target) if args.target else (BATCH_DIR / "pilot" if args.pilot else BATCH_DIR / f"hsk{args.level}")
        if not tdir.exists():
            print(f"[validate-grammar] Target directory not found: {tdir}")
            sys.exit(1)
        hb_items: list[dict[str, Any]] = []
        ex_items: list[dict[str, Any]] = []
        cmp_items: list[dict[str, Any]] = []
        for p in sorted(tdir.glob("*.json")):
            if p.name.startswith("_"):
                continue
            obj = json.loads(p.read_text(encoding="utf-8"))
            if isinstance(obj, dict):
                hb_items.extend(obj.get("handbooks", []))
                ex_items.extend(obj.get("exercises", []))
                cmp_items.extend(obj.get("comparisons", []))
            elif isinstance(obj, list) and obj and isinstance(obj[0], dict):
                sample = obj[0]
                if "handbooks" in p.name or "handbook" in p.name or "usages" in sample:
                    hb_items.extend(obj)
                elif "exercises" in p.name or "exercise" in p.name or "exerciseType" in sample:
                    ex_items.extend(obj)
                elif "comparisons" in p.name or "comparison" in p.name or "contrastPairs" in sample:
                    cmp_items.extend(obj)
        if hb_items:
            summary["handbooks"] = validate_handbook_items(hb_items, errors, seen_exact, seen_masked)
        if ex_items:
            summary["exercises"] = validate_exercises(ex_items, errors, require_balance=len(ex_items) >= 20)
        if cmp_items:
            summary["comparisons"] = validate_comparisons(cmp_items, errors)
    else:
        # Full public/data/grammar audit
        index_p = GRAM_DIR / "hsk1-6.json"
        if index_p.exists():
            idx_items = json.loads(index_p.read_text(encoding="utf-8"))
            idx_ids = {g["id"] for g in idx_items}
            summary["index_count"] = len(idx_items)
            syl_p = GRAM_DIR / "hsk1-6-syllabus.json"
            if syl_p.exists():
                syl_ids = {r["id"] for r in json.loads(syl_p.read_text(encoding="utf-8"))}
                missing_syl = syl_ids - idx_ids
                if missing_syl:
                    errors.append(f"[PRESERVATION_MISSING] Missing syllabus IDs in hsk1-6.json: {sorted(missing_syl)[:5]}")
            for g in idx_items:
                check_text_purity(f"idx:{g['id']}", g.get("hanziHeadword") or g.get("pattern"), None, f"{g.get('title','')} {g.get('simpleMeaningVi','')} {g.get('whenToUseVi','')} {g.get('whenNotToUseVi','')}", errors, allow_mixed_label=True)

        for lv in range(1, 7):
            hp = GRAM_DIR / f"handbook-hsk{lv}.json"
            if hp.exists():
                hbs = json.loads(hp.read_text(encoding="utf-8"))
                summary[f"handbook_hsk{lv}"] = validate_handbook_items(hbs, errors, seen_exact, seen_masked)
            ep = GRAM_DIR / f"exercises-hsk{lv}.json"
            if ep.exists():
                exs = json.loads(ep.read_text(encoding="utf-8"))
                summary[f"exercises_hsk{lv}"] = validate_exercises(exs, errors, require_balance=len(exs) >= 20)

        cp = GRAM_DIR / "comparisons.json"
        if cp.exists():
            cmps = json.loads(cp.read_text(encoding="utf-8"))
            summary["comparisons"] = validate_comparisons(cmps, errors)

        wp = GRAM_DIR / "word-usage-index.json"
        if wp.exists():
            wus = json.loads(wp.read_text(encoding="utf-8"))
            for wu in wus:
                for ui, u in enumerate(wu.get("usages", [])):
                    check_text_purity(f"word:{wu['word']}:u{ui}", u.get("exampleZh"), u.get("examplePinyin"), u.get("exampleVi"), errors)
            summary["word_usages"] = len(wus)

        summary["grammar_svgs"] = validate_grammar_svgs(ROOT / "public" / "assets" / "grammar", errors)

    print("[validate-grammar] Summary:", json.dumps(summary, ensure_ascii=False))
    if errors:
        code_counts: Counter[str] = Counter()
        shown: list[str] = []
        for err in errors:
            code = err.split("]", 1)[0].lstrip("[") if err.startswith("[") else "ERR"
            code_counts[code] += 1
            if code_counts[code] <= 6:
                shown.append(err)
        print(f"[validate-grammar] FAILED with {len(errors)} violations {dict(code_counts)}:")
        for err in shown[:60]:
            print("  -", err)
        sys.exit(1)
    print("[validate-grammar] PASSED 100% with 0 violations!")


if __name__ == "__main__":
    main()
