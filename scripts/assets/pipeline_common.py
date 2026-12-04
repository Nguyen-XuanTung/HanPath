#!/usr/bin/env python3
"""
M26 Centralized Asset Pipeline Utilities.
Provides:
- Polite Wikimedia Commons search + thumbnail download + CC/PD license filtering + WebP compression
- OpenMoji archive caching and individual CC BY-SA 4.0 SVG extraction with author attribution
- HanPath Studio educational SVG emission with XML safety
- Deterministic SHA-256 deduplication and generation of ASSET_MANIFEST.json,
  public/data/asset-manifest.json, IMAGE_CREDITS.md, and public/licenses/ files.
"""

from __future__ import annotations

import hashlib
import html
import io
import json
import re
import time
import zipfile
from pathlib import Path
from typing import Any
from xml.sax.saxutils import escape as xml_escape

import requests
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent.parent
PUBLIC = ROOT / "public"
ASSETS_DIR = PUBLIC / "assets"
CACHE_DIR = ROOT / ".cache" / "raw-sources"
WIKI_CACHE = CACHE_DIR / "wikimedia"
OPENMOJI_CACHE = CACHE_DIR / "openmoji"
LICENSES_DIR = PUBLIC / "licenses"

MANIFEST_ROOT = ROOT / "ASSET_MANIFEST.json"
MANIFEST_PUBLIC = PUBLIC / "data" / "asset-manifest.json"
CREDITS_MD = ROOT / "IMAGE_CREDITS.md"

USER_AGENT = "HanPathEduApp/1.0 (https://github.com/hanpath; educational-open-source) python-requests"
SESSION = requests.Session()
SESSION.headers.update({"User-Agent": USER_AGENT})

# Danh sách giấy phép mở hợp lệ cho mục đích giáo dục (tuyệt đối không nhận NC, ND, fair-use, hay không rõ nguồn)
ALLOWED_LICENSES = {
    "cc0",
    "cc0 1.0",
    "public domain",
    "pd",
    "pd-self",
    "pd-old",
    "pd-old-100",
    "pd-usgov",
    "pd-author",
    "cc by 2.0",
    "cc-by-2.0",
    "cc by 2.5",
    "cc-by-2.5",
    "cc by 3.0",
    "cc-by-3.0",
    "cc by 4.0",
    "cc-by-4.0",
    "cc by-sa 2.0",
    "cc-by-sa-2.0",
    "cc by-sa 2.5",
    "cc-by-sa-2.5",
    "cc by-sa 3.0",
    "cc-by-sa-3.0",
    "cc by-sa 4.0",
    "cc-by-sa-4.0",
}


def clean_str(val: str) -> str:
    txt = html.unescape(val or "")
    txt = re.sub(r"<[^>]+>", " ", txt)
    txt = txt.replace("\u2014", ", ").replace("\u2013", "-")
    txt = re.sub(r"[\U0001F300-\U0001FAFF\u2600-\u27BF]", "", txt)
    return re.sub(r"\s+", " ", txt).strip()


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def is_allowed_license(lic_raw: str) -> bool:
    norm = re.sub(r"\s+", " ", (lic_raw or "").strip().lower())
    if not norm or "nc" in norm or "nd" in norm or "fair" in norm or "copyright" in norm:
        return False
    if norm in ALLOWED_LICENSES:
        return True
    for prefix in ("cc0", "public domain", "cc by ", "cc-by-", "cc by-sa ", "cc-by-sa-"):
        if norm.startswith(prefix):
            return True
    return False


