#!/usr/bin/env python3
"""
Assemble verified Grammar Academy batches from .cache/grammar_batches/ + master_catalog.json
into unified, lazy-sharded production JSON files under public/data/grammar/:
  - public/data/grammar/hsk1-6.json (571 lightweight summary records, preserving all 465 legacy IDs)
  - public/data/grammar/handbook-hsk1.json .. handbook-hsk6.json
  - public/data/grammar/exercises-hsk1.json .. exercises-hsk6.json
  - public/data/grammar/comparisons.json
  - public/data/grammar/word-usage-index.json
Also repairs public/data/playbook/grammar-playbook.json relatedGrammarIds and rebuilds search indices.
"""

from __future__ import annotations

import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path
from typing import Any

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "public" / "data"
GRAM_DIR = DATA_DIR / "grammar"
BATCH_DIR = ROOT / ".cache" / "grammar_batches"
CATALOG_PATH = ROOT / "scripts" / "grammar" / "master_catalog.json"
SLOT_GLOSSES_PATH = ROOT / ".cache" / "slot_glosses.json"
CMP_ZH_FIX_PATH = ROOT / ".cache" / "comparison_correct_zh.json"

EMPTY_HEADWORD_PINYIN: dict[str, str] = {
    "syl-g-1-53": "liándòngjù (mùdì)",
    "syl-g-1-54": "liándòngjù (fāngshì)",
    "syl-g-1-55": "zhǔyǔ + dòngcí + bīnyǔ 1 + bīnyǔ 2",
    "syl-g-1-56": "..., yě ...",
    "syl-g-2-69": "AA / A yì A / A le A / ABAB",
    "syl-g-2-75": "AA / AABB",
    "syl-g-2-100": "dòngbǔ duǎnyǔ",
    "syl-g-2-101": "\"de\" zì duǎnyǔ",
    "syl-g-2-102": "liánwèi duǎnyǔ",
    "syl-g-3-149": "yíwèn dàicí + dōu ... / yíwèn dàicí + yíwèn dàicí",
}

T4_VOWELS = set("àèìòùǜÀÈÌÒÙǛ")
T123_VOWELS = set("āáǎēéěīíǐōóǒūúǔǖǘǚĀÁǍĒÉĚĪÍǏŌÓǑŪÚǓǕǗǙ")
YI_MEASURE_NEXT_CHARS = set("个本张杯件只条辆段遍次份场位名家种把碗口眼周番阵声群封双台套滴瓶趟")
ORDINALS_BEFORE_YI = set("第十百千万初星礼周二三四五六七八九零〇一")
NON_SANDHI_AFTER_YI = set("点号月年楼路班岁、，。？！ ")

COMPOUND_YI_SANDHI: tuple[tuple[str, str, str], ...] = (
    ("一下", r"\byīxià\b", "yíxià"),
    ("一定", r"\byīdìng\b", "yídìng"),
    ("一共", r"\byīgòng\b", "yígòng"),
    ("一样", r"\byīyàng\b", "yíyàng"),
    ("一块", r"\byīkuài(r)?\b", r"yíkuài\1"),
    ("一切", r"\byīqiè\b", "yíqiè"),
    ("一旦", r"\byīdàn\b", "yídàn"),
    ("一致", r"\byīzhì\b", "yízhì"),
    ("一再", r"\byīzài\b", "yízài"),
    ("一直", r"\byīzhí\b", "yìzhí"),
    ("一起", r"\byīqǐ\b", "yìqǐ"),
    ("一般", r"\byībān\b", "yìbān"),
    ("一边", r"\byībiān\b", "yìbiān"),
    ("一些", r"\byīxiē\b", "yìxiē"),
    ("一点", r"\byīdiǎn(r)?\b", r"yìdiǎn\1"),
    ("一会", r"\byīhuì(r)?\b", r"yìhuì\1"),
)


def _strip_diacritics(s: str) -> str:
    import unicodedata
    s = s.lower().replace("ü", "v").replace("ǖ", "v").replace("ǘ", "v").replace("ǚ", "v").replace("ǜ", "v")
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


def _char_plain_readings(ch: str) -> set[str]:
    if _py_pinyin and _PyStyle:
        return {_strip_diacritics(r) for r in _py_pinyin(ch, style=_PyStyle.NORMAL, heteronym=True)[0]}
    return set()


