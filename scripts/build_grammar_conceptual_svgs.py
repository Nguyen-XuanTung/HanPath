#!/usr/bin/env python3
"""
GA10/M7 Visual Grammar Engine:
Generate pedagogically accurate, zero-truncation conceptual SVG diagrams for all HSK 1-6
featured & standalone grammar points:
- Visual-width word wrapping (<tspan>) and dynamic font-size fitting (never mid-word slicing or unclosed '(')
- Conceptual families matched strictly to grammar semantics:
  contrast_columns, degree_ladder, repetition_continuation, aspect_triad, complement_matrix,
  directional_viewpoint, complement_result_potential, scale_comparison, scale_progressive,
  timeline_continuous, timeline_point, flow_ba, flow_bei, flow_existential,
  logic_concession, logic_exclusive, logic_conditional, logic_cause, morphology_affix, blueprint_*
- Synchronizes public/data/visual/grammar-diagrams.json, ASSET_MANIFEST.json, and public/data/asset-manifest.json
"""

from __future__ import annotations

import hashlib
import html
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "public" / "data"
GRAM_DIR = DATA_DIR / "grammar"
SVG_DIR = ROOT / "public" / "assets" / "grammar"
MANIFEST_PATH = ROOT / "ASSET_MANIFEST.json"
PUBLIC_MANIFEST_PATH = DATA_DIR / "asset-manifest.json"
DIAG_JSON_PATH = DATA_DIR / "visual" / "grammar-diagrams.json"
CATALOG_PATH = ROOT / "scripts" / "grammar" / "master_catalog.json"


def esc(s: str) -> str:
    return html.escape(s or "", quote=True)


def char_units(ch: str) -> float:
    cp = ord(ch)
    if (0x4E00 <= cp <= 0x9FFF) or (0x3000 <= cp <= 0x303F) or (0xFF00 <= cp <= 0xFFEF):
        return 1.75
    if ch in "mwMW@#":
        return 1.25
    if ch in "ilI.,:;!'\" ":
        return 0.55
    return 0.92


def text_units(s: str) -> float:
    return sum(char_units(c) for c in (s or ""))


def wrap_text_lines(text: str, box_width_px: float, font_size: float, max_lines: int = 2) -> tuple[list[str], float]:
    """Fit and wrap text cleanly inside box_width_px without cutting Latin words or leaving orphan '('."""
    s = re.sub(r"\s+", " ", (text or "").strip())
    if not s:
        return [""], font_size

    curr_fs = font_size
    min_fs = max(8.0, font_size * 0.68)

    while curr_fs >= min_fs:
        # Approx average ASCII char advance is ~0.56 * curr_fs
        max_units = (box_width_px - 10) / (curr_fs * 0.56)
        if text_units(s) <= max_units:
            return [s], curr_fs

        if max_lines > 1:
            tokens = re.findall(r"\S+\s*", s)
            # If unbroken CJK string without spaces, split gently by CJK char or clause punctuation
            if len(tokens) == 1 and text_units(s) > max_units:
                tokens = re.findall(r"[\u4e00-\u9fff][，。？！、；：]?|\S+", s)
            lines: list[str] = []
            cur = ""
            for tok in tokens:
                cand = (cur + tok).strip() if cur else tok.strip()
                if text_units(cand) <= max_units:
                    cur = cur + tok
                else:
                    if cur.strip():
                        lines.append(cur.strip())
                    cur = tok
            if cur.strip():
                lines.append(cur.strip())
            if len(lines) <= max_lines and all(text_units(ln) <= max_units * 1.04 for ln in lines):
                return lines, curr_fs
        curr_fs -= 0.5

    # Still slightly wider at min_fs: wrap greedily up to max_lines with balanced split, never slice inside Latin word if avoidable
    max_units = (box_width_px - 8) / (min_fs * 0.56)
    if max_lines == 1:
        return [s], min_fs
    words = s.split(" ")
    if len(words) > 1:
        lines = []
        cur = ""
        for w in words:
            cand = f"{cur} {w}".strip() if cur else w
            if text_units(cand) <= max_units or not cur:
                cur = cand
            elif len(lines) + 1 < max_lines:
                lines.append(cur)
                cur = w
            else:
                cur = f"{cur} {w}".strip()
        if cur:
            lines.append(cur)
        return lines[:max_lines], min_fs
    return [s], min_fs


def svg_text_box(
    x: float,
    y: float,
    text: str,
    max_px: float,
    font_size: float = 11.5,
    max_lines: int = 2,
    anchor: str = "start",
    fill: str = "#1E293B",
    weight: str = "400",
    line_height: float | None = None,
    font_family: str = "Noto Sans, Microsoft YaHei, sans-serif",
) -> str:
    lines, fs = wrap_text_lines(text, max_px, font_size, max_lines=max_lines)
    lh = line_height if line_height is not None else round(fs * 1.32, 1)
    start_y = y if len(lines) == 1 else y - (len(lines) - 1) * (lh * 0.35)
    tspans = "".join(
        f'<tspan x="{x}" dy="{0 if i == 0 else lh}">{esc(ln)}</tspan>'
        for i, ln in enumerate(lines)
    )
    return (
        f'<text x="{x}" y="{start_y:.1f}" text-anchor="{anchor}" '
        f'font-family="{font_family}" font-size="{fs:.1f}" font-weight="{weight}" fill="{fill}">{tspans}</text>'
    )


def extract_hb_data(cat: dict[str, Any], hb: dict[str, Any] | None) -> dict[str, Any]:
    headword = (hb.get("hanziHeadword") if hb else None) or cat.get("hanziHeadword") or cat.get("pattern") or ""
    pinyin = (hb.get("pinyin") if hb else None) or cat.get("pinyin") or ""
    quick_vi = (hb.get("quickUnderstandingVi") if hb else None) or cat.get("title") or ""

    parts: list[dict[str, str]] = []
    formula_text = ""
    examples: list[dict[str, str]] = []

    if hb:
        if hb.get("formulas"):
            f0 = hb["formulas"][0]
            formula_text = f0.get("formulaText", "")
            parts = f0.get("parts") or []
        elif hb.get("usages"):
            f0 = hb["usages"][0].get("formula", {})
            formula_text = f0.get("formulaText", "")
            parts = f0.get("parts") or []
        for u in hb.get("usages", []):
            for ex in u.get("examples", []):
                if ex.get("zh"):
                    examples.append(ex)
    if not formula_text:
        formula_text = cat.get("pattern") or headword
    if not parts:
        raw_parts = [p.strip() for p in re.split(r"\s*\+\s*", formula_text) if p.strip()][:5]
        for rp in raw_parts:
            role = "optional" if rp.startswith("(") else ("fixed" if any(c in rp for c in headword if 0x4E00 <= ord(c) <= 0x9FFF) else "required")
            parts.append({"text": rp, "role": role})

    return {
        "headword": headword,
        "pinyin": pinyin,
        "title": (hb.get("titleVi") if hb else None) or cat.get("title") or "",
        "quick_vi": quick_vi,
        "formula_text": formula_text,
        "parts": parts[:5],
        "examples": examples,
    }


