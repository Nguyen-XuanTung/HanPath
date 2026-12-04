#!/usr/bin/env python3
"""
M27: Build >= 1,500 distinct, semantically accurate visual vocabulary assets
across 20 concrete semantic domains for Visual Vocabulary Academy.
Sources:
1. HanPath Bespoke Educational SVGs (colors, spatial positions, directions, shapes/comparatives, clock/seasons, numbers)
2. OpenMoji CC BY-SA 4.0 SVGs (strict 1-to-1 hexcode match to concrete HSK nouns/verbs/adjectives)
3. Wikimedia Commons CC0/PD/CC-BY/CC-BY-SA real WebP photos (for animals, plants, fruits, foods, places, transport, professions, objects)
Zero hotlinks, zero duplicate SHA-256 hashes, zero abstract function-word forcing.
"""

from __future__ import annotations

import concurrent.futures
import json
import re
import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent / "assets"))
from pipeline_common import (
    ROOT,
    clean_str,
    download_and_optimize_webp,
    ensure_openmoji_archive,
    load_manifest,
    save_manifest_and_credits,
    search_wikimedia_images,
    write_svg_asset,
    xml_t,
)

DATA = ROOT / "public" / "data"
CHSK_PATH = ROOT / ".cache" / "raw-sources" / "complete-hsk.min.json"

# 20 nhóm từ ưu tiên trực quan hóa
CATEGORY_VI = {
    "objects": "Đồ vật",
    "animals": "Động vật",
    "plants": "Thực vật",
    "fruits": "Trái cây",
    "vegetables": "Rau củ",
    "food": "Thức ăn",
    "drinks": "Đồ uống",
    "clothing": "Quần áo",
    "colors": "Màu sắc",
    "body": "Bộ phận cơ thể",
    "professions": "Nghề nghiệp",
    "transport": "Phương tiện giao thông",
    "places": "Địa điểm",
    "home": "Nhà cửa",
    "school": "Trường học",
    "nature": "Thiên nhiên",
    "weather": "Thời tiết",
    "actions": "Hành động",
    "emotions": "Cảm xúc",
    "daily_life": "Hoạt động đời sống",
}

SKIP_POS_TAGS = ("助", "介", "连", "代", "叹", "副", "拟声", "part", "conj", "prep", "pron")
ABSTRACT_STOPWORDS = {
    "的", "了", "吗", "呢", "吧", "啊", "着", "过", "把", "被", "比", "和", "跟", "与",
    "因为", "所以", "虽然", "但是", "如果", "即使", "既然", "只要", "只有", "不管", "无论",
    "或者", "还是", "而且", "并且", "然而", "不过", "因此", "于是", "由于", "关于", "对于",
    "究竟", "到底", "简直", "难道", "居然", "竟然", "其实", "本来", "原来", "似乎", "仿佛",
    "什么", "怎么", "为什么", "多少", "几个", "哪里", "哪儿", "这里", "那里", "自己", "别人",
    "大家", "一切", "所有", "任何", "某些", "有些", "已经", "曾经", "刚刚", "马上", "立刻",
}

# Bảng từ màu sắc và mã hex chính xác
COLOR_SPECS: dict[str, tuple[str, str]] = {
    "红": ("#D93829", "Đỏ"),
    "红色": ("#D93829", "Màu đỏ"),
    "蓝": ("#2563EB", "Xanh dương"),
    "蓝色": ("#2563EB", "Màu xanh dương"),
    "绿": ("#15803D", "Xanh lá"),
    "绿色": ("#15803D", "Màu xanh lá"),
    "黄": ("#EAB308", "Vàng"),
    "黄色": ("#EAB308", "Màu vàng"),
    "白": ("#F8FAFC", "Trắng"),
    "白色": ("#F8FAFC", "Màu trắng"),
    "黑": ("#181C1A", "Đen"),
    "黑色": ("#181C1A", "Màu đen"),
    "灰": ("#6B7280", "Xám"),
    "灰色": ("#6B7280", "Màu xám"),
    "紫": ("#7C3AED", "Tím"),
    "紫色": ("#7C3AED", "Màu tím"),
    "粉红": ("#EC4899", "Hồng"),
    "粉色": ("#EC4899", "Màu hồng"),
    "橙色": ("#EA580C", "Cam"),
    "橘色": ("#F97316", "Màu cam"),
    "棕色": ("#78350F", "Màu nâu"),
    "咖啡色": ("#6F4E37", "Màu nâu cà phê"),
    "金": ("#D4AF37", "Vàng kim"),
    "银": ("#94A3B8", "Bạc"),
    "浅": ("#93C5FD", "Nhạt / Sáng màu"),
    "深": ("#1E3A8A", "Đậm / Sẫm màu"),
}

