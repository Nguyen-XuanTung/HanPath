#!/usr/bin/env python3
"""
Phase 1-5 Curriculum Cleaning & Pedagogical Annotation Enrichment for HanPath.
Idempotent script that:
1. Cleans all CC-CEDICT boilerplate leaks across all 19 datasets (CL:, LT:, viet tat cua, tien to, dang bien the, Fan|Jian, [pinyin1]).
2. Fixes core HSK 1-6 vocab viMeaning defects and regenerates vocab/hsk1..6.json in lockstep with hsk-all.json.
3. Fixes all contextual polyphone / neutral tone errors across existing curriculum pinyin fields using pinyin_context.py.
4. Enriches grammar/hsk1-6.json commonErrors, similarStructureComparison, and priority core grammar points.
5. Enriches visual/grammar-diagrams.json (sampleAnswerVi), writings.json & visual/picture-writing.json (referenceAnswerVi),
   confusables.json (wrongSentences + 1,020 drills), lessons.json (1,800 drills), readings.json (864 questions),
   listenings.json (424 questions), visual/conversations.json (450 items), visual/culture.json (211 items),
   speakings.json (1,008 items), visual/picture-speaking.json (300 items), and translations.json (3,024 items).
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

from pinyin_context import to_contextual_pinyin

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "public" / "data"

CJK_RE = re.compile(r"[\u4e00-\u9fff]")

# Curated fixes for HSK vocab words where automated CEDICT import picked a rare/wrong sense
VOCAB_PRIMARY_MEANING_FIXES: dict[str, str] = {
    "新": "mới; mới mẻ",
    "比": "so với; so sánh",
    "考": "thi; kiểm tra; khảo sát",
    "药": "thuốc; dược phẩm",
    "机场": "sân bay; phi trường",
    "克": "gam (đơn vị khối lượng); khắc phục",
    "朝": "hướng về; triều đại; buổi sáng",
    "哈": "ha ha (tiếng cười); thở nhẹ",
    "黑": "đen; tối; trời tối",
    "诗": "thơ; bài thơ; thi ca",
    "塞": "nhét vào; nút lại; tắc nghẽn",
    "老": "già; cũ; thầy/bác (cách gọi thân mật)",
    "可": "có thể; đáng; nhưng",
    "越": "càng; vượt qua",
    "台": "đài; bàn; bục; chiếc (lượng từ máy móc)",
    "西": "phương Tây; phía Tây",
    "物业": "bất động sản; dịch vụ quản lý tòa nhà",
    "超": "siêu thị (nói tắt); vượt quá; siêu",
    "第": "thứ (chỉ số thứ tự, ví dụ 第一 thứ nhất)",
    "大学": "trường đại học; bậc đại học",
    "贵": "đắt; quý; họ (cách hỏi lịch sự 您贵姓)",
    "只": "chỉ; con (lượng từ động vật, đồ đôi)",
    "壶": "ấm; bình; ấm trà",
    "从": "từ; theo; tòng",
    "里": "bên trong; trong; dặm",
    "词": "từ ngữ; lời bài hát; từ loại",
    "欢": "vui mừng; hoan nghênh",
    "岁": "tuổi; năm",
    "打": "đánh; gọi (điện thoại); chơi (bóng); bắt (xe)",
    "敲": "gõ; đánh nhẹ (gõ cửa)",
    "打击": "đả kích; giáng đòn; tấn công",
    "日": "ngày; mặt trời",
    "书": "sách; vở; thư",
    "亲": "người thân; thân thiết; hôn",
    "亲属": "người thân; thân nhân",
    "东方": "phương Đông; phía Đông",
    "太阳": "mặt trời",
    "环保": "bảo vệ môi trường",
    "高中": "trung học phổ thông (cấp 3)",
    "体检": "khám sức khỏe định kỳ",
    "家电": "đồ điện gia dụng",
    "科幻": "khoa học viễn tưởng",
    "科普": "phổ biến khoa học",
    "姓": "họ; mang họ",
    "姓名": "họ và tên",
    "表": "đồng hồ; biểu bảng; thể hiện",
    "家具": "đồ nội thất trong nhà",
    "裤子": "quần dài",
    "面条儿": "mì sợi",
}

HANZI_MEANING_FIXES: dict[str, str] = {
    "新": "mới; mới mẻ",
    "比": "so sánh; so với",
    "考": "thi; kiểm tra",
    "药": "thuốc",
    "克": "gam; khắc phục",
    "朝": "buổi sáng; hướng về; triều đại",
    "黑": "đen; tối",
    "诗": "thơ; thi ca",
    "老": "già; cũ; lâu năm",
    "可": "có thể; đáng",
    "第": "thứ (chỉ số thứ tự, như 第一)",
    "超": "vượt qua; siêu",
    "只": "chỉ; chiếc; con",
    "从": "từ; đi theo",
    "里": "bên trong; dặm",
    "词": "từ ngữ; lời",
    "欢": "vui vẻ; hoan nghênh",
    "岁": "tuổi",
    "打": "đánh; gọi; gõ",
    "日": "ngày; mặt trời",
    "书": "sách",
    "未": "chưa (phủ định trong từ ghép như 未来 tương lai)",
    "非": "không phải; phi",
    "亚": "á; đứng thứ hai; châu Á",
    "卡": "thẻ; kẹt",
    "美": "đẹp; mỹ lệ",
    "法": "phép tắc; pháp luật",
    "德": "đức độ; đạo đức",
    "英": "anh dũng; tinh hoa",
}


def clean_cedict_text(s: str) -> str:
    if not s or not isinstance(s, str):
        return s
    out = s
    # Replace specific broken CEDICT glosses embedded inside sentences first
    replacements = [
        ("Đại học, một trong Tứ thư 四書|四书 của Nho giáo", "trường đại học"),
        ("Đại học, một trong Tứ thư 四書|四书 của ", "trường đại học ở "),
        ("Đại học, một trong Tứ thư 四書|四书", "trường đại học"),
        ("viết tắt của Tân Cương 新疆, ở", "gọn gàng mới mẻ, ở"),
        ("viết tắt của Tân Cương 新疆", "mới mẻ"),
        ("viết tắt của Singapore 新加坡", "mới mẻ"),
        ("siêu thị (viết tắt của 超級市場|超级市场)", "siêu thị (nói tắt) / vượt quá"),
        ("(tiền tố chỉ số thứ tự, như trong 第六 \"thứ sáu\")", "thứ (chỉ số thứ tự, như 第六 thứ sáu)"),
        ("(tiền tố chỉ số thứ tự, như trong 第六[di4 liu4] \"thứ sáu\")", "thứ (chỉ số thứ tự như 第六)"),
        ("viết tắt của 書經|书经", "Kinh Thư / sách vở"),
        ("viết tắt của 日本, Nhật Bản", "ngày, mặt trời"),
        ("viết tắt của 日本", "ngày, mặt trời"),
        ("viết tắt của 非洲[Fei1 zhou1], Châu Phi", "không phải / phi"),
        ("viết tắt của 朝鮮|朝鲜 Triều Tiên", "hướng về / buổi sáng"),
        ("dạng biến thể của 歲|岁, năm", "tuổi"),
        ("biến thể của 歲|岁, năm", "tuổi"),
        ("dạng biến thể của 從|从", "từ (giới từ chỉ xuất phát)"),
        ("biến thể của 從|从", "từ (giới từ chỉ xuất phát)"),
        ("biến thể cũ của 詞|词", "từ ngữ"),
        ("biến thể của 褲子|裤子, quần dài", "quần dài"),
        ("biến thể của 歡|欢[huan1]", "vui vẻ (欢)"),
        ("biến thể er hoá của 麵條|面条", "mì sợi (nói kiểu Bắc Kinh)"),
        ("dùng trong 傢伙|家伙 và 傢俱|家俱[jia1 ju4]", "đồ nội thất trong nhà"),
        ("(tiếng lóng) nhà cung cấp dịch vụ cho Shadowsocks hoặc phần mềm tương tự để vượt kiểm duyệt Internet", ""),
        ("lá của cây diên vĩ", "thuốc, dược phẩm"),
        ("chỉ số thứ tự sinh của các con trong gia đình hoặc để chỉ sự thân mật hoặc quen thu", "cách gọi thân mật (như 老师, 老板)"),
        ("tiền tố dùng trước họ của một người hoặc số thứ", "tiền tố gọi thân mật"),
        ("tiền tố dùng trước họ của một người hoặc số thứ tự sinh của các con trong gia đình", "tiền tố gọi thân mật"),
        ("từ chung chỉ các dân tộc hoặc quốc gia ở nam Trung Quốc hoặc nam Châu Á trong các thời kỳ ", "càng, vượt qua "),
    ]
    for old, new in replacements:
        if old in out:
            out = out.replace(old, new)

    # Strip remaining pipe Fan|Jian pairs and [pinyin1] brackets
    out = re.sub(r"([\u4e00-\u9fff]+)\|([\u4e00-\u9fff]+)", r"\2", out)
    out = re.sub(r",?\s*một trong Tứ thư\s*[\u4e00-\u9fff\|]*(?:\s*của Nho giáo)?(?:\s*của)?", "", out, flags=re.I)
    out = re.sub(r"\s*\[[a-zA-Z0-9\s,]+\]", "", out)
    out = re.sub(r"\s*\((?:CL|LT):\s*[^)]+\)", "", out, flags=re.I)
    out = re.sub(r"\b(?:CL|LT):\s*[^\s,;.)]+", "", out, flags=re.I)
    out = re.sub(r";\s*viết tắt của[^;.)]*", "", out, flags=re.I)
    out = re.sub(r"viết tắt của[^,;.)]*", "từ gọi tắt", out, flags=re.I)
    out = re.sub(r"dạng biến thể của\s*", "dạng khác của ", out, flags=re.I)
    out = re.sub(r"biến thể cũ của\s*", "dạng cũ của ", out, flags=re.I)
    out = re.sub(r"biến thể er hoá của\s*", "dạng thêm âm nhi hóa của ", out, flags=re.I)
    out = re.sub(r"biến thể của\s*", "dạng khác của ", out, flags=re.I)
    out = re.sub(r"\(\s*tiền tố\s*\)\s*", "", out, flags=re.I)
    out = re.sub(r"tiền tố\s+", "yếu tố đặt trước ", out, flags=re.I)
    # Clean stray punctuation artifacts
    out = re.sub(r"\s*;\s*;\s*", "; ", out)
    out = re.sub(r"^[\s;,]+|[\s;,]+$", "", out) if ";" in out and len(out) < 120 else out
    out = re.sub(r"\s{2,}", " ", out).strip()
    return out


def deep_clean_cedict(obj: Any) -> Any:
    if isinstance(obj, str):
        return clean_cedict_text(obj)
    if isinstance(obj, list):
        return [deep_clean_cedict(x) for x in obj]
    if isinstance(obj, dict):
        return {k: deep_clean_cedict(v) for k, v in obj.items()}
    return obj


def clean_short_meaning(raw: str) -> str:
    first = raw.split(";")[0].split("；")[0].strip()
    first = clean_cedict_text(first)
    if len(first) > 64:
        first = first[:61].rstrip(" ,;") + "..."
    return first or raw.strip()


def load_json(rel: str) -> Any:
    return json.loads((DATA / rel).read_text(encoding="utf-8"))


def save_json(rel: str, data: Any) -> None:
    (DATA / rel).write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def main() -> None:
    print("[enrich] Loading core lexicon...")
    vocab_all: list[dict[str, Any]] = load_json("vocab/hsk-all.json")
    hanzi_all: list[dict[str, Any]] = load_json("hanzi/hsk-all.json")

    # 1. Clean & fix vocab/hsk-all.json and regenerate vocab/hsk1..6.json
    new_vocab_all: list[dict[str, Any]] = []
    for v in vocab_all:
        vc = deep_clean_cedict(v)
        simp = vc["simplified"]
        if simp in VOCAB_PRIMARY_MEANING_FIXES:
            vc["viMeaning"] = VOCAB_PRIMARY_MEANING_FIXES[simp]
            if vc.get("senses"):
                vc["senses"][0]["viMeaning"] = VOCAB_PRIMARY_MEANING_FIXES[simp]
        if vc.get("senses"):
            cs = [s for s in vc["senses"] if s.get("viMeaning", "").strip() and not re.fullmatch(r"[\u4e00-\u9fff]+", s["viMeaning"].strip())]
            if cs:
                vc["senses"] = cs
        if vc.get("basicExample"):
            vc["basicExample"]["pinyin"] = to_contextual_pinyin(vc["basicExample"]["zh"])
        if vc.get("advancedExample"):
            vc["advancedExample"]["pinyin"] = to_contextual_pinyin(vc["advancedExample"]["zh"])
        for s in vc.get("senses", []):
            for ex in s.get("examples", []):
                ex["pinyin"] = to_contextual_pinyin(ex["zh"])
        if simp in {"银行", "行走", "音乐", "快乐", "重新", "重要", "睡觉", "觉得", "记得", "便宜", "方便", "首都", "归还", "还有", "长大", "成长", "长城", "会计"}:
            vc["pinyinDisplay"] = to_contextual_pinyin(simp)
        new_vocab_all.append(vc)
    vocab_all = new_vocab_all
    save_json("vocab/hsk-all.json", vocab_all)
    for lv in range(1, 7):
        save_json(f"vocab/hsk{lv}.json", [v for v in vocab_all if v["hskLevel"] == lv])
    print(f"[enrich] Vocab cleaned: {len(vocab_all)} entries across hsk-all + hsk1..6.")

    vocab_by_id = {v["id"]: v for v in vocab_all}
    vocab_by_simp: dict[str, dict[str, Any]] = {}
    for v in vocab_all:
        vocab_by_simp.setdefault(v["simplified"], v)

    # 2. Clean & fix hanzi/hsk-all.json + visual/hanzi-illustrations.json
    cleaned_hanzi: list[dict[str, Any]] = []
    for h in hanzi_all:
        hc = deep_clean_cedict(h)
        if hc["char"] in HANZI_MEANING_FIXES:
            hc["viMeaning"] = HANZI_MEANING_FIXES[hc["char"]]
        cleaned_hanzi.append(hc)
    hanzi_all = cleaned_hanzi
    save_json("hanzi/hsk-all.json", hanzi_all)
    hanzi_by_char = {h["char"]: h for h in hanzi_all}

    hanzi_ill = deep_clean_cedict(load_json("visual/hanzi-illustrations.json"))
    save_json("visual/hanzi-illustrations.json", hanzi_ill)
    print(f"[enrich] Hanzi cleaned: {len(hanzi_all)} entries, illustrations: {len(hanzi_ill)}.")

    # Build lookup maps from translations, readings, grammar for accurate Vietnamese sentences
    translations: list[dict[str, Any]] = deep_clean_cedict(load_json("translations.json"))
    readings: list[dict[str, Any]] = deep_clean_cedict(load_json("readings.json"))
    grammars: list[dict[str, Any]] = deep_clean_cedict(load_json("grammar/hsk1-6.json"))

    sent_vi_lookup: dict[str, str] = {}
    for r in readings:
        for s in r.get("sentences", []):
            sent_vi_lookup[s["zh"]] = s["vi"]
    for g in grammars:
        for ex in g.get("easyExamples", []) + g.get("advancedExamples", []):
            sent_vi_lookup[ex["zh"]] = ex["vi"]
    for t in translations:
        sent_vi_lookup[t["zh"]] = t["vi"]
    for v in vocab_all:
        if v.get("basicExample"):
            sent_vi_lookup.setdefault(v["basicExample"]["zh"], v["basicExample"]["vi"])
        if v.get("advancedExample"):
            sent_vi_lookup.setdefault(v["advancedExample"]["zh"], v["advancedExample"]["vi"])

    # Helper to lookup or synthesize factual Chinese option metadata
    def make_option_meta(opt_text: str, correct_ans: str = "", why_correct: str = "", why_wrong_default: str = "") -> dict[str, Any]:
        clean = opt_text.strip()
        if not CJK_RE.search(clean):
            is_corr = clean == correct_ans.strip()
            return {
                "text": clean,
                "whyWrongVi": why_correct if is_corr else why_wrong_default,
            }
        v = vocab_by_simp.get(clean)
        if v:
            py = v["pinyinDisplay"]
            vi = clean_short_meaning(v["viMeaning"])
        elif len(clean) == 1 and clean in hanzi_by_char:
            hz = hanzi_by_char[clean]
            py = hz["pinyin"][0]
            vi = clean_short_meaning(hz["viMeaning"])
        else:
            py = to_contextual_pinyin(clean)
            vi = sent_vi_lookup.get(clean) or ""
            if not vi:
                # Try decomposing 2-token phrases cleanly only if exact vocab pieces cover 100%
                m = re.fullmatch(r"(.+?)\s*\((.+)\)", clean)
                if m and m.group(1).strip() in vocab_by_simp:
                    vw = vocab_by_simp[m.group(1).strip()]
                    py = vw["pinyinDisplay"]
                    vi = clean_short_meaning(m.group(2))
        is_corr = clean == correct_ans.strip()
        meta: dict[str, Any] = {"text": clean}
        if py:
            meta["pinyin"] = py
        if vi:
            meta["vi"] = vi
        if is_corr and why_correct:
            meta["whyWrongVi"] = why_correct
        elif not is_corr and why_wrong_default:
            meta["whyWrongVi"] = why_wrong_default
        return meta

    # 3. Enrich translations.json (3,024 items)
    by_level_trans: dict[int, list[dict[str, Any]]] = {lv: [] for lv in range(1, 7)}
    for t in translations:
        t["pinyin"] = to_contextual_pinyin(t["zh"])
        hints_meta = []
        for hw in t.get("hintWords", []):
            vh = vocab_by_simp.get(hw)
            if vh:
                hints_meta.append({"word": hw, "pinyin": vh["pinyinDisplay"], "vi": clean_short_meaning(vh["viMeaning"])})
            else:
                hints_meta.append({"word": hw, "pinyin": to_contextual_pinyin(hw), "vi": ""})
        t["hintWordsMeta"] = hints_meta
        by_level_trans[int(t["hskLevel"])].append(t)

    for t in translations:
        lv = int(t["hskLevel"])
        cands = by_level_trans[lv]
        sim = next((x for x in cands if x["id"] != t["id"] and x.get("keyGrammarId") == t.get("keyGrammarId")), None)
        if not sim:
            sim = next((x for x in cands if x["id"] != t["id"]), None)
        if sim:
            t["similarExample"] = {"zh": sim["zh"], "pinyin": sim["pinyin"], "vi": sim["vi"]}
    save_json("translations.json", translations)
    for t in translations:
        sent_vi_lookup[t["zh"]] = t["vi"]
    print(f"[enrich] Translations enriched: {len(translations)}.")

    # 4. Enrich grammar/hsk1-6.json & visual/grammar-diagrams.json
    CORE_COMMON_ERRORS_SUPPLEMENT: dict[str, list[dict[str, str]]] = {
        "gram-1-word-order": [
            {"wrongZh": "我看书在家今天。", "wrongVi": "Tôi đọc sách ở nhà hôm nay (sai trật tự Việt sang Trung).", "correctZh": "我今天在家看书。", "correctVi": "Hôm nay tôi đọc sách ở nhà.", "whyWrongVi": "Thời gian (今天) và địa điểm (在家) phải đứng trước động từ chính (看书)."}
        ],
        "gram-1-negation-bu-mei": [
            {"wrongZh": "我不去过北京。", "wrongVi": "Tôi chưa từng đi Bắc Kinh (dùng sai 不).", "correctZh": "我没去过北京。", "correctVi": "Tôi chưa từng đi Bắc Kinh.", "whyWrongVi": "Phủ định việc đã xảy ra hoặc kinh nghiệm (过) bắt buộc dùng 没 / 没有, không dùng 不."}
        ],
        "gram-1-questions": [
            {"wrongZh": "你是谁吗？", "wrongVi": "Bạn là ai không? (thừa 吗).", "correctZh": "你是谁？", "correctVi": "Bạn là ai?", "whyWrongVi": "Câu đã có đại từ nghi vấn 谁 (ai) thì không thêm trợ từ 吗 ở cuối câu."}
        ],
        "gram-2-particles-de": [
            {"wrongZh": "她说汉语说的很快。", "wrongVi": "Cô ấy nói tiếng Trung rất nhanh (nhầm 的).", "correctZh": "她说汉语说得很快。", "correctVi": "Cô ấy nói tiếng Trung rất nhanh.", "whyWrongVi": "Đứng giữa động từ 说 và bổ ngữ trình độ 很快 phải dùng 得 (trợ từ kết cấu), không dùng 的."}
        ],
        "gram-2-aspects-le-zhe-guo": [
            {"wrongZh": "明天我买了新手机。", "wrongVi": "Ngày mai tôi đã mua điện thoại mới (nhầm thì).", "correctZh": "昨天我买了新手机。", "correctVi": "Hôm qua tôi đã mua điện thoại mới.", "whyWrongVi": "Động từ + 了 biểu thị động tác đã hoàn thành ở quá khứ hoặc giả định điều kiện nối tiếp, không dùng đơn lẻ cho câu kể tương lai 明天."}
        ],
        "gram-2-compare-bi": [
            {"wrongZh": "今天比昨天很热。", "wrongVi": "Hôm nay nóng hơn hôm qua rất nhiều (dùng sai 很).", "correctZh": "今天比昨天热得多。", "correctVi": "Hôm nay nóng hơn hôm qua nhiều.", "whyWrongVi": "Trong câu so sánh chữ 比 không đặt 很 trực tiếp trước tính từ; muốn nhấn mạnh mức độ hãy đặt 得多 hoặc 一点儿 sau tính từ."}
        ],
        "gram-3-ba-sentence": [
            {"wrongZh": "请把窗户关。", "wrongVi": "Xin hãy đóng cửa sổ lại (thiếu thành phần sau động từ).", "correctZh": "请把窗户关上。", "correctVi": "Xin hãy đóng cửa sổ lại.", "whyWrongVi": "Động từ chính trong câu chữ 把 không đứng trơ trọi một chữ; sau động từ phải có bổ ngữ kết quả (上, 好, 完) hoặc 了."}
        ],
        "gram-3-shi-de": [
            {"wrongZh": "是我在北京学汉语去年。", "wrongVi": "Tôi học tiếng Trung ở Bắc Kinh vào năm ngoái (sai vị trí nhấn mạnh).", "correctZh": "我是去年在北京学汉语的。", "correctVi": "Chính là năm ngoái tôi đã học tiếng Trung ở Bắc Kinh.", "whyWrongVi": "Khung 是...的 đặt thông tin nhấn mạnh (thời gian 去年, địa điểm 在北京) ngay sau 是 và đặt 的 ở cuối cụm."}
        ],
    }

    for g in grammars:
        for ex in g.get("easyExamples", []) + g.get("advancedExamples", []):
            ex["pinyin"] = to_contextual_pinyin(ex["zh"])
        if g["id"] in CORE_COMMON_ERRORS_SUPPLEMENT and not g.get("commonErrors"):
            g["commonErrors"] = CORE_COMMON_ERRORS_SUPPLEMENT[g["id"]]
        for ce in g.get("commonErrors", []):
            ce["wrongPinyin"] = to_contextual_pinyin(ce["wrongZh"])
            ce["correctPinyin"] = to_contextual_pinyin(ce["correctZh"])
            if not ce.get("correctVi"):
                ce["correctVi"] = sent_vi_lookup.get(ce["correctZh"]) or g.get("simpleMeaningVi", "")
            if not ce.get("wrongVi"):
                ce["wrongVi"] = f"Câu mắc lỗi theo cấu trúc: {ce['whyWrongVi'].split('.')[0]}"
        for sim in g.get("similarStructureComparison", []):
            sim["wrongPinyin"] = to_contextual_pinyin(sim["wrongSentence"])
            if sim.get("correctExample"):
                sim["correctExample"]["pinyin"] = to_contextual_pinyin(sim["correctExample"]["zh"])
                sim["correctPinyin"] = sim["correctExample"]["pinyin"]
                sim["correctVi"] = sim["correctExample"]["vi"]
    save_json("grammar/hsk1-6.json", grammars)

    gd = deep_clean_cedict(load_json("visual/grammar-diagrams.json"))
    for item in gd:
        item["samplePinyin"] = to_contextual_pinyin(item["sampleAnswerZh"])
        if not item.get("sampleAnswerVi"):
            item["sampleAnswerVi"] = sent_vi_lookup.get(item["sampleAnswerZh"], "")
    save_json("visual/grammar-diagrams.json", gd)
    print(f"[enrich] Grammar enriched: {len(grammars)} points, {len(gd)} diagrams.")

    # 5. Enrich confusables.json (520 groups, 1,020 drills, 520 wrongSentences)
    confusables: list[dict[str, Any]] = deep_clean_cedict(load_json("confusables.json"))
    for grp in confusables:
        item_ctx = {u["item"]: clean_short_meaning(u["context"]) for u in grp.get("usageContextsVi", [])}
        for cs in grp.get("correctSentences", []):
            cs["pinyin"] = to_contextual_pinyin(cs["zh"])
        for ws in grp.get("wrongSentences", []):
            ws["wrongPinyin"] = to_contextual_pinyin(ws["wrongZh"])
            ws["correctedPinyin"] = to_contextual_pinyin(ws["correctedZh"])
            matched_corr = next((cs["vi"] for cs in grp.get("correctSentences", []) if cs["zh"] == ws["correctedZh"]), None)
            ws["correctedVi"] = matched_corr or sent_vi_lookup.get(ws["correctedZh"]) or grp.get("differencesVi", "")
            ws["wrongVi"] = "Dùng nhầm từ nên lệch nghĩa hoặc sai kết hợp từ trong câu."

        for d_idx, dr in enumerate(grp.get("drills", [])):
            blank_sent = dr["sentenceWithBlank"]
            ans = dr["answer"]
            full_zh = blank_sent.replace("____", ans).replace("（   ）", ans).replace("___", ans)
            dr["sentencePinyin"] = to_contextual_pinyin(blank_sent.replace("____", "___"))
            dr["fullSentenceZh"] = full_zh
            dr["fullSentencePinyin"] = to_contextual_pinyin(full_zh)
            matched_cs = next((cs for cs in grp.get("correctSentences", []) if ans in cs["zh"] and full_zh[:8] == cs["zh"][:8]), None)
            full_vi = (
                matched_cs["vi"]
                if matched_cs
                else sent_vi_lookup.get(full_zh)
                or f"Câu hoàn chỉnh dùng '{ans}' ({clean_short_meaning(vocab_by_simp.get(ans, {}).get('viMeaning', ''))})."
            )
            dr["fullSentenceVi"] = full_vi
            dr["sentenceVi"] = full_vi
            ans_v = vocab_by_simp.get(ans)
            dr["answerPinyin"] = ans_v["pinyinDisplay"] if ans_v else to_contextual_pinyin(ans)
            dr["answerVi"] = clean_short_meaning(ans_v["viMeaning"]) if ans_v else item_ctx.get(ans, "")

            opts_meta = []
            for opt in dr.get("options", []):
                ov = vocab_by_simp.get(opt)
                opy = ov["pinyinDisplay"] if ov else to_contextual_pinyin(opt)
                ovi = clean_short_meaning(ov["viMeaning"]) if ov else item_ctx.get(opt, "")
                if opt == ans:
                    why = f"Đúng ngữ cảnh: {dr['explanationVi']}"
                else:
                    why = f"Không hợp ngữ cảnh bằng '{ans}': {item_ctx.get(opt, ovi or 'khác nét nghĩa hoặc cách kết hợp từ')}."
                opts_meta.append({"text": opt, "pinyin": opy, "vi": ovi, "whyWrongVi": why})
            dr["optionsMeta"] = opts_meta

            ex_pool = [cs for cs in grp.get("correctSentences", []) if cs["zh"] != full_zh] or grp.get("correctSentences", [])
            if ex_pool:
                ex_pick = ex_pool[d_idx % len(ex_pool)]
                dr["similarExample"] = {"zh": ex_pick["zh"], "pinyin": ex_pick["pinyin"], "vi": ex_pick["vi"]}
    save_json("confusables.json", confusables)
    print(f"[enrich] Confusables enriched: {len(confusables)} groups.")

    # 6. Enrich lessons.json (300 lessons, 1,800 drills)
    lessons: list[dict[str, Any]] = deep_clean_cedict(load_json("lessons.json"))
    for ls in lessons:
        for ex in ls.get("lectureSteps", {}).get("simpleExamples", []):
            ex["pinyin"] = to_contextual_pinyin(ex["zh"])
        for ln in ls.get("dialogue", {}).get("lines", []):
            ln["pinyin"] = to_contextual_pinyin(ln["zh"])

        simple_exs = ls.get("lectureSteps", {}).get("simpleExamples", [])
        target_vocabs = [vocab_by_id[vid] for vid in ls.get("newVocabIds", []) if vid in vocab_by_id]

        for k in ["guidedDrills", "independentDrills", "transferDrills"]:
            for d_idx, dr in enumerate(ls.get(k, [])):
                t_id = (dr.get("targetIds") or [None])[0]
                tv = vocab_by_id.get(t_id) if t_id else None
                if not tv and target_vocabs:
                    tv = target_vocabs[d_idx % len(target_vocabs)]

                p_zh = dr.get("promptZh") or ""
                if p_zh and CJK_RE.search(p_zh):
                    dr["promptPinyin"] = to_contextual_pinyin(p_zh)
                    if p_zh in sent_vi_lookup:
                        dr["promptZhVi"] = sent_vi_lookup[p_zh]
                    elif len(p_zh) <= 4 and p_zh in vocab_by_simp:
                        dr["promptZhVi"] = clean_short_meaning(vocab_by_simp[p_zh]["viMeaning"])
                    elif p_zh.startswith("我今天学会了"):
                        word_in = tv["simplified"] if tv else ""
                        m_in = clean_short_meaning(tv["viMeaning"]) if tv else ""
                        dr["promptZhVi"] = f"Hôm nay tôi đã học từ '{word_in}' ({m_in})."
                elif p_zh:
                    # e.g., translation_vi_zh had promptZh="ài" -> normalize cleanly
                    if tv:
                        dr["promptZh"] = tv["simplified"]
                        dr["promptPinyin"] = tv["pinyinDisplay"]
                        dr["promptZhVi"] = clean_short_meaning(tv["viMeaning"])

                ans_raw = dr.get("answer", "")
                ans_str = ans_raw[0] if isinstance(ans_raw, list) and ans_raw else str(ans_raw)
                if CJK_RE.search(ans_str):
                    av = vocab_by_simp.get(ans_str)
                    dr["answerPinyin"] = av["pinyinDisplay"] if av else to_contextual_pinyin(ans_str)
                    m_learn = re.fullmatch(r"我今天学习([\u4e00-\u9fff]+)", ans_str)
                    if m_learn:
                        lw = m_learn.group(1)
                        lv_entry = vocab_by_simp.get(lw) or tv
                        l_meaning = clean_short_meaning(lv_entry["viMeaning"]) if lv_entry else lw
                        dr["answerVi"] = f"Hôm nay tôi học từ '{lw}' ({l_meaning})."
                    else:
                        dr["answerVi"] = clean_short_meaning(av["viMeaning"]) if av else (sent_vi_lookup.get(ans_str) or dr.get("promptZhVi") or f"Câu chuẩn: {ans_str}")
                else:
                    # Answer is Vietnamese (e.g., multiple_choice meaning drill) -> attach target Chinese pinyin/vi
                    if tv:
                        dr["answerPinyin"] = tv["pinyinDisplay"]
                        dr["answerVi"] = ans_str

                # Full completed sentence
                if "___" in p_zh and CJK_RE.search(ans_str):
                    full_zh = p_zh.replace("___", ans_str)
                elif (dr.get("acceptedVariants") or []) and CJK_RE.search(dr["acceptedVariants"][0]):
                    full_zh = dr["acceptedVariants"][0]
                elif CJK_RE.search(ans_str) and len(ans_str) >= 4:
                    full_zh = ans_str
                elif p_zh and CJK_RE.search(p_zh):
                    full_zh = p_zh
                else:
                    full_zh = tv["basicExample"]["zh"] if tv and tv.get("basicExample") else ans_str

                if CJK_RE.search(full_zh):
                    dr["fullSentenceZh"] = full_zh
                    dr["fullSentencePinyin"] = to_contextual_pinyin(full_zh)
                    dr["fullSentenceVi"] = (
                        sent_vi_lookup.get(full_zh)
                        or (tv["basicExample"]["vi"] if tv and tv.get("basicExample") and tv["basicExample"]["zh"] == full_zh else "")
                        or (f"Hôm nay tôi đã học từ '{tv['simplified']}' ({clean_short_meaning(tv['viMeaning'])})." if tv and full_zh.startswith("我今天学会了") else "")
                        or dr.get("answerVi")
                        or dr.get("promptZhVi")
                        or dr.get("explanationVi", "")
                    )

                # Options metadata
                if dr.get("options"):
                    opts_meta = []
                    for opt in dr["options"]:
                        if CJK_RE.search(opt):
                            opts_meta.append(
                                make_option_meta(
                                    opt,
                                    correct_ans=ans_str,
                                    why_correct=f"Đúng ngữ cảnh: {dr['explanationVi']}",
                                    why_wrong_default=f"Chưa khớp nghĩa hoặc ngữ cảnh của câu hỏi.",
                                )
                            )
                        else:
                            opts_meta.append(
                                {
                                    "text": opt,
                                    "whyWrongVi": (
                                        f"Khớp đúng nghĩa của từ mục tiêu."
                                        if opt == ans_str
                                        else f"Nghĩa nhiễu, không phải nghĩa của từ được hỏi."
                                    ),
                                }
                            )
                    dr["optionsMeta"] = opts_meta

                # Similar example
                sim_src = (
                    tv["basicExample"]
                    if tv and tv.get("basicExample") and tv["basicExample"]["zh"] != full_zh
                    else (simple_exs[d_idx % len(simple_exs)] if simple_exs else None)
                )
                if sim_src and sim_src.get("zh"):
                    dr["similarExample"] = {
                        "zh": sim_src["zh"],
                        "pinyin": to_contextual_pinyin(sim_src["zh"]),
                        "vi": sim_src["vi"],
                    }
    save_json("lessons.json", lessons)
    print(f"[enrich] Lessons enriched: {len(lessons)} lessons.")

    # 7. Enrich readings.json (432 passages, 864 questions)
    for r in readings:
        r["titlePinyin"] = to_contextual_pinyin(r["titleZh"])
        sents = r.get("sentences", [])
        for s in sents:
            s["pinyin"] = to_contextual_pinyin(s["zh"])
        for q in r.get("questions", []):
            ev_idx = int(q.get("evidenceSentenceIndex", 0))
            if 0 <= ev_idx < len(sents):
                ev_s = sents[ev_idx]
                q["evidenceQuoteZh"] = ev_s["zh"]
                q["evidenceQuotePinyin"] = ev_s["pinyin"]
                q["evidenceQuoteVi"] = ev_s["vi"]
            else:
                q["evidenceQuotePinyin"] = to_contextual_pinyin(q.get("evidenceQuoteZh", ""))
                q["evidenceQuoteVi"] = sent_vi_lookup.get(q.get("evidenceQuoteZh", ""), "")
            # Annotate any Chinese snippet appearing inside options
            corr_opt = q["options"][q["correctIndex"]] if 0 <= q["correctIndex"] < len(q["options"]) else ""
            opts_meta = []
            for o in q["options"]:
                cjk_chunks = re.findall(r"[\u4e00-\u9fff]{1,12}", o)
                py_note = ", ".join(f"{ck} ({to_contextual_pinyin(ck)})" for ck in dict.fromkeys(cjk_chunks)) if cjk_chunks else None
                m_item: dict[str, Any] = {
                    "text": o,
                    "whyWrongVi": (
                        "Khớp với bằng chứng trực tiếp trong đoạn đọc."
                        if o == corr_opt
                        else "Không khớp với chi tiết nêu trong câu dẫn chứng."
                    ),
                }
                if py_note:
                    m_item["pinyin"] = py_note
                opts_meta.append(m_item)
            q["optionsMeta"] = opts_meta
    save_json("readings.json", readings)
    print(f"[enrich] Readings enriched: {len(readings)} passages.")

    # 8. Enrich listenings.json (216 tasks, 424 questions)
    listenings: list[dict[str, Any]] = deep_clean_cedict(load_json("listenings.json"))
    for li in listenings:
        li["transcriptPinyin"] = to_contextual_pinyin(li["transcriptZh"])
        # Split transcript into natural sentences for matching evidence
        t_sents = [x.strip() for x in re.split(r"(?<=[。？！])\s*", li["transcriptZh"]) if x.strip()]
        t_vis = [x.strip() for x in re.split(r"(?<=[.?!])\s*", li["transcriptVi"]) if x.strip()]
        for q in li.get("questions", []):
            ev_zh = t_sents[0] if t_sents else li["transcriptZh"]
            ev_vi = t_vis[0] if t_vis else li["transcriptVi"]
            # Try matching answer keywords inside transcript sentences
            corr_opt = q["options"][q["correctIndex"]] if 0 <= q["correctIndex"] < len(q["options"]) else ""
            for idx_s, ts in enumerate(t_sents):
                if any(tok in ts for tok in re.findall(r"[\u4e00-\u9fff]{2,}", corr_opt)):
                    ev_zh = ts
                    ev_vi = t_vis[idx_s] if idx_s < len(t_vis) else li["transcriptVi"]
                    break
            q["evidenceQuoteZh"] = ev_zh
            q["evidenceQuotePinyin"] = to_contextual_pinyin(ev_zh)
            q["evidenceQuoteVi"] = ev_vi
            q["optionsMeta"] = [
                make_option_meta(
                    o,
                    correct_ans=corr_opt,
                    why_correct="Khớp với thông tin nghe được trong đoạn ghi âm.",
                    why_wrong_default="Sai lệch với nội dung trong đoạn nghe.",
                )
                for o in q["options"]
            ]
    save_json("listenings.json", listenings)
    print(f"[enrich] Listenings enriched: {len(listenings)} tasks.")

    # 9. Enrich visual/conversations.json (450 items)
    conversations: list[dict[str, Any]] = deep_clean_cedict(load_json("visual/conversations.json"))
    ROLEPLAY_TRANSLATIONS: dict[str, str] = {
        "我用手机支付。": "Tôi thanh toán bằng điện thoại.",
        "刷卡或者微信支付都可以。": "Quẹt thẻ hoặc thanh toán qua WeChat đều được.",
        "好的，我现在就去。": "Vâng, tôi đi ngay đây.",
        "没问题，我马上处理。": "Không vấn đề gì, tôi xử lý ngay.",
        "谢谢你的帮助！": "Cảm ơn sự giúp đỡ của bạn!",
        "不用客气，我们一起来看。": "Đừng khách sáo, chúng ta cùng xem nhé.",
        "我明白了，谢谢老师。": "Em hiểu rồi, cảm ơn thầy/cô.",
        "好主意，那我们这么办吧。": "Ý hay đấy, vậy chúng ta làm thế nhé.",
        "请问去地铁站怎么走？": "Xin hỏi đi ra ga tàu điện ngầm đi hướng nào?",
        "我有点不舒服，想挂个号。": "Tôi hơi khó chịu trong người, muốn đăng ký khám.",
    }
    for cv in conversations:
        for ln in cv.get("lines", []):
            ln["pinyin"] = to_contextual_pinyin(ln["zh"])
        replies_meta = []
        for rep in cv.get("acceptedRoleplayReplies", []):
            rep_vi = (
                ROLEPLAY_TRANSLATIONS.get(rep)
                or sent_vi_lookup.get(rep)
                or next((ln["vi"] for ln in cv["lines"] if ln["zh"] == rep), None)
                or "Câu phản hồi tự nhiên phù hợp tình huống."
            )
            replies_meta.append({"zh": rep, "pinyin": to_contextual_pinyin(rep), "vi": rep_vi})
        cv["acceptedRoleplayRepliesMeta"] = replies_meta

        q = cv["question"]
        exp = q.get("explanationVi", "")
        cjk_in_exp = re.findall(r"[\u4e00-\u9fff，。？！、：“”]{4,}", exp)
        matched_line = None
        if cjk_in_exp:
            matched_line = next((ln for ln in cv["lines"] if cjk_in_exp[0][:6] in ln["zh"]), None)
        if not matched_line and cv.get("lines"):
            matched_line = cv["lines"][-1]
        if matched_line:
            q["evidenceQuoteZh"] = matched_line["zh"]
            q["evidenceQuotePinyin"] = matched_line["pinyin"]
            q["evidenceQuoteVi"] = matched_line["vi"]
        corr_opt = q["options"][q["correctIndex"]] if 0 <= q["correctIndex"] < len(q["options"]) else ""
        q["optionsMeta"] = [
            make_option_meta(
                o,
                correct_ans=corr_opt,
                why_correct="Đúng theo diễn biến lời thoại trong tình huống.",
                why_wrong_default="Không khớp với nội dung lời thoại.",
            )
            for o in q["options"]
        ]
    save_json("visual/conversations.json", conversations)
    print(f"[enrich] Conversations enriched: {len(conversations)}.")

    # 10. Enrich visual/culture.json (211 items)
    culture: list[dict[str, Any]] = deep_clean_cedict(load_json("visual/culture.json"))
    for cu in culture:
        cu["titlePinyin"] = to_contextual_pinyin(cu["titleZh"])
        cu["chinesePinyin"] = to_contextual_pinyin(cu["chineseText"])
        for q in cu.get("questions", []):
            q["evidenceQuoteZh"] = cu["chineseText"]
            q["evidenceQuotePinyin"] = cu["chinesePinyin"]
            q["evidenceQuoteVi"] = cu["chineseTranslationVi"]
            corr_opt = q["options"][q["correctIndex"]] if 0 <= q["correctIndex"] < len(q["options"]) else ""
            q["optionsMeta"] = [
                make_option_meta(
                    o,
                    correct_ans=corr_opt,
                    why_correct="Khớp với thông tin trong bài đọc văn hóa.",
                    why_wrong_default="Không đúng với nội dung đoạn tư liệu văn hóa.",
                )
                for o in q["options"]
            ]
    save_json("visual/culture.json", culture)
    print(f"[enrich] Culture enriched: {len(culture)}.")

    # 11. Enrich speakings.json (1,008) & visual/picture-speaking.json (300)
    SPEAKING_FOLLOWUP_KNOWN: dict[str, str] = {
        "你现在住在哪里？": "Hiện tại bạn đang sống ở đâu?",
        "你学习汉语多久了？": "Bạn học tiếng Trung được bao lâu rồi?",
        "你有哥哥或者姐姐吗？": "Bạn có anh trai hoặc chị gái không?",
        "你喜欢什么颜色的？": "Bạn thích màu gì?",
        "有没有发烧？吃过药了吗？": "Có bị sốt không? Đã uống thuốc chưa?",
        "要喝点儿什么饮料吗？": "Bạn muốn uống chút đồ uống gì không?",
        "请问早上几点提供早餐？": "Xin hỏi buổi sáng mấy giờ phục vụ bữa sáng?",
        "走路大概要多长时间？": "Đi bộ khoảng mất bao lâu?",
        "需要大一号的吗？": "Bạn có cần cỡ lớn hơn một size không?",
        "你觉得团队合作最重要的是什么？": "Bạn thấy điều quan trọng nhất trong làm việc nhóm là gì?",
        "如果再遇到类似情况，你会做出什么调整？": "Nếu gặp lại tình huống tương tự, bạn sẽ điều chỉnh ra sao?",
        "如果工作中遇到突发问题，你会怎么处理？": "Nếu gặp sự cố bất ngờ trong công việc, bạn sẽ xử lý thế nào?",
        "企业可以采取哪些具体措施来弥补远程沟通的不足？": "Doanh nghiệp có thể áp dụng những biện pháp cụ thể nào để khắc phục hạn chế của giao tiếp từ xa?",
    }

    SPEAKING_SAMPLE_FIXES = [
        ("开始关注不客气", "开始注重礼貌用语与沟通方式"),
        ("chú ý tới không có chi", "chú ý tới cách nói năng lịch sự trong giao tiếp"),
        ("把病人放到了最外层", "把病历本放到了最外层"),
        ("đặt người bệnh vào ngăn ngoài cùng", "đặt sổ khám bệnh vào ngăn ngoài cùng"),
        ("那个博士看起来格外顺眼", "那幅挂画看起来格外顺眼"),
        ("cái tiến sĩ kia trông thuận mắt hơn hẳn", "bức tranh treo kia trông thuận mắt hơn hẳn"),
    ]

    speakings: list[dict[str, Any]] = deep_clean_cedict(load_json("speakings.json"))
    for sp in speakings:
        for old_s, new_s in SPEAKING_SAMPLE_FIXES:
            for fk in ["promptZh", "sampleResponseZh", "sampleResponseVi"]:
                if old_s in sp.get(fk, ""):
                    sp[fk] = sp[fk].replace(old_s, new_s)
        sp["promptPinyin"] = to_contextual_pinyin(sp["promptZh"])
        sp["sampleResponsePinyin"] = to_contextual_pinyin(sp["sampleResponseZh"])
        # Derive clean promptVi from scenarioVi + translated situation if matched
        p_parts = re.split(r"(?<=[。？！])\s*", sp["promptZh"])
        vi_parts = [sent_vi_lookup[p] for p in p_parts if p in sent_vi_lookup]
        if vi_parts:
            sp["promptVi"] = f"{sp['scenarioVi']} ({' '.join(vi_parts)})"
        else:
            sp["promptVi"] = sp["scenarioVi"]

        for up in sp.get("usefulPhrases", []):
            up["pinyin"] = to_contextual_pinyin(up["zh"])

        f_meta = []
        for fq in sp.get("followUpQuestionsZh", []):
            fq_vi = SPEAKING_FOLLOWUP_KNOWN.get(fq) or sent_vi_lookup.get(fq)
            if not fq_vi:
                m = re.fullmatch(r"你平时怎么安排和(.+?)有关的事情？", fq)
                if m:
                    kw = m.group(1).strip()
                    kv = vocab_by_simp.get(kw)
                    kw_vi = clean_short_meaning(kv["viMeaning"]) if kv else kw
                    fq_vi = f"Bình thường bạn sắp xếp thế nào cho những việc liên quan đến '{kw_vi}'?"
                else:
                    fq_vi = "Trả lời mở rộng dựa trên tình huống vừa nói bằng câu đầy đủ."
            f_meta.append({"zh": fq, "pinyin": to_contextual_pinyin(fq), "vi": fq_vi})
        sp["followUpQuestionsMeta"] = f_meta
    save_json("speakings.json", speakings)

    ps: list[dict[str, Any]] = deep_clean_cedict(load_json("visual/picture-speaking.json"))
    PS_GUIDING_VI = {
        "画面里的人物正在做什么？": "Nhân vật trong bức tranh đang làm gì?",
        "如果换作是你，你会怎么描写这个场景？": "Nếu đổi là bạn, bạn sẽ miêu tả khung cảnh này như thế nào?",
    }
    for item in ps:
        item["sampleResponsePinyin"] = to_contextual_pinyin(item["sampleResponseZh"])
        item["guidingQuestionsMeta"] = [
            {
                "zh": gq,
                "pinyin": to_contextual_pinyin(gq),
                "vi": PS_GUIDING_VI.get(gq, sent_vi_lookup.get(gq, "Trả lời câu hỏi dẫn dắt theo nội dung bức tranh.")),
            }
            for gq in item.get("guidingQuestionsZh", [])
        ]
    save_json("visual/picture-speaking.json", ps)
    print(f"[enrich] Speakings enriched: {len(speakings)}, picture-speaking: {len(ps)}.")

    # 12. Enrich writings.json (504) & visual/picture-writing.json (200)
    writings: list[dict[str, Any]] = deep_clean_cedict(load_json("writings.json"))
    for w in writings:
        w["referencePinyin"] = to_contextual_pinyin(w["referenceAnswerZh"])
        exact_vi = sent_vi_lookup.get(w["referenceAnswerZh"])
        if not exact_vi:
            note = w.get("referenceNotesVi", "")
            exact_vi = note.split(":", 1)[1].strip() if ":" in note else note
        w["referenceAnswerVi"] = exact_vi
    save_json("writings.json", writings)

    pw: list[dict[str, Any]] = deep_clean_cedict(load_json("visual/picture-writing.json"))
    for item in pw:
        item["referencePinyin"] = to_contextual_pinyin(item["referenceAnswerZh"])
        exact_vi = sent_vi_lookup.get(item["referenceAnswerZh"])
        if not exact_vi:
            note = item.get("referenceNotesVi", "")
            exact_vi = note.split(":", 1)[1].strip() if ":" in note else note
        item["referenceAnswerVi"] = exact_vi
    save_json("visual/picture-writing.json", pw)
    print(f"[enrich] Writings enriched: {len(writings)}, picture-writing: {len(pw)}.")

    # 13. Clean asset-manifest.json
    manifest_p = DATA / "asset-manifest.json"
    if manifest_p.exists():
        manifest = deep_clean_cedict(json.loads(manifest_p.read_text(encoding="utf-8")))
        save_json("asset-manifest.json", manifest)
        print(f"[enrich] Asset manifest cleaned: {len(manifest)} entries.")


if __name__ == "__main__":
    main()
