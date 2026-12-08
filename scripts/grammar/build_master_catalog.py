#!/usr/bin/env python3
"""
GA02: Build the canonical HSK 1-6 Grammar Master Catalog (scripts/grammar/master_catalog.json)
and ID/syllabus mapping (public/data/grammar/id-mapping.json).

Unifies:
- All 465 existing baseline IDs (13 gram-* overviews + 452 syl-g-* HSK 3.0 syllabus rows)
- ~125 dedicated standalone high-frequency handbook articles (gh-{lv}-*) for every Section 4/6/11 topic
- Exact HSK 3.0 (11/2025) vs legacy HSK 2.0 (2012) vs HanPath estimated metadata
- 120 canonical Grammar Comparison Groups (cmp-001..cmp-120), with cmp-001..cmp-025 covering all Section 9 groups
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent.parent
DATA_DIR = ROOT / "public" / "data"
OUT_CATALOG = ROOT / "scripts" / "grammar" / "master_catalog.json"
OUT_MAPPING = DATA_DIR / "grammar" / "id-mapping.json"

FUNCTIONAL_GROUPS: dict[str, str] = {
    "word_order": "Trật tự từ",
    "pronouns_questions": "Đại từ và từ nghi vấn",
    "numbers_measure": "Số lượng và lượng từ",
    "time_frequency": "Thời gian và tần suất",
    "degree": "Mức độ",
    "negation": "Phủ định",
    "particles": "Trợ từ",
    "modal_verbs": "Động từ năng nguyện",
    "comparison": "So sánh",
    "complements": "Bổ ngữ",
    "special_sentences": "Các kiểu câu đặc biệt",
    "clause_relations": "Quan hệ giữa các mệnh đề",
    "phrases_register": "Cụm từ cố định và cấu trúc biểu đạt",
}


def clean_syllabus_text(raw: str) -> str:
    """Strip PDF superscript footnote artifact digits while keeping real numbered items."""
    s = re.sub(r"\s+", " ", (raw or "").replace("\n", " ")).strip()
    # Remove stray footnote numbers at start of line or before CJK words (e.g. "12123 吧、了", "1 都", "234 当然")
    s = re.sub(r"^\d{1,5}\s+(?=[\u4e00-\u9fff（(专用借用])", "", s)
    s = re.sub(r"(?<=：)\s*\d{1,4}\s+", "", s)
    s = re.sub(r"(?<=、)\s*\d{1,4}\s+", "", s)
    s = re.sub(r"\s+\d{1,4}\s+(?=[\u4e00-\u9fff])", " ", s)
    # Fix duplicated consecutive tokens from OCR/PDF extraction like "呢、呢、呢" or "才、才" or "卷、卷"
    parts = [p.strip() for p in s.split("、")]
    if len(parts) > 2:
        deduped: list[str] = []
        for p in parts:
            if p not in deduped:
                deduped.append(p)
        s = "、".join(deduped)
    return s.strip()


def infer_functional_group(cat: str, sub: str, det: str, content: str) -> str:
    text = f"{cat} {sub} {det} {content}"
    if any(k in text for k in ["把”字句", "把字句", "被动句", "被", "是……的", "存现句", "连动句", "连谓", "兼语", "重动句", "双宾", "是”字句", "有”字句", "双重否定"]):
        return "special_sentences"
    if any(k in text for k in ["比较句", "不如", "一样", "相比", "比"]):
        if "比较" in sub or "比较句" in text or "不如" in text or "一样" in text or content.strip() == "比":
            return "comparison"
    if "补语" in text or "动补" in text:
        return "complements"
    if "复句" in cat or "复句" in sub or "连词" in sub or any(k in text for k in ["因为", "虽然", "但是", "如果", "只要", "只有", "不但", "不仅", "即使", "无论", "不管", "既然", "一边", "先……", "除了", "哪怕", "以便", "除非", "否则", "于是", "然而"]):
        return "clause_relations"
    if "否定" in text or any(w in content for w in ["不、没", "不要", "别", "未必", "不怎么", "再也不"]):
        return "negation"
    if "能愿动词" in sub or "能愿" in det or any(k in content for k in ["会、能", "想、要", "可以", "应该", "可能", "敢"]):
        return "modal_verbs"
    if "助词" in sub or "动态助词" in det or "结构助词" in det or "语气助词" in det or "动作的态" in cat or "的”字短语" in text:
        if "数" not in det and "序数" not in text and "概数" not in text:
            return "particles"
    if any(k in text for k in ["时间副词", "频率副词", "一直", "总是", "已经", "曾经", "刚才", "马上", "立刻", "越来越", "以前/以后", "才、"]):
        if "越来越" in content:
            return "degree"
        return "time_frequency"
    if "程度副词" in det or "很、太" in content or "稍微" in content or "多么" in content or "极了" in text or "死了" in text:
        return "degree"
    if any(k in text for k in ["数词", "量词", "概数", "序数", "几", "多少", "二/两", "半、千"]):
        if "疑问代词" in det and "几" in content and "什么" in content:
            return "pronouns_questions"
        return "numbers_measure"
    if any(k in text for k in ["代词", "疑问句", "反问句", "祈使句", "感叹"]):
        return "pronouns_questions"
    if any(k in cat for k in ["句子成分", "主语", "谓语", "宾语", "定语", "状语"]) or "方位" in text or "主谓" in text or "语序" in text or "单句" in det:
        return "word_order"
    if "范围副词" in det or "副词" in sub:
        if "都" in content or "全" in content or "一共" in content or "只" in content:
            return "numbers_measure"
        if "正" in content or "刚" in content or "就" in content or "还" in content or "再" in content or "又" in content:
            return "time_frequency"
        return "phrases_register"
    return "phrases_register"


# Standalone high-frequency entries covering all Section 4, 6, 7, 11 targets clearly
# Format: (id, hskLevel, introLevel, extendedLevels, legacyHsk2Level, functionalGroup, headword, pinyin, titleVi, syllabusStandard, parentSyllabusIds, prereqIds, targetUsages, keywords)
STANDALONE_HANDBOOK_ENTRIES: list[tuple[Any, ...]] = [
    # --- WORD ORDER ---
    ("gh-1-time-place-order", 1, 1, [2, 3], 1, "word_order", "时间 + 地点 + 动词", "shíjiān + dìdiǎn + dòngcí",
     "Vị trí của thời gian và địa điểm trong câu", "hanpath_estimated", ["gram-1-word-order", "syl-g-1-40"], ["gram-1-word-order"], 2,
     ["thời gian", "địa điểm", "trạng ngữ", "trật tự từ", "今天", "在"]),
    ("gh-1-attributive-order", 1, 1, [2, 3], 1, "word_order", "定语 (+ 的) + 名词", "dìngyǔ (+ de) + míngcí",
     "Trật tự định ngữ đứng trước danh từ", "hanpath_estimated", ["syl-g-1-39", "syl-g-1-24"], ["gram-1-word-order"], 2,
     ["định ngữ", "cụm danh từ", "的", "trước danh từ"]),
    ("gh-2-adverbial-order", 2, 2, [3, 4], 2, "word_order", "状语 (+ 地) + 动词", "zhuàngyǔ (+ de) + dòngcí",
     "Trật tự trạng ngữ đứng trước động từ", "hanpath_estimated", ["syl-g-2-96", "syl-g-1-40"], ["gh-1-time-place-order"], 2,
     ["trạng ngữ", "cách thức", "地", "trước động từ"]),
    ("gh-3-inverted-order", 3, 3, [4, 5], 4, "word_order", "语序倒装 / 话题前置", "yǔxù dàozhuāng",
     "Các trường hợp đảo trật tự và đưa đối tượng lên đầu câu", "hanpath_estimated", ["syl-g-2-108", "syl-g-2-118"], ["gram-1-word-order"], 3,
     ["đảo trật tự", "tân ngữ lên đầu", "nhấn mạnh", "chủ thể tiếp nhận"]),
    ("gh-3-topic-comment", 3, 2, [3, 4, 5], 3, "word_order", "话题 + 评论句", "huàtí + pínglùn jù",
     "Câu chủ đề và bình luận (Topic-Comment)", "hanpath_estimated", ["syl-g-2-118", "syl-g-2-108"], ["gh-3-inverted-order"], 2,
     ["chủ đề", "bình luận", "topic comment", "đưa chủ đề lên đầu"]),

    # --- PRONOUNS & QUESTIONS ---
    ("gh-1-personal-pronouns", 1, 1, [2], 1, "pronouns_questions", "我、你、他、她、它、们", "wǒ, nǐ, tā, tā, tā, men",
     "Đại từ nhân xưng số ít và số nhiều", "hsk-3.0-2025-11", ["syl-g-1-9", "syl-g-1-2"], [], 2,
     ["đại từ nhân xưng", "我", "你", "他", "她", "它", "我们", "你们", "他们"]),
    ("gh-1-demonstratives", 1, 1, [2, 3], 1, "pronouns_questions", "这、那、哪", "zhè, nà, nǎ",
     "Đại từ chỉ định và nghi vấn phân biệt 这, 那, 哪", "hsk-3.0-2025-11", ["syl-g-1-10", "syl-g-1-8"], ["gram-1-word-order"], 3,
     ["đây", "kia", "nào", "这", "那", "哪", "这里", "那里", "哪里"]),
    ("gh-1-who-what-where", 1, 1, [2, 3], 1, "pronouns_questions", "谁、什么、哪里 / 哪儿", "shéi, shénme, nǎlǐ / nǎr",
     "Từ nghi vấn hỏi người, sự vật và địa điểm", "hsk-3.0-2025-11", ["syl-g-1-8", "gram-1-questions"], ["gram-1-questions"], 3,
     ["ai", "cái gì", "ở đâu", "谁", "什么", "哪里", "哪儿"]),
    ("gh-1-zenme-zenmeyang", 1, 1, [2, 3], 1, "pronouns_questions", "怎么 / 怎么样", "zěnme / zěnmeyàng",
     "Cách hỏi phương thức, nguyên nhân (怎么) và tính chất, gợi ý (怎么样)", "hsk-3.0-2025-11", ["syl-g-1-8"], ["gram-1-questions"], 3,
     ["làm sao", "thế nào", "ra sao", "怎么", "怎么样"]),
    ("gh-1-duoshao-ji", 1, 1, [2], 1, "pronouns_questions", "几 / 多少", "jǐ / duōshao",
     "Hỏi số lượng ít với 几 và số lượng bất kỳ với 多少", "hsk-3.0-2025-11", ["syl-g-1-8"], ["gram-1-questions"], 2,
     ["mấy", "bao nhiêu", "几", "多少", "hỏi số lượng"]),
    ("gh-2-weishenme", 2, 2, [3], 2, "pronouns_questions", "为什么", "wèishénme",
     "Đặt câu hỏi nguyên nhân với 为什么 và cách đáp", "hsk-3.0-2025-11", ["syl-g-2-72"], ["gram-1-questions"], 2,
     ["tại sao", "vì sao", "为什么", "因为"]),
    ("gh-3-non-interrogative-wh", 3, 3, [4, 5], 3, "pronouns_questions", "疑问代词非疑问用法 (谁都 / 什么都 / 哪儿都)", "yíwèn dàicí fēi yíwèn yòngfǎ",
     "Cách dùng phi nghi vấn của từ nghi vấn (chỉ tất cả hoặc bất định)", "hsk-3.0-2025-11", ["syl-g-3-149", "syl-g-3-150"], ["gh-1-who-what-where"], 3,
     ["phi nghi vấn", "谁都", "什么都", "怎么都", "bất cứ ai", "cái gì cũng"]),

    # --- NUMBERS & MEASURE WORDS ---
    ("gh-1-er-liang", 1, 1, [2], 1, "numbers_measure", "二 / 两", "èr / liǎng",
     "Phân biệt số đếm 二 và 两 trước lượng từ, giờ giấc, số lớn", "hsk-3.0-2025-11", ["syl-g-1-11"], [], 3,
     ["hai", "số hai", "二", "两", "lượng từ"]),
    ("gh-1-core-measure-words", 1, 1, [2, 3], 1, "numbers_measure", "个、本、张、杯、件、只、条、辆", "gè, běn, zhāng, bēi, jiàn, zhī, tiáo, liàng",
     "Các lượng từ cốt lõi đi với danh từ thường gặp", "hanpath_estimated", ["syl-g-1-12", "syl-g-1-13", "syl-g-2-77", "syl-g-3-153"], ["gh-1-er-liang"], 4,
     ["lượng từ", "个", "本", "张", "杯", "件", "只", "条", "辆", "đếm sách"]),
    ("gh-2-mei-dou", 2, 2, [3], 2, "numbers_measure", "每……都……", "měi ... dōu ...",
     "Diễn đạt 'mỗi / mọi ... đều ...' với 每 kết hợp 都", "hanpath_estimated", ["syl-g-2-74", "syl-g-1-16"], ["gh-1-du"], 2,
     ["mỗi", "mọi", "每", "都", "đều"]),
    ("gh-1-du", 1, 1, [2, 3, 4], 1, "numbers_measure", "都", "dōu",
     "Phó từ phạm vi và nhấn mạnh 都 (bao gồm 都不 vs 不都, 已经……都……了)", "hsk-3.0-2025-11", ["syl-g-1-16", "syl-g-2-86", "syl-g-2-107"], ["gram-1-word-order"], 4,
     ["đều", "tất cả", "thậm chí", "都", "都不", "不都"]),
    ("gh-1-yixie", 1, 1, [2], 1, "numbers_measure", "一些", "yìxiē",
     "Biểu thị số lượng không xác định 'một vài, một ít' với 一些", "hanpath_estimated", ["syl-g-1-10"], ["gh-1-core-measure-words"], 2,
     ["một vài", "một ít", "一些", "danh từ"]),
    ("gh-2-duo-shao-approx", 2, 2, [3], 2, "numbers_measure", "多 / 少 / 几 / 大约 / 概数", "duō / shǎo / jǐ / gàishù",
     "Cách dùng 多, 少 trước động từ và các cách nói số lượng ước chừng", "hanpath_estimated", ["syl-g-2-76", "syl-g-2-139", "syl-g-2-140", "syl-g-2-141", "syl-g-3-236", "syl-g-3-237"], ["gh-1-er-liang"], 4,
     ["ước chừng", "hơn", "khoảng", "多", "少", "几", "概数"]),

    # --- TIME & FREQUENCY ---
    ("gh-2-yijing", 2, 2, [3, 4], 2, "time_frequency", "已经", "yǐjīng",
     "Phó từ thời gian 已经 (đã... rồi / tính đến mốc thời gian)", "hsk-3.0-2025-11", ["syl-g-2-82"], ["gram-2-aspects-le-zhe-guo"], 3,
     ["đã rồi", "đã", "已经", "已经……了", "trạng thái đạt được"]),
    ("gh-1-zhengzai-zheng-zai", 1, 1, [2], 1, "time_frequency", "正在 / 正 / 在", "zhèngzài / zhèng / zài",
     "Diễn đạt hành động đang diễn ra với 正在, 正, 在 (và kết hợp 呢)", "hsk-3.0-2025-11", ["syl-g-1-17", "syl-g-2-82", "syl-g-1-60", "syl-g-1-61"], ["gram-1-word-order"], 3,
     ["đang", "đang làm gì", "正在", "正", "在", "呢"]),
    ("gh-3-gang", 3, 3, [4], 3, "time_frequency", "刚", "gāng",
     "Phó từ 刚 diễn tả hành động vừa mới xảy ra trước động từ", "hsk-3.0-2025-11", ["syl-g-3-159"], ["gh-2-yijing"], 2,
     ["vừa mới", "mới", "刚", "刚……就"]),
    ("gh-3-gangcai", 3, 3, [4], 3, "time_frequency", "刚才", "gāngcái",
     "Danh từ thời gian 刚才 chỉ thời điểm vài phút trước lúc nói", "hanpath_estimated", ["syl-g-3-159"], ["gh-3-gang"], 2,
     ["vừa nãy", "lúc nãy", "刚才", "thời gian"]),
    ("gh-3-yizhi", 3, 3, [4], 3, "time_frequency", "一直", "yìzhí",
     "Phó từ 一直 chỉ sự liên tục theo thời gian, hướng thẳng hoặc suốt một quãng", "hsk-3.0-2025-11", ["syl-g-3-159"], ["gram-1-word-order"], 3,
     ["liên tục", "suốt", "đi thẳng", "一直"]),
    ("gh-3-zongshi", 3, 3, [4], 3, "time_frequency", "总是", "zǒngshì",
     "Phó từ tần suất 总是 diễn tả hành động lặp đi lặp lại thường xuyên", "hsk-3.0-2025-11", ["syl-g-3-160"], ["gh-2-jingchang"], 2,
     ["luôn luôn", "hay", "lúc nào cũng", "总是", "zongshi", "zong3shi4"]),
    ("gh-2-jingchang", 2, 2, [3], 3, "time_frequency", "经常", "jīngcháng",
     "Phó từ tần suất 经常 chỉ việc thường xuyên xảy ra (và hình thức phủ định 不经常)", "hsk-3.0-2025-11", ["syl-g-2-83"], ["gram-1-word-order"], 2,
     ["thường xuyên", "hay", "经常", "不经常"]),
    ("gh-3-changchang", 3, 3, [4], 3, "time_frequency", "常常", "chángcháng",
     "Phó từ tần suất 常常 khi kể về thói quen thường lặp lại", "hsk-3.0-2025-11", ["syl-g-3-160"], ["gh-2-jingchang"], 2,
     ["thường", "hay", "常常"]),
    ("gh-2-youshihou", 2, 2, [3], 2, "time_frequency", "有时候 / 有时", "yǒu shíhou / yǒushí",
     "Diễn đạt tần suất không cố định 'có lúc, thỉnh thoảng'", "hsk-3.0-2025-11", ["syl-g-2-82"], ["gh-1-time-place-order"], 2,
     ["có lúc", "thỉnh thoảng", "有时候", "有时"]),
    ("gh-4-conglai", 4, 3, [4, 5], 4, "time_frequency", "从来", "cónglái",
     "Phó từ 从来 diễn đạt 'từ trước tới nay' (thường kết hợp 不 hoặc 没)", "hsk-3.0-2025-11", ["syl-g-4-245"], ["gram-1-negation-bu-mei"], 3,
     ["từ trước tới nay", "chưa từng", "không bao giờ", "从来", "从来不", "从来没"]),
    ("gh-3-mashang", 3, 2, [3], 3, "time_frequency", "马上", "mǎshàng",
     "Phó từ thời gian 马上 chỉ việc sắp xảy ra ngay lập tức", "hsk-3.0-2025-11", ["syl-g-3-159"], ["gram-1-word-order"], 2,
     ["ngay lập tức", "sắp", "马上"]),
    ("gh-5-like", 5, 4, [5], 5, "time_frequency", "立刻", "lìkè",
     "Phó từ 立刻 diễn đạt phản ứng hành động ngay sau mốc sự việc", "hsk-3.0-2025-11", ["syl-g-5-338"], ["gh-3-mashang"], 2,
     ["lập tức", "tức thì", "立刻"]),
    ("gh-3-yiqian-yihou-houlai", 3, 2, [3, 4], 3, "time_frequency", "以前 / 以后 / 后来", "yǐqián / yǐhòu / hòulái",
     "Phân biệt và sử dụng 以前 (trước đây), 以后 (sau này) và 后来 (về sau trong chuyện đã qua)", "hsk-3.0-2025-11", ["syl-g-3-191"], ["gh-1-time-place-order"], 3,
     ["trước đây", "sau này", "về sau", "以前", "以后", "后来"]),
    ("gh-3-cai", 3, 3, [4, 5], 3, "time_frequency", "才", "cái",
     "Các cách dùng trọng tâm của phó từ 才 (muộn, vừa mới, chỉ/mới, điều kiện duy nhất, nhấn mạnh)", "hsk-3.0-2025-11", ["syl-g-3-159", "syl-g-3-163", "syl-g-4-250"], ["gh-2-jiu"], 5,
     ["mới", "chỉ mới", "vừa mới", "muộn", "才", "只有……才"]),
    ("gh-2-jiu", 2, 2, [3, 4, 5], 2, "time_frequency", "就", "jiù",
     "Các cách dùng trọng tâm của phó từ 就 (sớm/nhanh, điều kiện hệ quả, chỉ/chính là, nhấn mạnh)", "hsk-3.0-2025-11", ["syl-g-2-85", "syl-g-2-86", "syl-g-3-158", "syl-g-3-163", "syl-g-4-250"], ["gram-1-word-order"], 6,
     ["liền", "đã sớm", "thì", "chính là", "chỉ", "就", "如果……就", "一……就"]),
    ("gh-3-you", 3, 2, [3, 4], 3, "time_frequency", "又", "yòu",
     "Phó từ 又 chỉ sự lặp lại đã xảy ra, đồng thời, hoặc tăng thêm mức độ/bổ sung", "hsk-3.0-2025-11", ["syl-g-3-160", "syl-g-3-226"], ["gh-1-zai"], 4,
     ["lại", "vừa... vừa...", "又", "又……又"]),
    ("gh-1-zai", 1, 1, [2, 3], 2, "time_frequency", "再", "zài",
     "Phó từ 再 chỉ sự lặp lại chưa xảy ra, trình tự sau đó, hoặc mức độ thêm", "hsk-3.0-2025-11", ["syl-g-1-18", "syl-g-2-85", "syl-g-3-223"], ["gram-1-word-order"], 4,
     ["lại", "nữa", "rồi mới", "再", "再说"]),
    ("gh-1-hai", 1, 1, [2, 3, 4], 2, "time_frequency", "还", "hái",
     "Các cách dùng của 还 (vẫn còn, thêm nữa, cũng tạm được, nhấn mạnh ngạc nhiên)", "hsk-3.0-2025-11", ["syl-g-1-19", "syl-g-2-82", "syl-g-3-157", "syl-g-4-250"], ["gram-1-word-order"], 5,
     ["vẫn", "còn", "thêm nữa", "tạm được", "还", "还没"]),

    # --- DEGREE ---
    ("gh-1-hen", 1, 1, [2], 1, "degree", "很", "hěn",
     "Phó từ mức độ 很 và vai trò nối trong câu vị ngữ tính từ", "hsk-3.0-2025-11", ["syl-g-1-15", "syl-g-1-43"], ["gram-1-word-order"], 2,
     ["rất", "tính từ", "很"]),
    ("gh-1-tai", 1, 1, [2, 3], 1, "degree", "太……(了)", "tài ... (le)",
     "Biểu thị mức độ cao hoặc cảm thán với 太……了 và phủ định 不太", "hsk-3.0-2025-11", ["syl-g-1-15"], ["gh-1-hen"], 3,
     ["quá", "lắm", "không quá", "太", "太好了", "不太"]),
    ("gh-1-feichang", 1, 1, [2], 2, "degree", "非常", "fēicháng",
     "Phó từ mức độ cao 非常 ('vô cùng, rất')", "hsk-3.0-2025-11", ["syl-g-1-15"], ["gh-1-hen"], 2,
     ["vô cùng", "rất", "非常"]),
    ("gh-3-tebie", 3, 3, [4], 3, "degree", "特别", "tèbié",
     "Phó từ 特别 ('đặc biệt, cực kỳ') và tính từ 特别 ('đặc biệt')", "hsk-3.0-2025-11", ["syl-g-3-157"], ["gh-1-feichang"], 2,
     ["đặc biệt", "cực kỳ", "特别"]),
    ("gh-1-zhen", 1, 1, [2], 2, "degree", "真", "zhēn",
     "Phó từ cảm thán 真 ('thật là...') nhấn mạnh cảm xúc chủ quan", "hsk-3.0-2025-11", ["syl-g-1-15"], ["gh-1-hen"], 2,
     ["thật", "thật là", "真"]),
    ("gh-3-geng", 3, 2, [3], 3, "degree", "更", "gèng",
     "Phó từ mức độ so sánh 更 ('hơn nữa, càng')", "hsk-3.0-2025-11", ["syl-g-3-157", "syl-g-3-214"], ["gram-2-compare-bi"], 2,
     ["càng", "hơn", "更", "比……更"]),
    ("gh-2-zui", 2, 2, [3], 2, "degree", "最", "zuì",
     "Phó từ mức độ cao nhất 最 ('nhất') dùng với tính từ và động từ tâm lý", "hsk-3.0-2025-11", ["syl-g-2-80"], ["gh-1-hen"], 2,
     ["nhất", "最", "最好", "最喜欢"]),
    ("gh-3-ting", 3, 3, [4], 4, "degree", "挺……(的)", "tǐng ... (de)",
     "Phó từ khẩu ngữ 挺……的 diễn đạt mức độ 'khá là...'", "hsk-3.0-2025-11", ["syl-g-3-157"], ["gh-1-hen"], 2,
     ["khá", "挺", "挺……的"]),
    ("gh-3-bijiao", 3, 3, [4], 3, "degree", "比较", "bǐjiào",
     "Phó từ mức độ 比较 ('tương đối, khá') so với động từ so sánh 比较", "hsk-3.0-2025-11", ["syl-g-3-157"], ["gh-1-hen"], 2,
     ["tương đối", "khá", "so sánh", "比较"]),
    ("gh-4-shaowei", 4, 4, [5], 4, "degree", "稍微", "shāowēi",
     "Phó từ mức độ nhẹ 稍微 ('hơi, một chút') đứng trước động từ/tính từ", "hsk-3.0-2025-11", ["syl-g-4-243"], ["gh-1-youdianr"], 2,
     ["hơi", "một chút", "chút xíu", "稍微"]),
    ("gh-1-youdianr", 1, 1, [2], 2, "degree", "有点儿 / 有一点儿", "yǒudiǎnr / yǒu yìdiǎnr",
     "Phó từ 有点儿 đứng trước tính từ/động từ thường mang sắc thái không như mong muốn", "hsk-3.0-2025-11", ["syl-g-1-15"], ["gh-1-hen"], 2,
     ["hơi", "có chút", "有点儿", "有一点儿"]),
    ("gh-2-yidianr", 2, 1, [2, 3], 1, "degree", "一点儿", "yìdiǎnr",
     "Cách dùng 一点儿 sau tính từ, trước danh từ và cấu trúc 一点儿也不", "hanpath_estimated", ["syl-g-3-189", "syl-g-1-15"], ["gh-1-youdianr"], 3,
     ["một chút", "một ít", "一点儿", "一点儿也不"]),
    ("gh-3-jile", 3, 3, [4], 3, "degree", "……极了", "... jíle",
     "Bổ ngữ mức độ 极了 đứng sau tính từ hoặc động từ tâm lý ('cực kỳ, vô cùng')", "hsk-3.0-2025-11", ["syl-g-3-204"], ["gh-1-feichang"], 2,
     ["cực kỳ", "hết sức", "极了"]),
    ("gh-4-sile", 4, 3, [4, 5], 4, "degree", "……死了", "... sǐ le",
     "Bổ ngữ mức độ khẩu ngữ 死了 (cường điệu sắc thái tích cực hoặc tiêu cực, tránh dùng văn trang trọng)", "hsk-3.0-2025-11", ["syl-g-4-288"], ["gh-3-jile"], 2,
     ["chết mất", "cực kỳ", "cường điệu", "khẩu ngữ", "死了"]),
    ("gh-3-dehen", 3, 3, [4], 4, "degree", "……得很", "... de hěn",
     "Bổ ngữ mức độ 得很 đặt sau tính từ nhấn mạnh mức độ cao", "hsk-3.0-2025-11", ["syl-g-3-203"], ["gh-1-hen"], 2,
     ["lắm", "rất nhiều", "得很"]),
    ("gh-4-duome", 4, 4, [5], 3, "degree", "多么", "duōme",
     "Phó từ cảm thán và nghi vấn mức độ 多么 ('biết bao, bao nhiêu')", "hsk-3.0-2025-11", ["syl-g-4-243"], ["gh-1-tai"], 2,
     ["biết bao", "bao nhiêu", "多么"]),
    ("gh-3-yuelaiyue", 3, 2, [3, 4], 3, "degree", "越来越", "yuèláiyuè",
     "Diễn tả mức độ thay đổi tăng dần theo thời gian với 越来越", "hsk-3.0-2025-11", ["syl-g-3-180"], ["gh-3-geng"], 2,
     ["càng ngày càng", "越来越"]),

    # --- NEGATION ---
    ("gh-1-neg-bu", 1, 1, [2, 3], 1, "negation", "不", "bù",
     "Phó từ phủ định 不 (ý muốn, thói quen, sự thật hiện tại/tương lai, tính chất)", "hsk-3.0-2025-11", ["gram-1-negation-bu-mei", "syl-g-1-20"], ["gram-1-word-order"], 4,
     ["không", "phủ định", "不", "变调"]),
    ("gh-1-neg-mei", 1, 1, [2, 3], 1, "negation", "没 / 没有", "méi / méiyǒu",
     "Phó từ phủ định 没(有) (không có sở hữu, chưa/không xảy ra trong quá khứ)", "hsk-3.0-2025-11", ["gram-1-negation-bu-mei", "syl-g-1-20"], ["gram-1-word-order"], 3,
     ["không có", "chưa", "quá khứ", "没", "没有"]),
    ("gh-2-bie-buyao", 2, 1, [2, 3], 2, "negation", "别 / 不要", "bié / búyào",
     "Câu cầu khiến khuyên ngăn, cấm đoán với 别 và 不要", "hsk-3.0-2025-11", ["syl-g-2-84", "syl-g-2-120", "syl-g-1-20"], ["gh-1-neg-bu"], 3,
     ["đừng", "không được", "cấm", "别", "不要"]),
    ("gh-4-buzai", 4, 3, [4, 5], 4, "negation", "不再", "bú zài",
     "Phủ định tiếp diễn với 不再 ('không ... nữa') so với 不……了", "hanpath_estimated", ["syl-g-4-274"], ["gh-1-zai", "gh-1-neg-bu"], 2,
     ["không nữa", "不再", "再也不"]),
    ("gh-4-conglai-bu-mei", 4, 3, [4], 4, "negation", "从来不 / 从来没 / 一直不", "cónglái bù / cónglái méi / yìzhí bù",
     "Nhấn mạnh phủ định xuyên suốt thói quen và kinh nghiệm", "hanpath_estimated", ["syl-g-4-245"], ["gh-4-conglai", "gh-3-yizhi"], 3,
     ["không bao giờ", "chưa từng", "suốt thời gian không", "从来不", "从来没", "一直不"]),
    ("gh-2-haimei", 2, 2, [3], 2, "negation", "还没(有)……(呢)", "hái méi(yǒu) ... (ne)",
     "Diễn đạt sự việc 'vẫn chưa' xảy ra tính tới hiện tại", "hanpath_estimated", ["syl-g-2-82", "syl-g-1-19"], ["gh-1-hai", "gh-1-neg-mei"], 2,
     ["vẫn chưa", "chưa", "还没", "还没有"]),
    ("gh-4-buyiding-budebu", 4, 4, [5], 4, "negation", "不一定 / 不得不", "bù yídìng / bùdébù",
     "Phủ định một phần 不一定 ('chưa chắc') và phủ định kép bắt buộc 不得不 ('đành phải')", "hanpath_estimated", ["syl-g-4-302"], ["gh-1-neg-bu"], 2,
     ["chưa chắc", "đành phải", "phải", "不一定", "不得不", "phủ định kép"]),

    # --- PARTICLES ---
    ("gh-1-particle-de", 1, 1, [2, 3], 1, "particles", "的", "de",
     "Trợ từ kết cấu 的 (sở hữu, miêu tả, cụm danh từ hóa 的字短语, nhấn mạnh 是……的)", "hsk-3.0-2025-11", ["syl-g-1-24", "syl-g-2-101", "gram-2-particles-de"], ["gram-1-word-order"], 4,
     ["của", "định ngữ", "的", "的字短语"]),
    ("gh-2-particle-di-de", 2, 2, [3], 2, "particles", "地 / 得", "de / de",
     "Trợ từ trạng ngữ 地 và trợ từ bổ ngữ mức độ/khả năng 得", "hsk-3.0-2025-11", ["syl-g-2-96", "gram-2-particles-de"], ["gh-1-particle-de"], 3,
     ["trợ từ", "地", "得", "trạng ngữ", "bổ ngữ"]),
    ("gh-1-particle-le", 1, 1, [2, 3, 4], 1, "particles", "了", "le",
     "Toàn bộ cách dùng cốt lõi của 了 (hoàn thành sau động từ 了1 vs thay đổi trạng thái cuối câu 了2)", "hsk-3.0-2025-11", ["syl-g-1-25", "syl-g-1-26", "syl-g-1-58", "syl-g-1-59", "gram-2-aspects-le-zhe-guo"], ["gram-1-word-order"], 5,
     ["rồi", "đã", "thay đổi trạng thái", "了", "了1", "了2"]),
    ("gh-2-particle-zhe", 2, 2, [3, 4], 2, "particles", "着", "zhe",
     "Trợ từ động thái 着 (trạng thái duy trì, câu tồn hiện, hành động kèm theo V1+着+V2)", "hsk-3.0-2025-11", ["syl-g-2-98", "syl-g-2-135", "syl-g-2-136", "syl-g-3-213"], ["gram-2-aspects-le-zhe-guo"], 4,
     ["đang", "trạng thái duy trì", "着", "开着", "看着"]),
    ("gh-2-particle-guo", 2, 2, [3, 4], 2, "particles", "过", "guo",
     "Trợ từ động thái 过 diễn tả trải nghiệm từng xảy ra trong quá khứ", "hsk-3.0-2025-11", ["syl-g-2-97", "syl-g-2-137", "gram-2-aspects-le-zhe-guo"], ["gh-1-neg-mei"], 3,
     ["từng", "đã từng", "kinh nghiệm", "过", "没……过"]),
    ("gh-1-modal-particles", 1, 1, [2, 3, 6], 1, "particles", "吗、呢、吧、啊、嘛", "ma, ne, ba, a, ma",
     "Các trợ từ ngữ khí cuối câu thông dụng (hỏi, suy đoán, đề nghị, cảm thán, hiển nhiên)", "hsk-3.0-2025-11", ["syl-g-1-26", "syl-g-2-99", "syl-g-6-421"], ["gram-1-questions"], 5,
     ["trợ từ ngữ khí", "吗", "呢", "吧", "啊", "嘛"]),

    # --- MODAL VERBS ---
    ("gh-1-modal-hui", 1, 1, [2, 3], 1, "modal_verbs", "会", "huì",
     "Động từ năng nguyện 会 (kỹ năng học được, dự đoán khả năng xảy ra trong tương lai)", "hsk-3.0-2025-11", ["syl-g-1-4"], ["gram-1-word-order"], 3,
     ["biết làm", "sẽ", "có thể", "会"]),
    ("gh-1-modal-neng", 1, 1, [2, 3], 1, "modal_verbs", "能", "néng",
     "Động từ năng nguyện 能 (năng lực, điều kiện khách quan cho phép, xin phép)", "hsk-3.0-2025-11", ["syl-g-1-4"], ["gram-1-word-order"], 3,
     ["có thể", "năng lực", "điều kiện", "能"]),
    ("gh-1-modal-keyi", 1, 1, [2], 2, "modal_verbs", "可以", "kěyǐ",
     "Động từ năng nguyện 可以 (xin phép, cho phép, khả năng, hoặc nhận xét 'khá ổn')", "hsk-3.0-2025-11", ["syl-g-1-6"], ["gh-1-modal-neng"], 3,
     ["có thể", "được phép", "tạm ổn", "可以"]),
    ("gh-1-modal-yao-xiang", 1, 1, [2, 3], 1, "modal_verbs", "想 / 要", "xiǎng / yào",
     "Phân biệt 想 (muốn, nhớ, nghĩ) và 要 (muốn dứt khoát, cần, sắp, phải)", "hsk-3.0-2025-11", ["syl-g-1-5"], ["gram-1-word-order"], 4,
     ["muốn", "cần", "sắp", "phải", "想", "要"]),
    ("gh-3-modal-yinggai-bixu-dei", 3, 3, [4], 3, "modal_verbs", "应该 / 必须 / 得(děi)", "yīnggāi / bìxū / děi",
     "Diễn đạt nghĩa vụ và lời khuyên: 应该 (nên), 必须 (bắt buộc), 得 děi (phải - văn nói)", "hsk-3.0-2025-11", ["syl-g-3-145", "syl-g-3-162"], ["gh-1-modal-yao-xiang"], 3,
     ["nên", "phải", "bắt buộc", "应该", "必须", "得"]),
    ("gh-3-modal-yuanyi-gan-keneng", 3, 2, [3, 4], 3, "modal_verbs", "愿意 / 敢 / 可能", "yuànyì / gǎn / kěnéng",
     "Diễn đạt sự tự nguyện (愿意), can đảm (敢) và xác suất (可能)", "hsk-3.0-2025-11", ["syl-g-2-70", "syl-g-3-145", "syl-g-4-238"], ["gh-1-modal-neng"], 3,
     ["bằng lòng", "dám", "có lẽ", "愿意", "敢", "可能"]),

    # --- COMPARISON ---
    ("gh-2-compare-bi-meiyou", 2, 2, [3], 2, "comparison", "比 / 没有", "bǐ / méiyǒu",
     "So sánh hơn (A 比 B) và so sánh không bằng (A 没有 B)", "hsk-3.0-2025-11", ["gram-2-compare-bi", "syl-g-2-124", "syl-g-2-125", "syl-g-2-126"], ["gram-1-word-order"], 3,
     ["so sánh hơn", "không bằng", "比", "没有"]),
    ("gh-4-compare-buru", 4, 4, [5], 5, "comparison", "不如", "bùrú",
     "So sánh 'không bằng, chi bằng' với A 不如 B", "hsk-3.0-2025-11", ["syl-g-4-300"], ["gh-2-compare-bi-meiyou"], 2,
     ["không bằng", "chi bằng", "不如"]),
    ("gh-3-compare-yiyang", 3, 3, [4], 3, "comparison", "跟……一样 / 不一样", "gēn ... yíyàng",
     "So sánh ngang bằng (A 跟 B 一样) và khác nhau (A 跟 B 不一样)", "hsk-3.0-2025-11", ["syl-g-3-215", "syl-g-3-216"], ["gh-2-compare-bi-meiyou"], 3,
     ["giống nhau", "bằng nhau", "一样", "跟……一样"]),
    ("gh-3-chabuduo", 3, 3, [4], 4, "comparison", "差不多", "chàbuduō",
     "Ba cách dùng chuẩn của 差不多 (tương đương nhau, ước lượng số lượng, gần hoàn thành)", "hsk-3.0-2025-11", ["syl-g-3-162"], ["gh-3-compare-yiyang"], 3,
     ["xấp xỉ", "gần giống", "gần xong", "差不多"]),
    ("gh-3-yue-yue", 3, 3, [4], 3, "comparison", "越……越……", "yuè ... yuè ...",
     "So sánh biến thiên tỉ lệ thuận 'càng ... càng ...'", "hsk-3.0-2025-11", ["syl-g-3-190"], ["gh-3-yuelaiyue"], 2,
     ["càng càng", "越……越", "biến đổi tương quan"]),

    # --- COMPLEMENTS ---
    ("gh-2-comp-resultative", 2, 2, [3, 4], 2, "complements", "结果补语 (完 / 懂 / 到 / 好 / 错 / 住)", "jiéguǒ bǔyǔ",
     "Bổ ngữ kết quả diễn đạt kết cục của hành động (看完, 听懂, 找到, 做好, 写错, 记住)", "hsk-3.0-2025-11", ["syl-g-2-111", "syl-g-3-198", "gram-3-complements-suite"], ["gh-1-particle-le"], 3,
     ["bổ ngữ kết quả", "看完", "听懂", "找到", "做好", "写错", "记住"]),
    ("gh-2-comp-directional", 2, 2, [3, 4], 2, "complements", "趋向补语 (来 / 去 / 走进去 / 拿出来)", "qūxiàng bǔyǔ",
     "Bổ ngữ xu hướng đơn, kép và nghĩa mở rộng (có điểm nhìn người nói 来 vs 去)", "hsk-3.0-2025-11", ["syl-g-2-112", "syl-g-2-113", "syl-g-2-114", "syl-g-3-199", "syl-g-3-200", "syl-g-3-201"], ["gram-1-word-order"], 4,
     ["bổ ngữ xu hướng", "来", "去", "上来", "下去", "走进去", "拿出来"]),
    ("gh-3-comp-potential", 3, 3, [4, 5], 3, "complements", "可能补语 (得 / 不: 看得懂 / 看不懂 / 听得懂)", "kěnéng bǔyǔ",
     "Bổ ngữ khả năng diễn đạt có làm nổi hoặc đạt được kết quả hay không", "hsk-3.0-2025-11", ["syl-g-3-202", "syl-g-4-289", "syl-g-5-375"], ["gh-2-comp-resultative"], 3,
     ["bổ ngữ khả năng", "看不懂", "听得懂", "买得到", "受不了"]),
    ("gh-2-comp-degree-state", 2, 2, [3, 5], 2, "complements", "程度补语与状态补语 (说得很好)", "chéngdù / zhuàngtài bǔyǔ",
     "Bổ ngữ mức độ và bổ ngữ trạng thái đánh giá cách thức/mức độ sau động từ (V + 得 + ...)", "hsk-3.0-2025-11", ["syl-g-2-115", "syl-g-3-203", "syl-g-3-204", "syl-g-5-378"], ["gh-2-particle-di-de"], 3,
     ["bổ ngữ mức độ", "bổ ngữ trạng thái", "说得很好", "得"]),
    ("gh-2-comp-duration-freq", 2, 1, [2, 3], 2, "complements", "时量补语与动量补语", "shíliàng / dòngliàng bǔyǔ",
     "Bổ ngữ thời lượng (học bao lâu) và bổ ngữ số lần (làm mấy lần)", "hsk-3.0-2025-11", ["syl-g-1-41", "syl-g-2-79", "syl-g-2-116", "syl-g-3-155", "syl-g-3-205"], ["gh-1-particle-le"], 3,
     ["bổ ngữ thời lượng", "bổ ngữ số lần", "cách tách động từ tân ngữ", "次", "遍"]),

    # --- SPECIAL SENTENCES ---
    ("gh-3-ba-sentence", 3, 3, [4, 5, 6], 3, "special_sentences", "把字句", "bǎ zì jù",
     "Câu chữ 把 tác động xử lý tân ngữ xác định", "hsk-3.0-2025-11", ["gram-3-ba-sentence", "syl-g-3-208", "syl-g-3-209", "syl-g-3-210", "syl-g-4-292"], ["gh-2-comp-resultative"], 4,
     ["câu chữ 把", "把", "tân ngữ xác định", "kết quả tác động"]),
    ("gh-3-bei-sentence", 3, 3, [4, 5], 3, "special_sentences", "被 / 叫 / 让 (被动句)", "bèi / jiào / ràng",
     "Câu bị động với 被 (văn viết và nói) và 叫 / 让 (khẩu ngữ)", "hsk-3.0-2025-11", ["gram-4-bei-passive", "syl-g-3-211", "syl-g-3-212", "syl-g-4-296"], ["gh-3-ba-sentence"], 3,
     ["câu bị động", "被", "叫", "让", "chủ thể chịu tác động"]),
    ("gh-2-shi-de", 2, 2, [3], 2, "special_sentences", "是……的", "shì ... de",
     "Cấu trúc 是……的 nhấn mạnh thời gian, nơi chốn, cách thức hoặc thái độ", "hsk-3.0-2025-11", ["gram-3-shi-de", "syl-g-2-128", "syl-g-3-221"], ["gram-1-word-order"], 3,
     ["nhấn mạnh", "是……的", "quá khứ", "thời gian địa điểm"]),
    ("gh-2-existential-cunxian", 2, 1, [2, 3], 2, "special_sentences", "存现句 (处所 + 有/着/了 + 名词)", "cúnxiànjù",
     "Câu tồn hiện diễn tả sự tồn tại, xuất hiện hoặc biến mất tại một nơi chốn", "hsk-3.0-2025-11", ["syl-g-1-51", "syl-g-1-52", "syl-g-2-123", "syl-g-3-219", "syl-g-3-220"], ["gh-2-particle-zhe"], 3,
     ["câu tồn hiện", "trên bàn có", "đang treo", "tồn tại", "xuất hiện"]),
    ("gh-1-serial-verb", 1, 1, [2, 3, 5], 1, "special_sentences", "连动句 (V1 + V2)", "liándòngjù",
     "Câu liên động nối chuỗi hành động có cùng chủ ngữ (mục đích, phương thức, đồng thời)", "hsk-3.0-2025-11", ["syl-g-1-53", "syl-g-1-54", "syl-g-2-102", "syl-g-3-213"], ["gram-1-word-order"], 3,
     ["câu liên động", "đi làm gì", "bằng phương tiện gì", "V1+着+V2"]),
    ("gh-2-pivotal-jianyu", 2, 2, [4], 2, "special_sentences", "兼语句 (请 / 叫 / 让 / 使 + O1 + V)", "jiānyǔjù",
     "Câu kiêm ngữ (mời, bảo, nhờ, khiến ai làm gì)", "hsk-3.0-2025-11", ["syl-g-2-129", "syl-g-2-103", "syl-g-4-297", "syl-g-4-299"], ["gh-1-serial-verb"], 3,
     ["câu kiêm ngữ", "请", "叫", "让", "使", "mời bảo khiến"]),
    ("gh-1-you-sentence", 1, 1, [2, 5], 1, "special_sentences", "“有”字句", "yǒu zì jù",
     "Câu chữ 有 biểu thị sở hữu, tồn tại, đạt mức độ và kèm 着", "hsk-3.0-2025-11", ["syl-g-1-50", "syl-g-2-122", "syl-g-5-381"], ["gram-1-word-order"], 3,
     ["có", "sở hữu", "tồn tại", "câu chữ 有", "没有"]),
    ("gh-2-gei-dui-sentences", 2, 1, [2, 3, 4], 2, "special_sentences", "给 / 对 / 为", "gěi / duì / wèi",
     "Giới từ và cấu trúc câu với 给 (cho, giúp) và 对 (đối với, hướng tới)", "hsk-3.0-2025-11", ["syl-g-1-22", "syl-g-2-90", "syl-g-2-130", "syl-g-4-254"], ["gram-1-word-order"], 4,
     ["cho", "giúp", "đối với", "给", "对", "对于"]),

    # --- CLAUSE RELATIONS ---
    ("gh-2-yinwei-suoyi", 2, 2, [3, 4], 2, "clause_relations", "因为……，所以……", "yīnwèi ..., suǒyǐ ...",
     "Câu phức nhân quả 'vì ... nên ...'", "hsk-3.0-2025-11", ["syl-g-2-93", "syl-g-2-95"], ["gram-1-word-order"], 2,
     ["vì nên", "nguyên nhân kết quả", "因为", "所以"]),
    ("gh-2-suiran-danshi", 2, 2, [3, 4], 3, "clause_relations", "虽然……，但是……", "suīrán ..., dànshì ...",
     "Câu phức chuyển ngoặt 'mặc dù ... nhưng ...'", "hsk-3.0-2025-11", ["syl-g-2-132", "syl-g-2-95", "syl-g-3-229"], ["gram-1-word-order"], 2,
     ["mặc dù nhưng", "tuy nhưng", "虽然", "但是", "可是"]),
    ("gh-3-ruguo-jiu", 3, 3, [4], 3, "clause_relations", "如果……，就……", "rúguǒ ..., jiù ...",
     "Câu giả thiết điều kiện 'nếu ... thì ...'", "hsk-3.0-2025-11", ["syl-g-3-230", "syl-g-3-231", "syl-g-4-319"], ["gh-2-jiu"], 2,
     ["nếu thì", "giả thiết", "如果", "要是", "……的话"]),
    ("gh-3-zhiyao-jiu", 3, 3, [4], 4, "clause_relations", "只要……，就……", "zhǐyào ..., jiù ...",
     "Câu điều kiện đủ 'chỉ cần ... thì ...'", "hsk-3.0-2025-11", ["syl-g-3-233", "gram-4-complex-conjunctions"], ["gh-3-ruguo-jiu"], 2,
     ["chỉ cần thì", "điều kiện đủ", "只要", "就"]),
    ("gh-3-zhiyou-cai", 3, 3, [4], 4, "clause_relations", "只有……，才……", "zhǐyǒu ..., cái ...",
     "Câu điều kiện cần duy nhất 'chỉ có ... mới ...'", "hsk-3.0-2025-11", ["syl-g-3-232", "gram-4-complex-conjunctions"], ["gh-3-zhiyao-jiu"], 2,
     ["chỉ có mới", "điều kiện duy nhất", "只有", "才"]),
    ("gh-3-budan-erqie", 3, 3, [4], 4, "clause_relations", "不但……，而且……", "búdàn ..., érqiě ...",
     "Câu phức tăng tiến 'không những ... mà còn ...'", "hsk-3.0-2025-11", ["syl-g-3-228", "syl-g-4-310"], ["gram-1-word-order"], 2,
     ["không những mà còn", "tăng tiến", "不但", "不仅", "而且"]),
    ("gh-4-jishi-ye", 4, 4, [5], 4, "clause_relations", "即使……，也……", "jíshǐ ..., yě ...",
     "Câu giả thiết nhượng bộ 'cho dù ... cũng ...'", "hsk-3.0-2025-11", ["syl-g-4-326", "gram-4-complex-conjunctions"], ["gh-2-suiran-danshi"], 2,
     ["cho dù vẫn", "nhượng bộ", "即使", "就算", "哪怕"]),
    ("gh-4-wulun-buguan-dou", 4, 4, [5], 4, "clause_relations", "无论 / 不管……，都……", "wúlùn / bùguǎn ..., dōu ...",
     "Câu điều kiện vô điều kiện 'bất kể / dù thế nào ... đều ...'", "hsk-3.0-2025-11", ["syl-g-4-321", "syl-g-4-322"], ["gh-3-non-interrogative-wh"], 2,
     ["bất kể đều", "vô điều kiện", "无论", "不管", "都"]),
    ("gh-3-yibian-yibian", 3, 3, [4], 3, "clause_relations", "一边……，一边……", "yìbiān ..., yìbiān ...",
     "Diễn tả hai hành động diễn ra đồng thời 'vừa ... vừa ...'", "hsk-3.0-2025-11", ["syl-g-3-227", "syl-g-3-161"], ["gram-1-word-order"], 2,
     ["vừa vừa", "đồng thời", "一边"]),
    ("gh-3-yi-jiu", 3, 2, [3, 4], 3, "clause_relations", "一……，就……", "yī ..., jiù ...",
     "Diễn đạt hai việc nối tiếp tức thì hoặc quy luật tất yếu ('vừa ... đã / hễ ... là')", "hsk-3.0-2025-11", ["syl-g-3-235"], ["gh-2-jiu"], 3,
     ["vừa đã", "hễ là", "一……就"]),
    ("gh-3-xian-ranhou", 3, 2, [3], 3, "clause_relations", "先……，再 / 然后……", "xiān ..., zài / ránhòu ...",
     "Trình tự hành động trước sau 'trước tiên ... sau đó ...'", "hsk-3.0-2025-11", ["syl-g-3-223", "syl-g-3-171"], ["gh-1-zai"], 2,
     ["trước sau đó", "trình tự", "先", "然后", "再"]),
    ("gh-3-chule-yiwai", 3, 3, [4], 3, "clause_relations", "除了……(以外)，……还/也/都……", "chúle ... (yǐwài), ... hái/yě/dōu ...",
     "Phân biệt hai nghĩa của 除了……以外 (bổ sung 'ngoài ra còn' vs loại trừ 'trừ ... ra tất cả')", "hsk-3.0-2025-11", ["syl-g-3-185"], ["gh-1-du", "gh-1-hai"], 2,
     ["ngoài ra", "ngoại trừ", "除了", "以外"]),
    ("gh-5-yuqi-buru", 5, 5, [6], 5, "clause_relations", "与其……，不如……", "yǔqí ..., bùrú ...",
     "Lựa chọn so sánh trang trọng 'thay vì A, chi bằng B'", "hsk-3.0-2025-11", ["gram-5-written-structures"], ["gh-4-compare-buru"], 2,
     ["thay vì chi bằng", "lựa chọn", "与其", "不如"]),
    ("gh-5-zhisuoyi-shiyinwei", 5, 5, [6], 5, "clause_relations", "之所以……，是因为……", "zhīsuǒyǐ ..., shì yīnwèi ...",
     "Nhấn mạnh kết quả trước rồi giải thích nguyên nhân sâu xa 'sở dĩ ... là vì ...'", "hsk-3.0-2025-11", ["gram-5-written-structures"], ["gh-2-yinwei-suoyi"], 2,
     ["sở dĩ là vì", "nguyên nhân", "之所以", "是因为"]),
    ("gh-4-jiran-jiu", 4, 4, [5], 4, "clause_relations", "既然……，就……", "jìrán ..., jiù ...",
     "Suy luận từ tiền đề đã xác thực 'đã ... rồi thì ...'", "hsk-3.0-2025-11", ["syl-g-4-323", "gram-4-complex-conjunctions"], ["gh-3-ruguo-jiu"], 2,
     ["đã thì", "tiền đề đã rõ", "既然", "就"]),
    ("gh-5-ningke-yebu", 5, 5, [6], 5, "clause_relations", "宁可……，也不……", "nìngkě ..., yě bù ...",
     "Diễn đạt sự lựa chọn kiên quyết chấp nhận phương án bất lợi hơn 'thà ... chứ không ...'", "hsk-3.0-2025-11", ["gram-5-written-structures"], ["gh-5-yuqi-buru"], 2,
     ["thà chứ không", "kiên quyết", "宁可", "也不"]),
]


# 120 canonical Grammar Comparison Groups (cmp-001..cmp-025 match Section 9 exactly)
COMPARISON_CATALOG: list[tuple[str, int, str, list[str], str, list[str]]] = [
    ("cmp-001", 3, "time_frequency", ["一直", "总是"], "Phân biệt 一直 (liên tục không gián đoạn) và 总是 (lặp lại nhiều lần)", ["gh-3-yizhi", "gh-3-zongshi", "syl-g-3-159", "syl-g-3-160"]),
    ("cmp-002", 3, "time_frequency", ["总是", "经常", "常常"], "Phân biệt mức độ tần suất 总是, 经常 và 常常", ["gh-3-zongshi", "gh-2-jingchang", "gh-3-changchang", "syl-g-2-83", "syl-g-3-160"]),
    ("cmp-003", 3, "time_frequency", ["已经", "曾经"], "Phân biệt 已经 (đã đạt trạng thái/hoàn thành tới mốc) và 曾经 (từng trải qua trước đây)", ["gh-2-yijing", "syl-g-5-338", "syl-g-2-82"]),
    ("cmp-004", 3, "time_frequency", ["刚", "刚才"], "Phân biệt phó từ 刚 và danh từ thời gian 刚才", ["gh-3-gang", "gh-3-gangcai", "syl-g-3-159"]),
    ("cmp-005", 3, "time_frequency", ["再", "又"], "Phân biệt lặp lại tương lai 再 và lặp lại đã xảy ra 又", ["gh-1-zai", "gh-3-you", "syl-g-1-18", "syl-g-3-160"]),
    ("cmp-006", 3, "time_frequency", ["就", "才"], "Phân biệt sắc thái sớm/dễ 就 và muộn/khó/duy nhất 才", ["gh-2-jiu", "gh-3-cai", "syl-g-3-163", "syl-g-4-250"]),
    ("cmp-007", 3, "time_frequency", ["还", "又"], "Phân biệt bổ sung tiếp tục 还 và lặp lại/tích lũy 又", ["gh-1-hai", "gh-3-you", "syl-g-1-19", "syl-g-3-160"]),
    ("cmp-008", 1, "negation", ["不", "没"], "Phân biệt phủ định 不 và 没(有) trong hiện tại, thói quen, quá khứ", ["gh-1-neg-bu", "gh-1-neg-mei", "gram-1-negation-bu-mei"]),
    ("cmp-009", 1, "modal_verbs", ["会", "能", "可以"], "Phân biệt động từ năng nguyện 会, 能 và 可以", ["gh-1-modal-hui", "gh-1-modal-neng", "gh-1-modal-keyi", "syl-g-1-4", "syl-g-1-6"]),
    ("cmp-010", 1, "modal_verbs", ["想", "要"], "Phân biệt ý muốn nhẹ 想 và nhu cầu/ý định dứt khoát 要", ["gh-1-modal-yao-xiang", "syl-g-1-5"]),
    ("cmp-011", 3, "phrases_register", ["知道", "认识", "了解"], "Phân biệt mức độ hiểu biết 知道, 认识 và 了解", ["syl-g-3-146"]),
    ("cmp-012", 2, "complements", ["看", "看见", "看到"], "Phân biệt động tác 看 với kết quả 看见 và 看到", ["gh-2-comp-resultative", "syl-g-2-111"]),
    ("cmp-013", 2, "complements", ["听", "听见", "听懂"], "Phân biệt động tác 听 với kết quả nghe thấy 听见 và nghe hiểu 听懂", ["gh-2-comp-resultative", "syl-g-2-111"]),
    ("cmp-014", 2, "particles", ["的", "地", "得"], "Phân biệt ba trợ từ kết cấu 的, 地 và 得", ["gh-1-particle-de", "gh-2-particle-di-de", "gram-2-particles-de"]),
    ("cmp-015", 2, "particles", ["了", "着", "过"], "Phân biệt ba trợ từ động thái 了 (hoàn thành/biến đổi), 着 (duy trì), 过 (trải nghiệm)", ["gh-1-particle-le", "gh-2-particle-zhe", "gh-2-particle-guo", "gram-2-aspects-le-zhe-guo"]),
    ("cmp-016", 2, "degree", ["一点儿", "有点儿"], "Phân biệt 一点儿 (sau động/tính từ, trước danh từ) và 有点儿 (trước tính từ)", ["gh-2-yidianr", "gh-1-youdianr", "syl-g-1-15"]),
    ("cmp-017", 1, "numbers_measure", ["二", "两"], "Phân biệt số từ 二 và 两 trong đếm số, lượng từ và số lớn", ["gh-1-er-liang", "syl-g-1-11"]),
    ("cmp-018", 1, "pronouns_questions", ["几", "多少"], "Phân biệt câu hỏi số lượng 几 và 多少 (bao gồm trường hợp dùng lượng từ)", ["gh-1-duoshao-ji", "syl-g-1-8"]),
    ("cmp-019", 3, "comparison", ["差不多", "大概", "几乎"], "Phân biệt ước lượng và mức độ gần kề 差不多, 大概 và 几乎", ["gh-3-chabuduo", "syl-g-3-162"]),
    ("cmp-020", 3, "comparison", ["比", "跟……一样"], "Phân biệt so sánh chênh lệch 比 và so sánh ngang bằng 跟……一样", ["gh-2-compare-bi-meiyou", "gh-3-compare-yiyang", "gram-2-compare-bi"]),
    ("cmp-021", 3, "time_frequency", ["以前", "以后", "后来"], "Phân biệt mốc thời gian mở 以前, 以后 và mốc nối tiếp quá khứ 后来", ["gh-3-yiqian-yihou-houlai", "syl-g-3-191"]),
    ("cmp-022", 2, "pronouns_questions", ["还是", "或者"], "Phân biệt câu hỏi lựa chọn 还是 và câu trần thuật lựa chọn 或者", ["syl-g-2-119", "syl-g-3-224"]),
    ("cmp-023", 3, "clause_relations", ["只要……就", "只有……才"], "Phân biệt điều kiện đủ 只要……就 và điều kiện duy nhất 只有……才", ["gh-3-zhiyao-jiu", "gh-3-zhiyou-cai", "syl-g-3-232", "syl-g-3-233"]),
    ("cmp-024", 4, "clause_relations", ["虽然……但是", "即使……也"], "Phân biệt sự thật đã có 虽然……但是 và giả thiết nhượng bộ 即使……也", ["gh-2-suiran-danshi", "gh-4-jishi-ye", "syl-g-4-326"]),
    ("cmp-025", 5, "clause_relations", ["因为……所以", "之所以……是因为"], "Phân biệt trình bày nguyên nhân trước 因为……所以 và nhấn mạnh kết quả trước 之所以……是因为", ["gh-2-yinwei-suoyi", "gh-5-zhisuoyi-shiyinwei", "gram-5-written-structures"]),
]

# Expand to 120 comparison groups across HSK 1-6 grammar topics
EXTRA_COMPARISONS: list[tuple[int, str, list[str], str, list[str]]] = [
    (1, "negation", ["都不", "不都"], "Phân biệt phủ định toàn bộ 都不 và phủ định bộ phận 不都", ["gh-1-du"]),
    (1, "time_frequency", ["在", "正在", "正"], "Phân biệt sắc thái tiếp diễn của 在, 正在 và 正", ["gh-1-zhengzai-zheng-zai"]),
    (2, "negation", ["别", "不要"], "Phân biệt khuyên ngăn khẩu ngữ 别 và 不要", ["gh-2-bie-buyao"]),
    (2, "negation", ["没", "还没"], "Phân biệt phủ định sự việc không xảy ra 没 và chưa xảy ra tính tới hiện tại 还没", ["gh-1-neg-mei", "gh-2-haimei"]),
    (1, "word_order", ["是", "很"], "Phân biệt động từ liên kết 是 (trước danh từ) và phó từ 很 (trước tính từ)", ["gh-1-hen", "syl-g-1-43"]),
    (1, "pronouns_questions", ["哪", "那"], "Phân biệt từ hỏi 哪 (nǎ) và chỉ định 那 (nà)", ["gh-1-demonstratives"]),
    (1, "pronouns_questions", ["这儿", "这里"], "Phân biệt đại từ chỉ nơi chốn khẩu ngữ 这儿 và phổ thông 这里", ["gh-1-demonstratives"]),
    (1, "pronouns_questions", ["吗", "呢"], "Phân biệt trợ từ hỏi Đúng/Sai 吗 và hỏi lại/hỏi vị trí 呢", ["gh-1-modal-particles"]),
    (1, "pronouns_questions", ["怎么", "为什么"], "Phân biệt hỏi nguyên nhân/cách thức 怎么 và hỏi lý do thuần túy 为什么", ["gh-1-zenme-zenmeyang", "gh-2-weishenme"]),
    (2, "numbers_measure", ["个", "位"], "Phân biệt lượng từ trung tính 个 và kính trọng 位 khi đếm người", ["gh-1-core-measure-words", "syl-g-2-77"]),
    (2, "numbers_measure", ["本", "张"], "Phân biệt lượng từ vật đóng quyển 本 và vật phẳng mỏng 张", ["gh-1-core-measure-words"]),
    (2, "numbers_measure", ["次", "遍"], "Phân biệt số lần chung 次 và toàn bộ quá trình từ đầu đến cuối 遍", ["gh-2-comp-duration-freq", "syl-g-2-79"]),
    (2, "time_frequency", ["快要……了", "就要……了"], "Phân biệt sắp xảy ra chung 快要……了 và có mốc thời gian cụ thể 就要……了", ["syl-g-2-106"]),
    (2, "comparison", ["A比B+Adj", "A没有B+Adj"], "Phân biệt so sánh hơn 比 và so sánh kém/không bằng 没有", ["gh-2-compare-bi-meiyou"]),
    (2, "comparison", ["比……得多", "比……一点儿"], "Phân biệt chênh lệch lớn 得多/多了 và chênh lệch nhỏ 一点儿", ["gh-2-compare-bi-meiyou"]),
    (2, "complements", ["来", "去"], "Phân biệt điểm nhìn hướng về người nói 来 và đi xa người nói 去", ["gh-2-comp-directional"]),
    (2, "complements", ["上去", "上来"], "Phân biệt hướng đi lên xa người nói 上去 và lại gần người nói 上来", ["gh-2-comp-directional"]),
    (2, "complements", ["进去", "进来"], "Phân biệt đi vào từ ngoài 进去 và vào phía người nói đang ở bên trong 进来", ["gh-2-comp-directional"]),
    (2, "complements", ["V完", "V好"], "Phân biệt hoàn tất xong số lượng V完 và làm xong đạt chất lượng sẵn sàng V好", ["gh-2-comp-resultative"]),
    (2, "special_sentences", ["帮", "帮忙", "帮助"], "Phân biệt động từ đơn âm 帮, ly hợp 帮忙 và mang tân ngữ 帮助", ["syl-g-2-71"]),
    (2, "special_sentences", ["给", "为"], "Phân biệt làm cho/đưa cho ai 给 và vì ai đó 为", ["gh-2-gei-dui-sentences"]),
    (2, "special_sentences", ["对", "跟"], "Phân biệt hướng thái độ về phía ai 对 và cùng/với ai 跟", ["gh-2-gei-dui-sentences"]),
    (2, "particles", ["了吧", "了吗"], "Phân biệt phỏng đoán 了吧 và hỏi xác nhận 了吗", ["gh-1-modal-particles"]),
    (2, "modal_verbs", ["要", "需要"], "Phân biệt mong muốn/cần thiết 要 và nhu cầu khách quan 需要", ["gh-1-modal-yao-xiang", "syl-g-3-145"]),
    (3, "modal_verbs", ["应该", "必须"], "Phân biệt lời khuyên/khả năng hợp lý 应该 và yêu cầu bắt buộc 必须", ["gh-3-modal-yinggai-bixu-dei"]),
    (3, "modal_verbs", ["必须", "得(děi)"], "Phân biệt sắc thái trang trọng 必须 và khẩu ngữ 得(děi)", ["gh-3-modal-yinggai-bixu-dei"]),
    (3, "time_frequency", ["马上", "立刻"], "Phân biệt sắp làm ngay 马上 và phản ứng tức thì 立刻", ["gh-3-mashang", "gh-5-like"]),
    (3, "time_frequency", ["终于", "才"], "Phân biệt kết quả chờ đợi lâu 终于 và việc xảy ra muộn/điều kiện 才", ["syl-g-3-163", "gh-3-cai"]),
    (3, "time_frequency", ["先……再……", "先……然后……"], "Phân biệt nối hành động chưa xảy ra 先……再 và kể trình tự nói chung 先……然后", ["gh-3-xian-ranhou"]),
    (3, "time_frequency", ["刚", "刚刚"], "Phân biệt ngữ khí và kết hợp của 刚 và 刚刚", ["gh-3-gang"]),
    (3, "degree", ["挺", "很"], "Phân biệt mức độ khẩu ngữ kèm 的 của 挺 và trung tính 很", ["gh-3-ting", "gh-1-hen"]),
    (3, "degree", ["比较", "很"], "Phân biệt mức độ tương đối 比较 và mức độ cao hơn 很", ["gh-3-bijiao", "gh-1-hen"]),
    (3, "degree", ["越来越", "越……越"], "Phân biệt biến đổi theo thời gian 越来越 và tỉ lệ thuận hai vế 越……越", ["gh-3-yuelaiyue", "gh-3-yue-yue"]),
    (3, "degree", ["极了", "死了"], "Phân biệt khen/chê cao độ 极了 và cường điệu khẩu ngữ 死了", ["gh-3-jile", "gh-4-sile"]),
    (3, "degree", ["太……了", "……得很"], "Phân biệt cảm thán cao độ 太……了 và nhấn mạnh khẳng định 得很", ["gh-1-tai", "gh-3-dehen"]),
    (3, "negation", ["一点儿也不", "有点儿不"], "Phân biệt phủ định hoàn toàn 'chút nào cũng không' và phàn nàn nhẹ 'hơi không'", ["gh-2-yidianr", "gh-1-youdianr"]),
    (3, "negation", ["一……也不", "一个也不"], "Phân biệt phủ định tuyệt đối với cụm danh từ và động tác", ["syl-g-3-188"]),
    (3, "complements", ["看得见", "看得懂"], "Phân biệt năng lực giác quan 看得见 và năng lực nhận thức 看得懂", ["gh-3-comp-potential"]),
    (3, "complements", ["听不清楚", "听不懂"], "Phân biệt lỗi âm lượng/tín hiệu 听不清楚 và lỗi hiểu nghĩa 听不懂", ["gh-3-comp-potential"]),
    (3, "complements", ["V下来", "V下去"], "Phân biệt kéo dài từ quá khứ tới hiện tại 下来 và tiếp tục về tương lai 下去", ["syl-g-3-201"]),
    (3, "complements", ["V起来", "V出来"], "Phân biệt bắt đầu/đánh giá 起来 và bộc lộ/tạo thành 出来", ["syl-g-3-199", "syl-g-3-200"]),
    (3, "special_sentences", ["把", "被"], "Phân biệt câu chủ động xử lý 把 và câu bị động chịu tác động 被", ["gh-3-ba-sentence", "gh-3-bei-sentence"]),
    (3, "special_sentences", ["是……的", "了"], "Phân biệt nhấn mạnh chi tiết việc đã xong 是……的 và báo việc đã hoàn thành 了", ["gh-2-shi-de", "gh-1-particle-le"]),
    (3, "special_sentences", ["A比B更……", "A跟B一样……"], "Phân biệt nhấn mạnh vượt trội 更 với câu ngang bằng 一样", ["syl-g-3-214", "gh-3-compare-yiyang"]),
    (3, "clause_relations", ["除了……以外，还……", "除了……以外，都……"], "Phân biệt nghĩa bao gồm/bổ sung và nghĩa loại trừ của 除了……以外", ["gh-3-chule-yiwai"]),
    (3, "clause_relations", ["一边……一边", "又……又"], "Phân biệt hai hành động đồng thời 一边……一边 và hai tính chất/trạng thái cùng có 又……又", ["gh-3-yibian-yibian", "gh-3-you"]),
    (3, "clause_relations", ["一……就", "刚……就"], "Phân biệt quan hệ tức thời nói chung 一……就 và ngay sau lúc vừa mới làm 刚……就", ["gh-3-yi-jiu", "gh-3-gang"]),
    (3, "clause_relations", ["如果……就", "要是……就"], "Phân biệt sắc thái viết/nói giữa 如果 và 要是", ["gh-3-ruguo-jiu", "syl-g-4-319"]),
    (3, "clause_relations", ["不但……而且", "不仅……还"], "Phân biệt độ trang trọng giữa 不但……而且 và 不仅……还", ["gh-3-budan-erqie", "syl-g-4-310"]),
    (3, "word_order", ["看书看了两个小时", "看了两个小时的书"], "Phân biệt hai cách đặt bổ ngữ thời lượng khi động từ có tân ngữ", ["gh-2-comp-duration-freq"]),
    (3, "pronouns_questions", ["谁都", "每个人"], "Phân biệt câu nhấn mạnh dùng 谁都 và danh ngữ 每个人", ["gh-3-non-interrogative-wh", "gh-2-mei-dou"]),
    (3, "pronouns_questions", ["别人", "其他人"], "Phân biệt cách dùng 别人 (người khác nói chung) và 其他人 (những người còn lại)", ["syl-g-3-151", "syl-g-3-152"]),
    (4, "time_frequency", ["往往", "经常"], "Phân biệt quy luật lặp lại 往往 (chỉ dùng cho việc đã nghiệm chứng) và tần suất cao 经常", ["syl-g-4-246", "gh-2-jingchang"]),
    (4, "time_frequency", ["偶尔", "有时候"], "Phân biệt tần suất rất hiếm 偶尔 và thỉnh thoảng bình thường 有时候", ["syl-g-4-246", "gh-2-youshihou"]),
    (4, "time_frequency", ["本来", "原来"], "Phân biệt vốn dĩ như dự tính 本来 và hóa ra/trước kia 原来", ["syl-g-4-245"]),
    (4, "time_frequency", ["其实", "本来"], "Phân biệt nói sự thật thực tế 其实 và vốn dĩ ban đầu 本来", ["syl-g-3-163", "syl-g-4-245"]),
    (4, "degree", ["有点儿", "稍微"], "Phân biệt cảm nhận hơi bất mãn 有点儿 và điều chỉnh mức nhẹ 稍微", ["gh-1-youdianr", "gh-4-shaowei"]),
    (4, "degree", ["非常", "十分"], "Phân biệt phó từ rất cao 非常 và rất 十分 trong văn viết/nói", ["gh-1-feichang", "syl-g-4-243"]),
    (4, "degree", ["多么", "多"], "Phân biệt cảm thán trang trọng 多么 và khẩu ngữ 多", ["gh-4-duome", "syl-g-2-80"]),
    (4, "negation", ["不再", "再也不"], "Phân biệt thông báo trung tính 不再 và quyết tâm mạnh mẽ 再也不", ["gh-4-buzai", "syl-g-4-274"]),
    (4, "negation", ["不怎么", "不太"], "Phân biệt mức độ phủ định nhẹ gần tương đương giữa 不怎么 và 不太", ["syl-g-4-268", "gh-1-tai"]),
    (4, "negation", ["从来不", "从来没"], "Phân biệt phủ định thói quen/tính chất 从来不 và phủ định kinh nghiệm 从来没", ["gh-4-conglai-bu-mei"]),
    (4, "comparison", ["不如", "没有"], "Phân biệt so sánh kém kèm gợi ý lựa chọn 不如 và miêu tả khách quan 没有", ["gh-4-compare-buru", "gh-2-compare-bi-meiyou"]),
    (4, "complements", ["来得及 / 来不及", "V得/不了"], "Phân biệt kịp thời gian 来得及 và khả năng hoàn thành nổi V得了", ["syl-g-4-265", "syl-g-4-289"]),
    (4, "special_sentences", ["被", "叫 / 让"], "Phân biệt câu bị động giữ tác nhân trong khẩu ngữ 叫/让 và văn phong chuẩn 被", ["gh-3-bei-sentence", "syl-g-4-296"]),
    (4, "special_sentences", ["对", "对于"], "Phân biệt phạm vi hướng đối tượng hẹp的对 và văn viết đưa đề tài 对于", ["gh-2-gei-dui-sentences", "syl-g-4-254"]),
    (4, "special_sentences", ["关于", "对于"], "Phân biệt phạm vi đề cập 关于 ('về việc') và đối tượng tác động 对于 ('đối với')", ["syl-g-3-165", "syl-g-4-254"]),
    (4, "special_sentences", ["由于", "因为"], "Phân biệt liên từ/giới từ nguyên nhân văn viết 由于 và phổ thông 因为", ["syl-g-4-253", "gh-2-yinwei-suoyi"]),
    (4, "clause_relations", ["不管", "无论"], "Phân biệt điều kiện bất chấp trong văn nói 不管 và văn viết trang trọng 无论", ["gh-4-wulun-buguan-dou"]),
    (4, "clause_relations", ["既然……就", "因为……所以"], "Phân biệt suy luận dựa trên tiền đề đã biết 既然……就 và giải thích nguyên nhân 因为……所以", ["gh-4-jiran-jiu", "gh-2-yinwei-suoyi"]),
    (4, "clause_relations", ["虽然……但是", "尽管……可是"], "Phân biệt sắc thái nhượng bộ phổ thông 虽然 và nhấn mạnh thực tế bất chấp 尽管", ["gh-2-suiran-danshi", "syl-g-4-314"]),
    (4, "clause_relations", ["不是……而是", "不是……就是"], "Phân biệt bác bỏ chọn cái khác 不是……而是 và chọn 1 trong 2 khả năng 不是……就是", ["syl-g-4-303", "syl-g-4-313"]),
    (4, "clause_relations", ["然而", "不过"], "Phân biệt liên từ chuyển ngoặt trang trọng 然而 và nhẹ nhàng khẩu ngữ 不过", ["syl-g-4-315", "syl-g-4-316"]),
    (4, "clause_relations", ["因此", "于是"], "Phân biệt kết quả suy luận logic 因此 và hành động tiếp nối ngay sau đó 于是", ["syl-g-4-258", "syl-g-4-308"]),
    (4, "clause_relations", ["并且", "而且"], "Phân biệt nối hành động/tính chất song song 并且 và tăng tiến mạnh 而且", ["syl-g-4-257", "syl-g-4-311"]),
    (4, "clause_relations", ["难道……吗", "怎么……呢"], "Phân biệt câu hỏi tu từ phản bác 难道……吗 và ngạc nhiên/trách móc 怎么……呢", ["syl-g-4-290"]),
    (4, "phrases_register", ["按 / 按照", "根据"], "Phân biệt làm theo quy định/hướng dẫn 按照 và căn cứ vào dữ liệu/tình hình 根据", ["syl-g-4-255"]),
    (4, "phrases_register", ["到底", "究竟"], "Phân biệt hỏi truy tới cùng 到底 (thường mang cảm xúc) và 究竟 (khách quan hơn)", ["syl-g-4-250"]),
    (4, "phrases_register", ["竟然", "居然"], "Phân biệt ngạc nhiên ngoài dự đoán giữa 竟然 và 居然", ["syl-g-4-250", "syl-g-5-343"]),
    (4, "phrases_register", ["千万", "一定"], "Phân biệt khuyên răn nhấn mạnh 'nhất thiết đừng/hãy' 千万 và khẳng định chắc chắn 一定", ["syl-g-4-250", "syl-g-3-162"]),
    (5, "clause_relations", ["与其……不如", "宁可……也不"], "Phân biệt cân nhắc lựa chọn hay hơn 与其……不如 và quyết tâm chịu thiệt thòi 宁可……也不", ["gh-5-yuqi-buru", "gh-5-ningke-yebu"]),
    (5, "clause_relations", ["一旦……就", "万一……就"], "Phân biệt điều kiện chắc chắn kích hoạt hệ quả lớn 一旦 và phòng ngừa rủi ro hiếm xảy ra 万一", ["syl-g-5-390", "syl-g-5-392"]),
    (5, "clause_relations", ["假如", "如果"], "Phân biệt giả thiết văn viết 假如 và phổ thông 如果", ["syl-g-5-391", "gh-3-ruguo-jiu"]),
    (5, "clause_relations", ["不但没……反而", "不但……而且"], "Phân biệt tăng tiến trái chiều ngược kỳ vọng 不但没……反而 và thuận chiều 不但……而且", ["syl-g-5-397", "gh-3-budan-erqie"]),
    (5, "time_frequency", ["始终", "一直"], "Phân biệt giữ nguyên từ đầu đến cuối trong văn viết 始终 và liên tục phổ thông 一直", ["syl-g-5-338", "gh-3-yizhi"]),
    (5, "time_frequency", ["早已", "已经"], "Phân biệt đã từ rất lâu 早已 và đã rồi phổ thông 已经", ["syl-g-5-338", "gh-2-yijing"]),
    (5, "time_frequency", ["渐渐", "逐渐"], "Phân biệt biến đổi từ từ mang cảm nhận 渐渐 và từng bước có xu hướng rõ 逐渐", ["syl-g-5-338"]),
    (5, "degree", ["过于", "太"], "Phân biệt mức độ quá đà gây bất lợi văn viết 过于 và cảm thán 太", ["syl-g-5-337", "gh-1-tai"]),
    (5, "degree", ["格外", "特别"], "Phân biệt nổi bật khác thường 格外 và đặc biệt thông dụng 特别", ["syl-g-5-337", "gh-3-tebie"]),
    (5, "phrases_register", ["果然", "居然"], "Phân biệt đúng như dự đoán 果然 và hoàn toàn trái dự đoán 居然", ["syl-g-5-343"]),
    (5, "phrases_register", ["反而", "却"], "Phân biệt chuyển ngoặt trái chiều mạnh 反而 và chuyển ý đối lập 却", ["syl-g-5-343", "syl-g-4-248"]),
    (5, "phrases_register", ["朝", "往", "向"], "Phân biệt hướng nhìn/quay mặt 朝, hướng chuyển động 往 và hướng tới đối tượng 向", ["syl-g-5-345", "syl-g-2-88", "syl-g-3-166"]),
    (5, "phrases_register", ["自从", "从"], "Phân biệt mốc thời gian khởi đầu từ quá khứ tới nay 自从 và mốc thời/nơi chung 从", ["syl-g-5-344", "syl-g-2-87"]),
    (5, "phrases_register", ["以……为", "把……当作"], "Phân biệt cấu trúc coi cái gì là gì văn viết 以……为 và phổ thông 把……当作", ["syl-g-5-362"]),
    (6, "clause_relations", ["除非……才", "只有……才"], "Phân biệt điều kiện loại trừ 'trừ phi' 除非……才 và điều kiện cần 只有……才", ["syl-g-6-449", "gh-3-zhiyou-cai"]),
    (6, "clause_relations", ["除非……否则", "只要……就"], "Phân biệt ranh giới điều kiện bắt buộc để tránh hậu quả 除非……否则", ["syl-g-6-450", "gh-3-zhiyao-jiu"]),
    (6, "clause_relations", ["从而", "进而"], "Phân biệt dẫn tới kết quả tiếp theo 从而 và tiến lên mức cao hơn 进而", ["gram-6-formal-register", "syl-g-5-351"]),
    (6, "clause_relations", ["以免", "省得"], "Phân biệt phòng tránh hậu quả văn viết 以免 và khẩu ngữ 省得", ["gram-6-formal-register"]),
    (6, "clause_relations", ["就算……也", "即使……也"], "Phân biệt giả thiết nhượng bộ khẩu ngữ 就算 và văn viết 即使", ["syl-g-6-451", "gh-4-jishi-ye"]),
    (6, "clause_relations", ["要么……要么", "不是……就是"], "Phân biệt lựa chọn dứt khoát hai phương án 要么……要么 và thực tế 1 trong 2 不是……就是", ["syl-g-6-446", "syl-g-4-313"]),
    (6, "clause_relations", ["凡是……都", "只要……就"], "Phân biệt bao quát toàn bộ đối tượng 凡是……都 và điều kiện 只要……就", ["syl-g-6-448", "gh-3-zhiyao-jiu"]),
    (6, "time_frequency", ["一向", "一直"], "Phân biệt thói quen/lập trường ổn định xưa nay 一向 và liên tục một mạch 一直", ["syl-g-6-410", "gh-3-yizhi"]),
    (6, "time_frequency", ["一再", "再三"], "Phân biệt lặp lại nhiều lần 一再 (thường không mong muốn) và suy nghĩ/nhắc kỹ 再三", ["syl-g-6-411"]),
    (6, "negation", ["未必", "不一定"], "Phân biệt phủ định phỏng đoán văn viết 未必 và phổ thông 不一定", ["syl-g-6-413", "gh-4-buyiding-budebu"]),
    (6, "phrases_register", ["所 + V", "V + 的"], "Phân biệt trợ từ cổ/văn viết 所 trước động từ và cụm 的 sau động từ", ["syl-g-6-420"]),
    (6, "phrases_register", ["至于", "关于"], "Phân biệt chuyển sang khía cạnh khác 至于 ('còn về phần') và chủ đề chính 关于", ["syl-g-6-416"]),
]

for idx, (lv, fg, items, title, gram_ids) in enumerate(EXTRA_COMPARISONS, start=26):
    COMPARISON_CATALOG.append((f"cmp-{idx:03d}", lv, fg, items, title, gram_ids))


def main() -> None:
    raw_gr = json.loads((DATA_DIR / "grammar" / "hsk1-6.json").read_text(encoding="utf-8"))
    raw_syl = json.loads((DATA_DIR / "grammar" / "hsk1-6-syllabus.json").read_text(encoding="utf-8"))
    vocab = json.loads((DATA_DIR / "vocab" / "hsk-all.json").read_text(encoding="utf-8"))

    vmap: dict[str, dict[str, Any]] = {}
    for v in vocab:
        simp = v.get("simplified", "")
        if simp and simp not in vmap:
            vmap[simp] = v

    syl_by_id = {row["id"]: row for row in raw_syl}

    catalog_entries: list[dict[str, Any]] = []
    seen_ids: set[str] = set()

    # 1. All 465 preserved baseline IDs
    for g in raw_gr:
        gid = g["id"]
        seen_ids.add(gid)
        lv = int(g["hskLevel"])
        syl_row = syl_by_id.get(gid)

        if syl_row:
            cat = syl_row.get("category", g.get("category", ""))
            sub = syl_row.get("subcategory", "")
            det = syl_row.get("detail", "")
            raw_content = syl_row.get("content", g.get("pattern", ""))
            clean_pat = clean_syllabus_text(raw_content)
            fg = infer_functional_group(cat, sub, det, clean_pat)
            title_parts = [p for p in [sub, det] if p]
            clean_title = f"{' - '.join(title_parts)}: {clean_pat[:45]}" if title_parts else clean_pat[:55]
            syllabus_std = "hsk-3.0-2025-11"
            source_page = syl_row.get("pdfPage")
            syllabus_note = f"Mục chính thức trong Đề cương HSK 3.0 (11/2025), trang PDF {source_page}."
            headword = clean_pat.split("：")[-1].split("、")[0].strip()[:24]
            if not re.search(r"[\u4e00-\u9fff]", headword):
                headword = clean_pat[:24]
        else:
            # 13 gram-* core overview entries
            fg_map = {
                "gram-1-word-order": "word_order",
                "gram-1-negation-bu-mei": "negation",
                "gram-1-questions": "pronouns_questions",
                "gram-2-particles-de": "particles",
                "gram-2-aspects-le-zhe-guo": "particles",
                "gram-2-compare-bi": "comparison",
                "gram-3-ba-sentence": "special_sentences",
                "gram-3-shi-de": "special_sentences",
                "gram-3-complements-suite": "complements",
                "gram-4-bei-passive": "special_sentences",
                "gram-4-complex-conjunctions": "clause_relations",
                "gram-5-written-structures": "clause_relations",
                "gram-6-formal-register": "clause_relations",
            }
            gram_headwords = {
                "gram-1-word-order": ("主语 + 动词 + 宾语", "zhǔyǔ + dòngcí + bīnyǔ"),
                "gram-1-negation-bu-mei": ("不 / 没(有)", "bù / méi(yǒu)"),
                "gram-1-questions": ("吗 / 呢 / 疑问代词", "ma / ne / yíwèn dàicí"),
                "gram-2-particles-de": ("的 / 地 / 得", "de / de / de"),
                "gram-2-aspects-le-zhe-guo": ("了 / 着 / 过", "le / zhe / guo"),
                "gram-2-compare-bi": ("A 比 B + 形容词", "A bǐ B + xíngróngcí"),
                "gram-3-ba-sentence": ("把字句", "bǎ-zì jù"),
                "gram-3-shi-de": ("是……的", "shì ... de"),
                "gram-3-complements-suite": ("结果 / 趋向 / 可能 / 时量补语", "jiéguǒ / qūxiàng / kěnéng / shíliàng bǔyǔ"),
                "gram-4-bei-passive": ("被 / 叫 / 让", "bèi / jiào / ràng"),
                "gram-4-complex-conjunctions": ("只要/只有/即使/既然……", "zhǐyào / zhǐyǒu / jíshǐ / jìrán"),
                "gram-5-written-structures": ("与其……不如 / 之所以……是因为", "yǔqí ... bùrú / zhīsuǒyǐ ... shì yīnwèi"),
                "gram-6-formal-register": ("从而 / 以免 / 非……不可", "cóng'ér / yǐmiǎn / fēi ... bùkě"),
            }
            fg = fg_map.get(gid, "phrases_register")
            clean_pat = g["pattern"]
            clean_title = g["title"]
            syllabus_std = "hanpath_estimated"
            source_page = None
            syllabus_note = "Bài tổng hợp sư phạm của HanPath kết nối các mục ngữ pháp cốt lõi trong Đề cương HSK 3.0 (11/2025)."
            headword, gram_py = gram_headwords.get(gid, (g["title"], ""))

        v_info = vmap.get(headword)
        legacy_lv = v_info.get("legacyHsk2Level") if v_info else None
        py = gram_headwords[gid][1] if (not syl_row and gid in gram_headwords) else (v_info.get("pinyinDisplay", "") if v_info else "")

        # Target usages: rich for core polyfunctional rows, focused for narrow rows
        target_usages = 2 if lv <= 3 and len(clean_pat) <= 20 else 1
        if gid.startswith("gram-"):
            target_usages = 3

        catalog_entries.append({
            "id": gid,
            "kind": "core_overview" if gid.startswith("gram-") else "syllabus_row",
            "hskLevel": lv,
            "introLevel": lv,
            "extendedLevels": [min(6, lv + 1)] if gid.startswith("gram-") and lv < 6 else [],
            "legacyHsk2Level": legacy_lv,
            "syllabusStandard": syllabus_std,
            "syllabusNoteVi": syllabus_note,
            "sourcePage": source_page,
            "functionalGroup": fg,
            "functionalGroupLabelVi": FUNCTIONAL_GROUPS[fg],
            "legacyCategory": g.get("category", ""),
            "legacySubcategory": g.get("subcategory", ""),
            "hanziHeadword": headword,
            "pinyin": py,
            "title": clean_title,
            "pattern": clean_pat,
            "prerequisites": list(g.get("prerequisites", [])),
            "parentSyllabusIds": [],
            "childGrammarIds": [],
            "comparisonIds": [],
            "keywords": [headword, clean_pat, FUNCTIONAL_GROUPS[fg]],
            "targetUsageCount": target_usages,
            "rawSyllabusContent": syl_row.get("content") if syl_row else None,
        })

    # 2. All standalone high-frequency entries (gh-*)
    child_to_parents: dict[str, list[str]] = {}
    for row in STANDALONE_HANDBOOK_ENTRIES:
        (gid, lv, intro_lv, ext_lvs, leg_lv, fg, headword, py, title_vi, std, parent_ids, prereqs, t_usages, kws) = row
        assert gid not in seen_ids, f"Duplicate ID {gid}"
        seen_ids.add(gid)
        v_info = vmap.get(headword.split("/")[0].strip())
        if leg_lv is None and v_info:
            leg_lv = v_info.get("legacyHsk2Level")

        note_vi = (
            f"Mục chuẩn theo Đề cương HSK 3.0 (11/2025), tách trình bày chuyên sâu từ nhóm {', '.join(parent_ids)}."
            if std == "hsk-3.0-2025-11" and parent_ids
            else f"Điểm ngữ pháp chuyên sâu do HanPath hệ thống hóa ở cấp HSK {lv} (liên kết {', '.join(parent_ids) or 'chương trình HSK 3.0'})."
        )
        catalog_entries.append({
            "id": gid,
            "kind": "standalone_handbook",
            "hskLevel": lv,
            "introLevel": intro_lv,
            "extendedLevels": ext_lvs,
            "legacyHsk2Level": leg_lv,
            "syllabusStandard": std,
            "syllabusNoteVi": note_vi,
            "sourcePage": None,
            "functionalGroup": fg,
            "functionalGroupLabelVi": FUNCTIONAL_GROUPS[fg],
            "legacyCategory": FUNCTIONAL_GROUPS[fg],
            "legacySubcategory": title_vi,
            "hanziHeadword": headword,
            "pinyin": py,
            "title": f"{headword}: {title_vi}",
            "pattern": headword,
            "prerequisites": prereqs,
            "parentSyllabusIds": parent_ids,
            "childGrammarIds": [],
            "comparisonIds": [],
            "keywords": list(dict.fromkeys([headword, title_vi, FUNCTIONAL_GROUPS[fg], *kws])),
            "targetUsageCount": t_usages,
            "rawSyllabusContent": None,
        })
        for pid in parent_ids:
            child_to_parents.setdefault(pid, []).append(gid)

    # Wire childGrammarIds & comparisonIds back onto entries
    entry_by_id = {e["id"]: e for e in catalog_entries}
    for pid, children in child_to_parents.items():
        if pid in entry_by_id:
            entry_by_id[pid]["childGrammarIds"] = children

    comparisons_out: list[dict[str, Any]] = []
    for cmp_id, lv, fg, items, title, gids in COMPARISON_CATALOG:
        valid_gids = [x for x in gids if x in entry_by_id]
        for gid in valid_gids:
            if cmp_id not in entry_by_id[gid]["comparisonIds"]:
                entry_by_id[gid]["comparisonIds"].append(cmp_id)
        comparisons_out.append({
            "id": cmp_id,
            "hskLevel": lv,
            "functionalGroup": fg,
            "functionalGroupLabelVi": FUNCTIONAL_GROUPS[fg],
            "items": items,
            "titleVi": title,
            "relatedGrammarIds": valid_gids,
            "isPriorityGroup": int(cmp_id.split("-")[1]) <= 25,
        })

    # Validate zero invalid prerequisites
    for e in catalog_entries:
        e["prerequisites"] = [p for p in e["prerequisites"] if p in entry_by_id and p != e["id"]]

    by_level = {}
    by_group = {}
    for e in catalog_entries:
        lv = str(e["hskLevel"])
        by_level[lv] = by_level.get(lv, 0) + 1
        fg = e["functionalGroup"]
        by_group[fg] = by_group.get(fg, 0) + 1

    catalog = {
        "schemaVersion": 1,
        "syllabusPrimaryStandard": "hsk-3.0-2025-11",
        "counts": {
            "total": len(catalog_entries),
            "baselinePreserved": len(raw_gr),
            "standaloneAdded": len(STANDALONE_HANDBOOK_ENTRIES),
            "comparisons": len(comparisons_out),
            "byLevel": dict(sorted(by_level.items())),
            "byFunctionalGroup": by_group,
        },
        "functionalGroups": FUNCTIONAL_GROUPS,
        "entries": catalog_entries,
        "comparisons": comparisons_out,
    }
    OUT_CATALOG.parent.mkdir(parents=True, exist_ok=True)
    OUT_CATALOG.write_text(json.dumps(catalog, ensure_ascii=False, indent=2), encoding="utf-8")

    # Build public/data/grammar/id-mapping.json
    id_mapping = {
        "schemaVersion": 1,
        "notesVi": "Ánh xạ thống nhất 465 ID cũ với các điểm ngữ pháp tách chuyên sâu và các chuẩn HSK 3.0 / HSK 2.0.",
        "preservedIds": [g["id"] for g in raw_gr],
        "splitMappings": [
            {
                "parentId": pid,
                "childIds": children,
                "noteVi": "Giữ nguyên ID cũ và bổ sung bài chuyên sâu riêng cho từng từ/cấu trúc cốt lõi."
            }
            for pid, children in sorted(child_to_parents.items())
        ],
        "standardDifferences": [
            {
                "grammarId": e["id"],
                "headword": e["hanziHeadword"],
                "hsk30Level": e["hskLevel"],
                "legacyHsk2Level": e["legacyHsk2Level"],
                "syllabusStandard": e["syllabusStandard"],
                "noteVi": e["syllabusNoteVi"],
            }
            for e in catalog_entries
            if e["legacyHsk2Level"] is not None and e["legacyHsk2Level"] != e["hskLevel"]
        ],
    }
    OUT_MAPPING.write_text(json.dumps(id_mapping, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[GA02] Built catalog: {len(catalog_entries)} grammar points ({len(raw_gr)} preserved + {len(STANDALONE_HANDBOOK_ENTRIES)} standalone), {len(comparisons_out)} comparison groups.")
    print(f"[GA02] By level: {by_level}")
    print(f"[GA02] By functionalGroup: {by_group}")


if __name__ == "__main__":
    main()