def ensure_openmoji_archive() -> tuple[dict[str, dict[str, Any]], zipfile.ZipFile]:
    OPENMOJI_CACHE.mkdir(parents=True, exist_ok=True)
    meta_path = OPENMOJI_CACHE / "openmoji.json"
    zip_path = OPENMOJI_CACHE / "openmoji-svg-color.zip"

    if not meta_path.exists():
        r = SESSION.get(
            "https://raw.githubusercontent.com/hfg-gmuend/openmoji/master/data/openmoji.json",
            timeout=45,
        )
        r.raise_for_status()
        meta_path.write_bytes(r.content)

    if not zip_path.exists():
        r = SESSION.get(
            "https://github.com/hfg-gmuend/openmoji/releases/latest/download/openmoji-svg-color.zip",
            timeout=90,
        )
        r.raise_for_status()
        zip_path.write_bytes(r.content)

    items = json.loads(meta_path.read_text(encoding="utf-8"))
    by_hex = {x["hexcode"].upper(): x for x in items}
    return by_hex, zipfile.ZipFile(zip_path, "r")


def search_wikimedia_images(query: str, limit: int = 8) -> list[dict[str, Any]]:
    WIKI_CACHE.mkdir(parents=True, exist_ok=True)
    qhash = hashlib.md5(f"{query}:{limit}".encode("utf-8")).hexdigest()
    qcache = WIKI_CACHE / f"q_{qhash}.json"
    if qcache.exists():
        return json.loads(qcache.read_text(encoding="utf-8"))

    results: list[dict[str, Any]] = []
    for attempt in range(3):
        try:
            r = SESSION.get(
                "https://commons.wikimedia.org/w/api.php",
                params={
                    "action": "query",
                    "generator": "search",
                    "gsrsearch": f"{query} filetype:bitmap",
                    "gsrnamespace": 6,
                    "gsrlimit": limit,
                    "prop": "imageinfo",
                    "iiprop": "url|extmetadata|mime|size",
                    "iiurlwidth": 640,
                    "format": "json",
                },
                timeout=20,
            )
            if r.status_code == 429:
                time.sleep(2.5 * (attempt + 1))
                continue
            r.raise_for_status()
            pages = list((r.json().get("query") or {}).get("pages", {}).values())
            for p in pages:
                iis = p.get("imageinfo") or []
                if not iis:
                    continue
                ii = iis[0]
                mime = ii.get("mime", "")
                if mime not in {"image/jpeg", "image/png", "image/webp"}:
                    continue
                meta = ii.get("extmetadata") or {}
                lic = clean_str((meta.get("LicenseShortName") or {}).get("value", ""))
                if not is_allowed_license(lic):
                    continue
                artist = clean_str((meta.get("Artist") or {}).get("value", "")) or "Wikimedia Commons contributor"
                thumb = ii.get("thumburl") or ii.get("url") or ""
                desc_url = ii.get("descriptionurl") or f"https://commons.wikimedia.org/wiki/{p.get('title', '').replace(' ', '_')}"
                if thumb:
                    results.append({
                        "title": clean_str(p.get("title", "")),
                        "thumbUrl": thumb,
                        "sourceUrl": desc_url,
                        "author": artist[:120],
                        "license": lic,
                    })
            break
        except Exception:
            time.sleep(1.0 * (attempt + 1))

    qcache.write_text(json.dumps(results, ensure_ascii=False), encoding="utf-8")
    return results