def normalize_sentence_pinyin(zh: str, py: str, capitalize_start: bool = False) -> str:
    if not py or "..." in py or "……" in py:
        return py
    out = py.replace("cāozhǎng", "cāochǎng")
    if zh:
        for zh_tok, pat, repl in COMPOUND_YI_SANDHI:
            if zh_tok in zh:
                out = re.sub(pat, repl, out)
                out = re.sub(pat.replace("yī", "Yī"), repl.capitalize(), out)

        # Spaced yī + <classifier/noun> when prev char is not ordinal/digit and syllable matches exact next_ch
        for m in re.finditer(r"(.)?一(.)", zh):
            prev_ch, next_ch = m.group(1) or "", m.group(2)
            if prev_ch in ORDINALS_BEFORE_YI or next_ch in NON_SANDHI_AFTER_YI:
                continue
            is_ydr = zh[m.end() - 1 : m.end() + 1] == "点儿"
            if next_ch in YI_MEASURE_NEXT_CHARS or next_ch in ("下", "定", "样", "起", "直", "会", "份", "些", "次") or is_ydr:
                valid_nx = _char_plain_readings(next_ch)

                def _yi_repl(pm: re.Match[str]) -> str:
                    yi_tok, nx = pm.group(1), pm.group(2)
                    if valid_nx and _strip_diacritics(nx).rstrip("r") not in valid_nx and _strip_diacritics(nx) not in valid_nx:
                        return pm.group(0)
                    has_t4 = any(c in T4_VOWELS for c in nx)
                    has_t123 = any(c in T123_VOWELS for c in nx)
                    if not has_t4 and not has_t123:
                        return pm.group(0)
                    new_yi = ("Yí" if yi_tok[0].isupper() else "yí") if has_t4 else ("Yì" if yi_tok[0].isupper() else "yì")
                    return f"{new_yi} {nx}"

                out = re.sub(r"\b([Yy]ī)\s+([a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]+)\b", _yi_repl, out)

        # 不 + T4 adjacent in zh -> bú <T4> verified against next_ch reading
        for m in re.finditer(r"不([\u4e00-\u9fff])", zh):
            next_ch = m.group(1)
            valid_nx = _char_plain_readings(next_ch)

            def _bu_repl(pm: re.Match[str]) -> str:
                bu_tok, nx = pm.group(1), pm.group(2)
                if valid_nx and _strip_diacritics(nx).rstrip("r") not in valid_nx and _strip_diacritics(nx) not in valid_nx:
                    return pm.group(0)
                if any(c in T4_VOWELS for c in nx):
                    return ("Bú" if bu_tok[0].isupper() else "bú") + f" {nx}"
                return pm.group(0)

            out = re.sub(r"\b([Bb]ù)\s+([a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]+)\b", _bu_repl, out)

    if capitalize_start and out:
        for i, ch in enumerate(out):
            if ch.isalpha():
                if ch.islower() and out[i:] != "nǐ" and len(out) > 8 and zh.rstrip().endswith(("。", "！", "？")):
                    out = out[:i] + ch.upper() + out[i + 1:]
                break
    return out


def strip_leading_star(val: Any) -> Any:
    if isinstance(val, str):
        s = val.lstrip("*").strip()
        return s
    return val


def clean_cjk_spaces(hw: str) -> str:
    return re.sub(r"([\u4e00-\u9fff])\s+([\u4e00-\u9fff])", r"\1\2", hw or "").strip()

VALID_SLOT_TYPES = {
    "subject",
    "verb_phrase",
    "object",
    "time",
    "place",
    "measure_noun",
    "adjective",
    "reason",
    "result",
    "condition",
    "topic",
}

try:
    from pypinyin import Style as _PyStyle, pinyin as _py_pinyin
except Exception:  # pragma: no cover - optional fallback when pypinyin missing
    _PyStyle = None
    _py_pinyin = None


def to_tonal_pinyin(text: str) -> str:
    if not text:
        return ""
    if _py_pinyin and _PyStyle:
        syllables = [item[0] for item in _py_pinyin(text, style=_PyStyle.TONE, heteronym=False) if item and item[0]]
        return " ".join(syllables)
    return ""


def clamp_hsk_level(val: Any, default: int = 1) -> int:
    fallback = max(1, min(6, int(default) if isinstance(default, (int, float)) else 1))
    if isinstance(val, bool) or val is None:
        return fallback
    try:
        num = int(val)
    except (TypeError, ValueError):
        return fallback
    return max(1, min(6, num))


def normalize_slot_type(raw_val: Any, slot_key: str = "") -> str:
    s = str(raw_val or "").strip().lower()
    if s in VALID_SLOT_TYPES:
        return s
    sk = str(slot_key or "").strip().lower()

    if "reason" in s or "cause" in s:
        return "reason"
    if "condition" in s or "basis" in s:
        return "condition"
    if "result" in s or "complement" in s or "purpose" in s:
        return "result"
    if "time" in s or "duration" in s or "frequency" in s or "ordinal" in s:
        return "time"
    if "place" in s or "location" in s or "localizer" in s or "direction" in s or "route" in s or "scope" in s:
        return "place"
    if any(k in s for k in ("measure", "classifier", "quantifier", "numeral", "number", "quantity")):
        return "measure_noun"
    if any(k in s for k in ("adj", "stative", "degree", "manner", "state")):
        return "adjective"
    if any(k in s for k in ("object", "document", "source", "target", "wh_phrase", "wh_word")):
        if ("who" in sk or "person" in sk or "subj" in sk) and "wh" in s:
            return "subject"
        return "object"
    if any(k in s for k in ("subject", "person", "possessor", "pronoun", "proper_noun")):
        if any(k in sk for k in ("obj", "recipient", "target", "partner", "listener")):
            return "object"
        return "subject"
    if any(k in s for k in ("clause", "topic", "context", "idiom", "fixed", "select", "interrogative")):
        if "reason" in sk or "cause" in sk:
            return "reason"
        if "cond" in sk:
            return "condition"
        if "res" in sk or "effect" in sk:
            return "result"
        if "time" in sk or "when" in sk:
            return "time"
        return "topic"
    if any(k in s for k in ("verb", "action", "predicate", "modal", "negation", "adverb", "particle", "vp", "modifier")):
        return "verb_phrase"
    if any(k in s for k in ("noun", "np", "phrase", "word", "determiner", "demonstrative", "locative")):
        if any(k in sk for k in ("subj", "person", "who", "agent", "speaker")):
            return "subject"
        if "time" in sk:
            return "time"
        if any(k in sk for k in ("place", "loc", "where")):
            return "place"
        if "adj" in sk:
            return "adjective"
        if "reason" in sk or "cause" in sk:
            return "reason"
        if "cond" in sk:
            return "condition"
        if "res" in sk:
            return "result"
        if any(k in sk for k in ("verb", "action", "pred")):
            return "verb_phrase"
        return "object"

    # Fallback on slotKey hints when slotType is empty/None
    if "reason" in sk or "cause" in sk:
        return "reason"
    if "cond" in sk:
        return "condition"
    if "res" in sk or "effect" in sk:
        return "result"
    if "time" in sk:
        return "time"
    if any(k in sk for k in ("place", "loc", "where")):
        return "place"
    if any(k in sk for k in ("num", "meas", "count", "qty")):
        return "measure_noun"
    if "adj" in sk:
        return "adjective"
    if any(k in sk for k in ("subj", "person", "who")):
        return "subject"
    if any(k in sk for k in ("obj", "item", "thing", "noun")):
        return "object"
    if any(k in sk for k in ("verb", "action", "pred")):
        return "verb_phrase"
    return "topic"


