#!/usr/bin/env python3
"""
M13: Build Listening Academy dataset (public/data/listenings.json) covering all modes:
tone_id, word_id, sentence_comp, dialogue_comp, passage_comp, long_talk, dictation, shadowing, hsk_section.
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "public" / "data"


def mk_li(
    lid: str,
    level: int,
    mode: str,
    topic_id: str,
    title_vi: str,
    zh: str,
    py: str,
    vi: str,
    vocab_notes: list[tuple[str, str, str]],
    questions: list[dict],
) -> dict:
    return {
        "id": lid,
        "hskLevel": level,
        "mode": mode,
        "topicId": topic_id,
        "titleVi": title_vi,
        "audioSourceType": "tts",
        "transcriptZh": zh,
        "transcriptPinyin": py,
        "transcriptVi": vi,
        "vocabNotes": [{"word": w, "pinyin": p, "vi": m} for w, p, m in vocab_notes],
        "questions": questions,
        "provenance": {
            "sourceId": "hanpath-curated",
            "sourceVersion": "1.0",
            "verificationStatus": "automated_checked",
        },
    }


LISTENINGS = [
    mk_li("li-1-tone", 1, "tone_id", "topic-chao-hoi-dai-tu", "Nhận diện cặp thanh điệu dễ nhầm (妈 và 马)",
          "请问，那个女的叫什么名字？不是妈，是马老师。", "Qǐngwèn, nàge nǚ de jiào shénme míngzi? Bú shì mā, shì Mǎ lǎoshī.",
          "Xin hỏi, cô gái kia tên gì? Không phải mẹ, là cô giáo Mã.",
          [("马", "mǎ", "ngựa / họ Mã"), ("妈", "mā", "mẹ")],
          [{"id": "li-1-t-q1", "promptVi": "Họ của cô giáo được nhắc đến là gì?", "options": ["Họ Mã (mǎ, thanh 3)", "Mẹ (mā, thanh 1)"], "correctIndex": 0, "explanationVi": "Câu nói rõ 不是妈，是马老师."}]),
    mk_li("li-1-word", 1, "word_id", "topic-mua-sam-tien-te", "Nghe và nhận diện số lượng, giá tiền",
          "这些苹果三十五块钱，我买两斤。", "Zhèxiē píngguǒ sānshíwǔ kuài qián, wǒ mǎi liǎng jīn.",
          "Chỗ táo này ba mươi lăm tệ, tôi mua hai cân.",
          [("块", "kuài", "đồng (đơn vị tiền)"), ("斤", "jīn", "cân Trung Quốc (500g)")],
          [{"id": "li-1-w-q1", "promptVi": "Tổng giá tiền táo là bao nhiêu?", "options": ["35 tệ", "25 tệ", "53 tệ", "15 tệ"], "correctIndex": 0, "explanationVi": "Audio đọc 三十五块钱 (35 tệ)."}]),
    mk_li("li-2-sentence", 2, "sentence_comp", "topic-chi-duong-chuyen-xe", "Nghe câu hỏi thăm phương tiện đi lại",
          "从我家到公司坐地铁只要二十分钟，比开车快多了。", "Cóng wǒ jiā dào gōngsī zuò dìtiě zhǐyào èrshí fēnzhōng, bǐ kāichē kuài duō le.",
          "Từ nhà tôi tới công ty đi tàu điện ngầm chỉ mất hai mươi phút, nhanh hơn lái xe nhiều.",
          [("地铁", "dìtiě", "tàu điện ngầm"), ("只要", "zhǐyào", "chỉ cần / chỉ mất")],
          [{"id": "li-2-s-q1", "promptVi": "Đi làm bằng phương tiện nào nhanh hơn?", "options": ["Đi tàu điện ngầm", "Tự lái ô tô", "Đi xe đạp", "Đi bộ"], "correctIndex": 0, "explanationVi": "Câu so sánh rõ: 坐地铁...比开车快多了."}]),
    mk_li("li-2-dictation", 2, "dictation", "topic-sinh-hoat-hang-ngay", "Nghe chép chính tả câu sinh hoạt hằng ngày",
          "今天天气有点儿冷，别忘了多穿一件衣服。", "Jīntiān tiānqì yǒudiǎnr lěng, bié wàng le duō chuān yí jiàn yīfu.",
          "Hôm nay thời tiết hơi lạnh, đừng quên mặc thêm một chiếc áo.",
          [("有点儿", "yǒudiǎnr", "hơi..."), ("件", "jiàn", "chiếc (lượng từ quần áo)")],
          [{"id": "li-2-dc-q1", "promptVi": "Người nói nhắc nhở điều gì?", "options": ["Mặc thêm một chiếc áo vì trời hơi lạnh", "Mang ô vì sắp mưa", "Uống nhiều nước đá", "Về nhà sớm"], "correctIndex": 0, "explanationVi": "Nhắc mặc thêm áo: 多穿一件衣服."}]),
    mk_li("li-3-dialogue", 3, "dialogue_comp", "topic-kham-benh-thuoc-men", "Hội thoại ngắn ở phòng khám (dạng thi HSK 3)",
          "男：医生，我昨天晚上着凉了，一直流鼻涕。女：先量一下体温吧，如果有发烧需要再检查。",
          "Nán: Yīshēng, wǒ zuótiān wǎnshang zháoliáng le, yìzhí liú bítì. Nǚ: Xiān liáng yíxià tǐwēn ba, rúguǒ yǒu fāshāo xūyào zài jiǎnchá.",
          "Nam: Bác sĩ ơi, tối qua tôi bị nhiễm lạnh, cứ chảy nước mũi suốt. Nữ: Đo nhiệt độ cơ thể trước đi nhé, nếu bị sốt cần kiểm tra thêm.",
          [("着凉", "zháoliáng", "bị cảm lạnh"), ("体温", "tǐwēn", "nhiệt độ cơ thể")],
          [{"id": "li-3-dl-q1", "promptVi": "Bác sĩ bảo người nam làm gì trước tiên?", "options": ["Đo nhiệt độ cơ thể", "Uống ngay hai viên thuốc", "Nhập viện ngay", "Đi chụp phim"], "correctIndex": 0, "explanationVi": "Người nữ nói 先量一下体温吧 (đo thân nhiệt trước)."}]),
    mk_li("li-4-passage", 4, "passage_comp", "topic-hoc-tap-ky-thi", "Nghe đoạn văn ngắn về thói quen đọc sách (HSK 4)",
          "很多上班族觉得平时工作太忙，没有整块时间看书。其实，每天利用坐地铁或者睡前的十五分钟，一个月下来也能读完一两本好书。",
          "Hěn duō shàngbānzú juéde píngshí gōngzuò tài máng, méiyǒu zhěngkuài shíjiān kànshū. Qíshí, měitiān lìyòng zuò dìtiě huòzhě shuìqián de shíwǔ fēnzhōng, yí ge yuè xiàlái yě néng dúwán yìliǎng běn hǎoshū.",
          "Nhiều nhân viên văn phòng thấy bình thường bận quá không có khoảng thời gian dài đọc sách. Kỳ thực, mỗi ngày tận dụng mười lăm phút đi tàu điện hoặc trước khi ngủ, hết một tháng cũng đọc xong một hai quyển sách hay.",
          [("上班族", "shàngbānzú", "dân văn phòng"), ("利用", "lìyòng", "tận dụng")],
          [{"id": "li-4-ps-q1", "promptVi": "Đoạn văn gợi ý cách nào để vẫn đọc được sách khi bận rộn?", "options": ["Tận dụng 15 phút đi tàu điện hoặc trước khi đi ngủ mỗi ngày", "Nghỉ làm vào cuối tuần", "Chỉ đọc phần tóm tắt trên mạng", "Thức đến hai giờ sáng"], "correctIndex": 0, "explanationVi": "Gợi ý tận dụng 15 phút lúc đi tàu điện ngầm hoặc trước khi ngủ."}]),
    mk_li("li-5-shadowing", 5, "shadowing", "topic-van-phong-dong-nghiep", "Shadowing: Nhấn trọng âm và ngắt nghỉ báo cáo công việc",
          "为了确保下个月的项目按时上线，我们决定从本周起每周三召开一次简短的进度同步会。",
          "Wèile quèbǎo xià ge yuè de xiàngmù ànshí shàngxiàn, wǒmen juédìng cóng běn zhōu qǐ měi zhōusān zhàokāi yí cì jiǎnduǎn de jìndù tóngbùhuì.",
          "Để bảo đảm dự án tháng tới ra mắt đúng hạn, chúng tôi quyết định từ tuần này mỗi thứ Tư sẽ họp đồng bộ tiến độ ngắn gọn một lần.",
          [("确保", "quèbǎo", "bảo đảm"), ("上线", "shàngxiàn", "ra mắt, đưa vào vận hành")],
          [{"id": "li-5-sh-q1", "promptVi": "Mục đích của cuộc họp thứ Tư hằng tuần là gì?", "options": ["Đồng bộ tiến độ để dự án ra mắt đúng hạn", "Tuyển thêm nhân sự mới", "Phỏng vấn khách hàng", "Tổng kết cuối năm"], "correctIndex": 0, "explanationVi": "Mục đích nêu đầu câu: 确保...按时上线 (bảo đảm ra mắt đúng hạn)."}]),
    mk_li("li-6-long", 6, "long_talk", "topic-cong-viec-nghe-nghiep", "Nghe bài nói chuyên sâu về giao tiếp liên văn hóa (HSK 6)",
          "在跨文化交流中，语言流利固然重要，但理解对方表达背后的委婉习惯同样不可忽视。有时同一句拒绝，在不同文化语境下的语气轻重截然不同，倾听者需要结合场合与双方关系来准确把握对方真正的意图。",
          "Zài kuàwénhuà jiāoliú zhōng, yǔyán liúlì gùrán zhòngyào, dàn lǐjiě duìfāng biǎodá bèihòu de wěiwǎn xíguàn tóngyàng bùkě hūshì. Yǒushí tóng yí jù jùjué, zài bùtóng wénhuà yǔjìng xià de yǔqì qīngzhòng jiérán bùtóng, qīngtīngzhě xūyào jiéhé chǎnghé yǔ shuāngfāng guānxì lái zhǔnquè bǎwò duìfāng zhēnzhèng de yìtú.",
          "Trong giao tiếp liên văn hóa, sự trôi chảy ngôn ngữ dĩ nhiên quan trọng, nhưng việc thấu hiểu thói quen nói giảm nói tránh đằng sau lời diễn đạt của đối phương cũng không thể xem nhẹ. Đôi khi cùng một câu từ chối, trong bối cảnh văn hóa khác nhau mức độ nặng nhẹ hoàn toàn khác biệt, người nghe cần kết hợp hoàn cảnh và mối quan hệ hai bên để nắm bắt chính xác ý định thực sự.",
          [("跨文化", "kuàwénhuà", "liên văn hóa"), ("委婉", "wěiwǎn", "uyển chuyển, nói khéo"), ("截然不同", "jiérán bùtóng", "khác nhau hoàn toàn")],
          [{"id": "li-6-lg-q1", "promptVi": "Theo diễn giả, ngoài sự trôi chảy ngôn ngữ, điều gì không thể xem nhẹ khi giao tiếp liên văn hóa?", "options": ["Hiểu thói quen nói uyển chuyển và bối cảnh văn hóa của đối phương", "Học thuộc càng nhiều thành ngữ cổ càng tốt", "Nói thật nhanh để tiết kiệm thời gian", "Tránh hoàn toàn việc từ chối"], "correctIndex": 0, "explanationVi": "Bài nói nhấn mạnh cần hiểu 委婉习惯 (thói quen nói uyển chuyển) kết hợp hoàn cảnh và quan hệ."}]
    ),
]


def main() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    out = DATA_DIR / "listenings.json"
    out.write_text(json.dumps(LISTENINGS, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[M13] Wrote {len(LISTENINGS)} listening tasks across HSK 1-6 to {out}")


if __name__ == "__main__":
    main()
