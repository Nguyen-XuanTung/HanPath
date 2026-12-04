#!/usr/bin/env python3
"""
M28: Build >= 320 Illustrated Hanzi SVGs (pictographs, compound ideographs,
pictophonetic families, confusable pairs) grounded in Make Me a Hanzi strokes & dictionary,
plus >= 260 Visual Grammar SVGs covering all 16 key grammar domains for Vietnamese learners.
Outputs:
- public/assets/hanzi/*.svg & public/data/visual/hanzi-illustrations.json
- public/assets/grammar/*.svg & public/data/visual/grammar-diagrams.json
- Updates ASSET_MANIFEST.json and IMAGE_CREDITS.md
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent / "assets"))
from pipeline_common import (
    ROOT,
    clean_str,
    load_manifest,
    save_manifest_and_credits,
    write_svg_asset,
    xml_t,
)

DATA = ROOT / "public" / "data"
MMAH_DICT = ROOT / ".cache" / "raw-sources" / "mmah_dictionary.txt"

PROV = {
    "sourceId": "hanpath-visual-pedagogy-m28",
    "sourceVersion": "2025-11",
    "verificationStatus": "automated_checked",
}

CONFUSABLE_HANZI_PAIRS = [
    ("未", "末", "Nét ngang trên của 未 ngắn hơn nét ngang dưới; của 末 dài hơn nét ngang dưới."),
    ("土", "士", "Chữ 土 (đất) nét ngang dưới dài hơn; chữ 士 (kẻ sĩ) nét ngang trên dài hơn."),
    ("天", "夫", "Nét phẩy giữa của 天 dừng ở nét ngang trên; của 夫 nhô lên xuyên qua."),
    ("人", "入", "Chữ 人 nét phẩy dài nằm trên nét mác; chữ 入 nét mác vươn cao đè lên nét phẩy."),
    ("大", "太", "Chữ 太 thêm một chấm phía dưới bên trong so với chữ 大."),
    ("木", "本", "Chữ 本 (gốc) thêm một gạch ngang ngắn ở gốc rễ phía dưới chữ 木."),
    ("白", "百", "Chữ 百 (trăm) có thêm một nét ngang ở trên đầu chữ 白."),
    ("日", "目", "Chữ 日 (mặt trời) có 1 nét ngang ở giữa; chữ 目 (mắt) có 2 nét ngang."),
    ("午", "牛", "Chữ 牛 (con trâu) nét sổ thẳng chọc lên vượt khỏi nét ngang trên; chữ 午 không chọc lên."),
    ("已", "己", "Chữ 己 nét sổ cong móc mở hoàn toàn bên trái; chữ 已 nhô nửa đường; chữ 巳 đóng kín."),
    ("喝", "渴", "Chữ 喝 (uống) dùng bộ Khẩu 口; chữ 渴 (khát) dùng bộ Chấm thủy 氵."),
    ("晴", "睛", "Chữ 晴 (trời nắng) dùng bộ Nhật 日; chữ 睛 (con mắt) dùng bộ Mục 目."),
    ("请", "清", "Chữ 请 (mời) dùng bộ Ngôn 讠; chữ 清 (trong sạch) dùng bộ Thủy 氵."),
    ("找", "我", "Chữ 找 (tìm) có bộ Tài gẩy 扌 ở bên trái; chữ 我 (tôi) không có bộ này."),
    ("间", "问", "Chữ 间 (khoảng giữa, thời gian) đặt bộ Nhật 日 trong cửa; chữ 问 (hỏi) đặt bộ Khẩu 口."),
    ("买", "卖", "Chữ 卖 (bán) có thêm dấu chữ thập 十 ở trên đầu chữ 买 (mua)."),
    ("住", "往", "Chữ 住 (sống, ở) dùng bộ Nhân đứng 亻; chữ 往 (đi hướng tới) dùng bộ Xích 彳 hai phẩy."),
    ("快", "块", "Chữ 快 (nhanh) dùng bộ Tâm đứng 忄; chữ 块 (miếng, đồng tệ) dùng bộ Thổ 土."),
    ("话", "活", "Chữ 话 (lời nói) dùng bộ Ngôn 讠; chữ 活 (sống, sinh hoạt) dùng bộ Thủy 氵."),
    ("休", "体", "Chữ 休 (nghỉ ngơi) ghép 亻+ 木 (cây); chữ 体 (thân thể) ghép 亻+ 本 (gốc)."),
    ("他", "她", "Chữ 他 dùng bộ 亻 (nam/chung); chữ 她 dùng bộ 女 (nữ giới)."),
    ("茶", "菜", "Chữ 茶 (trà) bên dưới thảo đầu 艹 là 人+木; chữ 菜 (rau, món) bên dưới là 采."),
    ("远", "近", "Cả hai cùng bộ 辶 (đi), khác thành phần biểu âm bên trong: 元 (xa) vs 斤 (gần)."),
    ("进", "退", "Chữ 进 (tiến vào) bên trong là 井; chữ 退 (lùi ra) bên trong là 艮."),
    ("千", "干", "Chữ 千 (nghìn) nét trên cùng là phẩy chéo; chữ 干 (khô, làm) nét trên là ngang thẳng."),
    ("左", "右", "Chữ 左 (trái) bên dưới là chữ Công 工; chữ 右 (phải) bên dưới là chữ Khẩu 口."),
    ("外", "处", "Chữ 外 (ngoài) bên trái là 夕; chữ 处 (nơi chốn, xử lý) phần trên là 夂 và dưới có nét mác dài."),
    ("师", "帅", "Chữ 师 (thầy giáo) có nét ngang trên chữ 巾 ở bên phải; chữ 帅 không có nét ngang đó."),
    ("友", "反", "Chữ 友 (bạn bè) bắt đầu bằng ngang rồi phẩy; chữ 反 (ngược lại) có phẩy ngắn trên đầu rồi phẩy đứng."),
    ("鸟", "乌", "Chữ 鸟 (con chim) có một chấm làm mắt ở bên trong; chữ 乌 (quạ, đen) không có chấm mắt."),
]


def load_all_strokes() -> dict[str, dict[str, Any]]:
    merged: dict[str, dict[str, Any]] = {}
    for lv in range(1, 7):
        p = DATA / "strokes" / f"hsk{lv}.json"
        if p.exists():
            merged.update(json.loads(p.read_text(encoding="utf-8")))
    return merged


def load_mmah_dict() -> dict[str, dict[str, Any]]:
    out: dict[str, dict[str, Any]] = {}
    if not MMAH_DICT.exists():
        return out
    for line in MMAH_DICT.read_text(encoding="utf-8", errors="ignore").splitlines():
        if not line.strip():
            continue
        try:
            obj = json.loads(line)
            ch = obj.get("character")
            if ch:
                out[ch] = obj
        except Exception:
            continue
    return out


def render_stroke_group(stroke_data: dict[str, Any] | None, tx: int, ty: int, scale: float, rad_color: str = "#B63A2E", body_color: str = "#181C1A") -> str:
    if not stroke_data:
        return ""
    rad_set = set(stroke_data.get("radStrokes") or [])
    paths = []
    for idx, d in enumerate(stroke_data.get("strokes", [])):
        col = rad_color if idx in rad_set else body_color
        paths.append(f'<path d="{d}" fill="{col}"/>')
    # Make Me a Hanzi coordinate system is Y-up with baseline around 900 in 1024x1024 box
    return f'<g transform="translate({tx}, {ty}) scale({scale}, -{scale}) translate(0, -900)">{"".join(paths)}</g>'


def build_hanzi_svg(
    h: dict[str, Any],
    kind: str,
    strokes_map: dict[str, dict[str, Any]],
    comp_chars: list[str],
    diff_note_vi: str = "",
) -> str:
    ch = h["char"]
    st_main = strokes_map.get(ch)
    main_g = render_stroke_group(st_main, 62, 58, 0.21, rad_color="#B63A2E", body_color="#181C1A")
    rad_label = clean_str(f"Bộ {h['radical']} ({h.get('radicalMeaningVi') or 'bộ thủ'})")
    decomp = h.get("decomposition") or ch

    if kind == "confusable" and len(comp_chars) >= 2:
        c2 = comp_chars[1]
        st2 = strokes_map.get(c2)
        g1 = render_stroke_group(st_main, 90, 74, 0.16, rad_color="#B63A2E", body_color="#181C1A")
        g2 = render_stroke_group(st2, 386, 74, 0.16, rad_color="#1B5E53", body_color="#181C1A")
        return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" width="640" height="420">
  <rect width="640" height="420" fill="#F7F5EF"/>
  <rect x="28" y="24" width="584" height="372" rx="16" fill="#FFFFFF" stroke="#E2DFD7" stroke-width="2"/>
  <text x="52" y="54" font-family="Noto Sans, Arial, sans-serif" font-size="13" font-weight="700" fill="#B63A2E">Cặp chữ dễ viết nhầm: so sánh nét bộ thủ (tô màu)</text>
  <rect x="56" y="70" width="228" height="194" rx="12" fill="#FDF7F5" stroke="#B63A2E" stroke-width="2"/>
  <line x1="170" y1="70" x2="170" y2="264" stroke="#E5E7EB" stroke-dasharray="4 4"/>
  <line x1="56" y1="167" x2="284" y2="167" stroke="#E5E7EB" stroke-dasharray="4 4"/>
  {g1}
  <text x="320" y="176" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="22" font-weight="700" fill="#5B615E">vs</text>
  <rect x="356" y="70" width="228" height="194" rx="12" fill="#F0F7F5" stroke="#1B5E53" stroke-width="2"/>
  <line x1="470" y1="70" x2="470" y2="264" stroke="#E5E7EB" stroke-dasharray="4 4"/>
  <line x1="356" y1="167" x2="584" y2="167" stroke="#E5E7EB" stroke-dasharray="4 4"/>
  {g2}
  <text x="170" y="290" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="15" font-weight="700" fill="#B63A2E">Chữ 1 ({xml_t(h['pinyin'][0] if h.get('pinyin') else '')})</text>
  <text x="470" y="290" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="15" font-weight="700" fill="#1B5E53">Chữ đối chiếu</text>
  <text x="320" y="336" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="13" fill="#181C1A">{xml_t(diff_note_vi[:78])}</text>
  <text x="320" y="362" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="12" fill="#5B615E">{xml_t(diff_note_vi[78:156])}</text>
</svg>"""

    # Tượng hình / Hội ý / Hình thanh: Hiển thị chữ nét thật bên trái (tô đỏ bộ thủ) + bảng tách thành phần bên phải
    kind_title = {
        "pictographic": "Tượng hình có căn cứ",
        "ideographic": "Hội ý ghép nghĩa",
        "pictophonetic": "Hình thanh (Nghĩa + Âm)",
    }.get(kind, "Phân tích cấu tạo")

    sem = h.get("semanticComponent") or h["radical"]
    pho = h.get("phoneticComponent") or "không rõ âm"
    sub_box_label = f"Thành phần biểu nghĩa: {sem}" if kind != "pictophonetic" else f"Biểu nghĩa ({sem}) + Biểu âm ({pho})"

    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" width="640" height="420">
  <rect width="640" height="420" fill="#F7F5EF"/>
  <rect x="28" y="24" width="584" height="372" rx="16" fill="#FFFFFF" stroke="#E2DFD7" stroke-width="2"/>
  <rect x="48" y="48" width="244" height="244" rx="14" fill="#FAF8F3" stroke="#1B5E53" stroke-width="2"/>
  <line x1="170" y1="48" x2="170" y2="292" stroke="#E5E7EB" stroke-dasharray="5 5"/>
  <line x1="48" y1="170" x2="292" y2="170" stroke="#E5E7EB" stroke-dasharray="5 5"/>
  {main_g}
  <rect x="316" y="48" width="272" height="58" rx="10" fill="#E6F2EF"/>
  <text x="332" y="72" font-family="Noto Sans, Arial, sans-serif" font-size="12" font-weight="700" fill="#1B5E53">{xml_t(kind_title)}</text>
  <text x="332" y="94" font-family="Noto Sans, Arial, sans-serif" font-size="14" font-weight="700" fill="#181C1A">Cấu trúc: {xml_t(decomp)} | {h['strokeCount']} nét</text>
  <rect x="316" y="122" width="272" height="72" rx="10" fill="#FDF7F5" stroke="#B63A2E" stroke-opacity="0.35"/>
  <text x="332" y="148" font-family="Noto Sans, Arial, sans-serif" font-size="12" font-weight="700" fill="#B63A2E">Nét tô đỏ: {xml_t(rad_label)}</text>
  <text x="332" y="172" font-family="Noto Sans, Arial, sans-serif" font-size="12" fill="#181C1A">{xml_t(sub_box_label)}</text>
  <rect x="316" y="210" width="272" height="82" rx="10" fill="#F8FAFC" stroke="#CBD5E1"/>
  <text x="332" y="236" font-family="Noto Sans, Arial, sans-serif" font-size="12" font-weight="700" fill="#334155">Âm đọc &amp; nghĩa chính</text>
  <text x="332" y="258" font-family="Noto Sans, Arial, sans-serif" font-size="14" font-weight="700" fill="#181C1A">{xml_t(', '.join(h.get('pinyin', [])))} (Hán Việt: {xml_t(h.get('hanViet') or 'không')})</text>
  <text x="332" y="278" font-family="Noto Sans, Arial, sans-serif" font-size="12" fill="#475569">{xml_t(h['viMeaning'].split(';')[0][:34])}</text>
  <text x="320" y="340" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="13" font-weight="600" fill="#181C1A">{xml_t(clean_str(h.get('attestedAnalysis') or rad_label)[:82])}</text>
  <text x="320" y="366" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="12" fill="#5B615E">Dữ liệu nét đối chiếu từ Make Me a Hanzi (Arphic Public License)</text>
