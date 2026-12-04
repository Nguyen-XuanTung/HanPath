#!/usr/bin/env python3
"""
M00: Vector-grid-exact extractor for HSK 3.0 (Nov 2025) Grammar Syllabus (pages 386..406).
Uses exact PDF vector column boundaries (50.2 | 113.4 | 177.7 | 294.4 | 538.7)
and horizontal row rulings to extract every cell faithfully.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

import pymupdf

ROOT = Path(__file__).resolve().parent.parent
CACHE_DIR = ROOT / ".cache" / "raw-sources"
PDF_PATH = CACHE_DIR / "新版HSK考试大纲1219.pdf"
OUT_PATH = CACHE_DIR / "official_grammar_extracted.json"

COL_BOUNDS = [113.4, 177.7, 294.4]


def page_level_map(pno_1based: int) -> str:
    if 386 <= pno_1based <= 388:
        return "1"
    if 389 <= pno_1based <= 391:
        return "2"
    if 392 <= pno_1based <= 394:
        return "3"
    if 395 <= pno_1based <= 397:
        return "4"
    if 398 <= pno_1based <= 400:
        return "5"
    if 401 <= pno_1based <= 402:
        return "6"
    return "7-9"


def main() -> None:
    doc = pymupdf.open(PDF_PATH)
    entries: list[dict[str, Any]] = []

    cur_cat = ""
    cur_subcat = ""
    cur_detail = ""
    cur_level = "1"

    for pno in range(385, len(doc)):
        pno_1 = pno + 1
        lv = page_level_map(pno_1)
        if lv != cur_level:
            cur_cat = ""
            cur_subcat = ""
            cur_detail = ""
            cur_level = lv

        page = doc[pno]
        page_h = page.rect.height

        # Extract horizontal ruling lines (y, x0, x1)
        h_lines: list[tuple[float, float, float]] = []
        for d in page.get_drawings():
            r = d["rect"]
            if r.height <= 2.5 and r.width > 30:
                h_lines.append((round((r.y0 + r.y1) / 2, 2), round(r.x0, 1), round(r.x1, 1)))
        # Deduplicate y within 1pt (keeping widest x0..x1)
        h_lines.sort(key=lambda t: t[0])
        merged_y: list[tuple[float, float, float]] = []
        for y, x0, x1 in h_lines:
            if merged_y and abs(y - merged_y[-1][0]) < 2.0:
                py, px0, px1 = merged_y[-1]
                merged_y[-1] = (py, min(px0, x0), max(px1, x1))
            else:
                merged_y.append((y, x0, x1))

        # Collect clean text spans
        spans: list[dict[str, Any]] = []
        for block in page.get_text("dict").get("blocks", []):
            if block.get("type") != 0:
                continue
            for line in block.get("lines", []):
                for sp in line.get("spans", []):
                    txt = sp.get("text", "")
                    if not txt.strip():
                        continue
                    size = sp.get("size", 10)
                    if size > 13.5:
                        continue
                    x0, y0, x1, y1 = sp["bbox"]
                    yc = (y0 + y1) / 2
                    xc = (x0 + x1) / 2
                    if y0 > page_h - 55 and re.fullmatch(r"\d{1,3}", txt.strip()):
                        continue
                    if txt.strip() in {"汉考国际", "汉", "考", "国", "际"} and size > 11.5:
                        continue
                    spans.append({"x0": x0, "xc": xc, "yc": yc, "text": txt})

        # Pair consecutive y-bands into table rows
        if len(merged_y) < 2:
            continue

        # Find header row index
        start_idx = 0
        for idx in range(len(merged_y) - 1):
            y_top = merged_y[idx][0]
            y_bot = merged_y[idx + 1][0]
            row_txt = "".join(s["text"] for s in spans if y_top <= s["yc"] <= y_bot)
            if "类别名称" in row_txt and "语法内容" in row_txt:
                start_idx = idx + 1
                break

        # Collect spans per col4-row band, and check which left columns also have spans in larger merged spans
        # Note: merged cells in col1/col2/col3 span across multiple col4 bands!
        col1_bands: list[tuple[float, float, str]] = []
        col2_bands: list[tuple[float, float, str]] = []
        col3_bands: list[tuple[float, float, str]] = []

        def build_col_bands(x_min: float, x_max: float, x_trigger: float) -> list[tuple[float, float, str]]:
            ys = [merged_y[start_idx][0]]
            for y, lx0, lx1 in merged_y[start_idx + 1 :]:
                if lx0 <= x_trigger:
                    ys.append(y)
            if ys[-1] < merged_y[-1][0]:
                ys.append(merged_y[-1][0])
            bands = []
            for i in range(len(ys) - 1):
                yt, yb = ys[i], ys[i + 1]
                cell_spans = [s for s in spans if yt <= s["yc"] <= yb and x_min <= s["xc"] < x_max]
                cell_spans.sort(key=lambda s: (round(s["yc"] / 4), s["x0"]))
                val = "".join(s["text"] for s in cell_spans).strip()
                bands.append((yt, yb, val))
            return bands

        col1_bands = build_col_bands(45.0, 113.4, 65.0)
        col2_bands = build_col_bands(113.4, 177.7, 130.0)
        col3_bands = build_col_bands(177.7, 294.4, 195.0)

        def lookup_band(bands: list[tuple[float, float, str]], y_mid: float) -> str:
            for yt, yb, val in bands:
                if yt <= y_mid <= yb:
                    return val
            return ""

        for idx in range(start_idx, len(merged_y) - 1):
            yt = merged_y[idx][0]
            yb = merged_y[idx + 1][0]
            ym = (yt + yb) / 2
            c4_spans = [s for s in spans if yt <= s["yc"] <= yb and s["x0"] >= 290.0]
            c4_spans.sort(key=lambda s: (round(s["yc"] / 4), s["x0"]))
            # Rejoin lines cleanly
            c4_lines: list[list[dict[str, Any]]] = []
            for sp in c4_spans:
                if not c4_lines or abs(sp["yc"] - c4_lines[-1][0]["yc"]) > 4.0:
                    c4_lines.append([sp])
                else:
                    c4_lines[-1].append(sp)
            c4 = "\n".join("".join(x["text"] for x in ln).strip() for ln in c4_lines).strip()
            if not c4:
                continue

            c1 = lookup_band(col1_bands, ym) or cur_cat
            c2 = lookup_band(col2_bands, ym) or cur_subcat
            c3 = lookup_band(col3_bands, ym)
            cur_cat, cur_subcat, cur_detail = c1, c2, c3

            entries.append(
                {
                    "id": len(entries) + 1,
                    "level": lv,
                    "pdf_page": pno_1,
                    "category": c1,
                    "subcategory": c2,
                    "detail": c3,
                    "content": c4,
                }
            )

    counts: dict[str, int] = {}
    for e in entries:
        counts[e["level"]] = counts.get(e["level"], 0) + 1

    OUT_PATH.write_text(
        json.dumps({"counts_by_level": counts, "entries": entries}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"Extracted {len(entries)} exact grammar rows across levels: {counts}")
    for e in entries[:15]:
        print(f"  [L{e['level']}] {e['category']} | {e['subcategory']} | {e['detail']} -> {e['content'].replace(chr(10), ' ')}")


if __name__ == "__main__":
    main()