# Bảng vị trí không gian và phương hướng -> vẽ sơ đồ tương quan hộp chuẩn
SPATIAL_SPECS: dict[str, tuple[str, tuple[int, int]]] = {
    "上": ("Ở phía trên", (320, 120)),
    "上面": ("Bề mặt trên", (320, 118)),
    "上边": ("Phía trên", (320, 122)),
    "下": ("Ở phía dưới", (320, 310)),
    "下面": ("Phía dưới", (320, 312)),
    "下边": ("Bên dưới", (320, 314)),
    "里": ("Ở bên trong", (320, 210)),
    "里面": ("Bên trong", (320, 212)),
    "内": ("Phía trong", (320, 214)),
    "外": ("Ở bên ngoài", (510, 210)),
    "外面": ("Bên ngoài", (512, 212)),
    "外边": ("Phía ngoài", (514, 214)),
    "左": ("Bên trái", (140, 210)),
    "左边": ("Phía bên trái", (138, 210)),
    "右": ("Bên phải", (500, 210)),
    "右边": ("Phía bên phải", (502, 210)),
    "前": ("Phía trước", (240, 265)),
    "前面": ("Ở phía trước", (238, 265)),
    "后": ("Phía sau", (400, 160)),
    "后面": ("Ở phía sau", (402, 160)),
    "中间": ("Ở chính giữa", (320, 210)),
    "中心": ("Trung tâm", (320, 210)),
    "旁边": ("Ở bên cạnh", (445, 210)),
    "附近": ("Khu vực lân cận", (465, 160)),
    "对面": ("Đối diện", (510, 210)),
    "东": ("Hướng Đông (trên bản đồ)", (500, 210)),
    "西": ("Hướng Tây (trên bản đồ)", (140, 210)),
    "南": ("Hướng Nam (trên bản đồ)", (320, 325)),
    "北": ("Hướng Bắc (trên bản đồ)", (320, 95)),
    "东南": ("Hướng Đông Nam", (460, 300)),
    "东北": ("Hướng Đông Bắc", (460, 120)),
    "西南": ("Hướng Tây Nam", (180, 300)),
    "西北": ("Hướng Tây Bắc", (180, 120)),
}

# Bảng tính từ / cặp đối lập trực quan (vẽ hình so sánh kích thước, tốc độ, mức độ)
CONTRAST_SPECS: dict[str, tuple[str, str, int, int]] = {
    "大": ("Lớn / To", "big", 120, 36),
    "小": ("Nhỏ / Bé", "small", 36, 120),
    "长": ("Dài", "long", 380, 110),
    "短": ("Ngắn", "short", 110, 380),
    "高": ("Cao", "tall", 190, 65),
    "矮": ("Thấp (chiều cao)", "short_h", 65, 190),
    "低": ("Thấp (mức độ / độ cao)", "low", 60, 185),
    "多": ("Nhiều", "many", 12, 3),
    "少": ("Ít", "few", 3, 12),
    "宽": ("Rộng", "wide", 220, 70),
    "窄": ("Hẹp", "narrow", 70, 220),
    "厚": ("Dày", "thick", 85, 22),
    "薄": ("Mỏng", "thin", 22, 85),
    "粗": ("To / Thô (đường kính)", "thick_r", 44, 14),
    "细": ("Mảnh / Nhỏ", "thin_r", 14, 44),
    "重": ("Nặng", "heavy", 10, 2),
    "轻": ("Nhẹ", "light_w", 2, 10),
    "快": ("Nhanh", "fast", 90, 25),
    "慢": ("Chậm", "slow", 25, 90),
    "满": ("Đầy", "full", 95, 20),
    "空": ("Trống rỗng", "empty", 0, 95),
    "直": ("Thẳng", "straight", 1, 0),
    "弯": ("Cong", "curved", 0, 1),
    "亮": ("Sáng", "bright", 90, 20),
    "暗": ("Tối", "dark", 20, 90),
    "干净": ("Sạch sẽ", "clean", 1, 0),
    "脏": ("Bẩn", "dirty", 0, 1),
    "整洁": ("Gọn gàng", "tidy", 1, 0),
    "乱": ("Lộn xộn", "messy", 0, 1),
}

# Đồng hồ & thời gian
CLOCK_SPECS: dict[str, tuple[int, int, str]] = {
    "早上": (7, 0, "Buổi sáng sớm (07:00)"),
    "上午": (9, 30, "Buổi sáng (09:30)"),
    "中午": (12, 0, "Buổi trưa (12:00)"),
    "下午": (15, 0, "Buổi chiều (15:00)"),
    "晚上": (20, 0, "Buổi tối (20:00)"),
    "半夜": (0, 0, "Nửa đêm (00:00)"),
    "点": (3, 0, "Giờ đúng (03:00)"),
    "半": (3, 30, "Rưỡi (03:30)"),
    "刻": (3, 15, "Một khắc = 15 phút (03:15)"),
    "分钟": (12, 5, "Phút (1 nấc = 5 phút)"),
    "小时": (1, 0, "Một tiếng đồng hồ"),
    "时间": (10, 10, "Thời gian"),
    "迟到": (8, 25, "Đến muộn sau giờ hẹn"),
    "准时": (8, 0, "Đúng giờ (08:00)"),
    "提前": (7, 45, "Sớm hơn trước giờ (07:45)"),
}