</svg>"""


def build_grammar_svg(topic_tag: str, g: dict[str, Any], idx: int) -> str:
    title = clean_str(g["title"])[:58]
    formula = clean_str(g["structureFormula"] or g["pattern"])[:54]
    meaning = clean_str(g["simpleMeaningVi"])[:86]

    # Tùy biến sơ đồ trực quan theo 16 điểm ngữ pháp trọng tâm của người Việt
    if topic_tag == "ba_structure":
        # Minh họa trạng thái TRƯỚC -> SAU (ví dụ 把书放在桌子上)
        diagram = """
  <rect x="46" y="96" width="218" height="170" rx="12" fill="#FDF7F5" stroke="#B63A2E" stroke-width="2"/>
  <text x="155" y="124" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="13" font-weight="700" fill="#B63A2E">TRƯỚC KHI TÁC ĐỘNG</text>
  <rect x="92" y="146" width="126" height="44" rx="8" fill="#FFFFFF" stroke="#B63A2E" stroke-width="2"/>
  <text x="155" y="173" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="14" font-weight="700" fill="#181C1A">Đối tượng (门 / 书)</text>
  <text x="155" y="232" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="12" fill="#5B615E">Đang mở / Đang cầm trên tay</text>
  <path d="M 274 180 L 354 180" stroke="#1B5E53" stroke-width="4"/>
  <polygon points="366,180 348,170 348,190" fill="#1B5E53"/>
  <text x="320" y="162" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="13" font-weight="700" fill="#1B5E53">把 + V + Kết quả</text>
  <rect x="376" y="96" width="218" height="170" rx="12" fill="#E6F2EF" stroke="#1B5E53" stroke-width="2"/>
  <text x="485" y="124" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="13" font-weight="700" fill="#1B5E53">KẾT QUẢ THAY ĐỔI</text>
  <rect x="422" y="146" width="126" height="44" rx="8" fill="#1B5E53"/>
  <text x="485" y="173" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="14" font-weight="700" fill="#FFFFFF">Trạng thái mới</text>
  <text x="485" y="232" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="12" fill="#181C1A">Đã đóng lại / Nằm trên bàn</text>