def load_vocab_glosses() -> dict[str, dict[str, Any]]:
    vocab_path = DATA_DIR / "vocab" / "hsk-all.json"
    out: dict[str, dict[str, Any]] = {}
    if vocab_path.exists():
        for v in json.loads(vocab_path.read_text(encoding="utf-8")):
            zh = str(v.get("simplified") or "").strip()
            if not zh or zh in out:
                continue
            raw_vi = str(v.get("viMeaning") or "").strip()
            vi = raw_vi.split(";")[0].strip() if len(raw_vi) > 65 and ";" in raw_vi else raw_vi
            out[zh] = {
                "pinyin": str(v.get("pinyinDisplay") or "").strip(),
                "vi": vi,
                "hskLevel": clamp_hsk_level(v.get("hskLevel"), 1),
            }
    return out


def normalize_handbook_entry(
    hb: dict[str, Any],
    lv: int,
    vocab_map: dict[str, dict[str, Any]],
    slot_glosses: dict[str, dict[str, Any]],
    cmp_zh_map: dict[str, str],
) -> list[str]:
    missing_glosses: list[str] = []
    gid = hb["id"]
    hb["hanziHeadword"] = clean_cjk_spaces(hb.get("hanziHeadword", ""))
    if not hb.get("pinyin") and gid in EMPTY_HEADWORD_PINYIN:
        hb["pinyin"] = EMPTY_HEADWORD_PINYIN[gid]

    # 0. Backfill empty top-level formulas from usages[*].formula (never omit non-empty usages formulas)
    if not hb.get("formulas"):
        hb["formulas"] = [
            u["formula"]
            for u in hb.get("usages", [])
            if isinstance(u.get("formula"), dict) and u["formula"].get("formulaText") and u["formula"].get("parts")
        ]

    # 1. Clean out-of-range or null vocabNotes[].wordHskLevel + literal \\n + pinyin typos
    for usage in hb.get("usages", []):
        for ex in usage.get("examples", []):
            if "\\n" in str(ex.get("zh", "")):
                ex["zh"] = str(ex["zh"]).replace("\\n", " ").strip()
            if ex.get("pinyin"):
                ex["pinyin"] = normalize_sentence_pinyin(ex.get("zh", ""), str(ex["pinyin"]))
            for vn in ex.get("vocabNotes", []):
                if not isinstance(vn, dict):
                    continue
                whl = vn.get("wordHskLevel")
                if isinstance(whl, bool) or whl is None or not isinstance(whl, (int, float)) or not (1 <= int(whl) <= 6):
                    vn.pop("wordHskLevel", None)
                else:
                    vn["wordHskLevel"] = int(whl)

    # 1b. Strip leading '*' from commonErrors & sync comparisons[] M2 mismatches
    for ce in hb.get("commonErrors", []):
        if isinstance(ce, dict):
            ce["wrongZh"] = strip_leading_star(ce.get("wrongZh", ""))
            ce["wrongPinyin"] = strip_leading_star(ce.get("wrongPinyin", ""))
            if ce.get("correctPinyin"):
                ce["correctPinyin"] = normalize_sentence_pinyin(ce.get("correctZh", ""), str(ce["correctPinyin"]))

    for idx, c in enumerate(hb.get("comparisons", [])):
        if not isinstance(c, dict):
            continue
        c["wrongSentence"] = strip_leading_star(c.get("wrongSentence", ""))
        c["wrongPinyin"] = strip_leading_star(c.get("wrongPinyin", ""))
        ce = c.get("correctExample")
        if not isinstance(ce, dict):
            ce = {"id": f"cmp-{gid}-{idx + 1}", "zh": "", "pinyin": "", "vi": ""}
            c["correctExample"] = ce
        ce_py = str(ce.get("pinyin") or "").strip()
        cp_py = str(c.get("correctPinyin") or "").strip()
        cp_vi = str(c.get("correctVi") or "").strip()
        k = f"{gid}::{idx}"
        if cp_py and ce_py != cp_py:
            if k in cmp_zh_map:
                ce["zh"] = cmp_zh_map[k]
                ce["pinyin"] = cp_py
                if cp_vi:
                    ce["vi"] = cp_vi
            elif ce.get("zh") and ce_py and ce.get("vi"):
                c["correctPinyin"] = ce_py
                c["correctVi"] = str(ce["vi"]).strip()
        elif not cp_py and ce_py:
            c["correctPinyin"] = ce_py
            c["correctVi"] = str(ce.get("vi") or "").strip()
        if ce.get("zh") and ce.get("pinyin"):
            ce["pinyin"] = normalize_sentence_pinyin(ce["zh"], str(ce["pinyin"]))
            c["correctPinyin"] = ce["pinyin"]

    # 2. Canonicalize selfApplyFrames placeholders, slotType & suggestions
    paren_gloss_re = re.compile(r"\s*\([^()]*[a-zA-ZÀ-ỹ][^()]*\)\s*$")
    placeholder_tok_re = re.compile(r"\{[^{}]+\}|\[[^\[\]]+\]")
    for fr in hb.get("selfApplyFrames", []):
        slots = fr.get("slots", [])
        fz = str(fr.get("frameZh") or "")
        ph_matches = list(placeholder_tok_re.finditer(fz))
        if slots and len(ph_matches) == len(slots):
            rebuilt = []
            last = 0
            for si, m in enumerate(ph_matches):
                rebuilt.append(fz[last:m.start()])
                rebuilt.append("{" + str(slots[si].get("slotKey") or f"slot{si+1}") + "}")
                last = m.end()
            rebuilt.append(fz[last:])
            fr["frameZh"] = "".join(rebuilt)
        for sl in slots:
            sl["slotType"] = normalize_slot_type(sl.get("slotType"), sl.get("slotKey", ""))
            norm_suggs: list[dict[str, Any]] = []
            seen_zhs: set[str] = set()
            for sg in sl.get("suggestions", []):
                if isinstance(sg, str):
                    raw_zh = sg.strip()
                    if not raw_zh:
                        continue
                    clean_zh = paren_gloss_re.sub("", raw_zh).strip() or raw_zh
                    if clean_zh in seen_zhs:
                        continue
                    g = vocab_map.get(clean_zh) or vocab_map.get(raw_zh) or slot_glosses.get(raw_zh) or slot_glosses.get(clean_zh)
                    if not g or not g.get("pinyin") or not g.get("vi"):
                        missing_glosses.append(raw_zh)
                        continue
                    seen_zhs.add(clean_zh)
                    norm_suggs.append({
                        "zh": clean_zh,
                        "pinyin": g["pinyin"],
                        "vi": g["vi"],
                        "hskLevel": clamp_hsk_level(g.get("hskLevel"), lv),
                        "compatibleTags": [],
                    })
                elif isinstance(sg, dict):
                    raw_zh = str(sg.get("zh") or "").strip()
                    if not raw_zh:
                        continue
                    clean_zh = paren_gloss_re.sub("", raw_zh).strip() or raw_zh
                    if clean_zh in seen_zhs:
                        continue
                    g = vocab_map.get(clean_zh) or slot_glosses.get(raw_zh) or slot_glosses.get(clean_zh) or {}
                    py = str(sg.get("pinyin") or g.get("pinyin") or "").strip() or to_tonal_pinyin(clean_zh)
                    vi = str(sg.get("vi") or g.get("vi") or "").strip()
                    if not py or not vi:
                        missing_glosses.append(raw_zh)
                        continue
                    seen_zhs.add(clean_zh)
                    tags = sg.get("compatibleTags")
                    norm_suggs.append({
                        "zh": clean_zh,
                        "pinyin": py,
                        "vi": vi,
                        "hskLevel": clamp_hsk_level(sg.get("hskLevel"), lv),
                        "compatibleTags": [str(t) for t in tags] if isinstance(tags, list) else [],
                    })
            if norm_suggs:
                sl["suggestions"] = norm_suggs
    return missing_glosses