def render_formula_pills(parts: list[dict[str, str]], y: int = 80) -> str:
    if not parts:
        return ""
    total_w = 564
    gap = 8
    n = min(5, len(parts))
    pill_w = min(158, (total_w - gap * (n - 1)) // n)
    start_x = 38 + (total_w - (pill_w * n + gap * (n - 1))) // 2
    elems = []
    for i, part in enumerate(parts[:n]):
        px = start_x + i * (pill_w + gap)
        role = part.get("role", "required")
        if role == "fixed":
            fill, stroke, text_col, dash = "#E6F2EF", "#1B5E53", "#1B5E53", ""
            tag = "Cố định"
        elif role == "optional":
            fill, stroke, text_col, dash = "#F8FAFC", "#64748B", "#475569", ' stroke-dasharray="4,3"'
            tag = "Tùy chọn"
        else:
            fill, stroke, text_col, dash = "#FEF3C7", "#B45309", "#92400E", ""
            tag = "Bắt buộc"
        elems.append(f'<rect x="{px}" y="{y}" width="{pill_w}" height="46" rx="8" fill="{fill}" stroke="{stroke}" stroke-width="1.5"{dash}/>')
        elems.append(svg_text_box(px + pill_w // 2, y + 18, part.get("text", ""), pill_w - 8, font_size=11.0, max_lines=2, anchor="middle", fill=text_col, weight="700", line_height=12))
        elems.append(f'<text x="{px + pill_w // 2}" y="{y + 39}" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="8.5" fill="#64748B">{tag}</text>')
    return "\n  ".join(elems)


def _pick_footer_example(info: dict[str, Any], preferred_tokens: list[str] | None = None) -> dict[str, str] | None:
    exs = info.get("examples", [])
    if not exs:
        return None
    if preferred_tokens:
        for tok in preferred_tokens:
            for e in exs:
                if tok in e.get("zh", ""):
                    return e
    return exs[0]


def _first_clean_sentence(text: str, fallback_title: str) -> str:
    s = re.sub(r"\s+", " ", (text or "").strip())
    if not s:
        return fallback_title
    # Protect '...' and '……' and balanced parentheses while locating end of first sentence
    depth = 0
    for i, ch in enumerate(s):
        if ch in "([":
            depth += 1
        elif ch in ")]" and depth > 0:
            depth -= 1
        elif depth == 0 and ch in ".!?。！？":
            # Skip ellipsis '...'
            if ch == "." and ((i > 0 and s[i - 1] == ".") or (i + 1 < len(s) and s[i + 1] == ".")):
                continue
            cand = s[: i + 1].strip()
            if len(cand) <= 175:
                return cand
            break
    if len(s) <= 175 and s.count("(") == s.count(")") and s.count("[") == s.count("]"):
        return s
    t = re.sub(r"\s+", " ", (fallback_title or "").strip())
    return t if t else s


def _wrap_svg(
    gid: str,
    hsk: int,
    family: str,
    info: dict[str, Any],
    body_svg: str,
    footer_vi: str,
    ex_override: dict[str, str] | None = None,
) -> str:
    hw = info["headword"]
    py = info["pinyin"]
    ex0 = ex_override or _pick_footer_example(info)
    ex_zh = ex0["zh"] if ex0 else info["formula_text"]
    ex_py = ex0["pinyin"] if ex0 else py
    ex_vi = ex0["vi"] if ex0 else footer_vi
    pills = render_formula_pills(info["parts"], y=80)
    header_lbl = f"HSK {hsk} | {hw}" + (f" [{py}]" if py else "")

    first_rule = _first_clean_sentence(footer_vi, info.get("title", ""))
    header_svg = svg_text_box(52, 54, header_lbl, 536, font_size=13.0, max_lines=2, anchor="start", fill="#1B5E53", weight="700", line_height=14.5)
    ex_top_svg = svg_text_box(52, 365, f"{ex_zh}  ({ex_py})" if ex_py else ex_zh, 536, font_size=11.0, max_lines=2, anchor="start", fill="#1E293B", weight="700", line_height=13.5)
    ex_vi_svg = svg_text_box(52, 396, ex_vi, 536, font_size=10.5, max_lines=2, anchor="start", fill="#475569", weight="400", line_height=12.5)
    rule_svg = svg_text_box(52, 424, first_rule, 536, font_size=9.5, max_lines=2, anchor="start", fill="#64748B", weight="400", line_height=11.0)

    return f"""<svg xmlns="http://www.w3.org/2000/svg" data-grammar-id="{esc(gid)}" data-family="{esc(family)}" viewBox="0 0 640 460" width="640" height="460">
  <rect width="640" height="460" fill="#F7F5EF"/>
  <rect x="20" y="16" width="600" height="428" rx="16" fill="#FFFFFF" stroke="#DED9CC" stroke-width="2"/>
  <rect x="38" y="28" width="564" height="44" rx="10" fill="#F0F7F5"/>
  {header_svg}
  {pills}
  {body_svg}
  <rect x="38" y="344" width="564" height="90" rx="10" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="1"/>
  {ex_top_svg}
  {ex_vi_svg}
  {rule_svg}
</svg>"""


def render_contrast_columns_svg(gid: str, hsk: int, info: dict[str, Any]) -> str:
    hw = info["headword"]
    exs = info["examples"]
    if gid == "gh-1-er-liang" or ("二" in hw and "两" in hw):
        cols = [
            ("二 (èr)", "Số đếm, thứ tự, ngày tháng", "第二, 二月, 十二", "#1B5E53", "#E6F2EF"),
            ("两 (liǎng)", "Số lượng trước lượng từ", "两个人, 两本书, 两点", "#B45309", "#FEF3C7"),
        ]
    elif gid in ("gh-2-particle-di-de", "gram-2-particles-de") or ("的" in hw and "地" in hw):
        cols = [
            ("Định ngữ + 的 + N", "Bổ nghĩa danh từ", exs[0]["zh"] if exs else "红的花", "#1B5E53", "#E6F2EF"),
            ("Trạng ngữ + 地 + V", "Miêu tả cách thức hành động", exs[1]["zh"] if len(exs) > 1 else "高兴地说", "#B45309", "#FEF3C7"),
            ("V / TT + 得 + BN", "Đánh giá kết quả / mức độ", exs[2]["zh"] if len(exs) > 2 else "跑得很快", "#1D4ED8", "#EFF6FF"),
        ]
    elif gid == "gram-1-negation-bu-mei" or ("不" in hw and "没" in hw):
        cols = [
            ("不 (bù)", "Hiện tại, tương lai, thói quen, tính chất", "不喝茶 / 不去 / 不热", "#B63A2E", "#FDF2F0"),
            ("没(有) (méiyǒu)", "Quá khứ chưa xảy ra, phủ định sở hữu", "没去过 / 没有时间 (bỏ 了)", "#1B5E53", "#E6F2EF"),
        ]
    else:
        tokens = [t.strip() for t in re.split(r"[/、,，\s]+|vs", hw) if re.search(r"[\u4e00-\u9fff]", t)][:3]
        if len(tokens) < 2:
            tokens = [hw, "Đối chiếu"]
        palette = [("#1B5E53", "#E6F2EF"), ("#B45309", "#FEF3C7"), ("#1D4ED8", "#EFF6FF")]
        cols = []
        for idx, tok in enumerate(tokens):
            match_ex = next((e["zh"] for e in exs if tok in e.get("zh", "")), exs[idx % max(1, len(exs))]["zh"] if exs else tok)
            col, bg = palette[idx % 3]
            cols.append((tok, f"Mẫu dùng {idx + 1}", match_ex, col, bg))

    n = len(cols)
    total_w = 556
    gap = 12
    cw = (total_w - gap * (n - 1)) // n
    parts = []
    for i, (head, desc, sample, col, bg) in enumerate(cols):
        cx = 42 + i * (cw + gap)
        parts.append(f'<rect x="{cx}" y="142" width="{cw}" height="186" rx="12" fill="{bg}" stroke="{col}" stroke-width="2"/>')
        parts.append(svg_text_box(cx + cw // 2, 174, head, cw - 16, font_size=13.5, max_lines=2, anchor="middle", fill=col, weight="700"))
        parts.append(svg_text_box(cx + cw // 2, 218, desc, cw - 16, font_size=11.0, max_lines=2, anchor="middle", fill="#475569", weight="400"))
        parts.append(f'<rect x="{cx + 12}" y="256" width="{cw - 24}" height="56" rx="8" fill="#FFFFFF" stroke="{col}" stroke-width="1"/>')
        parts.append(svg_text_box(cx + cw // 2, 286, sample, cw - 34, font_size=11.0, max_lines=2, anchor="middle", fill="#1E293B", weight="700"))
    return _wrap_svg(gid, hsk, "contrast_columns", info, "\n  ".join(parts), info["quick_vi"])


def render_degree_ladder_svg(gid: str, hsk: int, info: dict[str, Any]) -> str:
    hw = info["headword"]
    steps = [
        ("Nhẹ / Giảm nhẹ", "有点儿 / 一点儿 / 稍微", 46, "#64748B", "#F1F5F9"),
        ("Tương đối / Khá", "比较 / 挺", 80, "#1D4ED8", "#EFF6FF"),
        ("Mức độ cao", "很 / 非常 / 特别", 116, "#B45309", "#FEF3C7"),
        ("Cực độ / Tột bậc", "太...了 / 极了 / 最", 154, "#B63A2E", "#FDF2F0"),
    ]
    active_idx = 2
    if any(k in hw for k in ("有点儿", "一点儿", "稍微")):
        active_idx = 0
    elif any(k in hw for k in ("比较", "挺")):
        active_idx = 1
    elif any(k in hw for k in ("最", "极", "死", "太", "不得了")):
        active_idx = 3

    nodes: list[str] = ['<line x1="52" y1="310" x2="588" y2="310" stroke="#CBD5E1" stroke-width="2"/>']
    for i, (lbl, grp, h, col, bg) in enumerate(steps):
        bx = 58 + i * 136
        bw = 118
        by = 308 - h
        is_act = i == active_idx
        stroke_w = "2.5" if is_act else "1.2"
        nodes.append(f'<rect x="{bx}" y="{by}" width="{bw}" height="{h}" rx="10" fill="{bg}" stroke="{col}" stroke-width="{stroke_w}"/>')
        if is_act:
            nodes.append(svg_text_box(bx + bw // 2, by - 12, hw, bw + 12, font_size=12.0, max_lines=1, anchor="middle", fill=col, weight="700"))
        nodes.append(svg_text_box(bx + bw // 2, by + min(26, h // 2), lbl, bw - 10, font_size=10.5, max_lines=1, anchor="middle", fill=col, weight="700"))
        nodes.append(svg_text_box(bx + bw // 2, 326, grp, bw + 8, font_size=9.5, max_lines=1, anchor="middle", fill="#475569", weight="400"))
    return _wrap_svg(gid, hsk, "degree_ladder", info, "\n  ".join(nodes), info["quick_vi"])


def render_repetition_svg(gid: str, hsk: int, info: dict[str, Any]) -> str:
    hw = info["headword"]
    exs = info["examples"]
    if "还" in hw:
        cards = [
            ("Tiếp diễn trạng thái", "还在 / 还没", exs[0]["zh"] if exs else "他还在办公室加班。", "#1B5E53", "#E6F2EF"),
            ("Bổ sung thêm ý", "还有 / 还要", exs[1]["zh"] if len(exs) > 1 else "我还要买两本书。", "#B45309", "#FEF3C7"),
            ("Hơn nữa / Chấp nhận được", "还行 / 比...还...", exs[2]["zh"] if len(exs) > 2 else "今天比昨天还冷。", "#1D4ED8", "#EFF6FF"),
        ]
    elif "又" in hw or "再" in hw:
        cards = [
            ("又 (Đã lặp lại)", "Đã xảy ra rồi", exs[0]["zh"] if exs else "他又迟到了。", "#1B5E53", "#E6F2EF"),
            ("再 (Sẽ lặp lại)", "Chưa xảy ra / tương lai", exs[1]["zh"] if len(exs) > 1 else "明天再来吧。", "#B45309", "#FEF3C7"),
            ("Mở rộng sắc thái", "Tránh nhầm 又 vs 再", exs[2]["zh"] if len(exs) > 2 else "先休息，再继续。", "#1D4ED8", "#EFF6FF"),
        ]
    else:
        cards = [
            ("Phạm vi / Bao hàm", hw, exs[0]["zh"] if exs else hw, "#1B5E53", "#E6F2EF"),
            ("Bổ sung đồng nhất", "Đứng trước vị ngữ", exs[1]["zh"] if len(exs) > 1 else hw, "#B45309", "#FEF3C7"),
            ("Ngữ cảnh thường gặp", "Nhấn mạnh ý câu", exs[2]["zh"] if len(exs) > 2 else hw, "#1D4ED8", "#EFF6FF"),
        ]
    panels = []
    for idx, (title, sub, zh_ex, col, bg) in enumerate(cards):
        px = 42 + idx * 190
        pw = 176
        panels.append(f'<rect x="{px}" y="142" width="{pw}" height="186" rx="12" fill="{bg}" stroke="{col}" stroke-width="2"/>')
        panels.append(svg_text_box(px + pw // 2, 174, title, pw - 16, font_size=12.0, max_lines=2, anchor="middle", fill=col, weight="700"))
        panels.append(svg_text_box(px + pw // 2, 212, sub, pw - 16, font_size=10.5, max_lines=2, anchor="middle", fill="#475569", weight="400"))
        panels.append(f'<rect x="{px + 10}" y="246" width="{pw - 20}" height="68" rx="8" fill="#FFFFFF" stroke="{col}" stroke-width="1"/>')
        panels.append(svg_text_box(px + pw // 2, 278, zh_ex, pw - 28, font_size=11.0, max_lines=2, anchor="middle", fill="#1E293B", weight="700"))
    return _wrap_svg(gid, hsk, "repetition_continuation", info, "\n  ".join(panels), info["quick_vi"])


def render_action_triad_svg(gid: str, hsk: int, info: dict[str, Any]) -> str:
    hw = info["headword"]
    exs = info["examples"]
    if "了" in hw and "着" not in hw and "过" not in hw:
        cards = [
            ("V + 了 + O (Hoàn thành)", next((e["zh"] for e in exs if "了" in e["zh"] and not e["zh"].endswith("了。")), exs[0]["zh"] if exs else "买了一本书"), "#1B5E53", "#E6F2EF"),
            ("Cuối câu 了 (Biến đổi)", next((e["zh"] for e in exs if e["zh"].endswith("了。") or e["zh"].endswith("了！")), "下雨了。"), "#B45309", "#FEF3C7"),
            ("没(有) + V (Phủ định bỏ 了)", next((e["zh"] for e in exs if "没" in e["zh"]), "昨天没买。"), "#B63A2E", "#FDF2F0"),
        ]
    elif "着" in hw and "了" not in hw:
        cards = [
            ("V + 着 (Trạng thái duy trì)", exs[0]["zh"] if exs else "门开着。", "#1B5E53", "#E6F2EF"),
            ("V1 着 + V2 (Kèm theo)", exs[1]["zh"] if len(exs) > 1 else "笑着说。", "#B45309", "#FEF3C7"),
            ("V + 着 (Tồn hiện / Phủ định)", next((e["zh"] for e in exs if "没" in e["zh"]), "没戴着帽子"), "#1D4ED8", "#EFF6FF"),
        ]
    elif "过" in hw and "了" not in hw:
        cards = [
            ("V + 过 (Từng trải nghiệm)", exs[0]["zh"] if exs else "去过北京。", "#1B5E53", "#E6F2EF"),
            ("V + 过 + ... + 吗 (Hỏi)", next((e["zh"] for e in exs if "吗" in e["zh"]), "看过吗？"), "#1D4ED8", "#EFF6FF"),
            ("没(有) + V + 过 (Chưa từng)", next((e["zh"] for e in exs if "没" in e["zh"]), "没吃过。"), "#B63A2E", "#FDF2F0"),
        ]
    elif "正在" in hw or "在" in hw:
        cards = [
            ("(正)在 + V (Đang xảy ra)", exs[0]["zh"] if exs else "正在学习。", "#1B5E53", "#E6F2EF"),
            ("... + 呢 (Ngữ khí nhấn mạnh)", next((e["zh"] for e in exs if "呢" in e["zh"]), "在看书呢。"), "#B45309", "#FEF3C7"),
            ("没(在) + V (Phủ định)", next((e["zh"] for e in exs if "没" in e["zh"]), "没在看电视。"), "#B63A2E", "#FDF2F0"),
        ]
    else:
        cards = [
            ("了 (Hoàn thành / Biến đổi)", exs[0]["zh"] if exs else "喝了茶。", "#1B5E53", "#E6F2EF"),
            ("着 (Trạng thái duy trì)", exs[1]["zh"] if len(exs) > 1 else "穿着大衣。", "#B45309", "#FEF3C7"),
            ("过 (Kinh nghiệm từng có)", exs[2]["zh"] if len(exs) > 2 else "去过上海。", "#1D4ED8", "#EFF6FF"),
        ]

    panels = []
    for idx, (lbl, zh_txt, col, bg) in enumerate(cards):
        px = 42 + idx * 190
        pw = 176
        panels.append(
            f'<rect x="{px}" y="142" width="{pw}" height="186" rx="12" fill="{bg}" stroke="{col}" stroke-width="2"/>'
            f'<circle cx="{px + pw // 2}" cy="174" r="16" fill="#FFFFFF" stroke="{col}" stroke-width="2.2"/>'
            f'<text x="{px + pw // 2}" y="179" text-anchor="middle" font-family="Noto Sans, sans-serif" font-size="11" font-weight="700" fill="{col}">{idx + 1}</text>'
        )
        panels.append(svg_text_box(px + pw // 2, 212, lbl, pw - 14, font_size=11.0, max_lines=2, anchor="middle", fill=col, weight="700"))
        panels.append(f'<rect x="{px + 10}" y="246" width="{pw - 20}" height="68" rx="8" fill="#FFFFFF" stroke="{col}" stroke-width="1"/>')
        panels.append(svg_text_box(px + pw // 2, 278, zh_txt, pw - 28, font_size=11.0, max_lines=2, anchor="middle", fill="#1E293B", weight="700"))
    return _wrap_svg(gid, hsk, "aspect_triad", info, "\n  ".join(panels), info["quick_vi"])


def render_timeline_svg(gid: str, hsk: int, info: dict[str, Any], kind: str) -> str:
    hw = info["headword"]
    base_y = 228
    nodes: list[str] = []
    if kind == "continuous":
        nodes.extend([
            f'<line x1="68" y1="{base_y}" x2="572" y2="{base_y}" stroke="#CBD5E1" stroke-width="3"/>',
            f'<line x1="108" y1="{base_y}" x2="496" y2="{base_y}" stroke="#1B5E53" stroke-width="8" stroke-linecap="round"/>',
            f'<circle cx="108" cy="{base_y}" r="9" fill="#1B5E53"/>',
            f'<polygon points="512,{base_y} 494,{base_y-8} 494,{base_y+8}" fill="#1B5E53"/>',
            svg_text_box(320, 178, f"{hw} : Dải thời gian / tần suất trọng tâm", 520, font_size=13.5, max_lines=2, anchor="middle", fill="#1B5E53", weight="700"),
        ])
        for k in range(5):
            rx = 132 + k * 84
            nodes.append(f'<circle cx="{rx}" cy="282" r="6" fill="#B45309"/>')
        nodes.append(svg_text_box(320, 312, "Phân biệt hành động kéo dài liên tục và hành động lặp theo lượt", 520, font_size=11.0, max_lines=1, anchor="middle", fill="#92400E"))
    else:
        nodes.extend([
            f'<line x1="64" y1="{base_y}" x2="576" y2="{base_y}" stroke="#64748B" stroke-width="3"/>',
            '<line x1="340" y1="146" x2="340" y2="314" stroke="#B63A2E" stroke-width="2.5" stroke-dasharray="5,4"/>',
            svg_text_box(340, 162, "Mốc thời gian (现在 / 某时)", 240, font_size=11.5, max_lines=1, anchor="middle", fill="#B63A2E", weight="700"),
            f'<circle cx="176" cy="{base_y}" r="11" fill="#1B5E53"/>',
            f'<path d="M 176 {base_y-16} Q 258 172 332 {base_y-16}" fill="none" stroke="#1B5E53" stroke-width="2.5"/>',
            svg_text_box(176, 268, f"{hw} (Trước / Sớm)", 220, font_size=11.5, max_lines=2, anchor="middle", fill="#1B5E53", weight="700"),
            f'<rect x="468" y="{base_y-10}" width="20" height="20" rx="5" fill="#1D4ED8"/>',
            svg_text_box(478, 268, "Sau mốc / Muộn hơn", 210, font_size=11.5, max_lines=1, anchor="middle", fill="#1D4ED8", weight="700"),
        ])
    fam = "timeline_continuous" if kind == "continuous" else "timeline_point"
    return _wrap_svg(gid, hsk, fam, info, "\n  ".join(nodes), info["quick_vi"])


def render_complement_matrix_svg(gid: str, hsk: int, info: dict[str, Any]) -> str:
    boxes = [
        ("1. Bổ ngữ kết quả", "V + 完 / 懂 / 好 / 到", "做完作业 / 听懂了", "#1B5E53", "#E6F2EF"),
        ("2. Bổ ngữ xu hướng", "V + 来 / 去 / 上 / 出", "走进去 / 拿出来", "#1D4ED8", "#EFF6FF"),
        ("3. Bổ ngữ khả năng", "V + 得 / 不 + Bổ ngữ", "看得懂 / 买不到", "#B45309", "#FEF3C7"),
        ("4. Mức độ & Thời lượng", "V + 得 + TT / V + Thời gian", "说得很好 / 等了半天", "#B63A2E", "#FDF2F0"),
    ]
    parts = []
    for i, (t, sub, ex, col, bg) in enumerate(boxes):
        col_i = i % 2
        row_i = i // 2
        bx = 42 + col_i * 284
        by = 142 + row_i * 96
        bw, bh = 272, 86
        parts.append(f'<rect x="{bx}" y="{by}" width="{bw}" height="{bh}" rx="10" fill="{bg}" stroke="{col}" stroke-width="2"/>')
        parts.append(svg_text_box(bx + 14, by + 24, t, bw - 24, font_size=12.0, max_lines=1, anchor="start", fill=col, weight="700"))
        parts.append(svg_text_box(bx + 14, by + 44, sub, bw - 24, font_size=10.5, max_lines=1, anchor="start", fill="#475569", weight="600"))
        parts.append(svg_text_box(bx + 14, by + 66, ex, bw - 24, font_size=11.0, max_lines=1, anchor="start", fill="#1E293B", weight="700"))
    return _wrap_svg(gid, hsk, "complement_matrix", info, "\n  ".join(parts), info["quick_vi"])


def render_directional_svg(gid: str, hsk: int, info: dict[str, Any], has_up_down: bool) -> str:
    hw = info["headword"]
    parts = [
        '<rect x="66" y="146" width="212" height="172" rx="12" fill="#E6F2EF" stroke="#1B5E53" stroke-width="2.5"/>',
        '<circle cx="118" cy="232" r="24" fill="#1B5E53"/>',
        '<text x="118" y="237" text-anchor="middle" font-family="Noto Sans, sans-serif" font-size="11.5" font-weight="700" fill="#FFFFFF">Người nói</text>',
        '<rect x="444" y="180" width="128" height="98" rx="10" fill="#F8FAFC" stroke="#64748B" stroke-width="2"/>',
        svg_text_box(508, 220, hw, 114, font_size=12.5, max_lines=2, anchor="middle", fill="#334155", weight="700"),
        '<text x="508" y="256" text-anchor="middle" font-family="Noto Sans, sans-serif" font-size="10.5" fill="#64748B">Đích / Ngoài</text>',
        '<path d="M 436 202 L 292 202" stroke="#1B5E53" stroke-width="4" stroke-linecap="round"/>',
        '<polygon points="282,202 298,194 298,210" fill="#1B5E53"/>',
        '<text x="360" y="188" text-anchor="middle" font-family="Noto Sans, sans-serif" font-size="12" font-weight="700" fill="#1B5E53">来 (hướng về mình)</text>',
        '<path d="M 286 258 L 430 258" stroke="#B63A2E" stroke-width="4" stroke-linecap="round"/>',
        '<polygon points="440,258 424,250 424,266" fill="#B63A2E"/>',
        '<text x="360" y="284" text-anchor="middle" font-family="Noto Sans, sans-serif" font-size="12" font-weight="700" fill="#B63A2E">去 (rời xa mình)</text>',
    ]
    if has_up_down:
        parts.append('<path d="M 508 174 L 508 142" stroke="#1D4ED8" stroke-width="3" stroke-dasharray="4,3"/>')
        parts.append('<polygon points="508,134 502,146 514,146" fill="#1D4ED8"/>')
    ex_dir = _pick_footer_example(info, ["来", "去"])
    return _wrap_svg(gid, hsk, "directional_viewpoint", info, "\n  ".join(parts), info["quick_vi"], ex_override=ex_dir)


def render_complement_svg(gid: str, hsk: int, info: dict[str, Any], is_potential: bool) -> str:
    hw = info["headword"]
    parts = [
        '<rect x="44" y="156" width="142" height="124" rx="12" fill="#F1F5F9" stroke="#64748B" stroke-width="2"/>',
        '<text x="115" y="198" text-anchor="middle" font-family="Noto Sans, sans-serif" font-size="13" font-weight="700" fill="#1E293B">Động tác (V)</text>',
        svg_text_box(115, 232, hw, 126, font_size=12.0, max_lines=2, anchor="middle", fill="#475569", weight="700"),
        '<path d="M 192 218 L 254 218" stroke="#1B5E53" stroke-width="3.5"/>',
        '<polygon points="266,218 250,210 250,226" fill="#1B5E53"/>',
        '<rect x="272" y="144" width="146" height="68" rx="10" fill="#E6F2EF" stroke="#1B5E53" stroke-width="2"/>',
        '<text x="345" y="170" text-anchor="middle" font-family="Noto Sans, sans-serif" font-size="12" font-weight="700" fill="#1B5E53">Khả thi / Đạt kết quả</text>',
        f'<text x="345" y="194" text-anchor="middle" font-family="Noto Sans, Microsoft YaHei, sans-serif" font-size="11.5" fill="#1B5E53">{"V + 得 + Bổ ngữ" if is_potential else "V + Bổ ngữ"}</text>',
        '<rect x="272" y="224" width="146" height="68" rx="10" fill="#FDF2F0" stroke="#B63A2E" stroke-width="2"/>',
        '<text x="345" y="250" text-anchor="middle" font-family="Noto Sans, sans-serif" font-size="12" font-weight="700" fill="#B63A2E">Phủ định / Không đạt</text>',
        f'<text x="345" y="274" text-anchor="middle" font-family="Noto Sans, Microsoft YaHei, sans-serif" font-size="11.5" fill="#B63A2E">{"V + 不 + Bổ ngữ" if is_potential else "没(有) + V + BN"}</text>',
        '<rect x="436" y="156" width="160" height="124" rx="12" fill="#FEF3C7" stroke="#B45309" stroke-width="2"/>',
        '<text x="516" y="192" text-anchor="middle" font-family="Noto Sans, sans-serif" font-size="12" font-weight="700" fill="#92400E">Ý nghĩa trọng tâm</text>',
        svg_text_box(516, 232, info["formula_text"], 144, font_size=10.5, max_lines=3, anchor="middle", fill="#78350F", weight="600"),
    ]
    return _wrap_svg(gid, hsk, "complement_result_potential", info, "\n  ".join(parts), info["quick_vi"])


def render_scale_svg(gid: str, hsk: int, info: dict[str, Any], is_progressive: bool) -> str:
    hw = info["headword"]
    bars: list[str] = []
    if is_progressive:
        heights = [42, 76, 114, 152]
        labels = ["Mức 1", "Mức 2", "Mức 3", hw]
        for i, h in enumerate(heights):
            bx = 96 + i * 118
            by = 300 - h
            bars.append(f'<rect x="{bx}" y="{by}" width="76" height="{h}" rx="8" fill="#1B5E53" fill-opacity="{0.35 + i * 0.2:.2f}"/>')
            bars.append(svg_text_box(bx + 38, 320, labels[i], 106, font_size=10.5, max_lines=1, anchor="middle", fill="#475569", weight="600"))
        bars.append('<path d="M 134 252 L 492 142" stroke="#B63A2E" stroke-width="3" fill="none"/>')
        fam = "scale_progressive"
    else:
        bars.extend([
            '<rect x="122" y="152" width="120" height="146" rx="10" fill="#1B5E53"/>',
            '<text x="182" y="230" text-anchor="middle" font-family="Noto Sans, sans-serif" font-size="13" font-weight="700" fill="#FFFFFF">Đối tượng A</text>',
            svg_text_box(320, 224, hw, 120, font_size=14.0, max_lines=2, anchor="middle", fill="#B63A2E", weight="700"),
            '<rect x="398" y="198" width="120" height="100" rx="10" fill="#B45309"/>',
            '<text x="458" y="252" text-anchor="middle" font-family="Noto Sans, sans-serif" font-size="13" font-weight="700" fill="#FFFFFF">Đối tượng B</text>',
            '<line x1="88" y1="300" x2="552" y2="300" stroke="#64748B" stroke-width="2"/>',
            '<line x1="250" y1="156" x2="390" y2="198" stroke="#B63A2E" stroke-width="2.5" stroke-dasharray="5,4"/>',
        ])
        fam = "scale_comparison"
    return _wrap_svg(gid, hsk, fam, info, "\n  ".join(bars), info["quick_vi"])


def render_flow_svg(gid: str, hsk: int, info: dict[str, Any], kind: str) -> str:
    if kind == "ba":
        labels = [("Chủ thể (S)", "Người tác động"), ("把 + Tân ngữ xác định", "Đưa ra trước động từ"), ("Động từ + Kết quả", "Bắt buộc có thành phần sau")]
        fam = "flow_ba"
    elif kind == "bei":
        labels = [("Đối tượng (O)", "Chịu tác động"), ("被/叫/让 + Tác nhân", "Bên gây ra hành động"), ("Động từ + Kết cục", "Thường kèm kết quả rõ")]
        fam = "flow_bei"
    else:
        labels = [("Vị trí / Nơi chốn", "Trên bàn / Trong lớp"), ("Động từ (+ 着/了)", "Tồn tại / Xuất hiện"), ("Số lượng + Danh từ", "Đối tượng chưa xác định")]
        fam = "flow_existential"
    parts = []
    for i, (top, sub) in enumerate(labels):
        bx = 42 + i * 192
        bw = 170
        col = "#1B5E53" if i != 1 else "#B63A2E"
        bg = "#E6F2EF" if i != 1 else "#FDF2F0"
        parts.append(f'<rect x="{bx}" y="154" width="{bw}" height="148" rx="12" fill="{bg}" stroke="{col}" stroke-width="2"/>')
        parts.append(svg_text_box(bx + bw // 2, 206, top, bw - 16, font_size=12.0, max_lines=2, anchor="middle", fill=col, weight="700"))
        parts.append(svg_text_box(bx + bw // 2, 250, sub, bw - 16, font_size=10.5, max_lines=2, anchor="middle", fill="#475569", weight="400"))
        if i < 2:
            parts.append(f'<path d="M {bx + bw + 4} 228 L {bx + 184} 228" stroke="#1E293B" stroke-width="3"/>')
            parts.append(f'<polygon points="{bx + 190},228 {bx + 178},221 {bx + 178},235" fill="#1E293B"/>')
    return _wrap_svg(gid, hsk, fam, info, "\n  ".join(parts), info["quick_vi"])


def render_logic_gate_svg(gid: str, hsk: int, info: dict[str, Any]) -> str:
    hw = info["headword"]
    if any(k in hw for k in ("虽然", "尽管", "即使", "哪怕")):
        c1_title, gate_lbl, c2_title, fam = "Vế 1 (Nhượng bộ)", "但是 / 可是 / 却", "Vế 2 (Chuyển ngoặt)", "logic_concession"
    elif any(k in hw for k in ("只有", "才", "除非")):
        c1_title, gate_lbl, c2_title, fam = "Điều kiện duy nhất", "才", "Kết quả tương ứng", "logic_exclusive"
    elif any(k in hw for k in ("因为", "所以", "既然", "由于", "因此")):
        c1_title, gate_lbl, c2_title, fam = "Vế 1 (Nguyên nhân)", "所以 / 因此 / 就", "Vế 2 (Kết quả)", "logic_cause"
    elif any(k in hw for k in ("不但", "不仅", "既", "一边", "一…")):
        c1_title, gate_lbl, c2_title, fam = "Vế 1 (Cơ sở)", "而且 / 又 / 就", "Vế 2 (Tăng tiến / Kế tiếp)", "logic_parallel"
    else:
        c1_title, gate_lbl, c2_title, fam = "Vế 1 (Điều kiện)", "就 / 都", "Vế 2 (Hệ quả)", "logic_conditional"

    parts = [
        '<rect x="44" y="150" width="194" height="142" rx="12" fill="#E6F2EF" stroke="#1B5E53" stroke-width="2"/>',
        svg_text_box(141, 198, c1_title, 178, font_size=12.0, max_lines=1, anchor="middle", fill="#1B5E53", weight="700"),
        svg_text_box(141, 236, hw, 178, font_size=11.5, max_lines=2, anchor="middle", fill="#475569", weight="700"),
        '<polygon points="320,162 372,221 320,280 268,221" fill="#FEF3C7" stroke="#B45309" stroke-width="2"/>',
        svg_text_box(320, 224, gate_lbl, 86, font_size=11.0, max_lines=2, anchor="middle", fill="#92400E", weight="700"),
        '<line x1="240" y1="221" x2="266" y2="221" stroke="#1B5E53" stroke-width="3"/>',
        '<line x1="374" y1="221" x2="400" y2="221" stroke="#1B5E53" stroke-width="3"/>',
        '<rect x="402" y="150" width="194" height="142" rx="12" fill="#EFF6FF" stroke="#1D4ED8" stroke-width="2"/>',
        svg_text_box(499, 198, c2_title, 178, font_size=12.0, max_lines=2, anchor="middle", fill="#1D4ED8", weight="700"),
        svg_text_box(499, 240, info["formula_text"], 178, font_size=10.5, max_lines=3, anchor="middle", fill="#475569", weight="400"),
    ]
    return _wrap_svg(gid, hsk, fam, info, "\n  ".join(parts), info["quick_vi"])


def render_morphology_svg(gid: str, hsk: int, info: dict[str, Any]) -> str:
    hw = info["headword"]
    affixes = [t for t in re.findall(r"[\u4e00-\u9fff]{1,2}", hw)][:4] or ["超", "多", "反", "无"]
    parts = [
        '<rect x="44" y="156" width="180" height="142" rx="12" fill="#E6F2EF" stroke="#1B5E53" stroke-width="2"/>',
        '<text x="134" y="190" text-anchor="middle" font-family="Noto Sans, sans-serif" font-size="12" font-weight="700" fill="#1B5E53">Yếu tố tạo từ</text>',
        svg_text_box(134, 232, " / ".join(affixes), 162, font_size=13.5, max_lines=2, anchor="middle", fill="#1E293B", weight="700"),
        '<text x="242" y="234" text-anchor="middle" font-family="Noto Sans, sans-serif" font-size="22" font-weight="700" fill="#B45309">+</text>',
        '<rect x="260" y="156" width="144" height="142" rx="12" fill="#FEF3C7" stroke="#B45309" stroke-width="2"/>',
        '<text x="332" y="210" text-anchor="middle" font-family="Noto Sans, sans-serif" font-size="12.5" font-weight="700" fill="#92400E">Gốc từ</text>',
        '<text x="332" y="242" text-anchor="middle" font-family="Noto Sans, sans-serif" font-size="11" fill="#475569">Danh / Động / Tính từ</text>',
        '<path d="M 410 226 L 434 226" stroke="#1B5E53" stroke-width="3"/>',
        '<polygon points="444,226 432,220 432,232" fill="#1B5E53"/>',
        '<rect x="448" y="156" width="148" height="142" rx="12" fill="#EFF6FF" stroke="#1D4ED8" stroke-width="2"/>',
        '<text x="522" y="196" text-anchor="middle" font-family="Noto Sans, sans-serif" font-size="12.5" font-weight="700" fill="#1D4ED8">Từ phái sinh mới</text>',
        svg_text_box(522, 240, info["examples"][0]["zh"] if info["examples"] else hw, 134, font_size=11.0, max_lines=3, anchor="middle", fill="#1E293B", weight="700"),
    ]
    return _wrap_svg(gid, hsk, "morphology_affix", info, "\n  ".join(parts), info["quick_vi"])


def render_blueprint_svg(gid: str, hsk: int, info: dict[str, Any], sub_family: str) -> str:
    slots = [p["text"] for p in info["parts"]] or ["Chủ ngữ", info["headword"], "Vị ngữ"]
    n = min(5, max(2, len(slots)))
    total_w = 556
    gap = 12
    box_w = (total_w - gap * (n - 1)) // n
    parts = []
    for i in range(n):
        bx = 42 + i * (box_w + gap)
        lbl = slots[i]
        col = "#1B5E53" if i % 2 == 0 else "#B45309"
        bg = "#E6F2EF" if i % 2 == 0 else "#FEF3C7"
        parts.append(f'<rect x="{bx}" y="154" width="{box_w}" height="148" rx="10" fill="{bg}" stroke="{col}" stroke-width="2"/>')
        parts.append(svg_text_box(bx + box_w // 2, 214, lbl, box_w - 14, font_size=12.0, max_lines=3, anchor="middle", fill=col, weight="700"))
        parts.append(f'<text x="{bx + box_w // 2}" y="276" text-anchor="middle" font-family="Noto Sans, sans-serif" font-size="10.5" fill="#475569">Vị trí {i + 1}</text>')
    return _wrap_svg(gid, hsk, sub_family, info, "\n  ".join(parts), info["quick_vi"])


def choose_conceptual_svg(cat_entry: dict[str, Any], hb: dict[str, Any] | None) -> tuple[str, str]:
    gid = cat_entry["id"]
    hsk = int(cat_entry["hskLevel"])
    title = cat_entry["title"]
    fg = cat_entry["functionalGroup"]
    info = extract_hb_data(cat_entry, hb)
    hw = info["headword"] + " " + cat_entry.get("pattern", "")

    if gid in ("gh-1-er-liang", "gh-2-particle-di-de", "gram-2-particles-de", "gram-1-negation-bu-mei") or ("二" in hw and "两" in hw) or ("的" in hw and "地" in hw):
        return "contrast_columns", render_contrast_columns_svg(gid, hsk, info)
    if gid in ("gh-1-zhengzai-zheng-zai", "gh-1-particle-le", "gram-2-aspects-le-zhe-guo", "gh-2-particle-zhe", "gh-2-particle-guo"):
        return "aspect_triad", render_action_triad_svg(gid, hsk, info)
    if gid == "gh-1-hai" or (fg == "time_frequency" and any(k in hw for k in ("还", "又", "再")) and "还是" not in hw):
        return "repetition_continuation", render_repetition_svg(gid, hsk, info)
    if fg == "time_frequency":
        kind = "continuous" if any(k in hw for k in ["一直", "总是", "经常", "常常", "从来", "始终"]) else "point"
        return ("timeline_continuous" if kind == "continuous" else "timeline_point"), render_timeline_svg(gid, hsk, info, kind)
    if gid == "gram-3-complements-suite" or (fg == "complements" and "补语" in title and "结果" not in title and "趋向" not in title and "可能" not in title):
        return "complement_matrix", render_complement_matrix_svg(gid, hsk, info)
    if "趋向" in title or (fg == "complements" and ("来" in hw or "去" in hw)):
        return "directional_viewpoint", render_directional_svg(gid, hsk, info, any(k in hw for k in ("上", "下", "进", "出")))
    if fg == "complements":
        return "complement_result_potential", render_complement_svg(gid, hsk, info, "可能" in title or "得/不" in hw or "不" in info["formula_text"])
    if fg == "degree":
        if "越来越" in hw or "越" in hw:
            return "scale_progressive", render_scale_svg(gid, hsk, info, True)
        return "degree_ladder", render_degree_ladder_svg(gid, hsk, info)
    if fg == "comparison":
        return ("scale_progressive" if ("越来越" in hw or "越" in hw) else "scale_comparison"), render_scale_svg(gid, hsk, info, "越来越" in hw or "越" in hw)
    if "把" in hw:
        return "flow_ba", render_flow_svg(gid, hsk, info, "ba")
    if "被" in hw or "让" in hw or "叫" in hw:
        return "flow_bei", render_flow_svg(gid, hsk, info, "bei")
    if "存现" in title or (fg == "special_sentences" and "有" in hw):
        return "flow_existential", render_flow_svg(gid, hsk, info, "existential")
    if fg == "clause_relations":
        svg = render_logic_gate_svg(gid, hsk, info)
        m = re.search(r'data-family="([^"]+)"', svg)
        return (m.group(1) if m else "logic_conditional"), svg
    if gid == "syl-g-6-403" or any(k in title for k in ("词缀", "cấu tạo từ")):
        return "morphology_affix", render_morphology_svg(gid, hsk, info)

    sub_family = f"blueprint_{fg}"
    return sub_family, render_blueprint_svg(gid, hsk, info, sub_family)


def build_prompts_for_diagram(cat: dict[str, Any], info: dict[str, Any], family: str) -> tuple[str, str]:
    hw = info["headword"]
    if family == "morphology_affix":
        vis_p = f"Quan sát cấu tạo ghép thành phần từ {hw} và tạo 1 câu có chứa từ ghép mới."
        var_p = "Thay đổi gốc từ đứng sau yếu tố tạo từ để mở rộng vốn từ vựng học thuật của bạn."
    elif family == "contrast_columns":
        vis_p = f"Đối chiếu điểm khác biệt giữa {hw} trong sơ đồ và tự đặt 1 câu minh họa."
        var_p = "Thử thay đổi đối tượng hoặc ngữ cảnh sử dụng để phân biệt rõ sắc thái hai hình thức."
    else:
        vis_p = f"Quan sát sơ đồ {hw} và tự đặt 1 câu tiếng Trung đúng ngữ cảnh."
        var_p = "Thay đổi chủ thể, thời gian hoặc hành động cụ thể trong khung câu để nhớ lâu hơn."
    return vis_p, var_p


def main() -> None:
    SVG_DIR.mkdir(parents=True, exist_ok=True)
    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    cat_by_id = {e["id"]: e for e in catalog["entries"]}
    diag_list: list[dict[str, Any]] = json.loads(DIAG_JSON_PATH.read_text(encoding="utf-8"))
    diag_by_gid = {d["grammarId"]: d for d in diag_list}

    handbooks_by_id: dict[str, dict[str, Any]] = {}
    for lv in range(1, 7):
        hp = GRAM_DIR / f"handbook-hsk{lv}.json"
        if hp.exists():
            for hb in json.loads(hp.read_text(encoding="utf-8")):
                handbooks_by_id[hb["id"]] = hb

    # Expand coverage to ALL standalone gh-* grammar points across HSK 1-6
    for e in catalog["entries"]:
        gid = e["id"]
        if gid.startswith("gh-") and gid not in diag_by_gid:
            hb = handbooks_by_id.get(gid)
            info = extract_hb_data(e, hb)
            ex0 = info["examples"][0] if info["examples"] else None
            cjk_toks = [t for t in re.findall(r"[\u4e00-\u9fff]{1,4}", info["headword"])][:3]
            if not cjk_toks:
                cjk_toks = [t for t in re.findall(r"[\u4e00-\u9fff]{1,4}", e["title"])][:3]
            diag_list.append({
                "id": f"vg-{gid}",
                "grammarId": gid,
                "hskLevel": e["hskLevel"],
                "topicTag": e["functionalGroup"],
                "titleVi": info["title"],
                "assetId": f"vis-grammar-{gid}",
                "assetPath": f"/assets/grammar/gr_{gid}.svg",
                "explanationVi": info["quick_vi"],
                "visualPromptVi": f"Quan sát sơ đồ {info['headword']} và tự đặt 1 câu tiếng Trung đúng ngữ cảnh.",
                "variationPromptVi": "Thay đổi chủ thể, thời gian hoặc hành động cụ thể trong khung câu để nhớ lâu hơn.",
                "targetWords": cjk_toks,
                "sampleAnswerZh": ex0["zh"] if ex0 else info["headword"],
                "samplePinyin": ex0["pinyin"] if ex0 else info["pinyin"],
                "sampleAnswerVi": ex0["vi"] if ex0 else info["quick_vi"],
                "provenance": {
                    "sourceId": "hanpath-visual-grammar-ga10",
                    "sourceVersion": "2026-12",
                    "verificationStatus": "automated_checked",
                },
            })

    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    assets_by_id = {a["id"]: a for a in manifest["assets"]}

    updated_count = 0
    families_used: set[str] = set()
    for d in diag_list:
        gid = d["grammarId"]
        cat = cat_by_id.get(gid)
        if not cat:
            continue
        hb = handbooks_by_id.get(gid)
        info = extract_hb_data(cat, hb)
        family, svg_str = choose_conceptual_svg(cat, hb)
        families_used.add(family)

        d["topicTag"] = cat["functionalGroup"]
        vis_p, var_p = build_prompts_for_diagram(cat, info, family)
        if isinstance(d.get("variationPromptVi"), str) and "của em" in d["variationPromptVi"]:
            d["variationPromptVi"] = d["variationPromptVi"].replace("của em", "của bạn")
        elif gid == "syl-g-6-403" or d.get("visualPromptVi", "").startswith("Sơ đồ"):
            d["visualPromptVi"] = vis_p
            d["variationPromptVi"] = var_p

        cjk_toks = [t for t in re.findall(r"[\u4e00-\u9fff]{1,4}", info["headword"])][:3]
        if cjk_toks:
            d["targetWords"] = cjk_toks
        if info["examples"]:
            ex0 = info["examples"][0]
            d["sampleAnswerZh"] = ex0["zh"]
            d["samplePinyin"] = ex0["pinyin"]
            d["sampleAnswerVi"] = ex0["vi"]
            d["explanationVi"] = info["quick_vi"]

        out_svg = ROOT / "public" / d["assetPath"].lstrip("/")
        out_svg.write_text(svg_str, encoding="utf-8")
        raw_bytes = out_svg.read_bytes()
        sha = hashlib.sha256(raw_bytes).hexdigest()

        asset_entry = {
            "id": d["assetId"],
            "path": d["assetPath"],
            "category": "grammar",
            "subCategory": cat["functionalGroup"],
            "hskLevel": int(cat["hskLevel"]),
            "mediaType": "image/svg+xml",
            "source": "HanPath Conceptual Grammar Diagrams",
            "sourceUrl": "",
            "author": "HanPath Curriculum Team",
            "license": "CC BY 4.0",
            "attribution": "HanPath Conceptual Grammar Diagram (CC BY 4.0)",
            "altVi": f"Sơ đồ ngữ pháp: {cat['title']}",
            "learningObjectiveVi": f"Hiểu trực quan cấu trúc và điều kiện sử dụng của {info['headword']}",
            "relatedIds": [gid],
            "width": 640,
            "height": 460,
            "bytes": len(raw_bytes),
            "sha256": sha,
            "verificationStatus": "automated_checked",
        }
        assets_by_id[d["assetId"]] = asset_entry
        updated_count += 1

    DIAG_JSON_PATH.write_text(json.dumps(diag_list, ensure_ascii=False, indent=2), encoding="utf-8")

    all_assets = list(assets_by_id.values())
    counts_by_cat: dict[str, int] = {}
    counts_by_src: dict[str, int] = {}
    total_bytes = 0
    for a in all_assets:
        counts_by_cat[a["category"]] = counts_by_cat.get(a["category"], 0) + 1
        counts_by_src[a["source"]] = counts_by_src.get(a["source"], 0) + 1
        total_bytes += a["bytes"]

    manifest["generatedAt"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    manifest["totalIndependentAssets"] = len(all_assets)
    manifest["totalBytes"] = total_bytes
    manifest["countsByCategory"] = counts_by_cat
    manifest["countsBySource"] = counts_by_src
    manifest["assets"] = all_assets

    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    PUBLIC_MANIFEST_PATH.write_text(json.dumps(all_assets, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[GA10-SVG] Regenerated {updated_count} unique conceptual grammar SVGs across {len(families_used)} families; manifest synced ({len(all_assets)} assets).")


if __name__ == "__main__":
    main()