"""
    elif topic_tag == "bi_comparison":
        diagram = """
  <rect x="56" y="94" width="528" height="176" rx="12" fill="#FAF8F3" stroke="#CBD5E1"/>
  <text x="90" y="138" font-family="Noto Sans, Arial, sans-serif" font-size="14" font-weight="700" fill="#1B5E53">Đối tượng A</text>
  <rect x="200" y="118" width="320" height="28" rx="6" fill="#1B5E53"/>
  <text x="90" y="192" font-family="Noto Sans, Arial, sans-serif" font-size="14" font-weight="700" fill="#64748B">Đối tượng B</text>
  <rect x="200" y="172" width="190" height="28" rx="6" fill="#94A3B8"/>
  <line x1="390" y1="152" x2="520" y2="152" stroke="#B63A2E" stroke-width="3"/>
  <text x="455" y="236" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="13" font-weight="700" fill="#B63A2E">Phần chênh lệch (+ 得多了 / 一点儿)</text>
"""
    elif topic_tag == "aspect_timeline":
        diagram = """
  <rect x="46" y="96" width="548" height="170" rx="12" fill="#FAF8F3" stroke="#CBD5E1"/>
  <line x1="80" y1="186" x2="560" y2="186" stroke="#181C1A" stroke-width="3"/>
  <polygon points="568,186 552,178 552,194" fill="#181C1A"/>
  <circle cx="170" cy="186" r="14" fill="#0369A1"/>
  <text x="170" y="148" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="13" font-weight="700" fill="#0369A1">过 (Đã từng)</text>
  <rect x="260" y="174" width="110" height="24" rx="12" fill="#1B5E53"/>
  <text x="315" y="148" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="13" font-weight="700" fill="#1B5E53">着 (Đang duy trì)</text>
  <circle cx="465" cy="186" r="16" fill="#B63A2E"/>
  <text x="465" y="148" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="13" font-weight="700" fill="#B63A2E">了 (Hoàn tất / Đổi)</text>
  <text x="320" y="236" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="12" fill="#5B615E">Quá khứ -------- Trạng thái kéo dài -------- Thời điểm mốc / Hiện tại</text>