def normalize_exercise_provenance(ex: dict[str, Any]) -> None:
    prov = ex.get("provenance")
    if not isinstance(prov, dict):
        prov = {}
    vs = prov.get("verificationStatus")
    ex["provenance"] = {
        **prov,
        "sourceId": str(prov.get("sourceId") or "hanpath-grammar-academy-2026"),
        "sourceVersion": str(prov.get("sourceVersion") or "1.0.0"),
        "license": str(prov.get("license") or "HanPath Original Pedagogical Content (CC BY-SA 4.0 compatible)"),
        "verificationStatus": vs if vs in ("source_verified", "automated_checked") else "automated_checked",
    }

FAMILY_TAG_TO_GRAMMAR_IDS: dict[str, list[str]] = {
    "de_particles": ["gh-1-particle-de", "gh-2-particle-di-de", "gram-2-particles-de"],
    "le_aspect": ["gh-1-particle-le", "gram-2-aspects-le-zhe-guo"],
    "zhe_guo": ["gh-2-particle-zhe", "gh-2-particle-guo", "gram-2-aspects-le-zhe-guo"],
    "shi_de": ["gh-2-shi-de", "gram-3-shi-de"],
    "ba_sentence": ["gh-3-ba-sentence", "gram-3-ba-sentence"],
    "bei_sentence": ["gh-3-bei-sentence", "gram-4-bei-passive"],
    "bi_comparison": ["gh-2-compare-bi-meiyou", "gram-2-compare-bi"],
    "yuelaiyue": ["gh-3-yuelaiyue", "syl-g-3-180"],
    "yibian": ["gh-3-yibian-yibian", "syl-g-3-227"],
    "yi_jiu": ["gh-3-yi-jiu", "syl-g-3-235"],
    "yinwei_suoyi": ["gh-2-yinwei-suoyi", "syl-g-2-95"],
    "suiran_danshi": ["gh-2-suiran-danshi", "syl-g-2-132"],
    "ruguo_jiu": ["gh-3-ruguo-jiu", "syl-g-3-230"],
    "budan_erqie": ["gh-3-budan-erqie", "syl-g-3-228"],
    "zhiyao_jiu": ["gh-3-zhiyao-jiu", "gh-3-zhiyou-cai", "gram-4-complex-conjunctions"],
    "jishi_ye": ["gh-4-jishi-ye", "syl-g-4-326"],
    "chuliao_yiwai": ["gh-3-chule-yiwai", "syl-g-3-185"],
    "wulun_dou": ["gh-4-wulun-buguan-dou", "syl-g-4-322"],
    "resultative_comp": ["gh-2-comp-resultative", "gram-3-complements-suite"],
    "directional_comp": ["gh-2-comp-directional", "syl-g-2-112"],
    "potential_comp": ["gh-3-comp-potential", "syl-g-3-202"],
    "degree_comp": ["gh-2-comp-degree-state", "syl-g-2-115"],
    "time_place_order": ["gh-1-time-place-order", "gram-1-word-order"],
    "measure_words": ["gh-1-core-measure-words", "gh-1-er-liang"],
    "modal_particles": ["gh-1-modal-particles", "syl-g-1-26"],
    "modal_verbs": ["gh-1-modal-hui", "gh-1-modal-neng", "gh-1-modal-keyi"],
    "reduplication": ["syl-g-2-69", "syl-g-2-75"],
    "bei_rang_topic": ["gh-3-topic-comment", "gh-2-pivotal-jianyu"],
}


