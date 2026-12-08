#!/usr/bin/env python3
"""
Cross-check Chinese text (`zh`) vs `pinyin` syllable inventory across curated curriculum JSONs
using pypinyin heteronym sets to catch mismatched Pinyin syllables (e.g., 累 -> leng).
"""

from __future__ import annotations

import functools
import json
import re
import sys
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

from pypinyin import Style, pinyin

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "public" / "data"

TONE_STRIP = str.maketrans(
    "āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜńňǹḿĀÁǍÀĒÉĚÈĪÍǏÌŌÓǑÒŪÚǓÙǕǗǙǛŃŇǸḾ",
    "aaaaeeeeiiiioooouuuuüüüünnnmAAAAEEEEIIIIOOOOUUUUÜÜÜÜNNNM",
)


def strip_tones(s: str) -> str:
    import unicodedata
    t = unicodedata.normalize("NFC", s).translate(TONE_STRIP).lower().replace("v", "ü").replace("'", " ")
    t = "".join(c for c in unicodedata.normalize("NFD", t) if unicodedata.category(c) != "Mn" or c == "\u0308")
    return unicodedata.normalize("NFC", t)


def is_cjk(ch: str) -> bool:
    cp = ord(ch)
    return 0x4E00 <= cp <= 0x9FFF


@functools.lru_cache(maxsize=8192)
def get_char_readings(ch: str) -> tuple[str, ...]:
    return tuple(r.replace("v", "ü").lower() for r in pinyin(ch, style=Style.NORMAL, heteronym=True)[0])


def check_pair(source: str, zh: str, py: str, errors: list[str]) -> None:
    if "..." in py or "……" in py or "Tham khảo" in py:
        return
    cjk_chars = [c for c in zh if is_cjk(c)]
    if not cjk_chars:
        return
    # Extract alphabetic syllables from pinyin (strip speaker labels & multi-letter Latin tokens like HSK/App/Python cleanly)
    py_body = re.sub(r"\b[A-Za-z]\s*[:：]", " ", py)
    zh_body = re.sub(r"[A-Za-z]\s*[:：]", " ", zh)
    for lat in sorted(set(re.findall(r"[A-Za-z]{2,}(?:[-'][A-Za-z]+)*", zh_body)), key=len, reverse=True):
        py_body = re.sub(
            r"(?<![A-Za-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ])" + re.escape(lat) + r"(?![A-Za-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ])",
            " ",
            py_body,
            flags=re.I,
        )
    cjk_body = [c for c in zh_body if is_cjk(c)]

    syls = re.findall(r"[a-zü]+", strip_tones(py_body))
    if not syls or not cjk_body:
        return

    # Keep word spaces between separate Pinyin tokens so heteronyms cannot greedily eat letters across space boundaries
    # (e.g. xiàolǜ ér must not match 率=lüe across the space), while allowing multi-syllable unspaced compounds.
    joined_syl = " ".join(syls)
    cursor = 0
    digit_run = 0
    for ch in zh_body:
        if ch.isdigit():
            digit_run += 1
            continue
        if not is_cjk(ch):
            continue
        if ch == "儿":
            digit_run = 0
            continue
        readings = get_char_readings(ch)
        max_gap = 12 + digit_run * 6
        digit_run = 0
        matched = False
        best_pos: int | None = None
        best_len = 0
        for r in readings:
            pos = joined_syl.find(r, cursor)
            if cursor <= pos <= cursor + max_gap:
                if best_pos is None or pos < best_pos or (pos == best_pos and len(r) > best_len):
                    best_pos = pos
                    best_len = len(r)
        if best_pos is not None:
            cursor = best_pos + best_len
            matched = True
        if not matched:
            errors.append(f"[{source}] Char '{ch}' (expected {readings}) mismatch in '{zh_body}' -> '{py_body}'")
            break


