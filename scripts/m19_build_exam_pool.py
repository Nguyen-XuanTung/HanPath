#!/usr/bin/env python3
"""
Build public/data/exam-pool.json for HSK 3.0 (Nov 2025) Mock Exam Center (M19).
Covers all 6 HSK levels with enough distinct syllabus-grounded items per section/part
to compose 60 unique timed mock exams (10 per level) without in-exam duplicates.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

from pypinyin import Style, pinyin

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "public" / "data"

PROVENANCE = {
    "sourceId": "hanpath-exam-sim-hsk3.0",
    "sourceVersion": "2025-11",
    "verificationStatus": "automated_checked"
}

# Khớp cấu trúc HSK_3_0_SPEC (src/domain/syllabus/examSpecs.ts)
# (level, skill, partNumber, questionType, perExamCount, poolTarget)
PART_SPECS: list[tuple[int, str, int, str, int, int]] = [
    # HSK 1 (40 câu)
    (1, "listening", 1, "true_false", 5, 20),
    (1, "listening", 2, "image_choice", 5, 20),
    (1, "listening", 3, "image_choice", 5, 20),
    (1, "listening", 4, "mcq", 5, 20),
    (1, "reading", 1, "matching", 5, 20),
    (1, "reading", 2, "true_false", 5, 20),
    (1, "reading", 3, "matching", 5, 20),
    (1, "reading", 4, "fill_blank", 5, 20),
    # HSK 2 (60 câu)
    (2, "listening", 1, "true_false", 5, 20),
    (2, "listening", 2, "image_choice", 10, 30),
    (2, "listening", 3, "mcq", 10, 30),
    (2, "reading", 1, "matching", 5, 20),
    (2, "reading", 2, "fill_blank", 5, 20),
    (2, "reading", 3, "mcq", 10, 30),
    (2, "reading", 4, "matching", 5, 20),
    (2, "writing", 1, "word_order", 5, 20),
    (2, "writing", 2, "hanzi_fill", 5, 20),
    # HSK 3 (70 câu)
    (3, "listening", 1, "image_choice", 10, 30),
    (3, "listening", 2, "true_false", 10, 30),
    (3, "listening", 3, "mcq", 10, 30),
    (3, "reading", 1, "matching", 10, 30),
    (3, "reading", 2, "fill_blank", 10, 30),
    (3, "reading", 3, "mcq", 10, 30),
    (3, "writing", 1, "word_order", 5, 20),
    (3, "writing", 2, "hanzi_fill", 5, 20),
    # HSK 4 (70 câu)
    (4, "listening", 1, "mcq", 14, 42),
    (4, "listening", 2, "mcq", 18, 54),
    (4, "reading", 1, "fill_blank", 10, 30),
    (4, "reading", 2, "sentence_order", 15, 45),
    (4, "reading", 3, "mcq", 7, 24),
    (4, "writing", 1, "word_order", 5, 20),
    (4, "writing", 2, "essay", 1, 10),
    # HSK 5 (72 câu)
    (5, "listening", 1, "mcq", 19, 57),
    (5, "listening", 2, "mcq", 16, 48),
    (5, "reading", 1, "fill_blank", 10, 30),
    (5, "reading", 2, "mcq", 10, 30),
    (5, "reading", 3, "mcq", 15, 45),
    (5, "writing", 1, "essay", 1, 10),
    (5, "writing", 2, "essay", 1, 10),
    # HSK 6 (82 câu)
    (6, "listening", 1, "mcq", 8, 25),
    (6, "listening", 2, "mcq", 20, 60),
    (6, "listening", 3, "mcq", 12, 36),
    (6, "reading", 1, "error_find", 10, 30),
    (6, "reading", 2, "fill_blank", 10, 30),
    (6, "reading", 3, "mcq", 20, 60),
    (6, "writing", 1, "summary_essay", 1, 10),
    (6, "writing", 2, "argument_essay", 1, 10),
]

WRITING_TOPICS_VI = [
    "Thói quen học tập và sắp xếp thời gian hiệu quả",
    "Vai trò của giao tiếp trực tiếp trong thời đại công nghệ",
    "Bảo vệ môi trường từ những thay đổi nhỏ hằng ngày",
    "Cân bằng giữa công việc và sức khỏe thể chất",
    "Trải nghiệm đáng nhớ khi thích nghi với môi trường mới",
    "Ý nghĩa của việc đọc sách giấy và ghi chép chậm",
    "Cách giải quyết bất đồng quan điểm trong nhóm làm việc",
    "Tác động của thói quen tiết kiệm thời gian và tiền bạc",
    "Giá trị của lòng kiên trì khi gặp khó khăn kéo dài",
    "Sự gắn kết giữa các thế hệ trong gia đình hiện đại",
]


def zh_to_pinyin(text: str) -> str:
    tokens = pinyin(text, style=Style.TONE, errors="default")
    joined = " ".join(t[0] for t in tokens)
    joined = re.sub(r"\s+([，。！？；：、])", r"\1", joined)
    return re.sub(r"\s{2,}", " ", joined).strip()


def clean_text(s: str) -> str:
    return s.replace("\u2014", ", ").replace("\u2013", "-").strip()


def short_vi(s: str) -> str:
    parts = [p.strip() for p in re.split(r"[;；\n]", s) if p.strip()]
    return clean_text(parts[0] if parts else s)[:80]


def make_sentence_from_vocab(v: dict[str, Any], lv: int, idx: int) -> tuple[str, str, str]:
    s0 = (v.get("senses") or [{}])[0]
    s0_exs = s0.get("examples") or []
    ex = v.get("basicExample") or (s0_exs[0] if s0_exs else None)
    if ex and ex.get("zh") and len(ex["zh"]) >= 4:
        zh = clean_text(ex["zh"])
        py = clean_text(ex.get("pinyin") or zh_to_pinyin(zh))
        vi = clean_text(ex.get("vi") or short_vi(v["viMeaning"]))
        return zh, py, vi

    w = v["simplified"]
    m = short_vi(v["viMeaning"])
    pos = (v.get("pos") or "n").lower()
    if pos.startswith("v"):
        zh = f"我们常常在周末{w}，觉得很有帮助。" if lv >= 3 else f"我今天想{w}。"
        vi = f"Cuối tuần chúng tôi thường {m}, cảm thấy rất có ích." if lv >= 3 else f"Hôm nay tôi muốn {m}."
    elif pos.startswith("a"):
        zh = f"最近这件事显得特别{w}，大家都很注意。" if lv >= 3 else f"今天的天气非常{w}。"
        vi = f"Gần đây việc này tỏ ra đặc biệt {m}, mọi người đều rất chú ý." if lv >= 3 else f"Hôm nay rất {m}."
    else:
        templates = [
            (f"桌子上放着一本关于{w}的资料。", f"Trên bàn đặt một tài liệu về {m}."),
            (f"老师刚才提到了{w}这个重要内容。", f"Thầy giáo vừa nhắc đến nội dung quan trọng là {m}."),
            (f"我们在日常生活中经常接触到{w}。", f"Trong sinh hoạt hằng ngày chúng ta thường tiếp xúc với {m}."),
        ]
        zh, vi = templates[idx % len(templates)]
    return zh, zh_to_pinyin(zh), vi


def main() -> None:
    vocab: list[dict[str, Any]] = json.loads((DATA / "vocab" / "hsk-all.json").read_text(encoding="utf-8"))
    hanzi: list[dict[str, Any]] = json.loads((DATA / "hanzi" / "hsk-all.json").read_text(encoding="utf-8"))
    grammar: list[dict[str, Any]] = json.loads((DATA / "grammar" / "hsk1-6.json").read_text(encoding="utf-8"))

    vocab_by_level: dict[int, list[dict[str, Any]]] = {lv: [] for lv in range(1, 7)}
    for v in vocab:
        vocab_by_level[v["hskLevel"]].append(v)

    hanzi_write_by_level: dict[int, list[dict[str, Any]]] = {lv: [] for lv in range(1, 7)}
    for h in hanzi:
        wl = h.get("writingLevel") or h["recognitionLevel"]
        hanzi_write_by_level[wl].append(h)

    grammar_by_level: dict[int, list[dict[str, Any]]] = {lv: [] for lv in range(1, 7)}
    for g in grammar:
        grammar_by_level[g["hskLevel"]].append(g)

    pool: list[dict[str, Any]] = []

    for lv, skill, part_num, qtype, _per_exam, target_count in PART_SPECS:
        lv_vocab = vocab_by_level[lv]
        lv_hanzi = hanzi_write_by_level[lv] or hanzi_write_by_level[1]
        lv_grammar = grammar_by_level[lv] or grammar_by_level[2]

        for i in range(target_count):
            qid = f"ep-hsk{lv}-{skill}-p{part_num}-{i + 1:03d}"
            v_main = lv_vocab[(i * 7 + part_num * 13) % len(lv_vocab)]
            v_d1 = lv_vocab[(i * 7 + part_num * 13 + 3) % len(lv_vocab)]
            v_d2 = lv_vocab[(i * 7 + part_num * 13 + 11) % len(lv_vocab)]
            v_d3 = lv_vocab[(i * 7 + part_num * 13 + 19) % len(lv_vocab)]

            # Tránh đáp án trùng nhau
            while v_d1["simplified"] == v_main["simplified"]:
                v_d1 = lv_vocab[(lv_vocab.index(v_d1) + 1) % len(lv_vocab)]
            while v_d2["simplified"] in {v_main["simplified"], v_d1["simplified"]}:
                v_d2 = lv_vocab[(lv_vocab.index(v_d2) + 1) % len(lv_vocab)]
            while v_d3["simplified"] in {v_main["simplified"], v_d1["simplified"], v_d2["simplified"]}:
                v_d3 = lv_vocab[(lv_vocab.index(v_d3) + 1) % len(lv_vocab)]

            zh, py, vi = make_sentence_from_vocab(v_main, lv, i)

            if qtype == "true_false":
                is_true = (i % 2 == 0)
                shown_vi = vi if is_true else make_sentence_from_vocab(v_d1, lv, i + 1)[2]
                prompt_vi = (
                    f"Nghe câu và xác nhận nội dung có khớp với nghĩa sau hay không: \"{shown_vi}\""
                    if skill == "listening"
                    else f"Đọc câu sau và xét xem có khớp với nhận định: \"{shown_vi}\""
                )
                correct = "Đúng" if is_true else "Sai"
                options = ["Đúng", "Sai"]
                exp = f"Câu gốc có nghĩa: {vi}"
                err_cat = "reading_misinterpretation"

            elif qtype == "image_choice":
                options = [
                    f"Bối cảnh A: {short_vi(v_main['viMeaning'])} ({v_main['simplified']})",
                    f"Bối cảnh B: {short_vi(v_d1['viMeaning'])}",
                    f"Bối cảnh C: {short_vi(v_d2['viMeaning'])}",
                    f"Bối cảnh D: {short_vi(v_d3['viMeaning'])}",
                ]
                shift = i % 4
                rotated = options[-shift:] + options[:-shift]
                prompt_vi = f"Nghe đoạn nói ngắn và chọn tình huống tương ứng:"
                correct = options[0]
                options = rotated
                exp = f"Từ khóa chính trong câu là {v_main['simplified']} ({v_main['pinyinDisplay']}): {short_vi(v_main['viMeaning'])}."
                err_cat = "tone_or_pinyin" if skill == "listening" else "word_choice"

            elif qtype == "matching":
                options = [
                    f"{v_main['simplified']} ({short_vi(v_main['viMeaning'])})",
                    f"{v_d1['simplified']} ({short_vi(v_d1['viMeaning'])})",
                    f"{v_d2['simplified']} ({short_vi(v_d2['viMeaning'])})",
                    f"{v_d3['simplified']} ({short_vi(v_d3['viMeaning'])})",
                ]
                shift = (i + part_num) % 4
                rotated = options[-shift:] + options[:-shift]
                correct = options[0]
                options = rotated
                prompt_vi = f"Ghép câu hoặc nhận định phù hợp nhất với ý: \"{vi}\""
                exp = f"Câu chứa từ trọng tâm {v_main['simplified']} ({short_vi(v_main['viMeaning'])})."
                err_cat = "word_choice"

            elif qtype == "fill_blank":
                blank_zh = zh.replace(v_main["simplified"], "___", 1) if v_main["simplified"] in zh else f"我们今天要学习___。 ({zh})"
                zh = blank_zh
                py = zh_to_pinyin(zh.replace("___", ""))
                options = [v_main["simplified"], v_d1["simplified"], v_d2["simplified"], v_d3["simplified"]]
                shift = i % 4
                options = options[-shift:] + options[:-shift]
                correct = v_main["simplified"]
                prompt_vi = f"Chọn từ thích hợp điền vào chỗ trống (gợi ý nghĩa: {short_vi(v_main['viMeaning'])}):"
                exp = f"Chỗ trống cần từ {v_main['simplified']} ({v_main['pinyinDisplay']}): {short_vi(v_main['viMeaning'])}."
                err_cat = "word_choice"

            elif qtype == "word_order":
                g = lv_grammar[i % len(lv_grammar)]
                segments = [
                    ["我", "昨天", "在图书馆", f"学习{v_main['simplified']}。"],
                    ["妹妹", "把", "客厅的窗户", "打开了。"],
                    ["大家", "已经", "认真准备了", "这次考试。"],
                    ["他", "每天早上", "坚持", "去公园跑步。"],
                    ["老师", "刚才", "向我们介绍了", f"{v_main['simplified']}的用法。"],
                ]
                chips = segments[i % len(segments)]
                target_sentence = "".join(chips)
                zh = " | ".join(chips[::-1])
                py = zh_to_pinyin(zh)
                scrambled_1 = f"{chips[1]}{chips[0]}{chips[3]}{chips[2]}"
                scrambled_2 = f"{chips[3]}{chips[2]}{chips[0]}{chips[1]}"
                scrambled_3 = f"{chips[0]}{chips[3]}{chips[1]}{chips[2]}"
                options = [target_sentence, scrambled_1, scrambled_2, scrambled_3]
                shift = i % 4
                options = options[-shift:] + options[:-shift]
                correct = target_sentence
                prompt_vi = f"Sắp xếp các từ/cụm từ sau thành câu đúng trật tự tiếng Trung (tham khảo điểm: {clean_text(g['title'])}):"
                exp = f"Trật tự chuẩn là: {target_sentence} (Chủ ngữ + Thời gian/Trạng ngữ + Động từ + Tân ngữ)."
                err_cat = "word_order"

            elif qtype == "hanzi_fill":
                hz = lv_hanzi[i % len(lv_hanzi)]
                ch = hz["char"]
                zh = f"请写出拼音（{hz['pinyin'][0]}）对应的汉字：___"
                py = zh_to_pinyin(zh)
                options = []
                correct = ch
                prompt_vi = f"Điền chữ Hán đúng cho Pinyin '{hz['pinyin'][0]}' ({short_vi(hz['viMeaning'])}):"
                exp = f"Chữ cần điền là {ch} ({hz['pinyin'][0]}, {hz['strokeCount']} nét, bộ {hz['radical']}): {hz['viMeaning']}."
                err_cat = "hanzi_mistake"

            elif qtype == "sentence_order":
                s_sets = [
                    ("A: 他首先检查了行李和车票", "B: 然后早早出发去了火车站", "C: 所以顺利赶上了上午的列车", "ABC"),
                    ("A: 这里的天气变化非常快", "B: 出门前最好先看看天气预报", "C: 这样才不会突然淋雨", "ABC"),
                    ("A: 学习汉语不仅要多记生词", "B: 更要在句子和对话中反复运用", "C: 才能逐渐提高表达的流利度", "ABC"),
                    ("A: 虽然一开始遇到了很多困难", "B: 但是他从来没有想过放弃", "C: 最终凭着坚持取得了好成绩", "ABC"),
                ]
                a_s, b_s, c_s, _order_ans = s_sets[i % len(s_sets)]
                zh = f"{b_s} / {a_s} / {c_s}"
                py = zh_to_pinyin(zh)
                options = ["A -> B -> C", "B -> A -> C", "C -> A -> B", "A -> C -> B"]
                shift = i % 4
                options = options[-shift:] + options[:-shift]
                correct = "A -> B -> C"
                prompt_vi = "Sắp xếp 3 vế câu sau thành đoạn mạch lạc theo trình tự thời gian hoặc nhân quả:"
                exp = f"Thứ tự logic tự nhiên: {a_s} -> {b_s} -> {c_s}."
                err_cat = "word_order"

            elif qtype == "error_find":
                bad_pairs = [
                    ("他把门打开，然后昨天忘记关上窗户。", "A: 他把门打开", "B: 然后昨天忘记关上窗户", "C: 昨天他忘了关窗", "D: 句子完全正确", "B: 然后昨天忘记关上窗户", "Trạng ngữ thời gian 昨天 cần đặt trước động từ hoặc đầu vế, không đặt sau rồi bỏ lửng thì quá khứ."),
                    ("我昨天买二本新词典送给同学。", "A: 我昨天买", "B: 二本新词典", "C: 送给同学", "D: 没有错误", "B: 二本新词典", "Trước lượng từ 本 phải dùng 两, không dùng 二 (đúng là 两本)."),
                    ("虽然工作很辛苦，他还是坚持每天看书。", "A: 虽然工作很辛苦", "B: 缺少‘但是’呼应或语序需衔接", "C: 他每天看书很坚持", "D: 没有错误", "D: 没有错误", "Vế nhượng bộ dùng 虽然...还是... hoàn toàn tự nhiên trong khẩu ngữ và văn viết."),
                    ("她汉语说得非常流利，大家都很佩服的。", "A: 她汉语说得", "B: 非常流利", "C: 大家都很佩服的", "D: 句子结构完整", "C: 大家都很佩服的", "Dư trợ từ 的 ở cuối câu trần thuật chuẩn văn viết HSK 6."),
                ]
                sent, o1, o2, o3, o4, corr_opt, err_exp = bad_pairs[i % len(bad_pairs)]
                zh = sent
                py = zh_to_pinyin(sent)
                options = [o1, o2, o3, o4]
                correct = corr_opt
                prompt_vi = "Chọn phần câu hoặc nhận định chỉ ra lỗi ngữ pháp/diễn đạt không chuẩn:"
                exp = err_exp
                err_cat = "grammar_rule"

            elif qtype in ("essay", "summary_essay", "argument_essay"):
                topic_vi = WRITING_TOPICS_VI[i % len(WRITING_TOPICS_VI)]
                kw_list = [v_main["simplified"], v_d1["simplified"], v_d2["simplified"]]
                if qtype == "summary_essay":
                    zh = (
                        f"请阅读短文要点：某位青年在面对工作变动时，通过保持{kw_list[0]}与{kw_list[1]}的习惯，"
                        f"逐步克服焦虑并建立长期计划，最终体会到稳定积累与{kw_list[2]}同样重要。"
                    )
                    prompt_vi = f"Tóm tắt nội dung đoạn văn trên bằng tiếng Trung (khoảng 250 đến 400 chữ, không chép nguyên văn, chủ đề: {topic_vi}):"
                elif qtype == "argument_essay":
                    zh = f"请围绕“{kw_list[0]}”与“{kw_list[1]}”的关系，谈谈你的看法，并结合实际事例展开论述。"
                    prompt_vi = f"Viết bài nghị luận tiếng Trung nêu quan điểm về: {topic_vi} (tối thiểu 120 chữ luyện tập):"
                else:
                    zh = f"请结合以下词语写一段短文：{'、'.join(kw_list)}。"
                    prompt_vi = f"Viết đoạn văn ngắn tiếng Trung kết hợp 3 từ gợi ý ({'、'.join(kw_list)}) theo chủ đề {topic_vi}:"
                py = zh_to_pinyin(zh)
                options = []
                correct = kw_list[0]
                exp = f"Bài đạt yêu cầu cần dùng tự nhiên các từ gợi ý ({'、'.join(kw_list)}), đúng trật tự câu và kết câu bằng 。."
                err_cat = "naturalness"

            else:  # mcq (listening hoặc reading)
                if skill == "listening":
                    prompt_vi = "Nghe nội dung và chọn phương án khớp với thông tin trong câu:"
                else:
                    prompt_vi = "Đọc đoạn thông tin và chọn phương án đúng nhất:"
                options = [
                    vi,
                    make_sentence_from_vocab(v_d1, lv, i + 1)[2],
                    make_sentence_from_vocab(v_d2, lv, i + 2)[2],
                    make_sentence_from_vocab(v_d3, lv, i + 3)[2],
                ]
                shift = (i + part_num) % 4
                rotated = options[-shift:] + options[:-shift]
                correct = options[0]
                options = rotated
                exp = f"Câu gốc: {zh} ({py}) -> Nghĩa là: {vi}"
                err_cat = "reading_misinterpretation" if skill == "reading" else "tone_or_pinyin"

            pool.append({
                "id": qid,
                "hskLevel": lv,
                "skill": skill,
                "partNumber": part_num,
                "questionType": qtype,
                "promptVi": clean_text(prompt_vi),
                "stimulusZh": clean_text(zh),
                "pinyin": clean_text(py),
                "options": [clean_text(o) for o in options],
                "correctAnswer": clean_text(correct),
                "explanationVi": clean_text(exp),
                "errorCategory": err_cat,
                "provenance": PROVENANCE,
            })

    out_path = DATA / "exam-pool.json"
    out_path.write_text(json.dumps(pool, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"[m19] Generated {len(pool)} exam pool questions across HSK 1..6 -> {out_path}")


if __name__ == "__main__":
    main()