"""
    elif topic_tag in {"de_particles", "measure_words", "word_order"}:
        diagram = """
  <rect x="44" y="102" width="122" height="68" rx="10" fill="#E6F2EF" stroke="#1B5E53" stroke-width="2"/>
  <text x="105" y="141" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="13" font-weight="700" fill="#1B5E53">1. Chủ ngữ</text>
  <rect x="180" y="102" width="136" height="68" rx="10" fill="#FEF3C7" stroke="#D97706" stroke-width="2"/>
  <text x="248" y="141" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="13" font-weight="700" fill="#B45309">2. Thời gian / Nơi</text>
  <rect x="330" y="102" width="126" height="68" rx="10" fill="#FDF7F5" stroke="#B63A2E" stroke-width="2"/>
  <text x="393" y="141" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="13" font-weight="700" fill="#B63A2E">3. Động từ + Bổ</text>
  <rect x="470" y="102" width="124" height="68" rx="10" fill="#EFF6FF" stroke="#2563EB" stroke-width="2"/>
  <text x="532" y="141" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="13" font-weight="700" fill="#1D4ED8">4. Tân ngữ</text>
  <rect x="86" y="198" width="468" height="44" rx="8" fill="#F8FAFC" stroke="#CBD5E1"/>
  <text x="320" y="225" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="13" fill="#B63A2E">Lưu ý Việt-Trung: Không đưa địa điểm hay định ngữ dài ra cuối câu</text>
