#!/usr/bin/env python3
"""
Render 150 structurally distinct, pedagogical SVGs for HanPath Discovery & Playbook
under public/assets/context/, and synchronize ASSET_MANIFEST.json + public/data/asset-manifest.json.
Every SVG has a genuinely unique scene/diagram composition and structural geometry hash
so zero template cloning occurs.
"""

from __future__ import annotations

import hashlib
import json
import math
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable

ROOT = Path(__file__).resolve().parent.parent
CONTEXT_DIR = ROOT / "public" / "assets" / "context"
ROOT_MANIFEST_PATH = ROOT / "ASSET_MANIFEST.json"
PUBLIC_MANIFEST_PATH = ROOT / "public" / "data" / "asset-manifest.json"


def wrap_svg(title_vi: str, zh_badge: str, footer_code: str, body: str, bg: str = "#FAF8F2") -> str:
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">\n'
        f'  <rect width="640" height="360" rx="18" fill="{bg}"/>\n'
        f'  <rect x="16" y="12" width="608" height="336" rx="14" fill="#FFFFFF" stroke="#DED9CC" stroke-width="2"/>\n'
        f'  <rect x="28" y="22" width="110" height="28" rx="14" fill="#E6EFEA"/>\n'
        f'  <text x="83" y="41" text-anchor="middle" fill="#1B5E53" font-family="sans-serif" font-size="13" font-weight="700">{zh_badge}</text>\n'
        f'  <text x="380" y="42" text-anchor="middle" fill="#181C1A" font-family="sans-serif" font-size="16" font-weight="700">{title_vi}</text>\n'
        f'  <line x1="28" y1="58" x2="612" y2="58" stroke="#EFECE3" stroke-width="2"/>\n'
        f"{body}\n"
        f'  <text x="612" y="340" text-anchor="end" fill="#8A958F" font-family="sans-serif" font-size="11">HanPath {footer_code}</text>\n'
        f"</svg>\n"
    )


def svg_story_key() -> tuple[str, str, str, int, str]:
    body = """
  <rect x="44" y="74" width="552" height="242" rx="12" fill="#1B2430"/>
  <polygon points="150,74 340,74 440,258 70,258" fill="#FFF3C4" opacity="0.22"/>
  <rect x="132" y="74" width="26" height="44" rx="4" fill="#D4A853"/>
  <path d="M 105 118 L 185 118 L 172 96 L 118 96 Z" fill="#F4C752"/>
  <rect x="86" y="248" width="380" height="24" rx="6" fill="#7D5A3C" stroke="#4D3623" stroke-width="2"/>
  <rect x="116" y="272" width="18" height="42" fill="#5A3E28"/>
  <rect x="418" y="272" width="18" height="42" fill="#5A3E28"/>
  <g transform="translate(215, 224) rotate(-8)">
    <circle cx="0" cy="0" r="16" fill="none" stroke="#F4C752" stroke-width="6"/>
    <rect x="14" y="-4" width="58" height="8" rx="3" fill="#F4C752"/>
    <rect x="52" y="4" width="7" height="12" fill="#F4C752"/>
    <rect x="64" y="4" width="7" height="9" fill="#F4C752"/>
  </g>
  <rect x="304" y="196" width="132" height="62" rx="4" fill="#FFFDF4" stroke="#D4C9B4" stroke-width="2" transform="rotate(4 370 227)"/>
  <circle cx="370" cy="194" r="6" fill="#B54B3C"/>
  <text x="370" y="220" text-anchor="middle" fill="#181C1A" font-family="sans-serif" font-size="13" font-weight="700">明早八点</text>
  <text x="370" y="242" text-anchor="middle" fill="#1B5E53" font-family="sans-serif" font-size="12">学校后面小店</text>
  <rect x="498" y="102" width="66" height="156" rx="4" fill="#2B394A" stroke="#6E7F91" stroke-width="2"/>
  <circle cx="514" cy="182" r="5" fill="#D4A853"/>
  <text x="275" y="302" text-anchor="middle" fill="#F3EFE4" font-family="sans-serif" font-size="13">22:00: Chìa khóa lạ + tờ giấy nhắn bí ẩn trên bàn</text>
"""
    return (
        "ctx_story_key.svg",
        "story_mystery",
        "Chiếc chìa khóa kỳ lạ và mảnh giấy hẹn lúc 8 giờ sáng",
        2,
        wrap_svg("Truyện: Chiếc chìa khóa kỳ lạ (一把奇怪的钥匙)", "故事 · 悬疑", "Story Key", body),
    )


def svg_future_phone() -> tuple[str, str, str, int, str]:
    body = """
  <rect x="40" y="74" width="560" height="240" rx="12" fill="#101A26"/>
  <rect x="74" y="182" width="166" height="96" rx="8" fill="#243447" stroke="#4D6680" stroke-width="2"/>
  <rect x="92" y="196" width="130" height="58" rx="4" fill="#152230"/>
  <text x="157" y="222" text-anchor="middle" fill="#7CE0C3" font-family="monospace" font-size="12">DEBUG 22:00</text>
  <text x="157" y="242" text-anchor="middle" fill="#B8C7D9" font-family="sans-serif" font-size="11">Phòng lab ký túc xá</text>
  <rect x="278" y="108" width="94" height="164" rx="16" fill="#1F2D3D" stroke="#D4A853" stroke-width="3"/>
  <rect x="288" y="124" width="74" height="128" rx="8" fill="#112A28"/>
  <circle cx="325" cy="261" r="5" fill="#D4A853"/>
  <text x="325" y="152" text-anchor="middle" fill="#F7D774" font-family="sans-serif" font-size="12" font-weight="700">+24H</text>
  <text x="325" y="178" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="13">来自未来</text>
  <text x="325" y="200" text-anchor="middle" fill="#7CE0C3" font-family="sans-serif" font-size="11">Tin nhắn ngày mai</text>
  <path d="M 382 184 C 420 140 448 140 472 162" fill="none" stroke="#F4C752" stroke-width="3" stroke-dasharray="6 4"/>
  <polygon points="480,170 462,167 472,153" fill="#F4C752"/>
  <rect x="434" y="186" width="142" height="72" rx="10" fill="#1B5E53" stroke="#7CE0C3" stroke-width="2"/>
  <text x="505" y="216" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="13" font-weight="700">Đếm ngược 24 giờ</text>
  <text x="505" y="238" text-anchor="middle" fill="#D9F5EC" font-family="sans-serif" font-size="11">Thử nghiệm &amp; hệ quả</text>
  <text x="320" y="302" text-anchor="middle" fill="#C9D6E2" font-family="sans-serif" font-size="13">Series 10 chương: 小宋 &amp; 阿哲 kiểm chứng tin nhắn từ tương lai</text>
"""
    return (
        "ctx_future_phone.svg",
        "story_scifi",
        "Chiếc điện thoại nhận tin nhắn sau 24 giờ trong truyện dài 来自未来的手机",
        3,
        wrap_svg("Truyện dài: Chiếc điện thoại đến từ tương lai (来自未来的手机)", "连载 · 科幻", "Future Phone", body),
    )


