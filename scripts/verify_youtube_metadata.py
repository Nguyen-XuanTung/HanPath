#!/usr/bin/env python3
"""
Verify real YouTube video durations, embeddability, caption tracks, and descriptions from
live YouTube watch pages (`ytInitialPlayerResponse`) + oEmbed without fabricating durations
or inventing transcripts/quizzes for unaudited oEmbed-only videos.
"""

from __future__ import annotations

import json
import re
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
VIDEOS_PATH = ROOT / "public" / "data" / "discovery" / "videos.json"
FACTS_PATH = Path(
    r"C:\Users\LaptopK1\.gemini\antigravity\brain\b7a94428-63e4-43f5-ac72-7bd1e4367bae\scratch\video_raw_facts.json"
)


def fmt_mmss(sec: int | None) -> str:
    if sec and sec > 0:
        m, s = divmod(sec, 60)
        h, m = divmod(m, 60)
        if h > 0:
            return f"{h}:{m:02d}:{s:02d}"
        return f"{m}:{s:02d}"
    return "Chưa xác minh thời lượng"


def classify_caption(caps: list[dict[str, Any]]) -> tuple[str, str]:
    if not caps:
        return (
            "unverified_in_iframe",
            "Không tìm thấy track phụ đề xác nhận từ player metadata; nếu bật CC trên YouTube vẫn do nền tảng cung cấp trực tiếp.",
        )
    codes = [(c.get("languageCode", ""), c.get("kind", "")) for c in caps]
    for code, kind in codes:
        if code in ("zh-Hans", "zh-CN") and kind != "asr":
            return ("manual_zh_hans", "YouTube metadata báo có phụ đề tiếng Trung Giản thể thủ công (CC).")
    for code, kind in codes:
        if code in ("zh-Hant", "zh-TW") and kind != "asr":
            return ("manual_zh_hant", "YouTube metadata báo có phụ đề tiếng Trung Phồn thể thủ công (CC).")
    for code, kind in codes:
        if code.startswith("zh") and kind != "asr":
            return ("manual_zh_hans", "YouTube metadata báo có phụ đề tiếng Trung thủ công (CC).")
    for code, kind in codes:
        if code.startswith("zh") and kind == "asr":
            return ("auto_zh", "YouTube metadata báo phụ đề tiếng Trung tự động (ASR); cần tự đối chiếu khi nghe.")
    for code, kind in codes:
        if code == "vi" and kind != "asr":
            return ("manual_vi", "YouTube metadata báo có phụ đề tiếng Việt thủ công (CC).")
    return (
        "unverified_in_iframe",
        f"YouTube metadata chỉ ghi track phụ đề khác ({', '.join(c for c, _ in codes[:3])}); tiếng Trung xem trực tiếp trên YouTube nếu bật CC.",
    )


def infer_explicit_hsk_from_title(title: str, fallback_level: int) -> tuple[int, str]:
    low = title.lower()
    m = re.search(r"\bhsk\s*([1-6])\b", low)
    if m:
        return int(m.group(1)), "title_explicit_hsk"
    if "intermediate" in low or "trung cấp" in low:
        return max(3, min(4, fallback_level if 3 <= fallback_level <= 4 else 4)), "title_explicit_hsk"
    if "advanced" in low or "cao cấp" in low:
        return max(5, min(6, fallback_level if fallback_level >= 5 else 5)), "title_explicit_hsk"
    if "beginner" in low or "absolute beginner" in low:
        return 1 if "absolute" in low else 2, "title_explicit_hsk"
    return fallback_level, "channel_estimated"


