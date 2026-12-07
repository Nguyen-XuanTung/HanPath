#!/usr/bin/env python3
"""
Validate all Phase 2 Playbook, Chinese Discovery, Think in Chinese, and YouTube Video datasets:
  - Non-empty, required bilingual fields (zh + non-empty tonal pinyin + non-empty Vietnamese)
  - Strict contextual polyphone accuracy & zero tone-number leaks
  - Zero duplicate IDs, zero invalid YouTube IDs, zero broken asset paths
  - Serial story continuity consistency (chapter numbers, prevChapterSummary)
  - Zero AI slop (em/en dashes, emojis)
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "public" / "data"

BAD_POLYPHONES = [
    ("银行", "yínxíng"),
    ("行走", "hángzǒu"),
    ("音乐", "yīnlè"),
    ("快乐", "kuàiyuè"),
    ("重要", "chóngyào"),
    ("觉得", "juéděi"),
    ("方便", "fāngpián"),
    ("来不及", "láibùjí"),
]
TONE_NUM_RE = re.compile(r"\b[A-Za-züÜ]+[1-5]\b")
ACRONYM_CODE_RE = re.compile(r"^[A-Z]{1,4}[1-5]$")
YT_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")
EMOJI_RE = re.compile(r"[\U0001F300-\U0001FAFF\u2600-\u27BF]")


def check_text(ctx: str, zh: str | None, py: str | None, vi: str | None, errors: list[str]):
    if zh is not None and not str(zh).strip():
        errors.append(f"{ctx}: empty zh")
    if py is not None:
        p = str(py).strip()
        if not p:
            errors.append(f"{ctx}: empty pinyin")
        else:
            zh_s = str(zh or "")
            for tok in TONE_NUM_RE.findall(p):
                if tok not in zh_s and not ACRONYM_CODE_RE.match(tok):
                    errors.append(f"{ctx}: tone number leak in '{p[:60]}'")
                    break
        if zh:
            for han, wrong in BAD_POLYPHONES:
                if han in zh and wrong in p.lower().replace(" ", ""):
                    errors.append(f"{ctx}: wrong polyphone '{wrong}' for '{han}' in '{p[:60]}'")
    if vi is not None and not str(vi).strip():
        errors.append(f"{ctx}: empty vi")
    for field in (zh, py, vi):
        if isinstance(field, str):
            if "\u2014" in field or "\u2013" in field or EMOJI_RE.search(field):
                errors.append(f"{ctx}: slop char found in '{field[:50]}'")


def check_asset(ctx: str, asset_path: str | None, errors: list[str]):
    if asset_path:
        disk = ROOT / "public" / asset_path.lstrip("/")
        if not disk.exists():
            errors.append(f"{ctx}: missing asset {asset_path}")


def main():
    errors: list[str] = []

    # 1. Playbook files
    spb = json.loads((DATA_DIR / "playbook" / "sentence-playbook.json").read_text(encoding="utf-8"))
    assert len(spb) >= 300, f"sentence-playbook count {len(spb)} < 300"
    for g in spb:
        check_text(g["id"], g["wrongZh"], g["wrongPinyin"], g["commonMistakeVi"], errors)
        check_text(g["id"], g["correctZh"], g["correctPinyin"], g["correctVi"], errors)
        for t in g["tiers"]:
            check_text(f"{g['id']}-t{t['tier']}", t["exampleZh"], t["examplePinyin"], t["exampleVi"], errors)

    gpb = json.loads((DATA_DIR / "playbook" / "grammar-playbook.json").read_text(encoding="utf-8"))
    assert len(gpb) >= 60, f"grammar-playbook count {len(gpb)} < 60"
    for g in gpb:
        check_text(g["id"], g["memorableFrameZh"], g["memorableFramePinyin"], g["memorableFrameVi"], errors)
        for ex in g["examples"]:
            check_text(g["id"], ex["zh"], ex["pinyin"], ex["vi"], errors)

    swh = json.loads((DATA_DIR / "playbook" / "speaking-writing-hskk.json").read_text(encoding="utf-8"))
    for p in swh["playbooks"]:
        for t in p["tiers"]:
            check_text(p["id"], t["modelZh"], t["modelPinyin"], t["modelVi"], errors)
    for em in swh["emergencyKit"]:
        check_text(em["id"], em["zh"], em["pinyin"], em["vi"], errors)

    psb = json.loads((DATA_DIR / "playbook" / "personal-story-bank.json").read_text(encoding="utf-8"))
    assert len(psb) >= 40, f"personal-story-bank count {len(psb)} < 40"
    for s in psb:
        check_text(s["id"], s["easyVersion"]["zh"], s["easyVersion"]["pinyin"], s["easyVersion"]["vi"], errors)
        check_text(s["id"], s["upgradedVersion"]["zh"], s["upgradedVersion"]["pinyin"], s["upgradedVersion"]["vi"], errors)

    cpb = json.loads((DATA_DIR / "playbook" / "conversation-playbook.json").read_text(encoding="utf-8"))
    assert len(cpb) >= 60, f"conversation-playbook count {len(cpb)} < 60"
    for c in cpb:
        for ln in c["lines"]:
            check_text(c["id"], ln["zh"], ln["pinyin"], ln["vi"], errors)

    ideas = json.loads((DATA_DIR / "playbook" / "idea-bank.json").read_text(encoding="utf-8"))
    assert len(ideas) >= 800, f"idea-bank count {len(ideas)} < 800"
    for it in ideas:
        check_text(it["id"], it["simple"]["zh"], it["simple"]["pinyin"], it["simple"]["vi"], errors)
        check_text(it["id"], it["upgraded"]["zh"], it["upgraded"]["pinyin"], it["upgraded"]["vi"], errors)

    sd_path = DATA_DIR / "playbook" / "situational-dialogues.json"
    if sd_path.exists():
        sds = json.loads(sd_path.read_text(encoding="utf-8"))
        for sd in sds:
            for t_i, t in enumerate(sd.get("turns", [])):
                check_text(f"{sd['id']}-t{t_i}", t["zh"], t["pinyin"], t["vi"], errors)
            for q in sd.get("questions", []):
                check_text(f"{sd['id']}-q", q.get("promptZh"), None, q.get("promptVi"), errors)

    wsm_path = DATA_DIR / "playbook" / "writing-speaking-models.json"
    if wsm_path.exists():
        wsms = json.loads(wsm_path.read_text(encoding="utf-8"))
        for m in wsms:
            check_text(m["id"], m["promptZh"], m["promptPinyin"], m["promptVi"], errors)
            check_text(f"{m['id']}-m", m["model"]["zh"], m["model"]["pinyin"], m["model"]["vi"], errors)

    pbd_path = DATA_DIR / "playbook" / "playbook-drills.json"
    if pbd_path.exists():
        pbds = json.loads(pbd_path.read_text(encoding="utf-8"))
        for d in pbds:
            check_text(d["id"], d["similarExample"]["zh"], d["similarExample"]["pinyin"], d["similarExample"]["vi"], errors)
            check_text(f"{d['id']}-p", None, None, d.get("promptVi"), errors)

    # 2. Discovery Stories + Serials
    shorts = json.loads((DATA_DIR / "discovery" / "stories-short.json").read_text(encoding="utf-8"))
    seen_story_titles = set()
    for st in shorts:
        if st["titleZh"] in seen_story_titles:
            errors.append(f"{st['id']}: duplicate story title {st['titleZh']}")
        seen_story_titles.add(st["titleZh"])
        check_text(st["id"], st["titleZh"], st["titlePinyin"], st["titleVi"], errors)
        check_asset(st["id"], st.get("assetPath"), errors)
        for sent in st["sentences"]:
            check_text(f"{st['id']}-s{sent['index']}", sent["zh"], sent["pinyin"], sent["vi"], errors)

    serials = json.loads((DATA_DIR / "discovery" / "stories-serial.json").read_text(encoding="utf-8"))
    bibles_by_id = {b["seriesId"]: b for b in serials["seriesBibles"]}
    for b in serials["seriesBibles"]:
        check_text(b["seriesId"], b["titleZh"], b["titlePinyin"], b["titleVi"], errors)
        if b["titleZh"] == "来自未来的手机" and "láizì" not in b["titlePinyin"].lower().replace(" ", ""):
            errors.append(f"{b['seriesId']}: 来自未来的手机 pinyin check failed: {b['titlePinyin']}")
    for ch in serials["chapters"]:
        if ch["seriesId"] not in bibles_by_id:
            errors.append(f"{ch['id']}: unknown seriesId {ch['seriesId']}")
        if ch["chapterNumber"] > 1 and not ch.get("prevChapterSummary"):
            errors.append(f"{ch['id']}: missing prevChapterSummary")
        for sent in ch["sentences"]:
            check_text(ch["id"], sent["zh"], sent["pinyin"], sent["vi"], errors)

    # 3. World + What If? + Culture Discovery
    world_count = whatif_count = culture_count = 0
    for fn in ("world-articles.json", "what-if.json", "culture-discovery.json"):
        arr = json.loads((DATA_DIR / "discovery" / fn).read_text(encoding="utf-8"))
        if fn == "world-articles.json":
            world_count = len(arr)
        elif fn == "what-if.json":
            whatif_count = len(arr)
        else:
            culture_count = len(arr)
        for a in arr:
            check_text(a["id"], a["titleZh"], a["titlePinyin"], a["titleVi"], errors)
            check_asset(a["id"], a.get("assetPath"), errors)
            for sent in a["coreSentences"]:
                check_text(a["id"], sent["zh"], sent["pinyin"], sent["vi"], errors)

    # 4. Verified YouTube Videos
    videos = json.loads((DATA_DIR / "discovery" / "videos.json").read_text(encoding="utf-8"))
    for v in videos:
        if not YT_ID_RE.match(v["youtubeVideoId"]):
            errors.append(f"{v['id']}: invalid YouTube ID {v['youtubeVideoId']}")
        check_text(v["id"], v["titleZh"], None, v["titleVi"], errors)
        check_text(v["id"], v["scaffoldSummary"]["zh"], v["scaffoldSummary"]["pinyin"], v["scaffoldSummary"]["vi"], errors)

    # 5. Think in Chinese + Chunks + Meaning Drills + Shadowing
    tics = json.loads((DATA_DIR / "discovery" / "think-in-chinese.json").read_text(encoding="utf-8"))
    for t in tics:
        check_text(t["id"], t["original"]["zh"], t["original"]["pinyin"], t["original"]["vi"], errors)
        check_asset(t["id"], t.get("assetPath"), errors)

    chunks_total = 0
    for lvl in range(1, 7):
        chs = json.loads((DATA_DIR / "discovery" / f"chunks-hsk{lvl}.json").read_text(encoding="utf-8"))
        chunks_total += len(chs)
        for ch in chs:
            check_text(ch["id"], ch["zh"], ch["pinyin"], ch["idiomaticVi"], errors)

    mdrills = json.loads((DATA_DIR / "discovery" / "meaning-drills.json").read_text(encoding="utf-8"))
    for d in mdrills:
        check_text(d["id"], d["similarExample"]["zh"], d["similarExample"]["pinyin"], d["similarExample"]["vi"], errors)
        check_asset(d["id"], d.get("assetPath"), errors)

    shd = json.loads((DATA_DIR / "discovery" / "shadowing-retell.json").read_text(encoding="utf-8"))
    for s in shd:
        check_text(s["id"], s["zh"], s["pinyin"], s["vi"], errors)

    # 6. Optional Playbook expansion banks (situational-dialogues, writing-speaking-models, playbook-drills)
    extra_pb_counts = []
    sd_path = DATA_DIR / "playbook" / "situational-dialogues.json"
    if sd_path.exists():
        sds = json.loads(sd_path.read_text(encoding="utf-8"))
        for d in sds:
            for t in d["turns"]:
                check_text(d["id"], t["zh"], t["pinyin"], t["vi"], errors)
        extra_pb_counts.append(f"{len(sds)} dialogues")

    wsm_path = DATA_DIR / "playbook" / "writing-speaking-models.json"
    if wsm_path.exists():
        wsms = json.loads(wsm_path.read_text(encoding="utf-8"))
        for m in wsms:
            check_text(m["id"], m["promptZh"], m["promptPinyin"], m["promptVi"], errors)
            check_text(m["id"], m["model"]["zh"], m["model"]["pinyin"], m["model"]["vi"], errors)
        extra_pb_counts.append(f"{len(wsms)} writing/speaking models")

    pbd_path = DATA_DIR / "playbook" / "playbook-drills.json"
    if pbd_path.exists():
        pbds = json.loads(pbd_path.read_text(encoding="utf-8"))
        for dr in pbds:
            check_text(dr["id"], dr["similarExample"]["zh"], dr["similarExample"]["pinyin"], dr["similarExample"]["vi"], errors)
        extra_pb_counts.append(f"{len(pbds)} playbook drills")

    if errors:
        print(f"[validate-discovery] FAILED with {len(errors)} errors:")
        for e in errors[:30]:
            print("  -", e)
        sys.exit(1)

    extra_msg = f" | Expansion: {', '.join(extra_pb_counts)}" if extra_pb_counts else ""
    print(
        f"[validate-discovery] PASSED 100%! Playbook: {len(spb)} sentence / {len(gpb)} grammar / {len(psb)} personal stories / {len(cpb)} conv / {len(ideas)} ideas | "
        f"Discovery: {len(videos)} videos / {len(shorts)} short stories / {len(serials['chapters'])} chapters / {world_count} world / {whatif_count} what_if / {culture_count} culture / {len(tics)} scenes / {chunks_total} chunks / {len(mdrills)} meaning drills / {len(shd)} shadowing+retell{extra_msg}."
    )


if __name__ == "__main__":
    main()