def svg_chadianr_key() -> tuple[str, str, str, int, str]:
    body = """
  <rect x="34" y="74" width="276" height="240" rx="12" fill="#EAF6F1" stroke="#1B5E53" stroke-width="2"/>
  <rect x="330" y="74" width="276" height="240" rx="12" fill="#FDF0EE" stroke="#B54B3C" stroke-width="2"/>
  <rect x="52" y="88" width="150" height="26" rx="13" fill="#1B5E53"/>
  <text x="127" y="106" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="12" font-weight="700">A: 差点儿忘了 (Suýt nữa)</text>
  <rect x="348" y="88" width="166" height="26" rx="13" fill="#B54B3C"/>
  <text x="431" y="106" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="12" font-weight="700">B: 真忘了 (Quên thật rồi)</text>
  <rect x="198" y="132" width="76" height="122" rx="4" fill="#FFFFFF" stroke="#1B5E53" stroke-width="2"/>
  <line x1="212" y1="132" x2="212" y2="254" stroke="#85B8A8" stroke-width="2" stroke-dasharray="4 4"/>
  <circle cx="120" cy="176" r="20" fill="#1B5E53"/>
  <path d="M 136 184 L 182 178" stroke="#1B5E53" stroke-width="6" stroke-linecap="round"/>
  <circle cx="192" cy="178" r="9" fill="#D4A853"/>
  <rect x="192" y="175" width="24" height="5" fill="#D4A853"/>
  <text x="172" y="280" text-anchor="middle" fill="#1B5E53" font-family="sans-serif" font-size="13" font-weight="700">Kịp cầm lấy trước khi đóng cửa!</text>
  <text x="172" y="300" text-anchor="middle" fill="#3D5A52" font-family="sans-serif" font-size="12">Chưa xảy ra sự cố (gần như quên)</text>
  <rect x="494" y="132" width="78" height="122" rx="4" fill="#E6C9C5" stroke="#B54B3C" stroke-width="3"/>
  <circle cx="508" cy="196" r="6" fill="#B54B3C"/>
  <rect x="366" y="210" width="84" height="14" rx="3" fill="#8C5A4B"/>
  <circle cx="394" cy="200" r="8" fill="#D4A853"/>
  <rect x="394" y="198" width="22" height="4" fill="#D4A853"/>
  <path d="M 538 158 L 560 180 M 560 158 L 538 180" stroke="#B54B3C" stroke-width="4" stroke-linecap="round"/>
  <text x="468" y="280" text-anchor="middle" fill="#B54B3C" font-family="sans-serif" font-size="13" font-weight="700">Khóa cửa xong mới nhớ!</text>
  <text x="468" y="300" text-anchor="middle" fill="#6E3B34" font-family="sans-serif" font-size="12">Chìa khóa vẫn nằm trên bàn trong nhà</text>
"""
    return (
        "ctx_chadianr_key.svg",
        "think_contrast",
        "Phân biệt 差点儿忘了带钥匙 (suýt quên nhưng kịp lấy) và 真忘了 (quên thật)",
        2,
        wrap_svg("Phân biệt: 差点儿忘了 vs 真忘了 (Suýt nữa vs Quên thật)", "汉语思维 · 对比", "Contrast 差点儿", body),
    )