def download_and_optimize_webp(
    url: str,
    dest_rel_path: str,
    max_width: int = 560,
    quality: int = 74,
) -> tuple[int, int, int, str] | None:
    """Downloads image (cached in .cache), validates bitmap, optimizes to WebP, returns (w, h, bytes, sha256)."""
    WIKI_CACHE.mkdir(parents=True, exist_ok=True)
    uhash = hashlib.md5(url.encode("utf-8")).hexdigest()
    raw_cache = WIKI_CACHE / f"img_{uhash}.bin"

    raw_bytes: bytes | None = None
    if raw_cache.exists():
        raw_bytes = raw_cache.read_bytes()
    else:
        for attempt in range(3):
            try:
                r = SESSION.get(url, timeout=20)
                if r.status_code == 429:
                    time.sleep(2.5 * (attempt + 1))
                    continue
                if r.status_code == 200 and len(r.content) > 512:
                    raw_bytes = r.content
                    raw_cache.write_bytes(raw_bytes)
                    break
            except Exception:
                time.sleep(1.0 * (attempt + 1))

    if not raw_bytes:
        return None

    try:
        im = Image.open(io.BytesIO(raw_bytes))
        im.load()
        if im.width < 120 or im.height < 90:
            return None
        if im.width > max_width:
            new_h = max(1, int(round(im.height * (max_width / im.width))))
            im = im.resize((max_width, new_h), Image.Resampling.LANCZOS)
        if im.mode not in ("RGB", "RGBA"):
            im = im.convert("RGB")
        buf = io.BytesIO()
        im.save(buf, format="WEBP", quality=quality, method=4)
        webp_bytes = buf.getvalue()
        out_path = PUBLIC / dest_rel_path.lstrip("/")
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_bytes(webp_bytes)
        return im.width, im.height, len(webp_bytes), sha256_bytes(webp_bytes)
    except Exception:
        return None


def write_svg_asset(
    dest_rel_path: str,
    svg_body: str,
    width: int = 640,
    height: int = 420,
) -> tuple[int, int, int, str]:
    cleaned = svg_body.replace("\u2014", ", ").replace("\u2013", "-").strip()
    data = cleaned.encode("utf-8")
    out_path = PUBLIC / dest_rel_path.lstrip("/")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(data)
    return width, height, len(data), sha256_bytes(data)


def xml_t(s: str) -> str:
    return xml_escape(clean_str(s), {'"': "&quot;", "'": "&apos;"})


def ensure_extra_licenses() -> None:
    LICENSES_DIR.mkdir(parents=True, exist_ok=True)
    cc_by = LICENSES_DIR / "CC-BY-4.0.txt"
    if not cc_by.exists():
        cc_by.write_text(
            "Creative Commons Attribution 4.0 International (CC BY 4.0)\n"
            "Full legal code: https://creativecommons.org/licenses/by/4.0/legalcode\n"
            "Summary: You are free to share and adapt the material for any purpose with appropriate attribution.\n",
            encoding="utf-8",
        )
    om_lic = LICENSES_DIR / "OPENMOJI_LICENSE.txt"
    if not om_lic.exists():
        om_lic.write_text(
            "OpenMoji Graphics License (CC BY-SA 4.0)\n"
            "Project: https://openmoji.org/\n"
            "License: Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0).\n"
            "Attribution: OpenMoji contributors (https://openmoji.org/).\n",
            encoding="utf-8",
        )


def load_manifest() -> dict[str, dict[str, Any]]:
    if not MANIFEST_ROOT.exists():
        return {}
    raw = json.loads(MANIFEST_ROOT.read_text(encoding="utf-8"))
    if isinstance(raw, list):
        return {item["id"]: item for item in raw}
    if isinstance(raw, dict) and "assets" in raw:
        return {item["id"]: item for item in raw["assets"]}
    return {}