def atomic_write(path: Path, data: Any, indent: int | None = None) -> None:
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=indent), encoding="utf-8")
    tmp.replace(path)


def collect_batches() -> tuple[dict[str, dict[str, Any]], dict[int, list[dict[str, Any]]], dict[str, dict[str, Any]]]:
    handbooks: dict[str, dict[str, Any]] = {}
    exercises_by_lv: dict[int, dict[str, dict[str, Any]]] = {lv: {} for lv in range(1, 7)}
    comparisons: dict[str, dict[str, Any]] = {}

    if not BATCH_DIR.exists():
        return handbooks, {lv: [] for lv in range(1, 7)}, comparisons

    # Load all batch JSON files across hsk1..6, comparisons, exercises, and pilot (pilot lowest precedence if specialized file exists)
    files = sorted(BATCH_DIR.rglob("*.json"))
    # Sort so pilot loads first and level-specific/comparison-specific override if duplicated
    files.sort(key=lambda p: (0 if "pilot" in p.parts else 1, str(p)))
    for fp in files:
        try:
            obj = json.loads(fp.read_text(encoding="utf-8"))
        except Exception as exc:
            print(f"[build_grammar] WARNING skipping {fp}: {exc}")
            continue
        if isinstance(obj, dict):
            for hb in obj.get("handbooks", []):
                if hb.get("id"):
                    handbooks[hb["id"]] = hb
            for ex in obj.get("exercises", []):
                eid = ex.get("id")
                lv = int(ex.get("hskLevel", 1))
                if eid and 1 <= lv <= 6:
                    exercises_by_lv[lv][eid] = ex
            for cmp_g in obj.get("comparisons", []):
                if cmp_g.get("id"):
                    comparisons[cmp_g["id"]] = cmp_g
        elif isinstance(obj, list) and obj and isinstance(obj[0], dict):
            sample = obj[0]
            if "handbook" in fp.name or "usages" in sample:
                for hb in obj:
                    if isinstance(hb, dict) and hb.get("id"):
                        handbooks[hb["id"]] = hb
            elif "exercise" in fp.name or "exerciseType" in sample:
                for ex in obj:
                    if isinstance(ex, dict) and ex.get("id"):
                        lv = int(ex.get("hskLevel", 1))
                        if 1 <= lv <= 6:
                            exercises_by_lv[lv][ex["id"]] = ex
            elif "comparison" in fp.name or "contrastPairs" in sample:
                for cmp_g in obj:
                    if isinstance(cmp_g, dict) and cmp_g.get("id"):
                        comparisons[cmp_g["id"]] = cmp_g

    return handbooks, {lv: list(m.values()) for lv, m in exercises_by_lv.items()}, comparisons