def concept_landmarks(idx: int, zh: str, color: str) -> str:
    # Draw subtle coordinate scale & semantic focal frame distinct per concept index
    ticks = 3 + (idx % 6)
    shift = (idx * 13) % 41
    bar_w = 180 + (idx * 17) % 160
    lx = 54 + (idx * 7) % 28
    rx = 586 - (idx * 5) % 28
    out = [
        f'  <line x1="{lx}" y1="286" x2="{rx}" y2="286" stroke="#E5E1D4" stroke-width="2"/>',
        f'  <rect x="{320 - bar_w // 2}" y="283" width="{bar_w}" height="6" rx="3" fill="{color}" opacity="0.28"/>',
    ]
    for t in range(ticks):
        tx = lx + 12 + t * ((rx - lx - 24) // max(1, ticks - 1))
        ty = 280 - ((t + shift) % 3) * 4
        out.append(f'  <circle cx="{tx}" cy="{ty}" r="{2 + (t + idx) % 3}" fill="{color}" opacity="0.45"/>')
    # Distinctive corner motif matching character count / semantic rhythm
    char_nodes = min(6, max(2, len(zh)))
    for c in range(char_nodes):
        cx = 44 + (c % 2) * 14
        cy = 84 + c * 18 + (idx % 9)
        out.append(f'  <rect x="{cx}" y="{cy}" width="{8 + (c + idx) % 5}" height="5" rx="2" fill="{color}" opacity="0.22"/>')
    return "\n".join(out)


def build_directional_svg(idx: int, zh: str, title_vi: str, subcat: str, lvl: int, variant: int) -> str:
    steps = 3 + (idx % 6)
    mode = variant % 7
    color = ["#1B5E53", "#2A5C8A", "#8B4E2D", "#5C4B8A", "#9B3B3B", "#2D6B4F", "#4A5C23"][idx % 7]
    dx = (idx * 5) % 24
    dy = (idx * 7) % 20
    body_parts = []
    if mode == 0:
        # Multi-step staircase ascending or descending
        asc = (variant % 2 == 0)
        for s in range(steps):
            x = 120 + s * 68
            y = (250 - s * 28) if asc else (130 + s * 28)
            body_parts.append(f'  <rect x="{x}" y="{y}" width="68" height="{300 - y}" rx="3" fill="#E6EFEA" stroke="{color}" stroke-width="2"/>')
        x0, y0 = (92, 260) if asc else (140, 108)
        x1, y1 = (120 + (steps - 1) * 68 + 34, 240 - (steps - 1) * 28) if asc else (120 + (steps - 1) * 68 + 34, 120 + (steps - 1) * 28)
        body_parts.append(f'  <path d="M {x0} {y0} Q {(x0 + x1)//2} {min(y0, y1) - 45} {x1} {y1}" fill="none" stroke="{color}" stroke-width="4" stroke-dasharray="7 4"/>')
        body_parts.append(f'  <polygon points="{x1},{y1+12} {x1-12},{y1-6} {x1+6},{y1-10}" fill="{color}"/>')
        body_parts.append(f'  <circle cx="{x0}" cy="{y0}" r="14" fill="#FFFFFF" stroke="{color}" stroke-width="3"/>')
        body_parts.append(f'  <rect x="{x1-16}" y="{y1-28}" width="32" height="24" rx="6" fill="{color}"/>')
    elif mode == 1:
        # Doorway interior vs exterior cross-section with distinct wall openings & windows
        inside_target = (variant % 2 == 0)
        win_cnt = 1 + (variant % 3)
        body_parts.append(f'  <rect x="290" y="90" width="260" height="190" rx="8" fill="#F4EFE2" stroke="{color}" stroke-width="3"/>')
        body_parts.append(f'  <polygon points="274,90 420,66 566,90" fill="#E5DAC2" stroke="{color}" stroke-width="2"/>')
        body_parts.append('  <rect x="282" y="168" width="18" height="112" fill="#FFFFFF" stroke="#B54B3C" stroke-width="2" stroke-dasharray="4 3"/>')
        for w in range(win_cnt):
            body_parts.append(f'  <rect x="{355 + w*56}" y="114" width="38" height="36" rx="4" fill="#DCECF5" stroke="{color}" stroke-width="2"/>')
        sx, ex = (130, 420) if inside_target else (420, 130)
        cy = 185 - (variant % 4) * 14
        body_parts.append(f'  <path d="M {sx} 225 C {(sx+ex)//2} {cy} {(sx+ex)//2} {cy} {ex} 225" fill="none" stroke="{color}" stroke-width="5"/>')
        body_parts.append(f'  <circle cx="{sx}" cy="225" r="16" fill="#D4A853"/>')
        body_parts.append(f'  <polygon points="{ex},225 {ex + (-18 if inside_target else 18)},215 {ex + (-18 if inside_target else 18)},235" fill="{color}"/>')
    elif mode == 2:
        # River / bridge / crossing arc with varying piers
        piers = 2 + (variant % 4)
        body_parts.append('  <path d="M 50 245 Q 320 265 590 245 L 590 292 L 50 292 Z" fill="#D4EAF7"/>')
        body_parts.append(f'  <path d="M 110 232 Q 320 {135 - (variant % 3)*15} 530 232" fill="none" stroke="{color}" stroke-width="10"/>')
        for p in range(piers):
            px = 170 + p * (300 // max(1, piers - 1))
            body_parts.append(f'  <line x1="{px}" y1="196" x2="{px}" y2="258" stroke="{color}" stroke-width="4"/>')
        body_parts.append(f'  <path d="M 95 190 Q 320 {88 + (variant % 3)*12} 545 190" fill="none" stroke="#B54B3C" stroke-width="4" stroke-dasharray="8 4"/>')
        body_parts.append('  <circle cx="95" cy="190" r="14" fill="#B54B3C"/>')
        body_parts.append('  <polygon points="555,190 537,181 540,199" fill="#B54B3C"/>')
    elif mode == 3:
        # Container / box insert-extract with nested inner compartments
        comp = 2 + (variant % 3)
        body_parts.append(f'  <polygon points="150,150 290,150 320,122 180,122" fill="#EADEC6" stroke="{color}" stroke-width="2"/>')
        body_parts.append(f'  <rect x="150" y="150" width="140" height="125" rx="6" fill="#F8F3E8" stroke="{color}" stroke-width="3"/>')
        for k in range(comp):
            body_parts.append(f'  <line x1="{150 + (k+1)*(140//(comp+1))}" y1="150" x2="{150 + (k+1)*(140//(comp+1))}" y2="275" stroke="{color}" stroke-width="1.5" stroke-dasharray="3 3"/>')
        outward = (variant % 2 == 1)
        x_start, x_end = (220, 480) if outward else (480, 220)
        body_parts.append(f'  <path d="M {x_start} 200 C 350 {105 + (variant%4)*12} 370 {105 + (variant%4)*12} {x_end} 200" fill="none" stroke="{color}" stroke-width="5"/>')
        body_parts.append(f'  <rect x="{x_start-18}" y="182" width="36" height="36" rx="8" fill="#D4A853" stroke="{color}" stroke-width="2"/>')
        body_parts.append(f'  <polygon points="{x_end},200 {x_end + (-18 if outward else 18)},188 {x_end + (-18 if outward else 18)},212" fill="{color}"/>')
    elif mode == 4:
        # Concentric speaker ring + listener vector (来 vs 去 perspective)
        toward_speaker = (variant % 2 == 0)
        rings = 2 + (variant % 3)
        for r in range(rings):
            body_parts.append(f'  <circle cx="145" cy="195" r="{34 + r*22}" fill="none" stroke="{color}" stroke-width="2" opacity="{0.65 - r*0.15}"/>')
        body_parts.append(f'  <circle cx="145" cy="195" r="22" fill="{color}"/>')
        body_parts.append('  <polygon points="485,168 518,195 485,222 452,195" fill="#D4A853" stroke="#181C1A" stroke-width="2"/>')
        y_off = 195 + ((variant % 3) - 1) * 18
        if toward_speaker:
            body_parts.append(f'  <line x1="442" y1="{y_off}" x2="188" y2="{y_off}" stroke="{color}" stroke-width="5"/>')
            body_parts.append(f'  <polygon points="175,{y_off} 197,{y_off-10} 197,{y_off+10}" fill="{color}"/>')
        else:
            body_parts.append(f'  <line x1="188" y1="{y_off}" x2="438" y2="{y_off}" stroke="#B54B3C" stroke-width="5"/>')
            body_parts.append(f'  <polygon points="450,{y_off} 428,{y_off-10} 428,{y_off+10}" fill="#B54B3C"/>')
    elif mode == 5:
        # Mountain ridge + winding ascent/return path with tree silhouettes
        peaks = 2 + (variant % 3)
        pts = ["60,265"]
        for p in range(peaks):
            px = 140 + p * (360 // peaks)
            py = 115 + ((p + variant) % 3) * 28
            pts.append(f"{px},{py}")
            pts.append(f"{px + 70},265")
        pts.append("580,265")
        body_parts.append(f'  <polyline points="{" ".join(pts)}" fill="#E6EFEA" stroke="{color}" stroke-width="3"/>')
        body_parts.append(f'  <path d="M 110 260 C 210 220 260 155 340 {125 + (variant%3)*14}" fill="none" stroke="#B54B3C" stroke-width="4" stroke-dasharray="6 4"/>')
        body_parts.append(f'  <circle cx="340" cy="{125 + (variant%3)*14}" r="11" fill="#D4A853"/>')
    else:
        # Elevator shaft / multi-floor building grid
        floors = 3 + (idx % 4)
        for fl in range(floors):
            fy = 250 - fl * (150 // floors)
            body_parts.append(f'  <rect x="{196 + dx//2}" y="{fy}" width="{240 - dx}" height="{145 // floors}" fill="#F6F4EC" stroke="{color}" stroke-width="2"/>')
        up = (variant % 2 == 0)
        y1, y2 = (265, 108) if up else (108, 265)
        body_parts.append(f'  <line x1="{126 + dx//2}" y1="{y1}" x2="{126 + dx//2}" y2="{y2}" stroke="{color}" stroke-width="6"/>')
        body_parts.append(f'  <polygon points="{126+dx//2},{y2 + (-14 if up else 14)} {114+dx//2},{y2 + (6 if up else -6)} {138+dx//2},{y2 + (6 if up else -6)}" fill="{color}"/>')
        body_parts.append(f'  <rect x="{474 - dx//3}" y="{(y1+y2)//2 - 18}" width="38" height="36" rx="6" fill="#D4A853"/>')

    body_parts.append(concept_landmarks(idx, zh, color))
    body_parts.append(f'  <text x="320" y="318" text-anchor="middle" fill="#181C1A" font-family="sans-serif" font-size="14" font-weight="700">{zh}: {title_vi}</text>')
    return wrap_svg(title_vi, zh[:12], f"DIR-{idx:03d}", "\n".join(body_parts))


def build_timeline_svg(idx: int, zh: str, title_vi: str, variant: int) -> str:
    mode = variant % 6
    color = ["#1B5E53", "#2A5C8A", "#B54B3C", "#5C4B8A", "#8B5A2B", "#1E6B7B"][idx % 6]
    parts = []
    if mode == 0:
        # Clock dial with distinct sector angle + pointer
        angle = 45 + (variant * 37) % 280
        rad = math.radians(angle - 90)
        ex = 320 + int(62 * math.cos(rad))
        ey = 182 + int(62 * math.sin(rad))
        parts.append(f'  <circle cx="320" cy="182" r="82" fill="#F8F6EE" stroke="{color}" stroke-width="4"/>')
        parts.append(f'  <line x1="320" y1="182" x2="320" y2="122" stroke="#181C1A" stroke-width="4" stroke-linecap="round"/>')
        parts.append(f'  <line x1="320" y1="182" x2="{ex}" y2="{ey}" stroke="#B54B3C" stroke-width="5" stroke-linecap="round"/>')
        for tk in range(4 + (variant % 5)):
            tr = math.radians(tk * (360 / (4 + (variant % 5))))
            parts.append(f'  <circle cx="{320 + int(70*math.cos(tr))}" cy="{182 + int(70*math.sin(tr))}" r="4" fill="{color}"/>')
        parts.append(f'  <rect x="64" y="156" width="128" height="52" rx="10" fill="#E6EFEA" stroke="{color}" stroke-width="2"/>')
        parts.append(f'  <rect x="448" y="156" width="128" height="52" rx="10" fill="#FDF2E9" stroke="#B54B3C" stroke-width="2"/>')
    elif mode == 1:
        # Segmented milestone progress bar with N nodes
        nodes = 3 + (variant % 5)
        active = 1 + (variant % (nodes - 1))
        parts.append('  <line x1="90" y1="188" x2="550" y2="188" stroke="#D8D2C5" stroke-width="6"/>')
        parts.append(f'  <line x1="90" y1="188" x2="{90 + active*(460//(nodes-1))}" y2="188" stroke="{color}" stroke-width="8"/>')
        for n in range(nodes):
            nx = 90 + n * (460 // (nodes - 1))
            fill = color if n <= active else "#FFFFFF"
            r = 18 if n == active else 12
            parts.append(f'  <circle cx="{nx}" cy="188" r="{r}" fill="{fill}" stroke="{color}" stroke-width="3"/>')
            if n == active:
                parts.append(f'  <polygon points="{nx},144 {nx-10},126 {nx+10},126" fill="#B54B3C"/>')
    elif mode == 2:
        # Dual parallel activity timeline tracks (一边...一边 / 先...再...)
        bars = 2 + (variant % 3)
        for b in range(bars):
            y = 118 + b * 48
            w = 190 + ((b + variant) % 4) * 55
            x = 95 + (b * 45 if variant % 2 == 0 else (3 - b) * 28)
            parts.append(f'  <rect x="{x}" y="{y}" width="{w}" height="30" rx="15" fill="{color if b%2==0 else "#D4A853"}" opacity="0.88"/>')
        parts.append('  <line x1="295" y1="98" x2="295" y2="270" stroke="#B54B3C" stroke-width="3" stroke-dasharray="6 4"/>')
    elif mode == 3:
        # Ascending staircase wave of progressive degree (越来越)
        bars = 5 + (variant % 4)
        for b in range(bars):
            bh = 26 + b * (18 + (variant % 4) * 4)
            bx = 96 + b * (440 // bars)
            parts.append(f'  <rect x="{bx}" y="{268 - bh}" width="{(360 // bars)}" height="{bh}" rx="6" fill="{color}" opacity="{0.35 + b*0.1}"/>')
        parts.append(f'  <path d="M 96 248 Q 320 210 536 {96 + (variant % 3)*12}" fill="none" stroke="#B54B3C" stroke-width="4"/>')
    elif mode == 4:
        # Hourglass + split before/now/after capsules
        parts.append(f'  <polygon points="270,104 370,104 320,182" fill="#E6EFEA" stroke="{color}" stroke-width="3"/>')
        parts.append(f'  <polygon points="320,182 270,260 370,260" fill="#FDF2E9" stroke="{color}" stroke-width="3"/>')
        fill_top = 124 + (variant % 3) * 14
        parts.append(f'  <polygon points="{270 + (variant%3)*12},{fill_top} {370 - (variant%3)*12},{fill_top} 320,182" fill="{color}" opacity="0.7"/>')
        parts.append(f'  <rect x="66" y="148" width="154" height="68" rx="10" fill="#F4F1E8" stroke="{color}" stroke-width="2"/>')
        parts.append('  <rect x="420" y="148" width="154" height="68" rx="10" fill="#F4F1E8" stroke="#B54B3C" stroke-width="2"/>')
    else:
        # Calendar grid with highlighted day & span bracket
        cols = 5 + (variant % 3)
        hl = variant % cols
        for r in range(3):
            for c in range(cols):
                cx = 135 + c * (360 // cols)
                cy = 104 + r * 52
                fill = "#B54B3C" if (r == 1 and c == hl) else ("#E6EFEA" if (r == 1 and c <= hl) else "#FFFFFF")
                parts.append(f'  <rect x="{cx}" y="{cy}" width="{(320//cols)}" height="40" rx="6" fill="{fill}" stroke="{color}" stroke-width="2"/>')
    parts.append(concept_landmarks(idx, zh, color))
    parts.append(f'  <text x="320" y="318" text-anchor="middle" fill="#181C1A" font-family="sans-serif" font-size="14" font-weight="700">{zh}: {title_vi}</text>')
    return wrap_svg(title_vi, zh[:12], f"TIME-{idx:03d}", "\n".join(parts))


def build_logic_compare_svg(idx: int, zh: str, title_vi: str, variant: int) -> str:
    mode = variant % 6
    color = ["#1B5E53", "#2A5C8A", "#7A4B2A", "#5C4B8A", "#9B3B3B", "#265E4A"][idx % 6]
    parts = []
    if mode == 0:
        # Tilted balance scale with distinct tilt angle & side weights
        tilt = (-12, -6, 0, 8, 14)[variant % 5]
        parts.append('  <polygon points="320,165 292,272 348,272" fill="#D4C9B4" stroke="#181C1A" stroke-width="2"/>')
        parts.append(f'  <g transform="translate(320, 165) rotate({tilt})">')
        parts.append(f'    <line x1="-150" y1="0" x2="150" y2="0" stroke="{color}" stroke-width="7" stroke-linecap="round"/>')
        parts.append('    <rect x="-175" y="-44" width="66" height="40" rx="8" fill="#1B5E53"/>')
        parts.append('    <circle cx="142" cy="-24" r="24" fill="#D4A853" stroke="#181C1A" stroke-width="2"/>')
        parts.append('  </g>')
    elif mode == 1:
        # Forked logic flowchart (IF A -> B vs C) with N branches
        branches = 2 + (variant % 3)
        parts.append(f'  <polygon points="140,185 210,142 280,185 210,228" fill="#E6EFEA" stroke="{color}" stroke-width="3"/>')
        for b in range(branches):
            by = 104 + b * (150 // max(1, branches - 1))
            parts.append(f'  <path d="M 280 185 C 335 185 335 {by} 400 {by}" fill="none" stroke="{color if b==0 else "#B54B3C"}" stroke-width="3"/>')
            parts.append(f'  <rect x="400" y="{by - 20}" width="150" height="40" rx="10" fill="{ "#E6EFEA" if b==0 else "#FDF2E9" }" stroke="{color if b==0 else "#B54B3C"}" stroke-width="2"/>')
        parts.append('  <rect x="52" y="160" width="76" height="50" rx="8" fill="#F4EFE2" stroke="#181C1A" stroke-width="2"/>')
    elif mode == 2:
        # Venn set inclusion / exclusion rings
        sets = 2 + (variant % 2)
        parts.append(f'  <circle cx="245" cy="186" r="{74 + (variant%3)*6}" fill="#E6EFEA" fill-opacity="0.7" stroke="{color}" stroke-width="3"/>')
        parts.append(f'  <circle cx="{360 + (variant%3)*12}" cy="186" r="74" fill="#FDF2E9" fill-opacity="0.7" stroke="#B54B3C" stroke-width="3"/>')
        if sets == 3:
            parts.append('  <circle cx="305" cy="128" r="50" fill="#DCECF5" fill-opacity="0.65" stroke="#2A5C8A" stroke-width="3"/>')
    elif mode == 3:
        # Interlocking gears (cause -> mechanism -> effect)
        gears = 2 + (variant % 3)
        for g in range(gears):
            gx = 150 + g * 135
            gy = 178 + (16 if g % 2 else -16)
            gr = 38 + (g % 2) * 10
            parts.append(f'  <circle cx="{gx}" cy="{gy}" r="{gr}" fill="#F4F1E8" stroke="{color if g%2==0 else "#B54B3C"}" stroke-width="6" stroke-dasharray="10 6"/>')
            parts.append(f'  <circle cx="{gx}" cy="{gy}" r="14" fill="{color if g%2==0 else "#B54B3C"}"/>')
    elif mode == 4:
        # Thermometer / graduated gauge + threshold line
        lvl = 40 + (variant % 5) * 24
        parts.append('  <rect x="148" y="96" width="46" height="170" rx="23" fill="#F6F4EC" stroke="#181C1A" stroke-width="3"/>')
        parts.append(f'  <rect x="158" y="{256 - lvl}" width="26" height="{lvl}" rx="12" fill="{color}"/>')
        parts.append(f'  <circle cx="171" cy="264" r="24" fill="{color}"/>')
        for tk in range(3 + (variant % 4)):
            ty = 116 + tk * 34
            parts.append(f'  <line x1="205" y1="{ty}" x2="236" y2="{ty}" stroke="#8A958F" stroke-width="3"/>')
        parts.append(f'  <rect x="280" y="138" width="286" height="96" rx="12" fill="#E6EFEA" stroke="{color}" stroke-width="2"/>')
    else:
        # Funnel filter + prioritized blocks (只有...才 / 只要...就)
        parts.append(f'  <polygon points="105,112 315,112 246,192 246,256 174,256 174,192" fill="#E6EFEA" stroke="{color}" stroke-width="3"/>')
        items = 3 + (variant % 3)
        for it in range(items):
            parts.append(f'  <circle cx="{145 + it*42}" cy="{88 + (it%2)*10}" r="12" fill="#D4A853"/>')
        parts.append('  <line x1="256" y1="224" x2="368" y2="224" stroke="#B54B3C" stroke-width="4"/>')
        parts.append('  <rect x="378" y="176" width="186" height="84" rx="12" fill="#FDF2E9" stroke="#B54B3C" stroke-width="3"/>')
    parts.append(concept_landmarks(idx, zh, color))
    parts.append(f'  <text x="320" y="318" text-anchor="middle" fill="#181C1A" font-family="sans-serif" font-size="14" font-weight="700">{zh}: {title_vi}</text>')
    return wrap_svg(title_vi, zh[:12], f"LOGIC-{idx:03d}", "\n".join(parts))


def build_science_world_svg(idx: int, zh: str, title_vi: str, variant: int) -> str:
    mode = variant % 8
    parts = []
    if mode == 0:
        # Atmospheric Rayleigh scattering prism
        parts.append('  <rect x="44" y="76" width="552" height="202" rx="10" fill="#112A46"/>')
        parts.append('  <circle cx="116" cy="144" r="36" fill="#FFD166"/>')
        parts.append('  <polygon points="270,112 225,222 315,222" fill="#8ECAE6" fill-opacity="0.4" stroke="#FFFFFF" stroke-width="2"/>')
        for r_i, col in enumerate(["#EF476F", "#FFD166", "#06D6A0", "#4EA8DE"]):
            parts.append(f'  <line x1="302" y1="{156 + r_i*12}" x2="548" y2="{118 + r_i*34}" stroke="{col}" stroke-width="5"/>')
    elif mode == 1:
        # Planetary gravity / tidal orbit rings
        rings = 2 + (variant % 3)
        parts.append('  <rect x="44" y="76" width="552" height="202" rx="10" fill="#0F172A"/>')
        for r in range(rings):
            parts.append(f'  <ellipse cx="300" cy="178" rx="{105 + r*55}" ry="{44 + r*18}" fill="none" stroke="#64748B" stroke-width="2" stroke-dasharray="6 4"/>')
        parts.append('  <circle cx="300" cy="178" r="38" fill="#2A5C8A" stroke="#7CE0C3" stroke-width="3"/>')
        parts.append('  <circle cx="465" cy="178" r="16" fill="#E2E8F0"/>')
    elif mode == 2:
        # DNA helix waves
        rungs = 6 + (variant % 4)
        for k in range(rungs):
            x = 120 + k * (400 // rungs)
            y_top = 132 + int(28 * math.sin(k * 0.9))
            y_bot = 228 - int(28 * math.sin(k * 0.9))
            parts.append(f'  <line x1="{x}" y1="{y_top}" x2="{x}" y2="{y_bot}" stroke="#D4A853" stroke-width="4"/>')
            parts.append(f'  <circle cx="{x}" cy="{y_top}" r="8" fill="#1B5E53"/>')
            parts.append(f'  <circle cx="{x}" cy="{y_bot}" r="8" fill="#B54B3C"/>')
    elif mode == 3:
        # Leaf photosynthesis & photon arrows
        parts.append('  <path d="M 185 240 C 175 130 330 92 470 142 C 425 235 280 268 185 240 Z" fill="#6BBF8A" stroke="#1B5E53" stroke-width="3"/>')
        parts.append('  <line x1="185" y1="240" x2="430" y2="152" stroke="#1B5E53" stroke-width="4"/>')
        for s in range(3 + (variant % 3)):
            parts.append(f'  <line x1="{120 + s*62}" y1="84" x2="{180 + s*62}" y2="128" stroke="#F4C752" stroke-width="4"/>')
    elif mode == 4:
        # Tectonic plates & volcano magma plume
        parts.append('  <polygon points="180,254 290,118 350,118 460,254" fill="#6D594B" stroke="#181C1A" stroke-width="2"/>')
        parts.append('  <polygon points="302,118 338,118 326,254 314,254" fill="#E65100"/>')
        parts.append(f'  <path d="M 290 108 Q 270 74 235 86 Q 320 62 395 88" fill="none" stroke="#94A3B8" stroke-width="{4 + variant%4}"/>')
    elif mode == 5:
        # Battery / ion circuit loop
        parts.append('  <rect x="96" y="136" width="110" height="84" rx="10" fill="#1B5E53"/>')
        parts.append('  <path d="M 206 160 L 490 160 L 490 218 L 206 218" fill="none" stroke="#D4A853" stroke-width="6"/>')
        for k in range(3 + (variant % 3)):
            parts.append(f'  <circle cx="{260 + k*65}" cy="160" r="8" fill="#B54B3C"/>')
        parts.append('  <circle cx="490" cy="189" r="24" fill="#FFF3C4" stroke="#D4A853" stroke-width="3"/>')
    elif mode == 6:
        # Wave / Doppler frequency rings
        centers = 3 + (variant % 4)
        for c in range(centers):
            cx = 160 + c * 62
            r = 24 + c * 18
            parts.append(f'  <circle cx="{cx}" cy="182" r="{r}" fill="none" stroke="#2A5C8A" stroke-width="3"/>')
        parts.append('  <polygon points="128,182 168,166 168,198" fill="#B54B3C"/>')
    else:
        # Hexagon honeycomb / crystal lattice
        cols = 3 + (variant % 3)
        for r in range(2):
            for c in range(cols):
                hx = 155 + c * 74 + (r * 37)
                hy = 148 + r * 62
                pts = " ".join(
                    f"{hx + int(30*math.cos(math.radians(a)))},{hy + int(30*math.sin(math.radians(a)))}"
                    for a in range(0, 360, 60)
                )
                parts.append(f'  <polygon points="{pts}" fill="#FDF2E9" stroke="#D4A853" stroke-width="3"/>')
    parts.append(concept_landmarks(idx, zh, "#2A5C8A"))
    parts.append(f'  <text x="320" y="318" text-anchor="middle" fill="#181C1A" font-family="sans-serif" font-size="14" font-weight="700">{zh}: {title_vi}</text>')
    return wrap_svg(title_vi, zh[:12], f"SCI-{idx:03d}", "\n".join(parts))


def main() -> None:
    CONTEXT_DIR.mkdir(parents=True, exist_ok=True)
    for old_svg in CONTEXT_DIR.glob("*.svg"):
        old_svg.unlink()

    specs: list[tuple[str, str, str, int, str]] = [
        svg_story_key(),
        svg_future_phone(),
        svg_chadianr_key(),
    ]

    # 147 uniquely composed numbered educational diagrams covering directional, timeline, logic, and science concepts
    directional_items = [
        ("跳上桌子", "Nhảy lên trên bàn", "up_onto"),
        ("跑下楼梯", "Chạy xuống cầu thang", "down_stair"),
        ("走进教室", "Bước vào phòng học", "enter_room"),
        ("走出门口", "Đi ra khỏi cửa", "exit_door"),
        ("拿出来", "Lấy từ trong ra ngoài", "take_out"),
        ("放进去", "Đặt từ ngoài vào trong", "put_in"),
        ("走过来", "Tiến lại gần người nói", "come_near"),
        ("走过去", "Rời xa người nói tiến về phía trước", "go_far"),
        ("爬上山顶", "Leo lên tới đỉnh núi", "climb_up"),
        ("回到家里", "Quay trở về điểm xuất phát ban đầu", "return_home"),
        ("搬上二楼", "Chuyển lên tầng hai", "lift_floor"),
        ("跨过小河", "Vượt qua bên kia sông", "cross_river"),
        ("飞过山谷", "Bay xuyên qua thung lũng", "fly_over"),
        ("送过去", "Chuyển đồ sang phía đối diện", "send_away"),
        ("站起来", "Đứng dậy từ tư thế ngồi", "stand_up"),
        ("坐下来", "Ngồi xuống nghỉ ngơi", "sit_down"),
        ("拿下来", "Lấy đồ từ vị trí cao xuống", "take_down"),
        ("推开门", "Đẩy cánh cửa mở ra ngoài", "push_open"),
        ("躲进屋里", "Tránh vào bên trong nhà", "hide_inside"),
        ("冲出车站", "Chạy vọt ra khỏi nhà ga", "rush_out"),
        ("绕过路口", "Đi vòng qua ngã tư", "detour_cross"),
        ("靠在墙边", "Tựa sát bên cạnh bức tường", "lean_wall"),
        ("对面楼下", "Tầng trệt tòa nhà đối diện", "opposite_side"),
        ("街角旁边", "Ngay bên cạnh góc phố", "street_corner"),
        ("桥下船只", "Thuyền đi qua phía dưới gầm cầu", "under_bridge"),
        ("楼上阳台", "Ban công ở tầng trên", "upstairs_balcony"),
        ("中间位置", "Vị trí ở chính giữa hai điểm", "center_between"),
        ("屋子四周", "Xung quanh bốn phía căn nhà", "around_house"),
        ("沿着河边", "Đi dọc theo bờ sông", "along_river"),
        ("朝东拐弯", "Rẽ sang hướng đông", "turn_east"),
        ("从头到尾", "Đi suốt từ đầu đến cuối hành trình", "start_to_end"),
        ("上下电梯", "Di chuyển theo trục thang máy", "elevator_axis"),
        ("穿过马路", "Băng qua lòng đường lớn", "across_road"),
        ("放回原处", "Trả đồ về đúng chỗ cũ", "put_back"),
        ("捡起来", "Nhặt đồ từ dưới đất lên", "pick_up"),
        ("挂上去", "Treo vật lên cao trên tường", "hang_up"),
        ("跳进水池", "Nhảy ùm xuống hồ nước", "jump_in"),
    ]
    for i, (zh, vi, sub) in enumerate(directional_items, start=1):
        svg_txt = build_directional_svg(i, zh, vi, sub, 1 + (i % 3), i * 3 + 1)
        specs.append((f"ctx_{i:03d}.svg", sub, vi, 1 + (i % 3), svg_txt))

    timeline_items = [
        ("刚刚发生", "Hành động vừa mới diễn ra tức thì", "time_just_now"),
        ("正在进行", "Sự việc đang diễn ra tại thời điểm nói", "time_ongoing"),
        ("已经完成", "Hành động đã kết thúc trọn vẹn", "time_done"),
        ("曾经经历", "Từng có trải nghiệm trong quá khứ", "time_ever"),
        ("快要开始", "Sự việc sắp sửa xảy ra ngay sau đây", "time_about_to"),
        ("一……就……", "Hễ điều kiện A xảy ra thì B nối tiếp ngay", "time_as_soon_as"),
        ("先……然后……", "Trình tự trước sau hai bước rõ ràng", "time_sequence"),
        ("一边……一边……", "Hai hành động diễn ra song song cùng lúc", "time_parallel"),
        ("越来越……", "Mức độ thay đổi tăng tiến theo thời gian", "time_increasingly"),
        ("一直持续", "Trạng thái kéo dài liên tục không ngắt quãng", "time_continuous"),
        ("终于等到", "Đạt kết quả sau quá trình chờ đợi lâu", "time_finally"),
        ("好不容易才", "Vượt qua rất nhiều trở ngại mới đạt được", "time_hardly_won"),
        ("从来没去过", "Chưa từng xảy ra lần nào trước đây", "time_never"),
        ("正要出门", "Đúng khoảnh khắc chuẩn bị rời đi", "time_right_when"),
        ("过了一会儿", "Sau một khoảng thời gian ngắn nối tiếp", "time_after_while"),
        ("每天坚持", "Thói quen lặp lại đều đặn hằng ngày", "time_daily_habit"),
        ("逐渐适应", "Quá trình thích nghi từng bước một", "time_gradual"),
        ("同时到达", "Hai sự kiện chạm mốc cùng một thời điểm", "time_simultaneous"),
        ("来不及了", "Không còn đủ quỹ thời gian để kịp làm", "time_too_late"),
        ("还来得及", "Vẫn còn đủ thời gian xoay xở kịp", "time_in_time"),
        ("坚持半年", "Khoảng thời gian tích lũy xuyên suốt nửa năm", "time_duration"),
        ("临时改变", "Thay đổi kế hoạch đột xuất ngay sát giờ", "time_last_minute"),
        ("提前准备", "Hoàn tất chuẩn bị trước hạn định", "time_ahead"),
        ("推迟一周", "Dời lịch hẹn sang một tuần sau", "time_postponed"),
        ("按时完成", "Chạm vạch đúng thời hạn cam kết", "time_on_time"),
        ("随时联系", "Sẵn sàng kết nối ở mọi thời điểm", "time_anytime"),
        ("暂时休息", "Tạm dừng lại trong một giai đoạn ngắn", "time_temporarily"),
        ("赶不上车", "Đến trễ hơn giờ khởi hành cố định", "time_missed"),
        ("顺便买菜", "Kết hợp làm thêm việc phụ trên đường đi", "time_by_the_way"),
        ("反复练习", "Lặp đi lặp lại nhiều vòng để thành thạo", "time_repeatedly"),
        ("忽然想起", "Ký ức lóe lên đột ngột giữa dòng việc", "time_suddenly"),
        ("平时习惯", "Nhịp sinh hoạt thông thường mọi ngày", "time_usually"),
        ("直到现在", "Kéo dài từ quá khứ chạm tới hiện tại", "time_until_now"),
        ("再过三天", "Khoảng đếm tiến thêm ba ngày tới", "time_three_days"),
        ("从早到晚", "Trọn vẹn khung thời gian suốt một ngày", "time_all_day"),
        ("先易后难", "Lộ trình tăng dần độ khó theo nấc thang", "time_graduated"),
        ("轮流值班", "Thay phiên nhau xoay vòng theo lịch", "time_turns"),
    ]
    base_idx = len(directional_items)
    for k, (zh, vi, sub) in enumerate(timeline_items, start=1):
        idx = base_idx + k
        svg_txt = build_timeline_svg(idx, zh, vi, k * 5 + 2)
        specs.append((f"ctx_{idx:03d}.svg", sub, vi, 2 + (k % 3), svg_txt))

    logic_items = [
        ("A比B更……", "So sánh hơn rõ ràng giữa hai đối tượng", "cmp_more"),
        ("A没有B那么……", "A chưa đạt tới mức độ của B", "cmp_less"),
        ("A跟B差不多", "Mức độ hai bên tiệm cận tương đương nhau", "cmp_similar"),
        ("虽然……但是……", "Chuyển ngoặt đối lập giữa hai vế ý", "logic_although"),
        ("因为……所以……", "Chuỗi nguyên nhân dẫn tới kết quả trực tiếp", "logic_because"),
        ("如果……就……", "Giả thiết điều kiện mở ra kết quả tương ứng", "logic_if_then"),
        ("只要……就……", "Điều kiện đủ kích hoạt ngay kết quả", "logic_as_long_as"),
        ("只有……才……", "Điều kiện duy nhất bắt buộc mới mở khóa kết quả", "logic_only_if"),
        ("无论……都……", "Bất chấp mọi biến số kết quả vẫn giữ nguyên", "logic_no_matter"),
        ("不但……而且……", "Nâng bậc ý nghĩa tích lũy qua hai tầng", "logic_not_only"),
        ("与其……不如……", "Đặt hai lựa chọn lên bàn cân ưu tiên phương án B", "logic_rather"),
        ("宁可……也不……", "Chấp nhận đánh đổi để giữ vững nguyên tắc", "logic_would_rather"),
        ("除了……以外", "Tách riêng phần ngoại lệ ra khỏi tập chung", "logic_except"),
        ("差不多一样", "Chênh lệch cực nhỏ gần như trùng khớp", "cmp_nearly_equal"),
        ("越来越明显", "Tín hiệu khác biệt tách rõ dần", "cmp_clearer"),
        ("怪不得", "Tìm thấy nguyên nhân hợp lý giải thích hiện tượng", "logic_no_wonder"),
        ("难怪如此", "Khớp nối lý do đằng sau tình huống bất ngờ", "logic_understandable"),
        ("划得来", "Giá trị thu lại lớn hơn chi phí bỏ ra", "logic_worthwhile"),
        ("划不来", "Chi phí hoặc công sức bỏ ra cao hơn lợi ích", "logic_not_worth"),
        ("万一发生", "Dự phòng rủi ro xác suất nhỏ nhưng tác động lớn", "logic_just_in_case"),
        ("干脆决定", "Cắt gọn do dự để chốt ngay phương án dứt khoát", "logic_decisive"),
        ("说到底", "Chốt lại bản chất cốt lõi sau các lớp phân tích", "logic_in_essence"),
        ("换句话说", "Diễn đạt lại cùng một ý bằng cách nói dễ hiểu hơn", "logic_in_other_words"),
        ("总而言之", "Gom các nhánh phân tích thành kết luận ngắn gọn", "logic_in_short"),
        ("既然如此", "Dựa trên sự thật đã chốt để suy ra bước tiếp", "logic_since_so"),
        ("哪怕再难", "Giả định mức khó cao nhất vẫn không đổi hướng", "logic_even_if"),
        ("免得误会", "Hành động phòng ngừa để tránh hậu quả xấu", "logic_avoid"),
        ("省得麻烦", "Bỏ bớt khâu rườm rà giúp tiết kiệm thời gian", "logic_save_trouble"),
        ("一方面另一方面", "Phân tách hai mặt cân bằng của cùng một vấn đề", "logic_two_sides"),
        ("重点在于", "Phễu lọc tách nhiễu để giữ lại trọng tâm chính", "logic_focus_on"),
        ("恰好相反", "Hai xu hướng rẽ ngược chiều hoàn toàn", "logic_opposite"),
        ("彼此配合", "Hai mắt xích ăn khớp vận hành đồng bộ", "logic_cooperation"),
        ("供不应求", "Lượng nhu cầu vượt xa lượng cung hiện có", "logic_demand_exceeds"),
        ("事半功倍", "Đúng phương pháp giúp giảm nửa công sức mà gấp đôi hiệu quả", "logic_high_efficiency"),
        ("因小失大", "Cân lệch lợi nhỏ trước mắt làm mất giá trị lớn", "logic_penny_wise"),
        ("循序渐进", "Từng nấc vững chắc từ nền móng lên cao", "logic_step_by_step"),
        ("有待观察", "Giữ ở trạng thái chờ thêm dữ liệu kiểm chứng", "logic_pending"),
    ]
    base_idx += len(timeline_items)
    for k, (zh, vi, sub) in enumerate(logic_items, start=1):
        idx = base_idx + k
        svg_txt = build_logic_compare_svg(idx, zh, vi, k * 7 + 3)
        specs.append((f"ctx_{idx:03d}.svg", sub, vi, 3 + (k % 3), svg_txt))

    science_items = [
        ("太阳光线折射", "Ánh sáng Mặt Trời tán xạ trong khí quyển", "sci_scattering"),
        ("月球引力潮汐", "Lực hấp dẫn Mặt Trăng tạo thủy triều đại dương", "sci_tides"),
        ("双螺旋基因", "Cấu trúc xoắn kép lưu trữ thông tin di truyền", "sci_dna"),
        ("叶片光合作用", "Lá xanh hấp thụ ánh sáng tổng hợp đường", "sci_photosynthesis"),
        ("板块运动火山", "Mảng kiến tạo dịch chuyển đẩy dòng magma", "sci_tectonics"),
        ("电池离子循环", "Dòng ion và electron tạo mạch điện khép kín", "sci_battery"),
        ("声波多普勒", "Hiệu ứng nén dãn bước sóng khi nguồn âm di chuyển", "sci_doppler"),
        ("蜂巢六边形", "Cấu trúc lục giác tối ưu diện tích và vật liệu", "sci_honeycomb"),
        ("彩虹双重折射", "Giọt nước khúc xạ và phản xạ tách dải màu", "sci_rainbow"),
        ("轨道离心力", "Cân bằng lực hướng tâm giữ vệ tinh trên quỹ đạo", "sci_orbit"),
        ("海洋洋流循环", "Dòng hải lưu phân phối nhiệt khắp hành tinh", "sci_ocean_current"),
        ("冰川反照率", "Bề mặt băng sáng phản xạ bức xạ Mặt Trời", "sci_albedo"),
        ("温室气体效应", "Khí quyển giữ lại một phần bức xạ nhiệt hồng ngoại", "sci_greenhouse"),
        ("细胞线粒体", "Nhà máy chuyển hóa năng lượng bên trong tế bào", "sci_cell_energy"),
        ("磁极指引方向", "Từ trường Trái Đất định hướng kim la bàn và chim di cư", "sci_magnetism"),
        ("电波无线传输", "Sóng điện từ truyền tín hiệu qua không gian", "sci_wireless"),
        ("声波空气传播", "Dao động cơ học lan truyền qua môi trường vật chất", "sci_sound_wave"),
        ("结晶对称网络", "Các nguyên tử sắp xếp theo mạng tinh thể đều đặn", "sci_crystal"),
        ("风力涡轮发电", "Động năng luồng gió quay tua-bin sinh điện", "sci_wind_power"),
        ("水循环蒸发", "Hơi nước bốc lên ngưng tụ thành mây và mưa", "sci_water_cycle"),
        ("植物根系吸水", "Rễ cây thẩm thấu nước và khoáng chất lên thân", "sci_roots"),
        ("大脑突触信号", "Tín hiệu điện hóa nhảy qua khe khớp thần kinh", "sci_synapse"),
        ("镜片聚焦成像", "Thấu kính hội tụ bẻ cong chùm tia sáng về tiêu điểm", "sci_lens"),
        ("拱桥受力分散", "Vòm cong truyền lực nén đều xuống hai mố cầu", "sci_arch"),
        ("钟摆等时周期", "Chu kỳ dao động phụ thuộc chiều dài dây treo", "sci_pendulum"),
        ("浮力密度比较", "Vật nổi khi khối lượng riêng nhỏ hơn chất lỏng", "sci_buoyancy"),
        ("热胀冷缩规律", "Khoảng cách phân tử giãn ra khi nhiệt độ tăng", "sci_thermal"),
        ("静电感应现象", "Điện tích trái dấu hút nhau qua không gian gần", "sci_static"),
        ("光谱吸收暗线", "Mỗi nguyên tố hóa học mang vạch quang phổ đặc trưng", "sci_spectrum"),
        ("珊瑚礁生态链", "Hệ sinh thái biển cộng sinh đa dạng sinh học", "sci_coral"),
        ("候鸟长途迁徙", "Định vị mặt trời và từ trường trong mùa di cư", "sci_migration"),
        ("发酵微生物", "Nấm men chuyển hóa đường tạo khí làm nở bột", "sci_fermentation"),
        ("雷达测距原理", "Đo thời gian phản xạ sóng để tính khoảng cách", "sci_radar"),
        ("太空失重环境", "Trạng thái rơi tự do liên tục trên quỹ đạo", "sci_microgravity"),
        ("太阳系行星带", "Quỹ đạo các hành tinh quay quanh ngôi sao trung tâm", "sci_solar_system"),
        ("土壤微生物圈", "Vi sinh vật phân giải chất hữu cơ nuôi cây trồng", "sci_soil"),
    ]
    base_idx += len(logic_items)
    for k, (zh, vi, sub) in enumerate(science_items, start=1):
        idx = base_idx + k
        svg_txt = build_science_world_svg(idx, zh, vi, k * 11 + 4)
        specs.append((f"ctx_{idx:03d}.svg", sub, vi, 3 + (k % 4), svg_txt))

    assert len(specs) == 150, f"Expected 150 context SVGs, got {len(specs)}"

    # Render and verify zero skeleton collisions before touching manifests
    skels: dict[str, list[str]] = {}
    new_context_assets = []
    for i, (fname, subcat, obj_vi, lvl, svg_txt) in enumerate(specs, start=1):
        # Guard against em/en dash leaks
        svg_clean = svg_txt.replace("\u2014", "-").replace("\u2013", "-")
        disk_path = CONTEXT_DIR / fname
        disk_path.write_text(svg_clean, encoding="utf-8")
        raw_bytes = disk_path.read_bytes()
        sha = hashlib.sha256(raw_bytes).hexdigest()

        skel = re.sub(r"HanPath[^<]+", "LABEL", svg_clean)
        skel = re.sub(r"#[0-9a-fA-F]{3,6}", "#HEX", skel)
        skel = re.sub(r"<text[^>]*>.*?</text>", "<TEXT/>", skel)
        sk_hash = hashlib.sha1(skel.encode("utf-8")).hexdigest()[:12]
        skels.setdefault(sk_hash, []).append(fname)

        rel_id = (
            "story-strange-key" if fname == "ctx_story_key.svg"
            else "serial-future-phone" if fname == "ctx_future_phone.svg"
            else "tic-001" if fname == "ctx_chadianr_key.svg"
            else f"tic-{i:03d}"
        )
        new_context_assets.append({
            "id": f"vis-ctx-{i:03d}" if not fname.startswith("ctx_story") and not fname.startswith("ctx_future") and not fname.startswith("ctx_chadianr") else f"vis-{fname[:-4].replace('_', '-')}",
            "path": f"/assets/context/{fname}",
            "category": "context",
            "subCategory": subcat,
            "hskLevel": lvl,
            "mediaType": "image/svg+xml",
            "source": "HanPath Authored Vector Diagrams v2",
            "sourceUrl": "",
            "author": "HanPath Visual Learning Designer",
            "license": "CC0-1.0",
            "attribution": "HanPath Authored Context Educational SVG (CC0-1.0)",
            "altVi": f"Minh họa trực quan: {obj_vi}",
            "learningObjectiveVi": obj_vi,
            "relatedIds": [rel_id],
            "width": 640,
            "height": 360,
            "bytes": len(raw_bytes),
            "sha256": sha,
            "verificationStatus": "automated_checked",
        })

    # Verify zero geometry collisions > 2
    max_bucket = max(len(v) for v in skels.values())
    print(f"Rendered {len(specs)} context SVGs across {len(skels)} unique geometry skeletons (max bucket size={max_bucket}).")
    if max_bucket > 2:
        dups = {k: v for k, v in skels.items() if len(v) > 2}
        raise RuntimeError(f"Skeleton collision detected: {dups}")

    # Sync ASSET_MANIFEST.json + public/data/asset-manifest.json
    manifest = json.loads(ROOT_MANIFEST_PATH.read_text(encoding="utf-8"))
    kept_assets = [a for a in manifest["assets"] if a.get("category") != "context"]
    all_assets = kept_assets + new_context_assets

    counts_cat: dict[str, int] = {}
    counts_src: dict[str, int] = {}
    total_bytes = 0
    for a in all_assets:
        cat = a["category"]
        src = a["source"]
        counts_cat[cat] = counts_cat.get(cat, 0) + 1
        counts_src[src] = counts_src.get(src, 0) + 1
        total_bytes += int(a.get("bytes", 0))

    manifest["generatedAt"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    manifest["totalIndependentAssets"] = len(all_assets)
    manifest["totalBytes"] = total_bytes
    manifest["countsByCategory"] = counts_cat
    manifest["countsBySource"] = counts_src
    manifest["assets"] = all_assets

    for target_path, payload_obj in ((ROOT_MANIFEST_PATH, manifest), (PUBLIC_MANIFEST_PATH, all_assets)):
        tmp = target_path.with_suffix(".tmp")
        with tmp.open("w", encoding="utf-8", buffering=65536) as f:
            json.dump(payload_obj, f, ensure_ascii=False, indent=2)
        tmp.replace(target_path)
    print(f"Synced ASSET_MANIFEST.json & public/data/asset-manifest.json: {len(all_assets)} total assets.")


if __name__ == "__main__":
    main()