def inspect_video(rec: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any] | None]:
    vid = rec["youtubeVideoId"]
    updated = dict(rec)
    # Remove any prior synthetic quiz/rate guesses until content is audited!
    updated["verificationLevel"] = "oembed_only"
    updated["speechRate"] = "unverified"
    updated["comprehensionQuestions"] = []
    updated["practiceMaterialOrigin"] = "hanpath_original_for_topic"
    updated["contentRevision"] = 2

    raw_fact: dict[str, Any] | None = None
    try:
        req = urllib.request.Request(
            f"https://www.youtube.com/watch?v={vid}",
            headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8"},
        )
        html = urllib.request.urlopen(req, timeout=12).read().decode("utf-8", errors="ignore")
        m = re.search(r"var ytInitialPlayerResponse\s*=\s*(\{.+?\});", html)
        if m:
            pr = json.loads(m.group(1))
            vd = pr.get("videoDetails", {})
            pl = pr.get("playabilityStatus", {})
            caps = pr.get("captions", {}).get("playerCaptionsTracklistRenderer", {}).get("captionTracks", [])

            raw_len = vd.get("lengthSeconds")
            length_sec = int(raw_len) if raw_len and str(raw_len).isdigit() and int(raw_len) > 0 else None
            playable = pl.get("status") == "OK" and bool(pl.get("playableInEmbed", True))
            cap_type, cap_note = classify_caption(caps)
            raw_title = vd.get("title") or rec["titleVi"]
            est_lvl, lvl_basis = infer_explicit_hsk_from_title(raw_title, rec["hskLevel"])

            updated["durationSeconds"] = length_sec
            updated["durationLabel"] = fmt_mmss(length_sec)
            updated["embeddable"] = playable
            updated["availabilityStatus"] = "verified_oembed" if playable else "fallback_external"
            updated["captionType"] = cap_type
            updated["captionNoteVi"] = cap_note
            updated["hskLevel"] = est_lvl
            updated["levelBasis"] = lvl_basis
            updated["accentOrDialectNoteVi"] = (
                "Chưa kiểm định thủ công giọng vùng miền và tốc độ nói; thông tin thời lượng/phụ đề được đọc trực tiếp từ metadata YouTube."
            )
            updated["introVi"] = (
                f"Kênh {updated['channelName']}: Video tiếng Trung theo chủ đề {updated['topicTag']}. "
                "Hiện đang ở trạng thái Xem giải trí (chưa kiểm định nội dung từng phút)."
            )
            updated["lastCheckedAt"] = datetime.now(timezone.utc).strftime("%Y-%m-%d")

            desc = (vd.get("shortDescription") or "").strip()
            raw_fact = {
                "id": updated["id"],
                "youtubeVideoId": vid,
                "channelName": updated["channelName"],
                "topicTag": updated["topicTag"],
                "titleRaw": raw_title,
                "titleZh": updated["titleZh"],
                "durationSeconds": length_sec,
                "durationLabel": updated["durationLabel"],
                "hskLevel": est_lvl,
                "levelBasis": lvl_basis,
                "captionType": cap_type,
                "caps": [(c.get("languageCode", ""), c.get("kind", "")) for c in caps],
                "shortDescription": desc[:900],
            }
            return updated, raw_fact
    except Exception:
        pass

    # Network fallback: clear synthetic 300/420 rather than pretending
    updated["durationSeconds"] = None
    updated["durationLabel"] = "Chưa xác minh thời lượng"
    updated["levelBasis"] = "channel_estimated"
    updated["captionType"] = "unverified_in_iframe"
    return updated, raw_fact


def main() -> None:
    videos = json.loads(VIDEOS_PATH.read_text(encoding="utf-8"))
    print(f"[youtube-verify] Inspecting real metadata for {len(videos)} videos...")
    results: list[dict[str, Any]] = []
    facts: list[dict[str, Any]] = []
    by_id: dict[str, tuple[dict[str, Any], dict[str, Any] | None]] = {}

    with ThreadPoolExecutor(max_workers=16) as pool:
        futs = {pool.submit(inspect_video, v): v["id"] for v in videos}
        done = 0
        for fut in as_completed(futs):
            vid_key = futs[fut]
            by_id[vid_key] = fut.result()
            done += 1
            if done % 100 == 0:
                print(f"[youtube-verify] Progress: {done}/{len(videos)}")

    for v in videos:
        upd, fact = by_id[v["id"]]
        results.append(upd)
        if fact:
            facts.append(fact)

    VIDEOS_PATH.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
    FACTS_PATH.parent.mkdir(parents=True, exist_ok=True)
    FACTS_PATH.write_text(json.dumps(facts, ensure_ascii=False, indent=2), encoding="utf-8")

    with_dur = sum(1 for r in results if r["durationSeconds"] is not None)
    with_caps = sum(1 for r in results if r["captionType"] != "unverified_in_iframe")
    embed_ok = sum(1 for r in results if r["embeddable"])
    print(
        f"[youtube-verify] Done: {len(results)} videos updated | real durations={with_dur} | "
        f"verified caption tracks={with_caps} | embeddable={embed_ok} | facts={len(facts)}"
    )


if __name__ == "__main__":
    main()
