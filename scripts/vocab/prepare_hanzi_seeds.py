#!/usr/bin/env python3
"""
VC06 Prep: Deterministic Hanzi Seed Builder.
Combines public/data/hanzi/hsk-all.json with Make Me a Hanzi (mmah_dictionary.txt),
Unicode Unihan (Unihan_Readings.txt), and hanzi-illustrations.json to emit
complete, source-verified seed packages for all 1,940 HSK 1-6 characters.
"""

from __future__ import annotations

import json
import re
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

ROOT = Path(__file__).resolve().parent.parent.parent
DATA = ROOT / "public" / "data"
RAW = ROOT / ".cache" / "raw-sources"
OUT_DIR = ROOT / ".cache" / "vc_batches"
OUT_DIR.mkdir(parents=True, exist_ok=True)

# Complete Vietnamese radical meanings covering all 214 Kangxi radicals + simplified/positional variants
RADICAL_VI: dict[str, str] = {
    "一": "nét ngang (số một)", "丨": "nét sổ", "丶": "nét chấm", "丿": "nét phẩy",
    "乙": "can ất, nét cong", "乚": "nét sổ cong móc", "乛": "nét ngang gập", "亅": "nét sổ móc",
    "二": "số hai", "亠": "nét chấm ngang (bộ đầu)", "人": "con người", "亻": "người (nhân đứng)",
    "儿": "trẻ nhỏ, đôi chân", "入": "vào", "八": "số tám, chia tách", "丷": "tám (biến thể trên)",
    "冂": "khung ngoài, vùng biên", "冖": "khăn trùm, mái che", "冫": "nước đá (hai chấm băng)",
    "几": "cái bàn nhỏ, cái ghế", "凵": "khung hở miệng trên", "刀": "con dao", "刂": "dao (đao đứng)",
    "力": "sức lực", "勹": "bao bọc", "匕": "cái thìa, dao găm", "匚": "cái hộp hở phải",
    "匸": "che giấu, khung hở", "十": "số mười, giao cắt", "卜": "xem bói", "⺊": "xem bói (biến thể)",
    "卩": "đốt tre, ấn tín", "㔾": "ấn tín (biến thể nằm)", "厂": "vách núi, xưởng", "厶": "riêng tư",
    "又": "lại nữa, bàn tay phải", "口": "miệng", "囗": "khung bao quanh, vây lại", "土": "đất",
    "士": "kẻ sĩ, học giả", "夂": "đến từ phía sau", "夊": "đi chậm", "夕": "buổi chiều tối",
    "大": "to lớn", "女": "nữ, phụ nữ", "子": "con cái, hạt giống", "宀": "mái nhà",
    "寸": "tấc, bàn tay đo lường", "小": "nhỏ bé", "⺌": "nhỏ (biến thể trên)", "尢": "yếu ớt, què",
    "尸": "thân thể, mái che", "屮": "mầm non", "山": "núi", "川": "sông ngòi", "巛": "sông ngòi",
    "工": "công việc, thợ", "己": "bản thân, tự mình", "巳": "chi tỵ", "巾": "khăn, vải",
    "干": "cái khiên, can dự, khô", "幺": "nhỏ bé, sợi tơ", "广": "mái hiên, rộng lớn",
    "廴": "bước đi dài", "廾": "hai tay chắp lại", "弋": "cái cọc, mũi tên", "弓": "cây cung",
    "彐": "đầu con nhím", "彡": "lông dài, nét trang trí", "彳": "bước chân trái, đi lại",
    "心": "tim, tâm trạng", "忄": "tâm (tình cảm, tinh thần)", "⺗": "tâm (biến thể dưới)",
    "戈": "cây qua (binh khí)", "戶": "cửa một cánh, hộ gia đình", "户": "cửa một cánh, hộ gia đình",
    "手": "bàn tay", "扌": "tay (tài gẩy)", "支": "cành nhánh, chống đỡ", "攴": "đánh nhẹ",
    "攵": "cầm gậy gõ, hành động", "文": "văn chương, nét chữ", "斗": "cái đấu đong, đấu tranh",
    "斤": "cái rìu, đơn vị cân", "方": "hình vuông, phương hướng", "无": "không có",
    "旡": "nghẹn, không", "日": "mặt trời, ngày", "曰": "nói rằng, khung dẹt",
    "月": "mặt trăng, tháng", "⺼": "thịt, bộ phận cơ thể (nhục)", "木": "cây gỗ",
    "欠": "ngáp, thiếu hụt", "止": "dừng lại, bàn chân", "歹": "xấu xa, xương tàn",
    "殳": "gậy dài, đánh đập", "毋": "chớ, đừng", "母": "mẹ", "比": "so sánh",
    "毛": "lông, tóc", "氏": "họ tộc", "气": "hơi khí", "水": "nước", "氵": "nước (ba chấm thủy)",
    "氺": "nước (biến thể dưới)", "火": "lửa", "灬": "lửa (bốn chấm hỏa)", "爪": "móng vuốt",
    "爫": "móng vuốt (biến thể trên)", "父": "người cha", "爻": "hào quẻ, giao nhau",
    "爿": "mảnh gỗ, phản giường", "丬": "mảnh gỗ (biến thể giản thể)", "片": "mảnh, lát mỏng",
    "牙": "răng nanh", "牛": "con trâu, bò", "牜": "trâu bò (bên trái)", "犬": "con chó",
    "犭": "loài thú (khuyển)", "玄": "huyền bí, đen sẫm", "玉": "ngọc quý", "王": "vua, ngọc",
    "瓜": "quả dưa", "瓦": "ngói, đồ gốm", "甘": "ngọt ngào", "生": "sinh sôi, sống",
    "用": "dùng, sử dụng", "田": "ruộng đồng", "疋": "tấm vải, bàn chân", "疒": "bệnh tật",
    "癶": "hai bàn chân bước", "白": "màu trắng, rõ ràng", "皮": "da, vỏ ngoài",
    "皿": "chén đĩa, đồ đựng", "目": "con mắt, nhìn", "矛": "cây giáo, mâu", "矢": "mũi tên",
    "石": "đá", "示": "thần linh, chỉ thị", "礻": "thần linh, tế lễ (kỳ)", "禸": "vết chân thú",
    "禾": "cây lúa, ngũ cốc", "穴": "hang động, lỗ trống", "立": "đứng, thành lập",
    "竹": "cây tre, trúc", "⺮": "tre trúc (đầu chữ)", "米": "gạo, hạt nhỏ", "糸": "sợi tơ",
    "纟": "sợi tơ, dệt (mịch giản thể)", "缶": "bình gốm, vò", "网": "cái lưới",
    "罒": "cái lưới (phần trên)", "⺳": "cái lưới (biến thể)", "羊": "con dê, cừu",
    "羽": "lông vũ, cánh", "老": "già, người lớn tuổi", "耂": "già (phần trên)",
    "而": "mà, bộ râu", "耒": "cái cày", "耳": "tai, nghe", "聿": "cây bút", "肀": "cây bút (biến thể)",
    "肉": "thịt, cơ thể", "臣": "bề tôi, quan lại", "自": "tự mình, cái mũi", "至": "đến nơi",
    "臼": "cái cối giã", "舌": "cái lưỡi", "舛": "trái ngược, bàn chân", "舟": "con thuyền",
    "艮": "quẻ cấn, dừng, cứng", "色": "màu sắc, vẻ mặt", "艸": "cỏ cây",
    "艹": "cỏ cây (thảo đầu)", "虍": "vằn hổ", "虎": "con hổ", "虫": "côn trùng, loài bò sát",
    "血": "máu", "行": "đi lại, hàng lối", "衣": "áo, quần áo", "衤": "áo, quần áo (bên trái)",
    "襾": "che đậy, phía tây", "西": "phía tây", "覀": "che đậy (phần trên)", "见": "nhìn thấy",
    "角": "sừng, góc", "言": "lời nói, ngôn ngữ", "讠": "lời nói (ngôn giản thể)",
    "谷": "thung lũng", "豆": "hạt đậu", "豕": "con lợn", "豸": "loài thú thân dài",
    "贝": "vỏ sò, tiền bạc", "赤": "màu đỏ thẫm", "走": "đi, chạy", "足": "bàn chân",
    "⻊": "bàn chân (túc bên trái)", "身": "thân thể", "车": "xe cộ", "辛": "cay đắng, vất vả",
    "辰": "sáng sớm, chi thìn", "辵": "bước đi", "辶": "bước đi (quai xước)",
    "邑": "ấp, vùng đất", "阝": "địa danh/gò đất (tùy vị trí trái/phải)", "酉": "bình rượu, chi dậu",
    "釆": "phân biệt, dấu chân thú", "采": "hái lượm", "里": "làng xóm, dặm, bên trong",
    "金": "vàng, kim loại", "钅": "kim loại (kim giản thể)", "长": "dài, trưởng thành",
    "门": "cửa, cổng", "阜": "gò đất cao", "隶": "nắm bắt, phụ thuộc", "隹": "chim đuôi ngắn",
    "雨": "mưa, thời tiết", "青": "xanh biếc", "非": "không phải, sai", "面": "khuôn mặt, bề mặt",
    "革": "da thuộc, cải cách", "韦": "da mềm, vây quanh", "韭": "cây hẹ", "音": "âm thanh",
    "页": "đầu người, trang giấy", "风": "gió", "飞": "bay", "食": "ăn uống, thức ăn",
    "饣": "ăn uống, thực phẩm (thực giản thể)", "首": "cái đầu, đứng đầu", "香": "mùi thơm",
    "马": "con ngựa", "骨": "xương", "高": "cao", "髟": "tóc dài", "鬥": "đánh nhau",
    "鬯": "rượu nếp thơm", "鬲": "cái vạc", "鬼": "ma quỷ", "鱼": "con cá", "鸟": "con chim",
    "卤": "muối mặn", "鹿": "con hươu", "麦": "lúa mì", "麻": "cây gai, tê", "黄": "màu vàng",
    "黍": "cây kê", "黑": "màu đen", "黹": "thêu thùa", "黾": "con cóc, cố gắng", "鼎": "cái đỉnh",
    "鼓": "cái trống", "鼠": "con chuột", "鼻": "cái mũi", "齐": "đều đặn, tề chỉnh", "齿": "răng",
    "龙": "con rồng", "龟": "con rùa", "龠": "ống sáo", "民": "nhân dân",
    "⺀": "hai chấm băng (biến thể)", "⺌": "nhỏ (biến thể trên)",
}