def build_word_usage_index(handbooks: list[dict[str, Any]], catalog_by_id: dict[str, dict[str, Any]]) -> list[dict[str, Any]]:
    # Build rich word-level lookup entries for Dictionary Drawer / Dictionary Page
    entries: dict[str, dict[str, Any]] = {}
    for hb in sorted(handbooks, key=lambda x: (x["hskLevel"], -len(x.get("usages", [])))):
        gid = hb["id"]
        cat = catalog_by_id.get(gid, {})
        raw_hw = hb.get("hanziHeadword", cat.get("hanziHeadword", ""))
        # Extract concise Chinese words/particles from headword (split on /, 、, space, …)
        if raw_hw.startswith("（") or len(raw_hw) > 18 or "的目的" in raw_hw:
            continue
        tokens = [t.strip() for t in re.split(r"[/、，,\s]+", raw_hw) if re.fullmatch(r"[\u4e00-\u9fff]{1,6}", t.strip())]
        # Also include explicit standalone single keywords if concise
        for tok in tokens:
            if len(tok) > 4:
                continue
            resolved_pinyin = str(hb.get("pinyin") or cat.get("pinyin") or to_tonal_pinyin(tok)).strip()
            if not resolved_pinyin:
                resolved_pinyin = to_tonal_pinyin(tok) or tok
            usages_list = [
                {
                    "usageTitleVi": u["titleVi"],
                    "hskLevel": u["hskLevel"],
                    "formulaText": u["formula"]["formulaText"],
                    "exampleZh": u["examples"][0]["zh"],
                    "examplePinyin": u["examples"][0]["pinyin"],
                    "exampleVi": u["examples"][0]["vi"],
                }
                for u in hb.get("usages", [])[:6]
                if u.get("examples")
            ]
            if not usages_list:
                continue
            if tok not in entries:
                entries[tok] = {
                    "word": tok,
                    "pinyin": resolved_pinyin,
                    "hskLevel": hb["hskLevel"],
                    "primaryGrammarId": gid,
                    "relatedGrammarIds": [gid],
                    "comparisonIds": list(hb.get("comparisonIds", [])),
                    "quickSummaryVi": hb["quickUnderstandingVi"],
                    "usages": usages_list,
                }
            else:
                if gid not in entries[tok]["relatedGrammarIds"]:
                    entries[tok]["relatedGrammarIds"].append(gid)
                for cid in hb.get("comparisonIds", []):
                    if cid not in entries[tok]["comparisonIds"]:
                        entries[tok]["comparisonIds"].append(cid)
                # Prefer standalone handbook entry as primaryGrammarId
                if gid.startswith("gh-") and not entries[tok]["primaryGrammarId"].startswith("gh-"):
                    entries[tok]["primaryGrammarId"] = gid
                    entries[tok]["quickSummaryVi"] = hb["quickUnderstandingVi"]
                    entries[tok]["usages"] = usages_list
                    if hb.get("pinyin"):
                        entries[tok]["pinyin"] = hb["pinyin"]

    return sorted(entries.values(), key=lambda x: (x["hskLevel"], x["word"]))


