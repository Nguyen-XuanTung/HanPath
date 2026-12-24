#!/usr/bin/env python3
"""
Build compact, sharded Global Search index & Featured Today bundle for HanPath:
  - public/data/search/index-core.json (grammar + lessons + playbook + personal story bank + chunks highlights)
  - public/data/search/index-media.json (stories + serials + videos + world + what_if + culture + ideas)
  - public/data/discovery/featured-today.json (~20 KB fast landing bundle for Dashboard 'Hôm nay')
All search items carry accented Vietnamese keywords (never unaccented ASCII slop on disk);
diacritic & tone folding happens in-memory inside src/domain/search/globalSearchEngine.ts.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "public" / "data"
SEARCH_DIR = DATA_DIR / "search"
DISC_DIR = DATA_DIR / "discovery"


def clean_vi(s: str) -> str:
    txt = re.sub(r"[\U0001F300-\U0001FAFF\u2600-\u27BF]", "", s or "")
    return txt.replace("\u2014", ", ").replace("\u2013", "-").strip()


def atomic_write(path: Path, obj) -> None:
    tmp = path.with_suffix(".tmp")
    with tmp.open("w", encoding="utf-8", buffering=65536) as f:
        json.dump(obj, f, ensure_ascii=False)
    tmp.replace(path)


def main():
    SEARCH_DIR.mkdir(parents=True, exist_ok=True)
    core = []
    media = []

    # 1. Grammar (unified HSK 1-6 index)
    for g in json.loads((DATA_DIR / "grammar" / "hsk1-6.json").read_text(encoding="utf-8")):
        head_py = g.get("pinyin") or (g["easyExamples"][0]["pinyin"] if g.get("easyExamples") else "")
        kw_extra = " ".join(g.get("keywords", []))
        fg_label = g.get("functionalGroupLabelVi") or g.get("category", "")
        core.append({
            "id": g["id"],
            "kind": "grammar",
            "title": clean_vi(g["title"]),
            "sub": clean_vi(g["simpleMeaningVi"]),
            "zh": g.get("hanziHeadword") or g["pattern"],
            "py": head_py,
            "hsk": g["hskLevel"],
            "to": f"/grammar?id={g['id']}",
            "kw": clean_vi(f"{g['title']} {g['pattern']} {g['simpleMeaningVi']} {fg_label} {kw_extra} {g.get('vietnameseComparisonVi', '')} ngữ pháp HSK {g['hskLevel']}"),
        })

    # 1b. Grammar Comparison Groups
    cmp_path = DATA_DIR / "grammar" / "comparisons.json"
    if cmp_path.exists():
        for cmp_g in json.loads(cmp_path.read_text(encoding="utf-8")):
            items_txt = " ".join(cmp_g.get("items", []))
            core.append({
                "id": cmp_g["id"],
                "kind": "grammar",
                "title": clean_vi(cmp_g["titleVi"]),
                "sub": clean_vi(cmp_g["differencesVi"][:160]),
                "zh": items_txt,
                "py": "",
                "hsk": cmp_g["hskLevel"],
                "to": f"/grammar?tab=comparisons&cmp={cmp_g['id']}",
                "kw": clean_vi(f"{cmp_g['titleVi']} {items_txt} phân biệt so sánh dễ nhầm ngữ pháp HSK {cmp_g['hskLevel']}"),
            })

    # 2. Lessons (redesigned 295 units)
    for l in json.loads((DATA_DIR / "lessons.json").read_text(encoding="utf-8")):
        topic_lbl = l.get("topicLabelVi") or ""
        objs = " ".join(l.get("objectivesVi", []))
        core.append({
            "id": l["id"],
            "kind": "lesson",
            "title": clean_vi(l["titleVi"]),
            "sub": clean_vi(f"{topic_lbl + ' - ' if topic_lbl else ''}HSK {l['hskLevel']}"),
            "zh": l["titleZh"],
            "py": clean_vi(l.get("titlePinyin", "")),
            "hsk": l["hskLevel"],
            "to": f"/lessons/{l['id']}",
            "kw": clean_vi(f"{l['titleVi']} {topic_lbl} {objs} bài học HSK {l['hskLevel']}"),
        })

    # 2a. HSK 3 lessons that follow 新HSK教程3 (2026)
    tb_path = DATA_DIR / "curriculum" / "textbook-2026" / "hsk3.json"
    if tb_path.exists():
        for l in json.loads(tb_path.read_text(encoding="utf-8"))["lessons"]:
            n = l["ordinal"]
            core.append({
                "id": l["id"],
                "kind": "lesson",
                "title": clean_vi(f"Bài {n}: {l['titleVi']}"),
                "sub": clean_vi(f"新HSK教程3 - HSK 3"),
                "zh": l["titleZh"],
                "py": clean_vi(l.get("titlePinyin", "")),
                "hsk": 3,
                "to": f"/lessons/{l['id']}",
                "kw": clean_vi(f"{l['titleVi']} {l.get('goalVi', '')} bài {n} giáo trình 新HSK教程3 HSK 3"),
            })

    # 2b. Component & Word Families (if generated)
    cf_path = DATA_DIR / "hanzi" / "component-families.json"
    if cf_path.exists():
        for cf in json.loads(cf_path.read_text(encoding="utf-8")):
            chars_str = " ".join(m["char"] for m in cf.get("members", []))
            core.append({
                "id": cf["id"],
                "kind": "vocab",
                "title": clean_vi(f"Họ chữ {cf['component']}: {cf['coreMeaningVi']}"),
                "sub": clean_vi(cf.get("explanationVi", "")[:140]),
                "zh": chars_str,
                "py": cf.get("basePinyin", ""),
                "hsk": min((m["hskLevel"] for m in cf.get("members", [])), default=1),
                "to": "/hanzi-lab",
                "kw": clean_vi(f"họ chữ thành phần {cf['component']} {cf['coreMeaningVi']} {chars_str}"),
            })

    wf_path = DATA_DIR / "vocab" / "word-families.json"
    if wf_path.exists():
        for wf in json.loads(wf_path.read_text(encoding="utf-8")):
            words_str = " ".join(m["simplified"] for m in wf.get("members", []))
            core.append({
                "id": wf["id"],
                "kind": "vocab",
                "title": clean_vi(f"Họ từ {wf['anchor']}: {wf['anchorMeaningVi']}"),
                "sub": clean_vi(wf.get("summaryVi", "")[:140]),
                "zh": words_str,
                "py": wf.get("anchorPinyin", ""),
                "hsk": min((m["hskLevel"] for m in wf.get("members", [])), default=1),
                "to": "/vocabulary",
                "kw": clean_vi(f"họ từ mạng lưới {wf['anchor']} {wf['anchorMeaningVi']} {words_str}"),
            })

    # 3. Sentence Playbooks (300)
    spb_raw = json.loads((DATA_DIR / "playbook" / "sentence-playbook.json").read_text(encoding="utf-8"))
    for p in spb_raw:
        core.append({
            "id": p["id"],
            "kind": "playbook",
            "title": clean_vi(p["titleVi"]),
            "sub": clean_vi(p["functionLabelVi"]),
            "zh": p["tiers"][0]["exampleZh"],
            "py": p["tiers"][0]["examplePinyin"],
            "hsk": p["primaryHskLevel"],
            "to": "/playbook",
            "kw": clean_vi(f"{p['titleVi']} {p['functionLabelVi']} {p['tiers'][0]['exampleVi']} cách nói bộ khung"),
        })

    # 4. Personal Story Bank (42)
    for ps in json.loads((DATA_DIR / "playbook" / "personal-story-bank.json").read_text(encoding="utf-8")):
        core.append({
            "id": ps["id"],
            "kind": "story_bank",
            "title": clean_vi(ps["titleVi"]),
            "sub": clean_vi(ps["categoryLabelVi"]),
            "zh": ps["easyVersion"]["zh"],
            "py": ps["easyVersion"]["pinyin"],
            "hsk": ps["hskLevel"],
            "to": "/playbook",
            "kw": clean_vi(f"{ps['titleVi']} {ps['categoryLabelVi']} {ps['summaryVi']} câu chuyện cá nhân"),
        })

    # 5. Chunks index (300 featured chunks)
    for ch in json.loads((DISC_DIR / "chunks-index.json").read_text(encoding="utf-8")):
        core.append({
            "id": ch["id"],
            "kind": "chunk",
            "title": ch["zh"],
            "sub": clean_vi(ch["idiomaticVi"]),
            "zh": ch["zh"],
            "py": ch["pinyin"],
            "hsk": ch["hskLevel"],
            "to": "/think-in-chinese",
            "kw": clean_vi(f"{ch['idiomaticVi']} {ch['category']} cụm từ ngữ cảnh"),
        })

    # 6. Short Stories + Serials
    shorts = json.loads((DISC_DIR / "stories-short.json").read_text(encoding="utf-8"))
    for st in shorts:
        media.append({
            "id": st["id"],
            "kind": "story",
            "title": clean_vi(st["titleVi"]),
            "sub": clean_vi(st["introVi"]),
            "zh": st["titleZh"],
            "py": st["titlePinyin"],
            "hsk": st["hskLevel"],
            "to": f"/stories/{st['id']}",
            "kw": clean_vi(f"{st['titleVi']} {st['introVi']} truyện dễ đọc HSK {st['hskLevel']} {st['genre']}"),
        })

    serial_bundle = json.loads((DISC_DIR / "stories-serial.json").read_text(encoding="utf-8"))
    for sb in serial_bundle["seriesBibles"]:
        media.append({
            "id": sb["seriesId"],
            "kind": "serial",
            "title": clean_vi(f"{sb['titleVi']} ({sb['totalChapters']} chương)"),
            "sub": clean_vi(sb["premiseVi"]),
            "zh": sb["titleZh"],
            "py": sb["titlePinyin"],
            "hsk": sb["primaryHskLevel"],
            "to": f"/stories/{sb['chapterIds'][0]}",
            "kw": clean_vi(f"{sb['titleVi']} {sb['premiseVi']} truyện nhiều chương HSK {sb['primaryHskLevel']}"),
        })

    # 7. Curated Videos (741+)
    videos = json.loads((DISC_DIR / "videos.json").read_text(encoding="utf-8"))
    for v in videos:
        media.append({
            "id": v["id"],
            "kind": "video",
            "title": clean_vi(v["titleVi"]),
            "sub": clean_vi(f"{v['channelName']} - HSK {v['hskLevel']}"),
            "zh": v["titleZh"],
            "py": v["scaffoldSummary"]["pinyin"],
            "hsk": v["hskLevel"],
            "to": f"/watch/{v['id']}",
            "kw": clean_vi(f"{v['titleVi']} {v['channelName']} {v['topicTag']} video giao tiếp nghe nói"),
        })

    # 8. Discover the World + What If? + Culture Discovery
    worlds = json.loads((DISC_DIR / "world-articles.json").read_text(encoding="utf-8"))
    whatifs = json.loads((DISC_DIR / "what-if.json").read_text(encoding="utf-8"))
    cultures = json.loads((DISC_DIR / "culture-discovery.json").read_text(encoding="utf-8"))
    for arr, route, kind_tag in [
        (worlds, "/world", "world"),
        (whatifs, "/what-if", "what_if"),
        (cultures, "/world", "culture"),
    ]:
        for art in arr:
            media.append({
                "id": art["id"],
                "kind": kind_tag,
                "title": clean_vi(art["titleVi"]),
                "sub": clean_vi(art["domainLabelVi"]),
                "zh": art["titleZh"],
                "py": art["titlePinyin"],
                "hsk": art["hskLevel"],
                "to": route,
                "kw": clean_vi(f"{art['titleVi']} {art['domainLabelVi']} {art['premiseVi']}"),
            })

    # 9. Idea Bank (800)
    for idea in json.loads((DATA_DIR / "playbook" / "idea-bank.json").read_text(encoding="utf-8")):
        media.append({
            "id": idea["id"],
            "kind": "idea",
            "title": clean_vi(idea["coreIdeaVi"]),
            "sub": clean_vi(idea["topicLabelVi"]),
            "zh": idea["simple"]["zh"],
            "py": idea["simple"]["pinyin"],
            "hsk": idea["hskLevel"],
            "to": "/playbook",
            "kw": clean_vi(f"{idea['coreIdeaVi']} {idea['topicLabelVi']} ý tưởng"),
        })

    atomic_write(SEARCH_DIR / "index-core.json", core)
    atomic_write(SEARCH_DIR / "index-media.json", media)

    # 10. Featured Today tiny payload (~20 KB) for instant Dashboard 'Hôm nay' launch
    featured = {
        "playbooks": [
            {
                "id": p["id"],
                "hskLevel": p["primaryHskLevel"],
                "titleVi": p["titleVi"],
                "zh": p["tiers"][0]["exampleZh"],
                "pinyin": p["tiers"][0]["examplePinyin"],
                "vi": p["tiers"][0]["exampleVi"],
                "patternZh": p["tiers"][0]["patternZh"],
            }
            for p in spb_raw[:6]
        ],
        "stories": [
            {
                "id": s["id"],
                "hskLevel": s["hskLevel"],
                "titleZh": s["titleZh"],
                "titlePinyin": s["titlePinyin"],
                "titleVi": s["titleVi"],
                "introVi": s["introVi"],
                "genre": s["genre"],
            }
            for s in shorts[:6]
        ],
        "videos": [
            {
                "id": v["id"],
                "hskLevel": v["hskLevel"],
                "youtubeVideoId": v["youtubeVideoId"],
                "titleZh": v["titleZh"],
                "titleVi": v["titleVi"],
                "channelName": v["channelName"],
                "topicTag": v["topicTag"],
            }
            for v in (
                [x for x in videos if x.get("verificationLevel") == "content_verified" and x["hskLevel"] <= 2][:3]
                + [x for x in videos if x.get("verificationLevel") == "content_verified" and x["hskLevel"] == 3][:2]
                + [x for x in videos if x.get("verificationLevel") == "content_verified" and x["hskLevel"] >= 4][:1]
            )
        ],
        "whatIfs": [
            {
                "id": w["id"],
                "hskLevel": w["hskLevel"],
                "titleZh": w["titleZh"],
                "titlePinyin": w["titlePinyin"],
                "titleVi": w["titleVi"],
                "domainLabelVi": w["domainLabelVi"],
            }
            for w in whatifs[:6]
        ],
    }
    (DISC_DIR / "featured-today.json").write_text(
        json.dumps(featured, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"[search] Built index-core ({len(core)} entries), index-media ({len(media)} entries), and featured-today.json.")


if __name__ == "__main__":
    main()