def save_manifest_and_credits(manifest_by_id: dict[str, dict[str, Any]]) -> list[dict[str, Any]]:
    ensure_extra_licenses()
    assets = sorted(manifest_by_id.values(), key=lambda x: (x["category"], x["id"]))

    # Bảo đảm không trùng sha256 giữa hai tài nguyên độc lập
    seen_hashes: dict[str, str] = {}
    deduped: list[dict[str, Any]] = []
    for a in assets:
        h = a["sha256"]
        if h in seen_hashes:
            continue
        seen_hashes[h] = a["id"]
        deduped.append(a)

    MANIFEST_PUBLIC.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_PUBLIC.write_text(
        json.dumps(deduped, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    by_cat: dict[str, int] = {}
    by_src: dict[str, int] = {}
    total_bytes = 0
    for a in deduped:
        by_cat[a["category"]] = by_cat.get(a["category"], 0) + 1
        by_src[a["source"]] = by_src.get(a["source"], 0) + 1
        total_bytes += int(a["bytes"])

    envelope = {
        "manifestVersion": "1.0.0",
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "totalIndependentAssets": len(deduped),
        "totalBytes": total_bytes,
        "countsByCategory": by_cat,
        "countsBySource": by_src,
        "assets": deduped,
    }
    MANIFEST_ROOT.write_text(json.dumps(envelope, ensure_ascii=False, indent=2), encoding="utf-8")

    # Sinh IMAGE_CREDITS.md chuẩn hóa, không em/en dash
    lines = [
        "# Nguồn hình ảnh và ghi công bản quyền (IMAGE_CREDITS)",
        "",
        "Tất cả tài nguyên hình ảnh phục vụ học tập trong HanPath đều được lưu cục bộ tại `public/assets/` (không dùng hotlink ngoài) kèm thông tin nguồn gốc, tác giả và giấy phép tường minh.",
        "",
        f"- Tổng số tài nguyên hình ảnh độc lập (đã khử trùng lặp theo SHA-256): **{len(deduped):,}**",
        f"- Tổng dung lượng tối ưu WebP + SVG: **{total_bytes / (1024 * 1024):.2f} MB**",
        "",
        "## 1. Phân bổ theo nguồn cung cấp và giấy phép",
        "",
        "| Nguồn | Giấy phép chính | Số tài nguyên | Tệp giấy phép cục bộ |",
        "| :--- | :--- | ---: | :--- |",
    ]
    for src, cnt in sorted(by_src.items(), key=lambda kv: -kv[1]):
        if "Wikimedia" in src:
            lic_note = "CC0 / Public Domain / CC BY / CC BY-SA"
            lic_file = "/licenses/CC-BY-SA-4.0.txt"
        elif "OpenMoji" in src:
            lic_note = "CC BY-SA 4.0"
            lic_file = "/licenses/OPENMOJI_LICENSE.txt"
        else:
            lic_note = "CC BY 4.0 (HanPath Project)"
            lic_file = "/licenses/CC-BY-4.0.txt"
        lines.append(f"| {clean_str(src)} | {lic_note} | {cnt:,} | `{lic_file}` |")

    lines.extend([
        "",
        "## 2. Phân bổ theo phân hệ học tập",
        "",
        "| Phân hệ | Số tài nguyên độc lập |",
        "| :--- | ---: |",
    ])
    for cat, cnt in sorted(by_cat.items()):
        lines.append(f"| `{cat}` | {cnt:,} |")

    lines.extend([
        "",
        "## 3. Mẫu ghi công tác giả (Wikimedia Commons & OpenMoji)",
        "",
        "| Asset ID | Đường dẫn | Nguồn | Tác giả | Giấy phép |",
        "| :--- | :--- | :--- | :--- | :--- |",
    ])
    # Ghi toàn bộ tài nguyên Wikimedia Commons (ảnh tư liệu/chụp thật) + đại diện OpenMoji/HanPath để giữ kích thước Markdown đọc được sạch sẽ
    wiki_rows = [a for a in deduped if "Wikimedia" in a["source"]]
    other_sample = [a for a in deduped if "Wikimedia" not in a["source"]][:60]
    for a in wiki_rows + other_sample:
        lines.append(
            f"| `{a['id']}` | `{a['path']}` | {clean_str(a['source'])} | {clean_str(a['author'])[:55]} | {clean_str(a['license'])} |"
        )
    if len(deduped) > len(wiki_rows) + len(other_sample):
        lines.append(
            f"\nGhi chú: Toàn bộ danh sách ghi công chi tiết của đủ {len(deduped):,} tài nguyên (từng author và URL gốc) được lưu đầy đủ trong `ASSET_MANIFEST.json`."
        )

    CREDITS_MD.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return deduped