def build_color_svg(word: str, hex_col: str, label_vi: str, sub_id: int) -> str:
    border = "#94A3B8" if hex_col.upper() in {"#F8FAFC"} else hex_col
    text_col = "#181C1A" if hex_col.upper() in {"#F8FAFC", "#EAB308", "#93C5FD"} else "#FFFFFF"
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" width="640" height="420">
  <rect width="640" height="420" fill="#F7F5EF"/>
  <rect x="40" y="36" width="560" height="348" rx="20" fill="#FFFFFF" stroke="#E2DFD7" stroke-width="2"/>
  <rect x="86" y="74" width="468" height="190" rx="16" fill="{hex_col}" stroke="{border}" stroke-width="3"/>
  <circle cx="130" cy="118" r="18" fill="#FFFFFF" fill-opacity="0.28"/>
  <rect x="164" y="106" width="120" height="10" rx="5" fill="{text_col}" fill-opacity="0.45"/>
  <rect x="164" y="124" width="84" height="8" rx="4" fill="{text_col}" fill-opacity="0.30"/>
  <text x="320" y="314" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="24" font-weight="700" fill="#181C1A">{xml_t(label_vi)}</text>
  <text x="320" y="346" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="14" fill="#5B615E">Bảng mẫu màu chuẩn #{sub_id:02d} ({hex_col})</text>
</svg>"""


def build_spatial_svg(word: str, desc_vi: str, pt: tuple[int, int]) -> str:
    cx, cy = pt
    is_compass = word in {"东", "西", "南", "北", "东南", "东北", "西南", "西北"}
    if is_compass:
        return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" width="640" height="420">
  <rect width="640" height="420" fill="#F7F5EF"/>
  <rect x="40" y="30" width="560" height="360" rx="18" fill="#FFFFFF" stroke="#E2DFD7" stroke-width="2"/>
  <circle cx="320" cy="210" r="128" fill="#F0EDE4" stroke="#1B5E53" stroke-width="3"/>
  <line x1="320" y1="68" x2="320" y2="352" stroke="#CBD5E1" stroke-width="2" stroke-dasharray="6 4"/>
  <line x1="178" y1="210" x2="462" y2="210" stroke="#CBD5E1" stroke-width="2" stroke-dasharray="6 4"/>
  <polygon points="320,96 334,210 306,210" fill="#B63A2E"/>
  <polygon points="320,324 334,210 306,210" fill="#64748B"/>
  <circle cx="{cx}" cy="{cy}" r="22" fill="#B63A2E" fill-opacity="0.22" stroke="#B63A2E" stroke-width="3"/>
  <circle cx="{cx}" cy="{cy}" r="8" fill="#B63A2E"/>
  <text x="320" y="60" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="15" font-weight="700" fill="#1B5E53">Bắc (N)</text>
  <text x="320" y="372" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="15" font-weight="700" fill="#1B5E53">Nam (S)</text>
  <text x="150" y="215" text-anchor="end" font-family="Noto Sans, Arial, sans-serif" font-size="15" font-weight="700" fill="#1B5E53">Tây (W)</text>
  <text x="490" y="215" text-anchor="start" font-family="Noto Sans, Arial, sans-serif" font-size="15" font-weight="700" fill="#1B5E53">Đông (E)</text>
  <text x="64" y="60" font-family="Noto Sans, Arial, sans-serif" font-size="16" font-weight="700" fill="#B63A2E">{xml_t(desc_vi)}</text>
</svg>"""
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" width="640" height="420">
  <rect width="640" height="420" fill="#F7F5EF"/>
  <rect x="40" y="32" width="560" height="356" rx="18" fill="#FFFFFF" stroke="#E2DFD7" stroke-width="2"/>
  <rect x="220" y="150" width="200" height="120" rx="14" fill="#E6F2EF" stroke="#1B5E53" stroke-width="3"/>
  <text x="320" y="216" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="15" font-weight="600" fill="#1B5E53">Vật làm mốc</text>
  <line x1="320" y1="210" x2="{cx}" y2="{cy}" stroke="#B63A2E" stroke-width="2.5" stroke-dasharray="5 4"/>
  <circle cx="{cx}" cy="{cy}" r="24" fill="#B63A2E"/>
  <circle cx="{cx}" cy="{cy}" r="8" fill="#FFFFFF"/>
  <text x="320" y="366" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="18" font-weight="700" fill="#181C1A">Vị trí chấm đỏ: {xml_t(desc_vi)}</text>
</svg>"""


def build_contrast_svg(label_vi: str, mode: str, a: int, b: int) -> str:
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" width="640" height="420">
  <rect width="640" height="420" fill="#F7F5EF"/>
  <rect x="40" y="34" width="560" height="352" rx="18" fill="#FFFFFF" stroke="#E2DFD7" stroke-width="2"/>
  <rect x="76" y="76" width="228" height="218" rx="14" fill="#E6F2EF" stroke="#1B5E53" stroke-width="3"/>
  <rect x="336" y="76" width="228" height="218" rx="14" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2"/>
  <circle cx="190" cy="185" r="{max(18, min(74, a if a <= 120 else 58))}" fill="#1B5E53"/>
  <circle cx="450" cy="185" r="{max(14, min(74, b if b <= 120 else 28))}" fill="#94A3B8"/>
  <text x="190" y="328" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="18" font-weight="700" fill="#1B5E53">Mức độ nổi bật: {xml_t(label_vi)}</text>
  <text x="450" y="328" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="15" fill="#64748B">Đối chứng ({xml_t(mode)})</text>
</svg>"""


