#!/usr/bin/env python3
"""
Phase 6 Exam Bank Enricher for HanPath:
Enriches all 3,940 questions in public/data/exam-pool.json and 394 questions in
public/data/exam-unseen-assessment.json WITHOUT altering IDs, answer keys, or
unseen isolation (0% overlap preserved).
Adds accurate contextual Pinyin, natural Vietnamese stimulus translation (`stimulusVi`),
option Pinyin/Vietnamese + distractor rationale (`optionsMeta`), `correctAnswerPinyin`,
`correctAnswerVi`, `fullSentenceZh/Pinyin/Vi`, and `similarExample`.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

from m41_build_exams import DAILY_OBJECTS, NATURAL_SENTENCE_SEEDS
from pinyin_context import to_contextual_pinyin

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "public" / "data"
CJK_RE = re.compile(r"[\u4e00-\u9fff]")

NAME_VI: dict[str, str] = {
    "阿明": "A Minh",
    "小兰": "Tiểu Lan",
    "张阿姨": "cô Trương",
    "李叔": "chú Lý",
    "林先生": "ông Lâm",
    "陈姐": "chị Trần",
    "王师傅": "thầy/chú Vương",
    "赵同学": "bạn Triệu",
    "周医生": "bác sĩ Chu",
    "孙老师": "thầy/cô Tôn",
    "吴教练": "huấn luyện viên Ngô",
    "马主管": "quản lý Mã",
    "许记者": "phóng viên Hứa",
    "郑阿姨": "cô Trịnh",
    "黄大爷": "bác Hoàng",
    "杨同学": "bạn Dương",
    "刘师傅": "chú Lưu",
    "郭编辑": "biên tập viên Quách",
    "何护士": "y tá Hà",
    "宋老师": "thầy/cô Tống",
    "罗叔叔": "chú La",
    "高同学": "bạn Cao",
    "胡姐姐": "chị Hồ",
    "谢老板": "ông chủ Tạ",
    "梁工": "kỹ sư Lương",
    "崔姐": "chị Thôi",
    "方师傅": "chú Phương",
    "田医生": "bác sĩ Điền",
    "袁老师": "thầy/cô Viên",
    "程同学": "bạn Trình",
    "唐阿姨": "cô Đường",
    "曹大叔": "bác Tào",
}

TIME_VI: dict[str, str] = {
    "今天清晨": "Sáng sớm hôm nay",
    "昨天傍晚": "Chiều tối hôm qua",
    "明天上午": "Sáng mai",
    "这个周末": "Cuối tuần này",
    "下班以后": "Sau giờ tan làm",
    "午饭过后": "Sau bữa trưa",
    "星期天早上": "Sáng Chủ nhật",
    "上个月初": "Đầu tháng trước",
    "秋天下午": "Buổi chiều mùa thu",
    "下雨那天": "Hôm trời mưa hôm đó",
    "放假第一天": "Ngày đầu tiên kỳ nghỉ",
    "刚进门时": "Lúc vừa bước vào cửa",
    "傍晚散步时": "Lúc đi dạo buổi chiều tối",
    "开会之前": "Trước giờ họp",
    "休息日中午": "Buổi trưa ngày nghỉ",
    "天刚亮的时候": "Lúc trời vừa hửng sáng",
    "立秋早晨": "Buổi sáng tiết Lập Thu",
    "清明小长假": "Kỳ nghỉ ngắn tiết Thanh Minh",
    "霜降午后": "Buổi chiều tiết Sương Giáng",
    "初夏黄昏": "Hoàng hôn đầu hè",
    "冬至夜里": "Đêm Đông Chí",
    "端午清晨": "Sáng sớm Tết Đoan Ngọ",
}

PLACE_VI: dict[str, str] = {
    "老城区菜市场": "chợ thực phẩm khu phố cổ",
    "二号线地铁口": "cửa ga tàu điện tuyến số 2",
    "社区阅览室": "phòng đọc sách khu dân cư",
    "街角茶点铺": "quán trà bánh góc phố",
    "河边林荫道": "đường rợp bóng cây ven sông",
    "植物园南门": "cổng nam vườn thực vật",
    "大楼门卫室": "phòng bảo vệ tòa nhà",
    "校门口书摊": "quầy sách trước cổng trường",
    "小区凉亭里": "nhà chòi nghỉ trong khu chung cư",
    "医院挂号窗": "quầy lấy số bệnh viện",
    "火车站候车厅": "phòng chờ ga tàu hỏa",
    "公司茶水间": "phòng pha trà của công ty",
    "农贸早市摊位": "sạp hàng chợ nông sản sáng sớm",
    "文化宫广场": "quảng trường Cung Văn hóa",
    "楼下便利店": "cửa hàng tiện lợi dưới nhà",
    "渡口码头": "bến phà",
    "老邮局西侧": "phía tây bưu điện cũ",
    "竹林小径": "lối nhỏ rừng trúc",
    "南山观景台": "đài ngắm cảnh núi Nam Sơn",
    "文化茶室": "trà thất văn hóa",
    "古镇石桥头": "đầu cầu đá cổ trấn",
    "湖畔长廊": "hành lang ven hồ",
    "早茶楼二层": "tầng hai quán trà sáng",
}

OBJ_VI: dict[str, str] = {zh: vi for zh, _, vi in DAILY_OBJECTS}
SEED_VI: dict[str, str] = {zh: vi for zh, vi in NATURAL_SENTENCE_SEEDS}

ALT_PREFIX_RE = re.compile(
    r"^(" + "|".join(re.escape(k) for k in TIME_VI) + r")(" + "|".join(re.escape(k) for k in NAME_VI) + r")?在(" + "|".join(re.escape(k) for k in PLACE_VI) + r")(?:提到)?[，,](.*)$"
)

def short_vi(raw: str) -> str:
    first = raw.split(";")[0].split("；")[0].strip()
    if len(first) > 64:
        first = first[:61].rstrip(" ,;") + "..."
    return first


def find_any(mapping: dict[str, str], text: str) -> tuple[str, str] | None:
    for k, v in mapping.items():
        if k in text:
            return k, v
    return None


def translate_time_lower(t_zh: str) -> str:
    t = TIME_VI.get(t_zh, t_zh)
    return t[0].lower() + t[1:] if len(t) > 1 else t.lower()


def translate_stimulus_sentence(
    zh: str,
    qtype: str,
    vocab_by_simp: dict[str, dict[str, Any]],
    hanzi_by_char: dict[str, dict[str, Any]],
    correct_ans: str,
) -> tuple[str, str, str]:
    """
    Returns (stimulusVi, fullSentenceZh, fullSentenceVi) cleanly for every M41 question pattern.
    Handles optional ensure_unique_stim prefix if present.
    """
    prefix_vi = ""
    core_zh = zh
    m_pref = ALT_PREFIX_RE.match(zh)
    if m_pref and len(m_pref.group(4)) >= 8:
        t_p, n_p, p_p, rest = m_pref.groups()
        t_vi = TIME_VI.get(t_p, t_p)
        p_vi = PLACE_VI.get(p_p, p_p)
        if n_p:
            prefix_vi = f"{t_vi}, {NAME_VI.get(n_p, n_p)} nhắc lại tại {p_vi}: "
        else:
            prefix_vi = f"{t_vi} tại {p_vi}: "
        core_zh = rest

    t_hit = find_any(TIME_VI, core_zh)
    p_hit = find_any(PLACE_VI, core_zh)
    names_in = [k for k in NAME_VI if k in core_zh]
    # Preserve order of appearance in core_zh
    names_in.sort(key=lambda x: core_zh.index(x))
    n1_vi = NAME_VI.get(names_in[0], "") if names_in else ""
    n2_vi = NAME_VI.get(names_in[1], n1_vi) if len(names_in) > 1 else n1_vi
    t_vi = TIME_VI.get(t_hit[0], "") if t_hit else ""
    t_low = translate_time_lower(t_hit[0]) if t_hit else ""
    p_vi = p_hit[1] if p_hit else ""
    obj_hit = find_any(OBJ_VI, core_zh)
    o_vi = obj_hit[1] if obj_hit else ""

    def tr_seed_tail(text_chunk: str) -> str:
        parts = []
        for szh, svi in SEED_VI.items():
            if szh in text_chunk:
                parts.append(svi)
        return " ".join(parts)

    if qtype == "true_false":
        sv = f"{t_vi}, {n1_vi} mang theo {o_vi} đến {p_vi} tìm {n2_vi}."
        return prefix_vi + sv, zh, prefix_vi + sv

    if qtype in {"image_choice", "matching"}:
        # e.g., "{time_zh}{name}在{place}看到{v1['simplified']}，顺便买了一份{obj_zh}。"
        v_word = correct_ans.split(" (")[0].strip()
        v_obj = vocab_by_simp.get(v_word)
        v_vi = short_vi(v_obj["viMeaning"]) if v_obj else v_word
        sv = f"{t_vi}, {n1_vi} thấy '{v_vi}' tại {p_vi}, tiện thể mua một {o_vi}."
        return prefix_vi + sv, zh, prefix_vi + sv

    if qtype == "fill_blank":
        w = correct_ans.strip()
        wv = vocab_by_simp.get(w)
        w_vi = short_vi(wv["viMeaning"]) if wv else w
        full_zh = zh.replace("（   ）", w, 1)
        if "眼前的环境显得格外" in core_zh:
            sv_blank = f"Sau khi dọn dẹp xong sân lúc {t_low}, khung cảnh trước mắt trở nên đặc biệt (___), đến cả {n1_vi} cũng không nhịn được khen ngợi."
            sv_full = f"Sau khi dọn dẹp xong sân lúc {t_low}, khung cảnh trước mắt trở nên đặc biệt {w_vi}, đến cả {n1_vi} cũng không nhịn được khen ngợi."
        elif "遇到突发调整时" in core_zh:
            sv_blank = f"Khi gặp điều chỉnh đột xuất, {n1_vi} và {n2_vi} quyết định ngồi xuống bình tĩnh (___) rồi mới bắt tay phân công."
            sv_full = f"Khi gặp điều chỉnh đột xuất, {n1_vi} và {n2_vi} quyết định ngồi xuống bình tĩnh {w_vi} rồi mới bắt tay phân công."
        else:
            sv_blank = f"Khi đi ngang qua {p_vi} vào {t_low}, {n1_vi} đặc biệt để ý sự thay đổi của (___) ở đó và chụp ảnh lại."
            sv_full = f"Khi đi ngang qua {p_vi} vào {t_low}, {n1_vi} đặc biệt để ý sự thay đổi của '{w_vi}' ở đó và chụp ảnh lại."
        return prefix_vi + sv_blank, full_zh, prefix_vi + sv_full

    if qtype == "hanzi_fill":
        ch = correct_ans.strip()
        hz = hanzi_by_char.get(ch)
        ch_vi = short_vi(hz["viMeaning"]) if hz else ch
        full_zh = zh.replace("（   ）", ch, 1)
        if "反复练习书写" in core_zh:
            sv_blank = f"{t_vi}, {n1_vi} luyện viết chữ (___) nhiều lần vào sổ tay."
            sv_full = f"{t_vi}, {n1_vi} luyện viết chữ {ch} ({ch_vi}) nhiều lần vào sổ tay."
        else:
            m_w = re.search(r"需要用到([\u4e00-\u9fff（）\s]+)。", core_zh)
            target_word = m_w.group(1).replace("（   ）", ch).strip() if m_w else ch
            tw_vi = short_vi(vocab_by_simp[target_word]["viMeaning"]) if target_word in vocab_by_simp else ch_vi
            sv_blank = f"{t_vi}, tại {p_vi} {n1_vi} cần dùng đến từ có chữ (___) ('{tw_vi}')."
            sv_full = f"{t_vi}, tại {p_vi} {n1_vi} cần dùng đến từ '{target_word}' ({tw_vi})."
        return prefix_vi + sv_blank, full_zh, prefix_vi + sv_full

    if qtype == "word_order":
        sv_blank = f"Các cụm bị xáo trộn: [ở {p_vi}] / [{t_low}] / [đã mua một {o_vi}] / [{n1_vi}] / [cho {n2_vi}]"
        sv_full = f"{t_vi}, {n1_vi} mua cho {n2_vi} một {o_vi} tại {p_vi}."
        return prefix_vi + sv_blank, correct_ans, prefix_vi + sv_full

    if qtype == "sentence_order":
        sv_order = (
            f"A: {t_vi} vốn định đi xe buýt tới {p_vi} lấy {o_vi}. "
            f"B: Không ngờ vừa ra khỏi cửa trời đã đổ cơn mưa rào, mặt đường rất trơn trượt. "
            f"C: May nhờ {n1_vi} tiện đường lái xe đi qua nên đã đưa tôi tới nơi an toàn."
        )
        # Canonical A-B-C order in Chinese as fullSentenceZh
        s_a = next((ln for ln in zh.splitlines() if ln.startswith("A：")), "")
        s_b = next((ln for ln in zh.splitlines() if ln.startswith("B：")), "")
        s_c = next((ln for ln in zh.splitlines() if ln.startswith("C：")), "")
        full_zh = f"{s_a} {s_b} {s_c}".strip() or zh
        return prefix_vi + sv_order, full_zh, prefix_vi + sv_order

    if qtype == "error_find":
        err_map = {
            "通过这次社区活动，使大家深刻体会到了邻里互助的温暖。": (
                "Câu C mắc lỗi thiếu chủ ngữ vì dùng đồng thời giới từ '通过' (thông qua) và động từ khiến thành '使' (khiến cho).",
                "通过这次社区活动，大家深刻体会到了邻里互助的温暖。",
                "Thông qua hoạt động cộng đồng lần này, mọi người cảm nhận sâu sắc sự ấm áp của tình làng nghĩa xóm.",
            ),
            "昨天晚上我把那本借来的词典被忘在阅览室桌上了。": (
                "Câu C mắc lỗi trộn lẫn hai câu chữ 把 và chữ 被 trong cùng một vị ngữ.",
                "昨天晚上我把那本借来的词典忘在阅览室桌上了。",
                "Tối qua tôi đã để quên cuốn từ điển mượn được trên bàn phòng đọc sách.",
            ),
            "他之所以能按时完成任务的原因，是因为提前做好了分工。": (
                "Câu C mắc lỗi lặp nghĩa giữa cấu trúc '之所以...是因为...' (sở dĩ... là vì...) và danh từ '...的原因' (nguyên nhân là...).",
                "他之所以能按时完成任务，是因为提前做好了分工。",
                "Sở dĩ anh ấy hoàn thành nhiệm vụ đúng hạn là vì đã phân công công việc từ trước.",
            ),
            "不管天气刮风或者下雨，公园里的晨练队伍每天都很早到。": (
                "Câu C mắc lỗi ghép sai liên từ: sau '不管' (bất kể) cần dùng '还是' cho câu lựa chọn, không dùng '或者'.",
                "不管天气刮风还是下雨，公园里的晨练队伍每天都很早到。",
                "Bất kể trời gió hay mưa, nhóm tập thể dục buổi sáng ở công viên ngày nào cũng đến rất sớm.",
            ),
        }
        matched_err = None
        for ez, info in err_map.items():
            if ez in core_zh:
                matched_err = info
                break
        sv_all = (
            f"A: {t_vi}, {n1_vi} đạp xe chạy bộ dọc lối xanh ven sông, thấy không khí đặc biệt trong lành. "
            f"B: Quán trà cũ này không những trà thơm đậm mà giá cả còn phải chăng, thu hút nhiều bạn trẻ. "
            f"C: (Câu chứa lỗi cấu trúc cần tìm). "
            f"D: Cuối tuần dọn bàn học, tôi tình cờ lật lại cuốn sổ lịch trình cũ từ năm nhất đại học."
        )
        if matched_err:
            return prefix_vi + sv_all, matched_err[1], matched_err[2]
        return prefix_vi + sv_all, zh, prefix_vi + sv_all

    if qtype == "summary_essay":
        tail = tr_seed_tail(core_zh)
        sv = f"{t_vi}, {n1_vi} và {n2_vi} trải qua một chuyện nhỏ tại {p_vi}. {tail}".strip()
        return prefix_vi + sv, zh, prefix_vi + sv

    if qtype == "argument_essay":
        sv = f"Xoay quanh chủ đề 'Có thể cân bằng giữa hiệu suất công việc cao và nhịp nghỉ ngơi hợp lý hay không?', {n1_vi} và {n2_vi} đưa ra những góc nhìn khác nhau."
        return prefix_vi + sv, zh, prefix_vi + sv

    if qtype == "essay":
        m_words = re.search(r"请结合“([^”]+)”", core_zh)
        words_str = m_words.group(1) if m_words else ""
        sv = f"Hãy kết hợp hai từ '{words_str}' để viết một đoạn ngắn miêu tả sinh hoạt hằng ngày diễn ra tại {p_vi}."
        return prefix_vi + sv, zh, prefix_vi + sv

    # Standard mcq (listening / reading)
    tail = tr_seed_tail(core_zh)
    sv = f"{t_vi}, {n1_vi} mang theo {o_vi} tình cờ gặp {n2_vi} ở {p_vi}; hai người quyết định tiện đường đi uống trà trò chuyện tình hình gần đây."
    if tail:
        sv = f"{sv} {tail}"
    return prefix_vi + sv, zh, prefix_vi + sv


def enrich_bank(
    filename: str,
    vocab_by_simp: dict[str, dict[str, Any]],
    vocab_by_lv: dict[int, list[dict[str, Any]]],
    hanzi_by_char: dict[str, dict[str, Any]],
    trans_by_lv: dict[int, list[dict[str, Any]]],
) -> int:
    path = DATA / filename
    items: list[dict[str, Any]] = json.loads(path.read_text(encoding="utf-8"))

    for idx, q in enumerate(items):
        stim_zh = q["stimulusZh"]
        qtype = q["questionType"]
        ans = q["correctAnswer"]
        lv = int(q["hskLevel"])

        # 1. Contextual pinyin
        q["pinyin"] = to_contextual_pinyin(stim_zh)

        # 2. Natural Vietnamese stimulus translation + full completed sentence (omit duplicates when identical to stimulusZh)
        stim_vi, full_zh, full_vi = translate_stimulus_sentence(stim_zh, qtype, vocab_by_simp, hanzi_by_char, ans)
        q["stimulusVi"] = stim_vi
        if full_zh and full_zh != stim_zh:
            q["fullSentenceZh"] = full_zh
            q["fullSentencePinyin"] = to_contextual_pinyin(full_zh)
            q["fullSentenceVi"] = full_vi
        else:
            q.pop("fullSentenceZh", None)
            q.pop("fullSentencePinyin", None)
            q.pop("fullSentenceVi", None)

        # 3. Correct answer pinyin & Vietnamese meaning (emit whenever answer contains Chinese)
        if qtype in {"image_choice", "matching"}:
            w = ans.split(" (")[0].strip()
            vw = vocab_by_simp.get(w)
            q["correctAnswerPinyin"] = vw["pinyinDisplay"] if vw else to_contextual_pinyin(w)
            m_p = re.search(r"\((.+)\)", ans)
            q["correctAnswerVi"] = m_p.group(1) if m_p else (short_vi(vw["viMeaning"]) if vw else "")
        elif qtype == "fill_blank":
            vw = vocab_by_simp.get(ans)
            q["correctAnswerPinyin"] = vw["pinyinDisplay"] if vw else to_contextual_pinyin(ans)
            q["correctAnswerVi"] = short_vi(vw["viMeaning"]) if vw else ""
        elif qtype == "hanzi_fill":
            hz = hanzi_by_char.get(ans)
            q["correctAnswerPinyin"] = hz["pinyin"][0] if hz else to_contextual_pinyin(ans)
            q["correctAnswerVi"] = short_vi(hz["viMeaning"]) if hz else ""
        elif qtype == "word_order":
            q["correctAnswerPinyin"] = to_contextual_pinyin(ans)
            q["correctAnswerVi"] = full_vi
        elif qtype in {"essay", "summary_essay", "argument_essay"}:
            vw = vocab_by_simp.get(ans)
            q["correctAnswerPinyin"] = vw["pinyinDisplay"] if vw else to_contextual_pinyin(ans)
            q["correctAnswerVi"] = short_vi(vw["viMeaning"]) if vw else ""
        elif CJK_RE.search(ans):
            q["correctAnswerPinyin"] = to_contextual_pinyin(ans)
            q["correctAnswerVi"] = full_vi
        else:
            q.pop("correctAnswerPinyin", None)
            q.pop("correctAnswerVi", None)

        # 4. Options metadata (emit compactly for options containing CJK so exam-pool stays compact)
        has_cjk_opts = any(CJK_RE.search(o) for o in q.get("options", []))
        if has_cjk_opts:
            opts_meta: list[dict[str, Any]] = []
            for opt in q.get("options", []):
                if qtype in {"image_choice", "matching"}:
                    w = opt.split(" (")[0].strip()
                    vw = vocab_by_simp.get(w)
                    m_p = re.search(r"\((.+)\)", opt)
                    opy = vw["pinyinDisplay"] if vw else to_contextual_pinyin(w)
                    ovi = m_p.group(1) if m_p else (short_vi(vw["viMeaning"]) if vw else "")
                    opts_meta.append({"text": opt, "pinyin": opy, "vi": ovi})
                elif qtype == "fill_blank":
                    vw = vocab_by_simp.get(opt)
                    opy = vw["pinyinDisplay"] if vw else to_contextual_pinyin(opt)
                    ovi = short_vi(vw["viMeaning"]) if vw else ""
                    opts_meta.append({"text": opt, "pinyin": opy, "vi": ovi})
                else:
                    meta: dict[str, Any] = {"text": opt}
                    cjk_bits = re.findall(r"[\u4e00-\u9fff]{1,10}", opt)
                    if cjk_bits:
                        meta["pinyin"] = ", ".join(f"{b} ({to_contextual_pinyin(b)})" for b in dict.fromkeys(cjk_bits))
                    opts_meta.append(meta)
            q["optionsMeta"] = opts_meta
        else:
            q.pop("optionsMeta", None)

        # 5. Similar example grounded in target vocabulary or translation bank
        target_word = ans.split(" (")[0].strip() if CJK_RE.search(ans) else ""
        sim_ex = None
        if target_word and target_word in vocab_by_simp:
            bex = vocab_by_simp[target_word].get("basicExample")
            if bex and bex.get("zh") and bex["zh"] != (full_zh or stim_zh):
                sim_ex = {
                    "zh": bex["zh"],
                    "pinyin": to_contextual_pinyin(bex["zh"]),
                    "vi": bex["vi"],
                }
        if not sim_ex:
            cands = trans_by_lv.get(lv) or trans_by_lv[1]
            pick = cands[idx % len(cands)]
            sim_ex = {"zh": pick["zh"], "pinyin": pick["pinyin"], "vi": pick["vi"]}
        q["similarExample"] = sim_ex

        # 6. Clean explanationVi so it's understandable without bare opaque Chinese
        if qtype == "true_false":
            q["explanationVi"] = f"Nội dung gốc nghĩa là: \"{stim_vi}\". Vì vậy nhận định trên là {ans}."
        elif qtype == "mcq":
            q["explanationVi"] = f"Thông tin gốc nêu rõ: \"{stim_vi}\" nên phương án đúng là '{ans}'."
        elif qtype == "error_find":
            q["explanationVi"] = f"{full_vi} Câu sửa chuẩn là: {full_zh} ({q.get('fullSentencePinyin', '')})."
        elif qtype == "hanzi_fill" and "Chữ cần điền là '" not in q.get("explanationVi", ""):
            q["explanationVi"] = f"Chữ cần điền là '{ans}' ({q.get('correctAnswerPinyin', '')}: {q.get('correctAnswerVi', '')}). {q['explanationVi']}"

    path.write_text(json.dumps(items, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    size_mb = path.stat().st_size / (1024 * 1024)
    print(f"[exam-enrich] {filename}: {len(items)} questions enriched ({size_mb:.2f} MB).")
    return len(items)


def main() -> None:
    vocab_all: list[dict[str, Any]] = json.loads((DATA / "vocab" / "hsk-all.json").read_text(encoding="utf-8"))
    hanzi_all: list[dict[str, Any]] = json.loads((DATA / "hanzi" / "hsk-all.json").read_text(encoding="utf-8"))
    translations: list[dict[str, Any]] = json.loads((DATA / "translations.json").read_text(encoding="utf-8"))

    vocab_by_simp: dict[str, dict[str, Any]] = {}
    vocab_by_lv: dict[int, list[dict[str, Any]]] = {lv: [] for lv in range(1, 7)}
    for v in vocab_all:
        vocab_by_simp.setdefault(v["simplified"], v)
        vocab_by_lv[int(v["hskLevel"])].append(v)

    hanzi_by_char = {h["char"]: h for h in hanzi_all}
    trans_by_lv: dict[int, list[dict[str, Any]]] = {lv: [] for lv in range(1, 7)}
    for t in translations:
        trans_by_lv[int(t["hskLevel"])].append(t)

    enrich_bank("exam-pool.json", vocab_by_simp, vocab_by_lv, hanzi_by_char, trans_by_lv)
    enrich_bank("exam-unseen-assessment.json", vocab_by_simp, vocab_by_lv, hanzi_by_char, trans_by_lv)


if __name__ == "__main__":
    main()
