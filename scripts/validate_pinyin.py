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

from pypinyin import Style, pinyin

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "public" / "data"

TONE_STRIP = str.maketrans(
    "āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜĀÁǍÀĒÉĚÈĪÍǏÌŌÓǑÒŪÚǓÙǕǗǙǛ",
    "aaaaeeeeiiiioooouuuuüüüüAAAAEEEEIIIIOOOOUUUUÜÜÜÜ",
)


def strip_tones(s: str) -> str:
    return s.translate(TONE_STRIP).lower().replace("v", "ü").replace("'", " ")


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
    # Extract alphabetic syllables from pinyin (ignore speaker prefix before ":" if identical or Latin names)
    py_body = py.split(":", 1)[1] if ":" in py and "：" in zh else py
    zh_body = zh.split("：", 1)[1] if "：" in zh and ":" in py else zh
    cjk_body = [c for c in zh_body if is_cjk(c)]

    syls = re.findall(r"[a-zü]+", strip_tones(py_body))
    if not syls or not cjk_body:
        return

    # Check if every CJK character's valid normal readings appear in order (allowing erhua 'r' merge & multi-syllable words)
    joined_syl = "".join(syls)
    cursor = 0
    for ch in cjk_body:
        if ch == "儿":
            continue
        readings = get_char_readings(ch)
        matched = False
        best_pos: int | None = None
        best_len = 0
        for r in readings:
            pos = joined_syl.find(r, cursor)
            if cursor <= pos <= cursor + 4:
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

    if errors:
        print(f"[validate-pinyin] Phát hiện {len(errors)} lỗi khớp pinyin:")
        for e in errors[:20]:
            print(" ", e)
        sys.exit(1)

    print(f"[validate-pinyin] Đạt chuẩn: đã đối chiếu {checked} câu tiếng Trung và Pinyin, 0 lỗi.")


if __name__ == "__main__":
    main()