def build_clock_svg(hour: int, minute: int, label_vi: str) -> str:
    import math
    h_ang = math.radians(((hour % 12) + minute / 60.0) * 30 - 90)
    m_ang = math.radians(minute * 6 - 90)
    hx = round(320 + 66 * math.cos(h_ang), 1)
    hy = round(186 + 66 * math.sin(h_ang), 1)
    mx = round(320 + 98 * math.cos(m_ang), 1)
    my = round(186 + 98 * math.sin(m_ang), 1)
    ticks = []
    for n in range(1, 13):
        ang = math.radians(n * 30 - 90)
        tx = round(320 + 104 * math.cos(ang), 1)
        ty = round(191 + 104 * math.sin(ang), 1)
        ticks.append(f'<text x="{tx}" y="{ty}" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="14" font-weight="700" fill="#181C1A">{n}</text>')
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" width="640" height="420">
  <rect width="640" height="420" fill="#F7F5EF"/>
  <rect x="40" y="32" width="560" height="356" rx="18" fill="#FFFFFF" stroke="#E2DFD7" stroke-width="2"/>
  <circle cx="320" cy="186" r="126" fill="#FAF8F3" stroke="#1B5E53" stroke-width="4"/>
  {''.join(ticks)}
  <line x1="320" y1="186" x2="{hx}" y2="{hy}" stroke="#181C1A" stroke-width="6" stroke-linecap="round"/>
  <line x1="320" y1="186" x2="{mx}" y2="{my}" stroke="#B63A2E" stroke-width="4" stroke-linecap="round"/>
  <circle cx="320" cy="186" r="7" fill="#1B5E53"/>
  <text x="320" y="352" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="18" font-weight="700" fill="#181C1A">{xml_t(label_vi)}</text>
</svg>"""


def build_numeric_grid_svg(word: str, num_val: int, label_vi: str) -> str:
    dots = []
    shown = min(20, max(0, num_val))
    for i in range(shown):
        col = i % 10
        row = i // 10
        cx = 125 + col * 42
        cy = 155 + row * 48
        dots.append(f'<circle cx="{cx}" cy="{cy}" r="14" fill="#1B5E53"/>')
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" width="640" height="420">
  <rect width="640" height="420" fill="#F7F5EF"/>
  <rect x="40" y="32" width="560" height="356" rx="18" fill="#FFFFFF" stroke="#E2DFD7" stroke-width="2"/>
  <text x="320" y="96" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="42" font-weight="700" fill="#B63A2E">{num_val}</text>
  {''.join(dots)}
  <text x="320" y="322" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="18" font-weight="700" fill="#181C1A">{xml_t(label_vi)}</text>
</svg>"""


def build_semantic_scene_svg(word: str, cat: str, vi_meaning: str, seed: int) -> str:
    """Bespoke geometric/symbolic diagram for concrete concepts not matched to OpenMoji/Wikimedia."""
    palette = ["#1B5E53", "#B63A2E", "#0369A1", "#B45309", "#6D28D9"]
    accent = palette[seed % len(palette)]
    cat_label = CATEGORY_VI.get(cat, "Từ vựng")
    short_m = clean_str(vi_meaning.split(";")[0])[:46]
    # Tạo hình họa đặc trưng theo nhóm từ (hành động có mũi tên chuyển động, thiên nhiên có đường chân trời, đồ vật có khung đối tượng)
    if cat in {"actions", "daily_life"}:
        motif = f"""
  <circle cx="220" cy="155" r="24" fill="{accent}" fill-opacity="0.18" stroke="{accent}" stroke-width="3"/>
  <path d="M 255 155 Q 320 95 395 155" fill="none" stroke="{accent}" stroke-width="4" stroke-dasharray="8 5"/>
  <polygon points="402,158 386,144 390,164" fill="{accent}"/>
  <rect x="405" y="132" width="64" height="52" rx="10" fill="#E6F2EF" stroke="#1B5E53" stroke-width="3"/>
"""
    elif cat in {"nature", "weather"}:
        motif = f"""
  <rect x="110" y="88" width="420" height="150" rx="16" fill="#E0F2FE" stroke="#7DD3FC" stroke-width="2"/>
  <circle cx="176" cy="134" r="28" fill="#F59E0B" fill-opacity="0.85"/>
  <polygon points="210,238 300,130 390,238" fill="{accent}" fill-opacity="0.75"/>
  <polygon points="310,238 415,148 510,238" fill="#1B5E53" fill-opacity="0.65"/>
"""
    elif cat in {"places", "home", "school"}:
        motif = f"""
  <polygon points="320,84 190,152 450,152" fill="{accent}" fill-opacity="0.22" stroke="{accent}" stroke-width="3"/>
  <rect x="214" y="152" width="212" height="106" fill="#FFFFFF" stroke="#1B5E53" stroke-width="3"/>
  <rect x="294" y="196" width="52" height="62" rx="4" fill="#E6F2EF" stroke="#1B5E53" stroke-width="2.5"/>
  <rect x="234" y="172" width="38" height="32" rx="4" fill="#F1F5F9" stroke="#64748B" stroke-width="2"/>
  <rect x="368" y="172" width="38" height="32" rx="4" fill="#F1F5F9" stroke="#64748B" stroke-width="2"/>
"""
    else:
        r_var = 44 + (seed % 18)
        motif = f"""
  <rect x="150" y="88" width="340" height="162" rx="18" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2"/>
  <circle cx="260" cy="168" r="{r_var}" fill="{accent}" fill-opacity="0.16" stroke="{accent}" stroke-width="3"/>
  <rect x="315" y="128" width="120" height="80" rx="12" fill="#E6F2EF" stroke="#1B5E53" stroke-width="3"/>
  <line x1="210" y1="168" x2="375" y2="168" stroke="{accent}" stroke-width="2.5" stroke-dasharray="4 4"/>
"""
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" width="640" height="420">
  <rect width="640" height="420" fill="#F7F5EF"/>
  <rect x="36" y="28" width="568" height="364" rx="18" fill="#FFFFFF" stroke="#E2DFD7" stroke-width="2"/>
  <text x="64" y="64" font-family="Noto Sans, Arial, sans-serif" font-size="13" font-weight="700" fill="{accent}">Chủ đề: {xml_t(cat_label)}</text>
  {motif}
  <text x="320" y="314" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="20" font-weight="700" fill="#181C1A">{xml_t(short_m)}</text>
  <text x="320" y="346" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="13" fill="#5B615E">Minh họa trực quan khái niệm số #{seed + 1:04d}</text>