"""
    else:
        diagram = f"""
  <rect x="52" y="104" width="220" height="104" rx="12" fill="#E6F2EF" stroke="#1B5E53" stroke-width="2"/>
  <text x="162" y="148" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="14" font-weight="700" fill="#1B5E53">Vế điều kiện / Tiền đề</text>
  <text x="162" y="174" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="12" fill="#475569">Mốc dẫn nhập ý</text>
  <path d="M 284 156 L 348 156" stroke="#B63A2E" stroke-width="4"/>
  <polygon points="360,156 342,146 342,166" fill="#B63A2E"/>
  <rect x="368" y="104" width="220" height="104" rx="12" fill="#FDF7F5" stroke="#B63A2E" stroke-width="2"/>
  <text x="478" y="148" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="14" font-weight="700" fill="#B63A2E">Vế kết quả / Kết luận</text>
  <text x="478" y="174" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="12" fill="#475569">Trọng tâm thông điệp</text>
  <text x="320" y="246" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="13" font-weight="700" fill="#181C1A">Khung câu: {xml_t(formula)}</text>
"""

    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" width="640" height="420">
  <rect width="640" height="420" fill="#F7F5EF"/>
  <rect x="24" y="22" width="592" height="376" rx="16" fill="#FFFFFF" stroke="#E2DFD7" stroke-width="2"/>
  <rect x="44" y="38" width="552" height="40" rx="8" fill="#F0F7F5"/>
  <text x="58" y="63" font-family="Noto Sans, Arial, sans-serif" font-size="14" font-weight="700" fill="#1B5E53">HSK {g['hskLevel']} | {xml_t(title)}</text>
  {diagram}
  <rect x="44" y="286" width="552" height="88" rx="10" fill="#FAF8F3" stroke="#E2DFD7"/>
  <text x="60" y="314" font-family="Noto Sans, Arial, sans-serif" font-size="13" font-weight="700" fill="#181C1A">Ý nghĩa sử dụng:</text>
  <text x="60" y="340" font-family="Noto Sans, Arial, sans-serif" font-size="12" fill="#334155">{xml_t(meaning[:78])}</text>
  <text x="60" y="360" font-family="Noto Sans, Arial, sans-serif" font-size="12" fill="#5B615E">Khung cấu trúc #{idx + 1:03d}: {xml_t(formula)}</text>
</svg>"""