def main() -> None:
    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    cat_entries = catalog["entries"]
    cat_by_id = {e["id"]: e for e in cat_entries}
    existing_gr = {g["id"]: g for g in json.loads((GRAM_DIR / "hsk1-6.json").read_text(encoding="utf-8"))}

    diagrams_path = DATA_DIR / "visual" / "grammar-diagrams.json"
    diagrams = json.loads(diagrams_path.read_text(encoding="utf-8")) if diagrams_path.exists() else []
    diag_by_gid = {d["grammarId"]: d for d in diagrams}

    tics_path = DATA_DIR / "discovery" / "think-in-chinese.json"
    tics = json.loads(tics_path.read_text(encoding="utf-8")) if tics_path.exists() else []

    hb_batches, ex_by_lv, cmp_batches = collect_batches()
    vocab_map = load_vocab_glosses()
    slot_glosses: dict[str, dict[str, Any]] = (
        json.loads(SLOT_GLOSSES_PATH.read_text(encoding="utf-8")) if SLOT_GLOSSES_PATH.exists() else {}
    )
    cmp_zh_map: dict[str, str] = (
        json.loads(CMP_ZH_FIX_PATH.read_text(encoding="utf-8")) if CMP_ZH_FIX_PATH.exists() else {}
    )
    missing_slot_glosses: list[str] = []

    # Count exercises per grammarId & synchronize functionalGroup / optionsMeta.text / provenance / sandhi cleanly
    ex_count_by_gid: dict[str, int] = {}
    for lv_list in ex_by_lv.values():
        for ex in lv_list:
            gid = ex["grammarId"]
            if gid in cat_by_id:
                ex["functionalGroup"] = cat_by_id[gid]["functionalGroup"]
            opts = ex.get("options") or []
            om = ex.get("optionsMeta") or []
            if opts and len(om) == len(opts):
                for oi, otxt in enumerate(opts):
                    if not om[oi].get("text"):
                        om[oi]["text"] = otxt
                    if om[oi].get("pinyin"):
                        om[oi]["pinyin"] = normalize_sentence_pinyin(otxt, str(om[oi]["pinyin"]))
            if ex.get("fullSentenceZh") and ex.get("fullSentencePinyin"):
                ex["fullSentencePinyin"] = normalize_sentence_pinyin(ex["fullSentenceZh"], str(ex["fullSentencePinyin"]), capitalize_start=True)
            if isinstance(ex.get("answer"), str) and ex.get("answerPinyin"):
                ex["answerPinyin"] = normalize_sentence_pinyin(ex["answer"], str(ex["answerPinyin"]))
            if ex.get("stimulusZh") and ex.get("stimulusPinyin"):
                ex["stimulusPinyin"] = normalize_sentence_pinyin(ex["stimulusZh"], str(ex["stimulusPinyin"]), capitalize_start=True)
            se = ex.get("similarExample")
            if isinstance(se, dict) and se.get("zh") and se.get("pinyin"):
                se["pinyin"] = normalize_sentence_pinyin(se["zh"], str(se["pinyin"]), capitalize_start=True)
            normalize_exercise_provenance(ex)
            ex_count_by_gid[gid] = ex_count_by_gid.get(gid, 0) + 1

    # Assemble per-level handbook shards + unified lightweight hsk1-6.json
    unified_summary: list[dict[str, Any]] = []
    handbooks_by_lv: dict[int, list[dict[str, Any]]] = {lv: [] for lv in range(1, 7)}
    all_handbooks: list[dict[str, Any]] = []

    fallback_count = 0
    for cat in cat_entries:
        gid = cat["id"]
        lv = int(cat["hskLevel"])
        hb = hb_batches.get(gid)
        diag = diag_by_gid.get(gid)

        # Match relevant Think in Chinese scenes by explicit headword/pattern inclusion
        hw_toks = [t for t in re.findall(r"[\u4e00-\u9fff]{1,4}", cat.get("hanziHeadword", "")) if len(t) >= 1]
        matched_tics = [
            t["id"]
            for t in tics
            if hw_toks and any(tok in t["original"]["zh"] for tok in hw_toks[:2]) and abs(int(t["hskLevel"]) - lv) <= 1
        ][:3]

        if hb:
            # Enrich handbook detail with canonical catalog metadata
            hb["hskLevel"] = lv
            hb["introLevel"] = cat["introLevel"]
            hb["extendedLevels"] = cat["extendedLevels"]
            hb["legacyHsk2Level"] = cat["legacyHsk2Level"]
            hb["syllabusStandard"] = cat["syllabusStandard"]
            hb["syllabusNoteVi"] = cat["syllabusNoteVi"]
            hb["functionalGroup"] = cat["functionalGroup"]
            hb["functionalGroupLabelVi"] = cat["functionalGroupLabelVi"]
            hb["hanziHeadword"] = clean_cjk_spaces(hb.get("hanziHeadword") or cat["hanziHeadword"])
            hb["pinyin"] = hb.get("pinyin") or cat["pinyin"] or EMPTY_HEADWORD_PINYIN.get(gid, "")
            hb["comparisonIds"] = sorted(set(hb.get("comparisonIds", []) + cat.get("comparisonIds", [])))
            hb["parentSyllabusIds"] = cat.get("parentSyllabusIds", [])
            hb["childGrammarIds"] = cat.get("childGrammarIds", [])
            if matched_tics and not hb.get("thinkInChineseIds"):
                hb["thinkInChineseIds"] = matched_tics
            if diag:
                hb["diagramId"] = diag["id"]
                hb["diagramPath"] = diag["assetPath"]
            missing_slot_glosses.extend(normalize_handbook_entry(hb, lv, vocab_map, slot_glosses, cmp_zh_map))
            handbooks_by_lv[lv].append(hb)
            all_handbooks.append(hb)

            # Build synchronized GrammarPoint summary entry
            all_ex = [ex for u in hb["usages"] for ex in u["examples"]]
            easy_exs = [
                {
                    "id": ex["id"],
                    "zh": ex["zh"],
                    "pinyin": ex["pinyin"],
                    "vi": ex["vi"],
                    "level": ex.get("level", lv),
                    "register": ex.get("register", "neutral"),
                }
                for ex in all_ex[:3]
            ]
            adv_exs = [
                {
                    "id": ex["id"],
                    "zh": ex["zh"],
                    "pinyin": ex["pinyin"],
                    "vi": ex["vi"],
                    "level": ex.get("level", lv),
                    "register": ex.get("register", "neutral"),
                }
                for ex in all_ex[3:6]
            ]
            unified_summary.append({
                "id": gid,
                "hskLevel": lv,
                "introLevel": cat["introLevel"],
                "extendedLevels": cat["extendedLevels"],
                "legacyHsk2Level": cat["legacyHsk2Level"],
                "syllabusStandard": cat["syllabusStandard"],
                "syllabusNoteVi": cat["syllabusNoteVi"],
                "functionalGroup": cat["functionalGroup"],
                "functionalGroupLabelVi": cat["functionalGroupLabelVi"],
                "category": cat["functionalGroupLabelVi"],
                "subcategory": cat["legacySubcategory"],
                "hanziHeadword": hb["hanziHeadword"],
                "pinyin": hb["pinyin"],
                "title": hb["titleVi"],
                "pattern": hb["pattern"],
                "prerequisites": hb.get("prerequisites", cat["prerequisites"]),
                "parentSyllabusIds": cat["parentSyllabusIds"],
                "childGrammarIds": cat["childGrammarIds"],
                "comparisonIds": hb["comparisonIds"],
                "thinkInChineseIds": hb.get("thinkInChineseIds", []),
                "keywords": cat["keywords"],
                "simpleMeaningVi": hb["quickUnderstandingVi"],
                "whenToUseVi": " ".join(hb.get("notes", {}).get("commonCasesVi", [])) or hb["usages"][0]["situationVi"],
                "whenNotToUseVi": " ".join(hb.get("notes", {}).get("inappropriateCasesVi", [])) or hb.get("notes", {}).get("nuanceAndRegisterVi", "Xem kỹ các ngoại lệ trong bài chi tiết."),
                "structureFormula": (hb["formulas"][0]["formulaText"] if hb.get("formulas") else hb["usages"][0]["formula"]["formulaText"]),
                "quickMemoryVi": hb.get("quickMemoryVi", []),
                "easyExamples": easy_exs,
                "advancedExamples": adv_exs,
                "commonErrors": hb.get("commonErrors", []),
                "vietnameseComparisonVi": " ".join(hb.get("notes", {}).get("vietnameseTrapsVi", [])),
                "similarStructureComparison": hb.get("comparisons", []),
                "usagesCount": len(hb["usages"]),
                "examplesCount": len(all_ex),
                "exercisesCount": ex_count_by_gid.get(gid, 0),
                "contentRevision": hb.get("contentRevision", 2),
                "provenance": hb["provenance"],
            })
        elif gid in existing_gr:
            fallback_count += 1
            # Preserve unauthored entries until their GA level wave runs
            old = dict(existing_gr[gid])
            old["functionalGroup"] = cat["functionalGroup"]
            old["functionalGroupLabelVi"] = cat["functionalGroupLabelVi"]
            old["introLevel"] = cat["introLevel"]
            old["extendedLevels"] = cat["extendedLevels"]
            old["legacyHsk2Level"] = cat["legacyHsk2Level"]
            old["syllabusStandard"] = cat["syllabusStandard"]
            old["syllabusNoteVi"] = cat["syllabusNoteVi"]
            old["hanziHeadword"] = cat["hanziHeadword"]
            old["pinyin"] = cat["pinyin"]
            old["parentSyllabusIds"] = cat["parentSyllabusIds"]
            old["childGrammarIds"] = cat["childGrammarIds"]
            old["comparisonIds"] = cat["comparisonIds"]
            old["keywords"] = cat["keywords"]
            old["usagesCount"] = 1
            old["examplesCount"] = len(old.get("easyExamples", [])) + len(old.get("advancedExamples", []))
            old["exercisesCount"] = ex_count_by_gid.get(gid, 0)
            unified_summary.append(old)

    # Write sharded files
    atomic_write(GRAM_DIR / "hsk1-6.json", unified_summary, indent=2)
    for lv in range(1, 7):
        atomic_write(GRAM_DIR / f"handbook-hsk{lv}.json", handbooks_by_lv[lv], indent=2)
        atomic_write(GRAM_DIR / f"exercises-hsk{lv}.json", ex_by_lv[lv], indent=2)

    comparisons_list = sorted(cmp_batches.values(), key=lambda c: c["id"])
    for cmp_g in comparisons_list:
        for cp in cmp_g.get("contrastPairs", []):
            for sent in cp.get("sentences", []):
                if sent.get("zh") and sent.get("pinyin"):
                    sent["pinyin"] = normalize_sentence_pinyin(sent["zh"], str(sent["pinyin"]), capitalize_start=True)
        for dr in cmp_g.get("drills", []):
            if dr.get("fullSentenceZh") and dr.get("fullSentencePinyin"):
                dr["fullSentencePinyin"] = normalize_sentence_pinyin(dr["fullSentenceZh"], str(dr["fullSentencePinyin"]), capitalize_start=True)
            if dr.get("answer") and dr.get("answerPinyin"):
                dr["answerPinyin"] = normalize_sentence_pinyin(dr["answer"], str(dr["answerPinyin"]))
            se = dr.get("similarExample")
            if isinstance(se, dict) and se.get("zh") and se.get("pinyin"):
                se["pinyin"] = normalize_sentence_pinyin(se["zh"], str(se["pinyin"]), capitalize_start=True)
        for gid in cmp_g.get("relatedGrammarIds", []):
            if gid in diag_by_gid and not cmp_g.get("diagramPath"):
                cmp_g["diagramPath"] = diag_by_gid[gid]["assetPath"]
                break
    atomic_write(GRAM_DIR / "comparisons.json", comparisons_list, indent=2)

    word_usages = build_word_usage_index(all_handbooks, cat_by_id)
    atomic_write(GRAM_DIR / "word-usage-index.json", word_usages, indent=2)

    # Repair grammar-playbook.json relatedGrammarIds cleanly (keep exact 60 entries)
    gpb_path = DATA_DIR / "playbook" / "grammar-playbook.json"
    if gpb_path.exists():
        gpb = json.loads(gpb_path.read_text(encoding="utf-8"))
        summary_ids = {x["id"] for x in unified_summary}
        for item in gpb:
            mapped = [gid for gid in FAMILY_TAG_TO_GRAMMAR_IDS.get(item.get("familyTag", ""), []) if gid in summary_ids]
            if mapped:
                item["relatedGrammarIds"] = mapped
        atomic_write(gpb_path, gpb, indent=2)

    print(
        f"[build_grammar] Wrote hsk1-6.json ({len(unified_summary)}, fallback={fallback_count}), "
        f"handbooks ({sum(len(v) for v in handbooks_by_lv.values())}), "
        f"exercises ({sum(len(v) for v in ex_by_lv.values())}), "
        f"comparisons ({len(comparisons_list)}), word-usage-index ({len(word_usages)})."
    )
    if missing_slot_glosses:
        uniq_miss = sorted(set(missing_slot_glosses))
        print(f"[build_grammar] WARNING: {len(uniq_miss)} unique slot suggestions missing glosses: {uniq_miss[:10]}")

    # Rebuild Global Search index & Featured Today
    subprocess.run([sys.executable, str(ROOT / "scripts" / "build_search_index_and_packs.py")], check=True)


if __name__ == "__main__":
    main()