def main() -> None:
    errors: list[str] = []
    checked = 0

    readings_p = DATA / "readings.json"
    if readings_p.exists():
        for r in json.loads(readings_p.read_text(encoding="utf-8")):
            for s in r["sentences"]:
                checked += 1
                check_pair(f"readings:{r['id']}#s{s['index']}", s["zh"], s["pinyin"], errors)

    trans_p = DATA / "translations.json"
    if trans_p.exists():
        for t in json.loads(trans_p.read_text(encoding="utf-8")):
            checked += 1
            check_pair(f"translations:{t['id']}", t["zh"], t["pinyin"], errors)

    conf_p = DATA / "confusables.json"
    if conf_p.exists():
        for c in json.loads(conf_p.read_text(encoding="utf-8")):
            for ex in c["correctSentences"]:
                checked += 1
                check_pair(f"confusables:{c['id']}:{ex['id']}", ex["zh"], ex["pinyin"], errors)

    lessons_p = DATA / "lessons.json"
    if lessons_p.exists():
        for ls in json.loads(lessons_p.read_text(encoding="utf-8")):
            for ex in ls["lectureSteps"]["simpleExamples"]:
                checked += 1
                check_pair(f"lessons:{ls['id']}:{ex['id']}", ex["zh"], ex["pinyin"], errors)

    speakings_p = DATA / "speakings.json"
    if speakings_p.exists():
        for sp in json.loads(speakings_p.read_text(encoding="utf-8")):
            checked += 1
            check_pair(f"speakings:{sp['id']}", sp["promptZh"], sp["promptPinyin"], errors)

    listenings_p = DATA / "listenings.json"
    if listenings_p.exists():
        for li in json.loads(listenings_p.read_text(encoding="utf-8")):
            checked += 1
            check_pair(f"listenings:{li['id']}", li["transcriptZh"], li["transcriptPinyin"], errors)

    exam_p = DATA / "exam-pool.json"
    if exam_p.exists():
        for eq in json.loads(exam_p.read_text(encoding="utf-8")):
            if eq.get("pinyin"):
                checked += 1
                check_pair(f"exam-pool:{eq['id']}", eq["stimulusZh"], eq["pinyin"], errors)

    unseen_p = DATA / "exam-unseen-assessment.json"
    if unseen_p.exists():
        for eq in json.loads(unseen_p.read_text(encoding="utf-8")):
            if eq.get("pinyin"):
                checked += 1
                check_pair(f"exam-unseen-assessment:{eq['id']}", eq["stimulusZh"], eq["pinyin"], errors)

    conv_p = DATA / "visual" / "conversations.json"
    if conv_p.exists():
        for cv in json.loads(conv_p.read_text(encoding="utf-8")):
            for l_idx, ln in enumerate(cv["lines"]):
                checked += 1
                check_pair(f"conversations:{cv['id']}#L{l_idx}", ln["zh"], ln["pinyin"], errors)

    sp_p = DATA / "visual" / "picture-speaking.json"
    if sp_p.exists():
        for ps in json.loads(sp_p.read_text(encoding="utf-8")):
            checked += 1
            check_pair(f"picture-speaking:{ps['id']}", ps["sampleResponseZh"], ps["sampleResponsePinyin"], errors)

    wr_p = DATA / "visual" / "picture-writing.json"
    if wr_p.exists():
        for pw in json.loads(wr_p.read_text(encoding="utf-8")):
            checked += 1
            check_pair(f"picture-writing:{pw['id']}", pw["referenceAnswerZh"], pw["referencePinyin"], errors)

    cul_p = DATA / "visual" / "culture.json"
    if cul_p.exists():
        for cl in json.loads(cul_p.read_text(encoding="utf-8")):
            checked += 2
            check_pair(f"culture:{cl['id']}#title", cl["titleZh"], cl["titlePinyin"], errors)
            check_pair(f"culture:{cl['id']}#text", cl["chineseText"], cl["chinesePinyin"], errors)

    for lv in range(1, 7):
        hb_p = DATA / "grammar" / f"handbook-hsk{lv}.json"
        if hb_p.exists():
            for hb in json.loads(hb_p.read_text(encoding="utf-8")):
                for ui, u in enumerate(hb.get("usages", [])):
                    for ex in u.get("examples", []):
                        checked += 1
                        check_pair(f"handbook-hsk{lv}:{hb['id']}:u{ui}:{ex.get('id','')}", ex["zh"], ex["pinyin"], errors)
        ex_p = DATA / "grammar" / f"exercises-hsk{lv}.json"
        if ex_p.exists():
            for gex in json.loads(ex_p.read_text(encoding="utf-8")):
                checked += 1
                check_pair(f"exercises-hsk{lv}:{gex['id']}", gex["fullSentenceZh"], gex["fullSentencePinyin"], errors)

    cmp_p = DATA / "grammar" / "comparisons.json"
    if cmp_p.exists():
        for cmp_g in json.loads(cmp_p.read_text(encoding="utf-8")):
            for pi, cp in enumerate(cmp_g.get("contrastPairs", [])):
                for si, sent in enumerate(cp.get("sentences", [])):
                    checked += 1
                    check_pair(f"cmp:{cmp_g['id']}:cp{pi}:{si}", sent["zh"], sent["pinyin"], errors)
            for di, dr in enumerate(cmp_g.get("drills", [])):
                checked += 1
                check_pair(f"cmp:{cmp_g['id']}:dr{di}", dr["fullSentenceZh"], dr["fullSentencePinyin"], errors)

    wu_p = DATA / "grammar" / "word-usage-index.json"
    if wu_p.exists():
        for wu in json.loads(wu_p.read_text(encoding="utf-8")):
            for ui, u in enumerate(wu.get("usages", [])):
                checked += 1
                check_pair(f"word-usage:{wu['word']}:u{ui}", u["exampleZh"], u["examplePinyin"], errors)

    # Scan new VC06-VC14 curriculum & vocab shards when present
    for lv in range(1, 7):
        vp = DATA / "vocab" / f"hsk{lv}.json"
        if vp.exists():
            for v in json.loads(vp.read_text(encoding="utf-8")):
                for ei, ex in enumerate(v.get("examples", [])):
                    checked += 1
                    check_pair(f"vocab-hsk{lv}:{v['id']}:ex{ei}", ex["zh"], ex["pinyin"], errors)
                for ci, col in enumerate(v.get("collocationItems", [])):
                    checked += 1
                    check_pair(f"vocab-hsk{lv}:{v['id']}:col{ci}", col["zh"], col["pinyin"], errors)

        lp = DATA / "lessons" / f"hsk{lv}.json"
        if lp.exists():
            for ls in json.loads(lp.read_text(encoding="utf-8")):
                lid = ls["id"]
                for di, dlg in enumerate(ls.get("dialogues", [])):
                    for li, ln in enumerate(dlg.get("lines", [])):
                        checked += 1
                        check_pair(f"lessons-hsk{lv}:{lid}:d{di}:L{li}", ln["zh"], ln["pinyin"], errors)
                for it in (ls.get("listeningSection") or {}).get("items", []):
                    checked += 1
                    check_pair(f"lessons-hsk{lv}:{lid}:lst:{it['id']}", it["audioTextZh"], it["audioPinyin"], errors)
                for sp in (ls.get("speakingSection") or {}).get("prompts", []):
                    checked += 1
                    check_pair(f"lessons-hsk{lv}:{lid}:spk:{sp['id']}", sp["zh"], sp["pinyin"], errors)
                    if sp.get("simpleModel"):
                        checked += 1
                        check_pair(f"lessons-hsk{lv}:{lid}:spk:{sp['id']}:m", sp["simpleModel"]["zh"], sp["simpleModel"]["pinyin"], errors)
                rd = ls.get("readingSection") or {}
                for rs in rd.get("sentences", []):
                    checked += 1
                    check_pair(f"lessons-hsk{lv}:{lid}:rd#s{rs['index']}", rs["zh"], rs["pinyin"], errors)
                for wr in (ls.get("writingSection") or {}).get("tasks", []):
                    for sai, sa in enumerate(wr.get("sampleAnswers", [])):
                        checked += 1
                        check_pair(f"lessons-hsk{lv}:{lid}:wr:{wr['id']}:{sai}", sa["zh"], sa["pinyin"], errors)
                for k in ("guidedDrills", "independentDrills", "transferDrills"):
                    for dr in ls.get(k, []):
                        if dr.get("fullSentenceZh") and dr.get("fullSentencePinyin"):
                            checked += 1
                            check_pair(f"lessons-hsk{lv}:{lid}:dr:{dr['id']}", dr["fullSentenceZh"], dr["fullSentencePinyin"], errors)

    cf_p = DATA / "hanzi" / "component-families.json"
    if cf_p.exists():
        for cf in json.loads(cf_p.read_text(encoding="utf-8")):
            for m in cf.get("members", []):
                checked += 1
                check_pair(f"comp-fam:{cf['id']}:{m['char']}", m["sampleWordZh"], m["sampleWordPinyin"], errors)

    wf_p = DATA / "vocab" / "word-families.json"
    if wf_p.exists():
        for wf in json.loads(wf_p.read_text(encoding="utf-8")):
            for m in wf.get("members", []):
                checked += 1
                check_pair(f"word-fam:{wf['id']}:{m['vocabId']}", m["simplified"], m["pinyin"], errors)

    if errors:
        print(f"[validate-pinyin] Phát hiện {len(errors)} lỗi khớp pinyin:")
        for e in errors[:20]:
            print(" ", e)
        sys.exit(1)

    print(f"[validate-pinyin] Đạt chuẩn: đã đối chiếu {checked} câu tiếng Trung và Pinyin, 0 lỗi.")


if __name__ == "__main__":
    main()