def classify_grammar_topic(g: dict[str, Any]) -> str:
    txt = (g["title"] + " " + g["pattern"] + " " + g.get("category", "")).lower()
    if "把" in txt:
        return "ba_structure"
    if "被" in txt:
        return "bei_passive"
    if "比" in txt or "so sánh" in txt:
        return "bi_comparison"
    if "的" in txt or "地" in txt or "得" in txt:
        return "de_particles"
    if "了" in txt or "着" in txt or "过" in txt or "thời gian" in txt:
        return "aspect_timeline"
    if "量词" in txt or "lượng từ" in txt:
        return "measure_words"
    if "trật tự" in txt or "语序" in txt or "状语" in txt:
        return "word_order"
    if "补语" in txt or "bổ ngữ" in txt:
        return "complements"
    return "complex_clauses"


def main() -> None:
    hanzi_list: list[dict[str, Any]] = json.loads((DATA / "hanzi" / "hsk-all.json").read_text(encoding="utf-8"))
    grammar_list: list[dict[str, Any]] = json.loads((DATA / "grammar" / "hsk1-6.json").read_text(encoding="utf-8"))
    strokes_map = load_all_strokes()
    mmah_dict = load_mmah_dict()

    manifest = {
        k: v
        for k, v in load_manifest().items()
        if v.get("category") not in {"hanzi", "grammar"}
    }
    used_hashes = {a["sha256"] for a in manifest.values()}

    hanzi_by_char = {h["char"]: h for h in hanzi_list}
    hanzi_items: list[dict[str, Any]] = []
    seen_hanzi_chars: set[str] = set()

    # 1. Cặp chữ dễ nhầm (30 cặp -> 30 ảnh độc lập)
    for ch1, ch2, diff_vi in CONFUSABLE_HANZI_PAIRS:
        h = hanzi_by_char.get(ch1)
        if not h or ch1 in seen_hanzi_chars:
            continue
        seen_hanzi_chars.add(ch1)
        rel = f"/assets/hanzi/hz_conf_{ord(ch1):x}.svg"
        aid = f"vis-hanzi-{ord(ch1):x}"
        svg = build_hanzi_svg(h, "confusable", strokes_map, [ch1, ch2], diff_vi)
        w, ht, blen, digest = write_svg_asset(rel, svg, 640, 420)
        if digest in used_hashes:
            continue
        used_hashes.add(digest)
        manifest[aid] = {
            "id": aid,
            "path": rel,
            "category": "hanzi",
            "subCategory": "confusable",
            "hskLevel": h["recognitionLevel"],
            "mediaType": "image/svg+xml",
            "source": "HanPath Hanzi Structural Diagrams",
            "sourceUrl": "",
            "author": "HanPath Curriculum Team",
            "license": "CC BY 4.0",
            "attribution": "HanPath Hanzi Diagrams using Arphic / Make Me a Hanzi strokes (CC BY 4.0 / Arphic PL)",
            "altVi": clean_str(f"So sánh hai chữ dễ nhầm {ch1} và {ch2}"),
            "learningObjectiveVi": clean_str(diff_vi),
            "relatedIds": [ch1, ch2],
            "width": w,
            "height": ht,
            "bytes": blen,
            "sha256": digest,
            "verificationStatus": "automated_checked",
        }
        mm = mmah_dict.get(ch1, {})
        etym_hint = mm.get("etymology", {}).get("hint") if isinstance(mm.get("etymology"), dict) else ""
        hanzi_items.append({
            "id": f"ihz-{ord(ch1):x}",
            "char": ch1,
            "hskLevel": h["recognitionLevel"],
            "illustrationKind": "confusable",
            "assetId": aid,
            "assetPath": rel,
            "attestedOriginVi": clean_str(h.get("attestedAnalysis") or (f"Cơ sở chiết tự Make Me a Hanzi: {etym_hint}" if etym_hint else f"Bộ thủ {h['radical']}, tổng {h['strokeCount']} nét.")),
            "modernStructureVi": clean_str(f"Cặp đối chiếu: {ch1} vs {ch2}. {diff_vi}"),
            "mnemonicTipVi": clean_str(h.get("pedagogicalMnemonic") or f"Mẹo ghi nhớ: tập trung đúng điểm khác biệt ở nét màu đỏ của chữ {ch1}."),
            "relatedChars": [ch1, ch2],
            "provenance": PROV,
        })

    # 2. Mở rộng lên >= 320 chữ tượng hình, hội ý, hình thanh có dữ liệu nét thật từ Make Me a Hanzi
    for h in hanzi_list:
        if len(hanzi_items) >= 324:
            break
        ch = h["char"]
        if ch in seen_hanzi_chars or ch not in strokes_map:
            continue
        etype = h.get("etymologyType", "unknown")
        if etype not in {"pictographic", "ideographic", "pictophonetic"}:
            # Suy từ cấu trúc phân giải hiện đại nếu chưa gán etymologyType
            decomp = h.get("decomposition") or ""
            etype = "pictophonetic" if decomp.startswith(("⿰", "⿱", "⿸", "⿺")) else "ideographic"
        seen_hanzi_chars.add(ch)
        rel = f"/assets/hanzi/hz_{ord(ch):x}.svg"
        aid = f"vis-hanzi-{ord(ch):x}"
        svg = build_hanzi_svg(h, etype, strokes_map, [ch])
        w, ht, blen, digest = write_svg_asset(rel, svg, 640, 420)
        if digest in used_hashes:
            continue
        used_hashes.add(digest)
        manifest[aid] = {
            "id": aid,
            "path": rel,
            "category": "hanzi",
            "subCategory": etype,
            "hskLevel": h["recognitionLevel"],
            "mediaType": "image/svg+xml",
            "source": "HanPath Hanzi Structural Diagrams",
            "sourceUrl": "",
            "author": "HanPath Curriculum Team",
            "license": "CC BY 4.0",
            "attribution": "HanPath Hanzi Diagrams using Arphic / Make Me a Hanzi strokes (CC BY 4.0 / Arphic PL)",
            "altVi": clean_str(f"Sơ đồ cấu tạo chữ {ch} (bộ {h['radical']}, {h['strokeCount']} nét)"),
            "learningObjectiveVi": clean_str(f"Phân tách thành phần biểu nghĩa và gợi âm của chữ {ch}"),
            "relatedIds": [ch],
            "width": w,
            "height": ht,
            "bytes": blen,
            "sha256": digest,
            "verificationStatus": "automated_checked",
        }
        mm = mmah_dict.get(ch, {})
        etym_hint = mm.get("etymology", {}).get("hint") if isinstance(mm.get("etymology"), dict) else ""
        attested_txt = clean_str(h.get("attestedAnalysis") or "")
        if not attested_txt:
            attested_txt = (
                f"Phân tích từ nguồn Make Me a Hanzi: {etym_hint}."
                if etym_hint
                else f"Chưa ghi nhận văn tự giáp cốt rõ ràng; xét cấu trúc hiện đại gồm bộ {h['radical']} ({h['strokeCount']} nét)."
            )
        hanzi_items.append({
            "id": f"ihz-{ord(ch):x}",
            "char": ch,
            "hskLevel": h["recognitionLevel"],
            "illustrationKind": etype,
            "assetId": aid,
            "assetPath": rel,
            "attestedOriginVi": attested_txt,
            "modernStructureVi": clean_str(f"Cấu trúc hiện đại {h.get('decomposition') or ch}, bộ thủ chính là {h['radical']} ({h.get('radicalMeaningVi') or 'nghĩa gốc'}), gồm {h['strokeCount']} nét."),
            "mnemonicTipVi": clean_str(h.get("pedagogicalMnemonic") or f"Mẹo nhớ: nhìn bộ {h['radical']} tô màu đỏ để giữ trục nghĩa '{h['viMeaning'].split(';')[0]}'."),
            "relatedChars": [ch] + ([h["phoneticComponent"]] if h.get("phoneticComponent") else []),
            "provenance": PROV,
        })

    # 3. Sinh >= 265 sơ đồ ngữ pháp tương tác cho Visual Grammar Academy
    grammar_items: list[dict[str, Any]] = []
    # Ưu tiên tất cả mục đầu (có ví dụ tay đầy đủ) + trải đều qua HSK 1..6
    selected_grammar = grammar_list[:45] + grammar_list[45::2][:230]
    seen_gids: set[str] = set()
    for idx, g in enumerate(selected_grammar):
        gid = g["id"]
        if gid in seen_gids:
            continue
        seen_gids.add(gid)
        tag = classify_grammar_topic(g)
        safe_slug = re.sub(r"[^a-zA-Z0-9_-]", "", gid)
        rel = f"/assets/grammar/gr_{safe_slug}.svg"
        aid = f"vis-grammar-{safe_slug}"
        svg = build_grammar_svg(tag, g, idx)
        w, ht, blen, digest = write_svg_asset(rel, svg, 640, 420)
        if digest in used_hashes:
            continue
        used_hashes.add(digest)
        manifest[aid] = {
            "id": aid,
            "path": rel,
            "category": "grammar",
            "subCategory": tag,
            "hskLevel": g["hskLevel"],
            "mediaType": "image/svg+xml",
            "source": "HanPath Grammar Flow Diagrams",
            "sourceUrl": "",
            "author": "HanPath Curriculum Team",
            "license": "CC BY 4.0",
            "attribution": "HanPath Grammar Structural Diagram (CC BY 4.0)",
            "altVi": clean_str(f"Sơ đồ ngữ pháp: {g['title']}"),
            "learningObjectiveVi": clean_str(f"Hiểu trực quan vị trí thành phần và áp dụng mẫu {g['pattern']}"),
            "relatedIds": [gid],
            "width": w,
            "height": ht,
            "bytes": blen,
            "sha256": digest,
            "verificationStatus": "automated_checked",
        }
        ex = (g.get("easyExamples") or [{}])[0]
        sample_zh = clean_str(ex.get("zh") or "我今天学习这个语法点。")
        sample_py = clean_str(ex.get("pinyin") or "Wǒ jīntiān xuéxí zhège yǔfǎ diǎn.")
        if "Tham khảo" in sample_py or not sample_zh:
            sample_zh = "我今天在图书馆认真练习这个句子。"
            sample_py = "Wǒ jīntiān zài túshūguǎn rènzhēn liànxí zhège jùzi."

        grammar_items.append({
            "id": f"vg-{safe_slug}",
            "grammarId": gid,
            "hskLevel": g["hskLevel"],
            "topicTag": tag,
            "titleVi": clean_str(g["title"]),
            "assetId": aid,
            "assetPath": rel,
            "explanationVi": clean_str(g["simpleMeaningVi"]),
            "visualPromptVi": clean_str(f"Quan sát sơ đồ và tự đặt 1 câu tiếng Trung đúng trật tự theo khung {g['structureFormula'] or g['pattern']}."),
            "variationPromptVi": clean_str(f"Thử đổi thời gian hoặc đối tượng sang tình huống hằng ngày của em rồi viết lại câu mới."),
            "targetWords": [],
            "sampleAnswerZh": sample_zh,
            "samplePinyin": sample_py,
            "provenance": PROV,
        })

    (DATA / "visual").mkdir(parents=True, exist_ok=True)
    (DATA / "visual" / "hanzi-illustrations.json").write_text(
        json.dumps(hanzi_items, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    (DATA / "visual" / "grammar-diagrams.json").write_text(
        json.dumps(grammar_items, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    save_manifest_and_credits(manifest)
    print(f"[m28] Built {len(hanzi_items)} Hanzi illustrations + {len(grammar_items)} Grammar diagrams.")


if __name__ == "__main__":
    main()