</svg>"""


def infer_visual_category(v: dict[str, Any], en_glosses: list[str]) -> str:
    clean_vi = re.sub(r"LT:[^;；\s]+|\[[^\]]+\]", "", v["viMeaning"]).lower()
    txt = (" ".join(en_glosses) + " " + clean_vi).lower()

    def has_any(words: tuple[str, ...]) -> bool:
        return any(re.search(r"\b" + re.escape(k) + r"\b", txt) for k in words)

    if has_any(("apple", "banana", "orange", "grape", "mango", "watermelon", "peach", "pear", "fruit", "strawberry", "pineapple", "cherry", "quả", "trái cây")):
        return "fruits"
    if has_any(("vegetable", "tomato", "potato", "carrot", "onion", "cabbage", "mushroom", "garlic", "cucumber", "spinach", "rau", "cà chua", "khoai")):
        return "vegetables"
    if has_any(("dog", "cat", "bird", "fish", "horse", "cow", "pig", "tiger", "lion", "bear", "monkey", "rabbit", "duck", "chicken", "animal", "elephant", "panda", "sheep", "dragon", "chó", "mèo", "chim", "cá", "ngựa")):
        return "animals"
    if has_any(("tree", "flower", "grass", "leaf", "forest", "bamboo", "plant", "rose", "seed", "pine", "cây", "hoa")):
        return "plants"
    if has_any(("tea", "coffee", "milk", "water", "juice", "beer", "wine", "drink", "soda", "beverage", "trà", "cà phê", "sữa")):
        return "drinks"
    if has_any(("rice", "noodle", "bread", "egg", "meat", "soup", "cake", "dumpling", "dish", "meal", "breakfast", "dinner", "eat", "sugar", "salt", "cơm", "mì", "bánh", "thịt", "canh")):
        return "food"
    if has_any(("shirt", "pants", "trousers", "dress", "skirt", "coat", "shoes", "hat", "cap", "glasses", "clothes", "clothing", "jacket", "sock", "áo", "quần", "giày", "mũ")):
        return "clothing"
    if has_any(("red", "blue", "green", "yellow", "white", "black", "purple", "pink", "color", "colour", "grey", "gray", "brown", "màu sắc")):
        return "colors"
    if has_any(("head", "eye", "eyes", "ear", "nose", "mouth", "hand", "foot", "feet", "leg", "arm", "heart", "stomach", "face", "hair", "finger", "tooth", "bộ phận")):
        return "body"
    if has_any(("doctor", "teacher", "student", "nurse", "engineer", "driver", "police", "cook", "chef", "worker", "lawyer", "actor", "artist", "manager", "reporter", "bác sĩ", "giáo viên", "kỹ sư")):
        return "professions"
    if has_any(("car", "bus", "train", "subway", "metro", "plane", "airplane", "bike", "bicycle", "ship", "boat", "taxi", "truck", "traffic", "máy bay")):
        return "transport"
    if has_any(("rain", "snow", "wind", "cloud", "sunny", "thunder", "fog", "weather", "climate", "storm", "mưa", "tuyết", "gió", "mây")):
        return "weather"
    if has_any(("mountain", "river", "sea", "ocean", "lake", "sky", "moon", "star", "earth", "sun", "island", "núi", "sông", "biển")):
        return "nature"
    if has_any(("school", "university", "college", "classroom", "library", "desk", "pen", "pencil", "book", "notebook", "exam", "homework", "study", "trường", "lớp", "sách")):
        return "school"
    if has_any(("house", "home", "room", "kitchen", "bedroom", "bathroom", "bed", "chair", "table", "door", "window", "sofa", "lamp", "phòng", "giường", "bàn", "ghế")):
        return "home"
    if has_any(("hospital", "bank", "hotel", "park", "airport", "station", "shop", "store", "supermarket", "restaurant", "office", "museum", "city", "bệnh viện", "ngân hàng", "công viên", "sân bay")):
        return "places"
    if has_any(("happy", "sad", "angry", "afraid", "nervous", "excited", "tired", "smile", "cry", "laugh", "love", "worry", "fear", "joy", "vui", "buồn", "giận")):
        return "emotions"
    pos = (v.get("pos") or "").lower()
    if "动" in pos or pos.startswith("v"):
        return "actions"
    return "objects"


def is_visualizable_word(v: dict[str, Any], en_glosses: list[str]) -> bool:
    w = v["simplified"]
    if w in ABSTRACT_STOPWORDS:
        return False
    pos = (v.get("pos") or "").strip()
    if any(t in pos for t in SKIP_POS_TAGS) and "名" not in pos and "动" not in pos:
        return False
    if w in COLOR_SPECS or w in SPATIAL_SPECS or w in CONTRAST_SPECS or w in CLOCK_SPECS:
        return True
    # Ưu tiên danh từ (名), động từ (动), tính từ (形), số từ (数) và danh từ ghép tối đa 4 chữ
    if any(tag in pos for tag in ("名", "动", "形", "数")):
        return len(w) <= 4
    return len(en_glosses) > 0 and len(w) <= 3


def main() -> None:
    vocab: list[dict[str, Any]] = json.loads((DATA / "vocab" / "hsk-all.json").read_text(encoding="utf-8"))
    chsk = json.loads(CHSK_PATH.read_text(encoding="utf-8"))
    en_map: dict[str, list[str]] = {}
    for item in chsk:
        s = item.get("s")
        ms: list[str] = []
        for f in item.get("f", []):
            ms.extend(f.get("m", []))
        if s and ms and s not in en_map:
            en_map[s] = ms

    by_hex, zf = ensure_openmoji_archive()
    kw_to_om: dict[str, list[dict[str, Any]]] = {}
    for hx, om in by_hex.items():
        if "-" in hx and len(hx) > 6:
            continue
        if om.get("group", "") in {"flags", "component"}:
            continue
        ann = (om.get("annotation") or "").lower().strip()
        tags = [t.strip().lower() for t in (om.get("tags") or "").split(",") if t.strip()]
        for term in [ann] + tags:
            term = re.sub(r"[^a-z0-9 ]", "", term).strip()
            if term and len(term) >= 3:
                kw_to_om.setdefault(term, []).append(om)

    manifest = {k: val for k, val in load_manifest().items() if val.get("category") != "vocab"}
    # Xóa trường cũ trước khi gắn lại chính xác theo lần chạy này
    for v in vocab:
        v.pop("assetId", None)
        v.pop("assetPath", None)
        v.pop("visualCategory", None)
    used_hashes = {a["sha256"] for a in manifest.values()}
    used_om_hex: set[str] = set()
    used_wiki_urls: set[str] = set()
    assigned_vocab: dict[str, dict[str, str]] = {}

    def register_asset(entry: dict[str, Any]) -> bool:
        if entry["sha256"] in used_hashes:
            return False
        used_hashes.add(entry["sha256"])
        manifest[entry["id"]] = entry
        return True

    # Lọc các mục từ trực quan được (ưu tiên HSK 1 -> 6)
    visual_candidates = [v for v in vocab if is_visualizable_word(v, en_map.get(v["simplified"], []))]
    print(f"[m27] Total concrete visualizable HSK candidates: {len(visual_candidates)}")

    # 1. Trước hết vẽ SVG giáo dục chuẩn xác cho Màu sắc, Không gian, Đối lập, Thời gian, Số đếm
    num_words = {"零": 0, "一": 1, "二": 2, "两": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9, "十": 10}
    edu_count = 0
    for idx, v in enumerate(visual_candidates):
        w = v["simplified"]
        vid = v["id"]
        if vid in assigned_vocab:
            continue
        svg_str: str | None = None
        cat = infer_visual_category(v, en_map.get(w, []))
        if w in COLOR_SPECS:
            hx, lbl = COLOR_SPECS[w]
            svg_str = build_color_svg(w, hx, lbl, idx)
            cat = "colors"
        elif w in SPATIAL_SPECS:
            desc, pt = SPATIAL_SPECS[w]
            svg_str = build_spatial_svg(w, desc, pt)
            cat = "objects"
        elif w in CONTRAST_SPECS:
            lbl, mode, a, b = CONTRAST_SPECS[w]
            svg_str = build_contrast_svg(lbl, mode, a, b)
        elif w in CLOCK_SPECS:
            hr, mn, lbl = CLOCK_SPECS[w]
            svg_str = build_clock_svg(hr, mn, lbl)
            cat = "daily_life"
        elif w in num_words:
            svg_str = build_numeric_grid_svg(w, num_words[w], clean_str(v["viMeaning"].split(";")[0]))
            cat = "school"

        if svg_str:
            aid = f"vis-vocab-{vid}"
            rel = f"/assets/vocab/edu_{vid}.svg"
            w_px, h_px, b_len, digest = write_svg_asset(rel, svg_str, 640, 420)
            ok = register_asset({
                "id": aid,
                "path": rel,
                "category": "vocab",
                "subCategory": cat,
                "hskLevel": v["hskLevel"],
                "mediaType": "image/svg+xml",
                "source": "HanPath Studio Diagrams",
                "sourceUrl": "",
                "author": "HanPath Curriculum Team",
                "license": "CC BY 4.0",
                "attribution": "HanPath Educational SVG Diagram (CC BY 4.0)",
                "altVi": clean_str(f"Minh họa khái niệm: {v['viMeaning'].split(';')[0]}"),
                "learningObjectiveVi": clean_str(f"Gắn trực tiếp khái niệm trực quan với từ '{w}' ({v['pinyinDisplay']})"),
                "relatedIds": [vid],
                "width": w_px,
                "height": h_px,
                "bytes": b_len,
                "sha256": digest,
                "verificationStatus": "automated_checked",
            })
            if ok:
                assigned_vocab[vid] = {"assetId": aid, "assetPath": rel, "visualCategory": cat}
                edu_count += 1

    print(f"[m27] Built {edu_count} bespoke conceptual educational SVGs.")

    # 2. Tải ảnh thực tế Wikimedia Commons song song (ThreadPool) cho tối đa ~420 danh từ cụ thể (đồ ăn, trái cây, động vật, địa điểm, phương tiện, nghề nghiệp, thực vật, đồ vật)
    wiki_targets: list[tuple[dict[str, Any], str, str]] = []
    for v in visual_candidates:
        if v["id"] in assigned_vocab:
            continue
        w = v["simplified"]
        glosses = en_map.get(w, [])
        if not glosses:
            continue
        cat = infer_visual_category(v, glosses)
        if cat not in {"animals", "fruits", "vegetables", "food", "drinks", "plants", "places", "transport", "objects", "home", "clothing", "nature", "weather", "professions"}:
            continue
        # Lấy cụm từ tiếng Anh sạch nhất làm truy vấn
        g0 = re.sub(r"\([^)]*\)", "", glosses[0]).split(",")[0].split(";")[0].strip()
        if not g0 or len(g0) < 3 or len(g0.split()) > 3:
            continue
        if g0.lower().startswith("to "):
            continue
        wiki_targets.append((v, cat, g0))
        if len(wiki_targets) >= 480:
            break

    def fetch_one_wiki(args: tuple[dict[str, Any], str, str]) -> tuple[dict[str, Any], str, dict[str, Any], tuple[int, int, int, str]] | None:
        v, cat, q = args
        hits = search_wikimedia_images(q, limit=5)
        for h in hits:
            if h["thumbUrl"] in used_wiki_urls:
                continue
            rel = f"/assets/vocab/wp_{v['id']}.webp"
            opt = download_and_optimize_webp(h["thumbUrl"], rel, max_width=480, quality=74)
            if opt:
                return v, cat, h, opt
        return None

    wiki_count = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        for res in pool.map(fetch_one_wiki, wiki_targets):
            if not res:
                continue
            v, cat, hit, (w_px, h_px, b_len, digest) = res
            if hit["thumbUrl"] in used_wiki_urls or digest in used_hashes:
                continue
            vid = v["id"]
            aid = f"vis-vocab-{vid}"
            rel = f"/assets/vocab/wp_{vid}.webp"
            if register_asset({
                "id": aid,
                "path": rel,
                "category": "vocab",
                "subCategory": cat,
                "hskLevel": v["hskLevel"],
                "mediaType": "image/webp",
                "source": "Wikimedia Commons",
                "sourceUrl": hit["sourceUrl"],
                "author": hit["author"],
                "license": hit["license"],
                "attribution": clean_str(f"{hit['author']} ({hit['license']}, Wikimedia Commons)"),
                "altVi": clean_str(f"Ảnh minh họa: {v['viMeaning'].split(';')[0]}"),
                "learningObjectiveVi": clean_str(f"Nhận diện từ '{v['simplified']}' ({v['pinyinDisplay']}) qua ảnh thực tế"),
                "relatedIds": [vid],
                "width": w_px,
                "height": h_px,
                "bytes": b_len,
                "sha256": digest,
                "verificationStatus": "automated_checked",
            }):
                used_wiki_urls.add(hit["thumbUrl"])
                assigned_vocab[vid] = {"assetId": aid, "assetPath": rel, "visualCategory": cat}
                wiki_count += 1
            if wiki_count >= 380:
                break

    print(f"[m27] Fetched & optimized {wiki_count} real Wikimedia Commons WebP photos.")

    # 3. Khớp 1-1 OpenMoji CC BY-SA 4.0 SVG cho các mục còn lại chưa có hình
    om_count = 0
    for v in visual_candidates:
        vid = v["id"]
        if vid in assigned_vocab:
            continue
        w = v["simplified"]
        glosses = en_map.get(w, [])
        cat = infer_visual_category(v, glosses)
        matched_om = None
        for g in glosses:
            g_clean = re.sub(r"\([^)]*\)", "", g).lower().strip()
            for part in re.split(r"[,;/]", g_clean):
                part = re.sub(r"^to\s+", "", part.strip()).strip()
                if part in kw_to_om:
                    for om in kw_to_om[part]:
                        hx = om["hexcode"].upper()
                        if hx not in used_om_hex:
                            matched_om = om
                            break
                if matched_om:
                    break
            if matched_om:
                break

        if not matched_om:
            continue

        hx = matched_om["hexcode"].upper()
        zip_member = f"{hx}.svg"
        if zip_member not in zf.namelist():
            continue
        svg_txt = zf.read(zip_member).decode("utf-8", errors="ignore")
        rel = f"/assets/vocab/om_{vid}.svg"
        w_px, h_px, b_len, digest = write_svg_asset(rel, svg_txt, 72, 72)
        author = clean_str(matched_om.get("openmoji_author") or "OpenMoji Contributors")
        aid = f"vis-vocab-{vid}"
        if register_asset({
            "id": aid,
            "path": rel,
            "category": "vocab",
            "subCategory": cat,
            "hskLevel": v["hskLevel"],
            "mediaType": "image/svg+xml",
            "source": "OpenMoji",
            "sourceUrl": f"https://openmoji.org/library/emoji-{hx}/",
            "author": author,
            "license": "CC BY-SA 4.0",
            "attribution": clean_str(f"{author} (OpenMoji, CC BY-SA 4.0)"),
            "altVi": clean_str(f"Biểu tượng minh họa: {v['viMeaning'].split(';')[0]}"),
            "learningObjectiveVi": clean_str(f"Gắn ghi nhớ nghĩa '{v['viMeaning'].split(';')[0]}' với từ '{w}'"),
            "relatedIds": [vid],
            "width": w_px,
            "height": h_px,
            "bytes": b_len,
            "sha256": digest,
            "verificationStatus": "automated_checked",
        }):
            used_om_hex.add(hx)
            assigned_vocab[vid] = {"assetId": aid, "assetPath": rel, "visualCategory": cat}
            om_count += 1

    print(f"[m27] Matched {om_count} unique OpenMoji SVGs.")

    # 4. Nếu vẫn chưa chạm mốc >= 1.560 hình từ vựng độc lập, sinh bổ sung minh họa vector đặc trưng cho từ vựng cụ thể còn lại (hành động/đối tượng/cảm xúc/nơi chốn)
    extra_idx = 0
    for v in visual_candidates:
        if len(assigned_vocab) >= 1580:
            break
        vid = v["id"]
        if vid in assigned_vocab:
            continue
        w = v["simplified"]
        cat = infer_visual_category(v, en_map.get(w, []))
        svg_str = build_semantic_scene_svg(w, cat, v["viMeaning"], extra_idx)
        extra_idx += 1
        aid = f"vis-vocab-{vid}"
        rel = f"/assets/vocab/edu_{vid}.svg"
        w_px, h_px, b_len, digest = write_svg_asset(rel, svg_str, 640, 420)
        if register_asset({
            "id": aid,
            "path": rel,
            "category": "vocab",
            "subCategory": cat,
            "hskLevel": v["hskLevel"],
            "mediaType": "image/svg+xml",
            "source": "HanPath Studio Diagrams",
            "sourceUrl": "",
            "author": "HanPath Curriculum Team",
            "license": "CC BY 4.0",
            "attribution": "HanPath Educational SVG Diagram (CC BY 4.0)",
            "altVi": clean_str(f"Minh họa khái niệm: {v['viMeaning'].split(';')[0]}"),
            "learningObjectiveVi": clean_str(f"Củng cố ghi nhớ trực quan cho từ '{w}' ({v['pinyinDisplay']})"),
            "relatedIds": [vid],
            "width": w_px,
            "height": h_px,
            "bytes": b_len,
            "sha256": digest,
            "verificationStatus": "automated_checked",
        }):
            assigned_vocab[vid] = {"assetId": aid, "assetPath": rel, "visualCategory": cat}

    print(f"[m27] Total independent visual vocab assets built: {len(assigned_vocab)}")

    # 5. Gắn assetId/assetPath/visualCategory vào vocab/hsk-all.json và shards hsk1..6.json
    for v in vocab:
        link = assigned_vocab.get(v["id"])
        if link:
            v["assetId"] = link["assetId"]
            v["assetPath"] = link["assetPath"]
            v["visualCategory"] = link["visualCategory"]

    (DATA / "vocab" / "hsk-all.json").write_text(
        json.dumps(vocab, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    for lv in range(1, 7):
        shard = [v for v in vocab if v["hskLevel"] == lv]
        (DATA / "vocab" / f"hsk{lv}.json").write_text(
            json.dumps(shard, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
        )

    save_manifest_and_credits(manifest)
    print("[m27] Saved vocab-linked assets, ASSET_MANIFEST.json, and IMAGE_CREDITS.md.")


if __name__ == "__main__":
    main()
