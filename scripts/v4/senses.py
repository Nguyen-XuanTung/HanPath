"""Which sense of a word a line uses, for glosses and tapped words: the rules of glossVi in
scripts/build-sentence-bank.ts, with the same rule file, content/v4/homographs.txt (sense lines `v-N-sK form [*] | cues`).
Keep the two in step. Used by compile_overlays.py (4.0 lessons), textbook2026/compile_lessons.py (book lessons) and
textbook2026/compile_practice.py (practice dialogues).
"""
from __future__ import annotations

import os
import re
import unicodedata

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
NUM_BEFORE = set("零一二三四五六七八九十百千万两几半多")
DEM_BEFORE = set("这那哪每某整")


def short_meaning(vi: str) -> str:
    """A meaning short enough for a gloss, as shortVi in scripts/build-sentence-bank.ts: the first part before ";",
    without bracketed labels ("(tính từ)", "(máy bay)"), then whole comma parts up to 36 characters. Never empty and
    never cut inside a word: a first part over 40 characters ends at a space with "…"."""
    head = re.split(r"[;；]", vi or "")[0].strip()
    core = re.sub(r"\s+", " ", re.sub(r"\s*[(（][^)）]*([)）]|$)", " ", head)).strip() or re.sub(r"[()（）]", "", head).strip()
    parts = [x for x in re.split(r"\s*[,，]\s*", core) if x]
    out = parts[0] if parts else ""
    for x in parts[1:]:
        if len(out) + 2 + len(x) > 36:
            break
        out += ", " + x
    if len(out) > 40:
        cut = out[:40]
        out = re.sub(r"[\s,.;:]+$", "", cut[:max(cut.rfind(" "), 1)]) + "…"
    return out


cues_of = lambda t: [c.strip().lower() for c in t.split(";") if c.strip()]
# entry id -> [(sense id, cues, marked *)]
SENSE_CUES: dict[str, list[tuple[str, list[str], bool]]] = {}
for _raw in open(os.path.join(ROOT, "content", "v4", "homographs.txt"), encoding="utf-8"):
    if _m := re.match(r"^((v-\d+)-s\d+)\s+\S+\s*(\*)?\s*\|\s*(.*)$", _raw.strip()):
        SENSE_CUES.setdefault(_m[2], []).append((_m[1], cues_of(_m[4]), bool(_m[3])))


def whole(phrase: str, text: str) -> bool:
    """A Vietnamese phrase found as whole words: "an" is not found in "bạn"."""
    return re.search(r"(?<![^\W\d_])" + re.escape(phrase) + r"(?![^\W\d_])", text) is not None


head_of = lambda m: short_meaning(m).split(",")[0].strip()


def best_cue(cues: list[str], vi: str) -> str:
    """The longest cue of a sense line found in the Vietnamese, after the -phrases are taken out; "" if none."""
    for neg in [c for c in cues if c.startswith("-")]:
        vi = " ".join(vi.split(neg[1:].strip()))
    return max([c for c in cues if not c.startswith("-") and whole(c, vi)], key=len, default="")


def counted_before(zh: str, start: int) -> bool:
    """The word at zh[start] follows a numeral or a demonstrative (一把, 这张): its measure-word sense comes first."""
    return start > 0 and (zh[start - 1] in NUM_BEFORE or zh[start - 1] in DEM_BEFORE)


def gloss_vi(e: dict, vi: str, counted: bool = False) -> str:
    """The meaning a line uses: as glossVi, the sense with the longest cue of homographs.txt found in the Vietnamese,
    else the sense marked *, else another sense whose words the Vietnamese uses and the first one's not."""
    allsenses = e.get("senses", [])
    senses = [x.get("viMeaning", "") for x in allsenses if x.get("viMeaning")]
    if len(senses) < 2:
        return short_meaning(e["viMeaning"])
    v = unicodedata.normalize("NFC", vi).lower()
    listed = SENSE_CUES.get(e["id"])
    if listed:
        found = [best_cue(cues, v) for _, cues, _ in listed]
        hits = [len(c) for c in found]
        top = max(hits)
        i = hits.index(top) if top > 0 and hits.count(top) == 1 else -1

        def sense_at(x):  # v-506-s1 is the first sense also where the entry writes its ids another way (s-v506-1)
            if x is None:
                return -1
            n = next((n for n, s in enumerate(allsenses) if s.get("senseId") == x[0]), -1)
            m = re.search(r"-s(\d+)$", x[0])
            return n if n >= 0 else int(m[1]) - 1 if m and 0 < int(m[1]) <= len(allsenses) else -1
        # After a numeral or demonstrative, the measure-word sense, as rule 2 of choose_entry: 一把伞 is "cái", not "đem, lấy".
        is_measure = lambda x: "量" in (x.get("pos") or "").replace("数量", "")
        by_cue = sense_at(listed[i]) if i >= 0 else -1
        # Of two measure senses, the one the line names: 一只鸟 "con", not 只 "chiếc".
        measure = -1 if not counted else by_cue if by_cue >= 0 and is_measure(allsenses[by_cue]) else \
            next((n for n, x in enumerate(allsenses) if is_measure(x)), -1)
        k = measure if measure >= 0 else by_cue if by_cue >= 0 else sense_at(next((x for x in listed if x[2]), None))
        if k >= 0:
            meaning, cue = allsenses[k]["viMeaning"], found[i] if by_cue == k else ""
            if cue and not whole(cue, short_meaning(meaning).lower()):  # 就 "chính là; chỉ": the line says "chỉ"
                later = next((x for x in re.split(r"[;；]", meaning)[1:] if whole(cue, unicodedata.normalize("NFC", x).lower())), None)
                if later:
                    return short_meaning(later)
            if k == measure and not cue:  # 一张桌子 "một cái bàn": all parts of the measure sense, "tờ, tấm, bức, chiếc"
                return short_meaning(re.sub(r"[;；]", ",", meaning))
            if k == 0 and head_of(e["viMeaning"]) == head_of(meaning) and (not cue or whole(cue, short_meaning(e["viMeaning"]).lower())):
                return short_meaning(e["viMeaning"])
            return short_meaning(meaning)
    phrases = lambda m: [re.sub(r"[\u3400-\u9fff]+|\.+", "", x).strip()
                         for x in re.split(r"[,;；，()（）/]", unicodedata.normalize("NFC", m).lower())]
    for ok in (lambda x: " " in x, lambda x: len(x) >= 4):
        hit = lambda m: any(ok(x) and whole(x, v) for x in phrases(m))
        if hit(senses[0]) or hit(re.split(r"[;；]", e["viMeaning"])[0]):
            return short_meaning(e["viMeaning"])
        others = [x for x in senses[1:] if hit(x)]
        if len(others) > 1:
            return short_meaning(e["viMeaning"])
        if len(others) == 1:
            return short_meaning(others[0])
    return short_meaning(e["viMeaning"])
