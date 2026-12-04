#!/usr/bin/env python3
"""
M00: Fetch official HSK 3.0 (Nov 2025) syllabus PDF and verified open-license linguistic datasets
into .cache/raw-sources/, verify checksums, and extract the official syllabus structure.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import zipfile
from pathlib import Path
from typing import Any

import fitz  # PyMuPDF
import requests

ROOT = Path(__file__).resolve().parent.parent
CACHE_DIR = ROOT / ".cache" / "raw-sources"
LICENSES_DIR = ROOT / "public" / "licenses"

OFFICIAL_PDF_URL = (
    "https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf"
)
OFFICIAL_PDF_SHA256 = (
    "ec74ce0439e837bbb15154be13e747ae798903b2fd3a331629df6c3b45504941"
)

DOWNLOADS: list[tuple[str, list[str]]] = [
    ("新版HSK考试大纲1219.pdf", [OFFICIAL_PDF_URL]),
    (
        "hsk-3.0-all.json",
        [
            "https://raw.githubusercontent.com/uranbekanarbaev/hsk-3.0-vocabulary-dataset/main/data/hsk-3.0-all.json"
        ],
    ),
    (
        "complete-hsk.min.json",
        [
            "https://raw.githubusercontent.com/drkameleon/complete-hsk-vocabulary/main/complete.min.json"
        ],
    ),
    (
        "Unihan.zip",
        ["https://www.unicode.org/Public/UCD/latest/ucd/Unihan.zip"],
    ),
    (
        "mmah_graphics.txt",
        [
            "https://raw.githubusercontent.com/skishore/makemeahanzi/master/graphics.txt"
        ],
    ),
    (
        "mmah_dictionary.txt",
        [
            "https://raw.githubusercontent.com/skishore/makemeahanzi/master/dictionary.txt"
        ],
    ),
    (
        "CVDICT.u8",
        [
            "https://raw.githubusercontent.com/ph0ngp/CVDICT/main/CVDICT.u8",
            "https://raw.githubusercontent.com/ph0ngp/CVDICT/master/CVDICT.u8",
        ],
    ),
]

LICENSE_FILES: list[tuple[str, list[str]]] = [
    (
        "ARPHICPL.TXT",
        [
            "https://raw.githubusercontent.com/skishore/makemeahanzi/master/ARPHICPL.TXT",
            "https://raw.githubusercontent.com/chanind/hanzi-writer-data/master/ARPHICPL.TXT",
        ],
    ),
    (
        "LGPL-3.0.txt",
        [
            "https://raw.githubusercontent.com/skishore/makemeahanzi/master/LGPL-3.0.TXT",
            "https://www.gnu.org/licenses/lgpl-3.0.txt",
        ],
    ),
    (
        "UNICODE_LICENSE.txt",
        ["https://www.unicode.org/license.txt"],
    ),
    (
        "CC-BY-SA-4.0.txt",
        ["https://creativecommons.org/licenses/by-sa/4.0/legalcode.txt"],
    ),
]


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def download_with_fallbacks(dest: Path, urls: list[str]) -> bool:
    if dest.exists() and dest.stat().st_size > 0:
        print(f"[cached] {dest.name} ({dest.stat().st_size:,} bytes)")
        return True
    headers = {"User-Agent": "HanPath-M00-Research/1.0"}
    for url in urls:
        try:
            print(f"[downloading] {dest.name} <- {url}")
            with requests.get(url, headers=headers, stream=True, timeout=60) as r:
                if r.status_code != 200:
                    print(f"  HTTP {r.status_code} for {url}")
                    continue
                tmp = dest.with_suffix(dest.suffix + ".part")
                with tmp.open("wb") as f:
                    for chunk in r.iter_content(chunk_size=1024 * 256):
                        if chunk:
                            f.write(chunk)
                tmp.replace(dest)
                print(f"  saved {dest.name} ({dest.stat().st_size:,} bytes)")
                return True
        except Exception as exc:
            print(f"  error downloading {url}: {exc}")
    return False


def extract_unihan(zip_path: Path, out_dir: Path) -> None:
    targets = {
        "Unihan_Readings.txt",
        "Unihan_IRGSources.txt",
        "Unihan_DictionaryLikeData.txt",
        "Unihan_Variants.txt",
    }
    with zipfile.ZipFile(zip_path, "r") as zf:
        for name in zf.namelist():
            base = os.path.basename(name)
            if base in targets:
                target_path = out_dir / base
                if not target_path.exists():
                    print(f"[extracting] {base}")
                    with zf.open(name) as src, target_path.open("wb") as dst:
                        dst.write(src.read())


def inspect_pdf(pdf_path: Path) -> dict[str, Any]:
    doc = fitz.open(pdf_path)
    toc = doc.get_toc()
    page_count = len(doc)
    print(f"[pdf] Pages: {page_count}, TOC entries: {len(toc)}")

    # Dump first 40 pages headings/text summary and TOC to examine exact structure
    toc_clean = [{"level": t[0], "title": t[1].strip(), "page": t[2]} for t in toc]
    sample_pages: list[dict[str, Any]] = []
    for pno in range(min(45, page_count)):
        text = doc[pno].get_text("text")
        lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
        sample_pages.append({"page": pno + 1, "head": lines[:18]})

    # Search where key sections start
    markers = [
        "目录",
        "总则",
        "HSK（一级）",
        "HSK（二级）",
        "HSK（三级）",
        "HSK（四级）",
        "HSK（五级）",
        "HSK（六级）",
        "认读汉字",
        "书写汉字",
        "词汇大纲",
        "语法大纲",
        "话题",
        "任务",
        "试卷结构",
        "口试",
    ]
    marker_hits: dict[str, list[int]] = {m: [] for m in markers}
    for pno in range(page_count):
        txt = doc[pno].get_text("text")
        for m in markers:
            if m in txt:
                if len(marker_hits[m]) < 15:
                    marker_hits[m].append(pno + 1)

    return {
        "page_count": page_count,
        "toc": toc_clean,
        "marker_hits": marker_hits,
        "first_pages_preview": sample_pages,
    }


def main() -> None:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    LICENSES_DIR.mkdir(parents=True, exist_ok=True)

    for fname, urls in DOWNLOADS:
        ok = download_with_fallbacks(CACHE_DIR / fname, urls)
        if not ok:
            print(f"[WARN] Failed to download {fname}")

    for fname, urls in LICENSE_FILES:
        ok = download_with_fallbacks(LICENSES_DIR / fname, urls)
        if not ok:
            print(f"[WARN] Failed to download license {fname}")

    pdf_path = CACHE_DIR / "新版HSK考试大纲1219.pdf"
    if pdf_path.exists():
        digest = sha256_file(pdf_path)
        print(f"[verify] PDF SHA-256: {digest}")
        if digest != OFFICIAL_PDF_SHA256:
            print(f"[WARN] Expected SHA-256 {OFFICIAL_PDF_SHA256}, got {digest}")
        else:
            print("[verify] Official PDF SHA-256 MATCHED.")
        pdf_meta = inspect_pdf(pdf_path)
        (CACHE_DIR / "pdf_structure_summary.json").write_text(
            json.dumps(pdf_meta, ensure_ascii=False, indent=2), encoding="utf-8"
        )

    unihan_zip = CACHE_DIR / "Unihan.zip"
    if unihan_zip.exists():
        extract_unihan(unihan_zip, CACHE_DIR)

    hsk_json = CACHE_DIR / "hsk-3.0-all.json"
    if hsk_json.exists():
        data = json.loads(hsk_json.read_text(encoding="utf-8"))
        counts: dict[str, int] = {}
        for row in data:
            lv = str(row.get("level", "?"))
            counts[lv] = counts.get(lv, 0) + 1
        print(f"[verify] hsk-3.0-all.json total={len(data)} counts={counts}")


if __name__ == "__main__":
    main()