IDS_MAP = {
    "⿰": "left_right",
    "⿱": "top_bottom",
    "⿲": "left_mid_right",
    "⿳": "top_mid_bottom",
    "⿴": "full_enclosure",
    "⿵": "top_enclosure",
    "⿶": "bottom_enclosure",
    "⿷": "left_enclosure",
    "⿸": "top_left_enclosure",
    "⿹": "top_right_enclosure",
    "⿺": "bottom_left_enclosure",
    "⿻": "overlay",
}


def map_structure_type(decomp: str) -> str:
    if not decomp:
        return "single"
    first = decomp[0]
    mapped = IDS_MAP.get(first)
    if mapped in (
        "left_right", "top_bottom", "left_mid_right", "top_mid_bottom",
        "full_enclosure", "top_left_enclosure", "bottom_left_enclosure",
        "top_enclosure", "bottom_enclosure", "left_enclosure", "overlay",
    ):
        return mapped
    if mapped == "top_right_enclosure":
        return "top_left_enclosure"
    return "single"


def main() -> None:
    hanzi_list: list[dict[str, Any]] = json.loads((DATA / "hanzi" / "hsk-all.json").read_text(encoding="utf-8"))
    vocab_list: list[dict[str, Any]] = json.loads((DATA / "vocab" / "hsk-all.json").read_text(encoding="utf-8"))
    ills: list[dict[str, Any]] = json.loads((DATA / "visual" / "hanzi-illustrations.json").read_text(encoding="utf-8"))
    ill_by_char = {x["char"]: x for x in ills}

    mmah: dict[str, dict[str, Any]] = {}
    for line in (RAW / "mmah_dictionary.txt").read_text(encoding="utf-8").splitlines():
        if line.strip():
            obj = json.loads(line)
            mmah[obj["character"]] = obj

    unihan_vi: dict[str, str] = {}
    unihan_def: dict[str, str] = {}
    for line in (RAW / "Unihan_Readings.txt").read_text(encoding="utf-8").splitlines():
        if line.startswith("#") or not line.strip():
            continue
        parts = line.split("\t", 2)
        if len(parts) != 3:
            continue
        cp_hex, field, val = parts
        try:
            ch = chr(int(cp_hex[2:], 16))
        except Exception:
            continue
        if field == "kVietnamese":
            unihan_vi[ch] = val.strip()
        elif field == "kDefinition":
            unihan_def[ch] = val.strip()

    # Exact vocabIds per char
    vocab_ids_by_char: dict[str, list[str]] = defaultdict(list)
    for v in vocab_list:
        for ch in dict.fromkeys(v["simplified"]):
            if "\u4e00" <= ch <= "\u9fff":
                vocab_ids_by_char[ch].append(v["id"])

    # Candidate confusables by shared phonetic/semantic component or shared radical + similar stroke count
    by_phonetic: dict[str, list[str]] = defaultdict(list)
    by_decomp_chars: dict[str, list[str]] = defaultdict(list)
    for h in hanzi_list:
        ch = h["char"]
        m = mmah.get(ch, {})
        ety = m.get("etymology") or {}
        ph = ety.get("phonetic") or h.get("phoneticComponent")
        if ph:
            by_phonetic[ph].append(ch)
        dec = m.get("decomposition") or h.get("decomposition") or ""
        for sub in dec:
            if "\u4e00" <= sub <= "\u9fff" and sub != ch:
                by_decomp_chars[sub].append(ch)

    seeds: list[dict[str, Any]] = []
    missing_radicals: set[str] = set()
    for h in hanzi_list:
        ch = h["char"]
        m = mmah.get(ch, {})
        rad = m.get("radical") or h.get("radical", ch)
        rad_vi = RADICAL_VI.get(rad) or h.get("radicalMeaningVi", "").strip()
        if not rad_vi:
            missing_radicals.add(rad)
            rad_vi = f"bộ {rad}"
        decomp = m.get("decomposition") or h.get("decomposition", "")
        if decomp == "？":
            decomp = ch
        ety = m.get("etymology") or {}
        ety_type = ety.get("type") or h.get("etymologyType") or "unknown"
        sem = ety.get("semantic") or h.get("semanticComponent")
        phon = ety.get("phonetic") or h.get("phoneticComponent")
        hint = ety.get("hint") or ""

        cands: list[str] = list(h.get("confusableChars", []))
        if phon and phon in by_phonetic:
            for c in by_phonetic[phon]:
                if c != ch and c not in cands:
                    cands.append(c)
        for sub in decomp:
            if "\u4e00" <= sub <= "\u9fff" and sub in by_decomp_chars:
                for c in by_decomp_chars[sub]:
                    if c != ch and c not in cands:
                        cands.append(c)
        ill = ill_by_char.get(ch)
        if ill:
            for c in ill.get("relatedChars", []):
                if c != ch and c not in cands and len(c) == 1:
                    cands.append(c)

        seeds.append({
            "char": ch,
            "traditional": h.get("traditional") or ch,
            "recognitionLevel": h["recognitionLevel"],
            "writingLevel": h.get("writingLevel"),
            "pinyin": h["pinyin"],
            "viMeaning": h["viMeaning"],
            "hanViet": h.get("hanViet") or unihan_vi.get(ch) or None,
            "radical": rad,
            "radicalMeaningVi": rad_vi,
            "strokeCount": h["strokeCount"],
            "decomposition": decomp,
            "structureType": map_structure_type(decomp),
            "etymologyType": ety_type,
            "semanticComponent": sem,
            "phoneticComponent": phon,
            "mmahHint": hint,
            "unihanDef": unihan_def.get(ch, ""),
            "vocabIds": vocab_ids_by_char.get(ch, h.get("vocabIds", []))[:15],
            "candidateConfusables": cands[:6],
            "illustrationPath": ill.get("assetPath") if ill else None,
            "illustrationKind": ill.get("illustrationKind") if ill else None,
        })

    (OUT_DIR / "hanzi_seeds.json").write_text(json.dumps(seeds, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {len(seeds)} hanzi seeds; still missing radicalMeaningVi: {missing_radicals}")


if __name__ == "__main__":
    main()
