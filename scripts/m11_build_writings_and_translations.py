#!/usr/bin/env python3
"""
M11: Build initial graded Writing tasks (public/data/writings.json)
and Vietnamese-to-Chinese Translation exercises (public/data/translations.json)
across HSK 1-6. (Expanded to 500+ writings and 3,000+ translations in M21).
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "public" / "data"

WRITING_TASKS = [
    {
        "id": "wr-1-char-word",
        "hskLevel": 1,
        "taskType": "make_sentence",
        "topicId": "topic-chao-hoi-dai-tu",
        "titleVi": "Đặt câu giới thiệu bản thân ngắn",
        "instructionVi": "Viết 2 đến 3 câu tiếng Trung giới thiệu tên, quốc tịch và nơi sống của em.",
        "targetWords": ["叫", "是", "住"],
        "targetGrammar": ["gram-1-word-order"],
        "outlineHintsVi": ["Câu 1: Tôi tên là...", "Câu 2: Tôi là người Việt Nam.", "Câu 3: Tôi sống ở Hà Nội / TP.HCM."],
        "minChars": 10,
        "maxChars": 80,
        "referenceAnswerZh": "你好，我叫陈明。我是越南人，现在住在河内。",
        "referencePinyin": "Nǐ hǎo, wǒ jiào Chén Míng. Wǒ shì Yuènánrén, xiànzài zhù zài Hénèi.",
        "referenceNotesVi": "Dùng đúng trật tự Chủ ngữ + Động từ + Tân ngữ và kết thúc bằng dấu chấm tròn (。).",
        "acceptedPatterns": ["我叫", "越南人"],
        "provenance": {"sourceId": "hanpath-curated", "sourceVersion": "1.0", "verificationStatus": "automated_checked"}
    },
    {
        "id": "wr-2-fix-sentence",
        "hskLevel": 2,
        "taskType": "fix_sentence",
        "topicId": "topic-nha-cua-do-dac",
        "titleVi": "Sửa câu sai do dịch xuôi tiếng Việt",
        "instructionVi": "Câu sau bị sai trật tự và thiếu lượng từ: '我昨天买二书在书店。' Hãy viết lại thành câu đúng.",
        "sourcePrompt": "我昨天买二书在书店。",
        "targetWords": ["买", "两", "本", "书店"],
        "targetGrammar": ["gram-1-word-order", "gram-2-aspects-le-zhe-guo"],
        "outlineHintsVi": ["Đưa 在书店 lên trước động từ 买.", "Đổi 二 thành 两 và thêm lượng từ 本 trước 书."],
        "minChars": 8,
        "maxChars": 50,
        "referenceAnswerZh": "我昨天在书店买了两本书。",
        "referencePinyin": "Wǒ zuótiān zài shūdiàn mǎi le liǎng běn shū.",
        "referenceNotesVi": "Địa điểm (在书店) đứng trước động từ; số lượng 2 quyển sách phải là 两本书.",
        "acceptedPatterns": ["在书店买了两本书"],
        "provenance": {"sourceId": "hanpath-curated", "sourceVersion": "1.0", "verificationStatus": "automated_checked"}
    },
    {
        "id": "wr-2-expand",
        "hskLevel": 2,
        "taskType": "expand_sentence",
        "topicId": "topic-am-thuc-khau-vi",
        "titleVi": "Mở rộng câu đơn thành câu miêu tả đầy đủ",
        "instructionVi": "Từ câu gốc '我喝茶。', hãy mở rộng bằng cách thêm thời gian, địa điểm, người đi cùng và nhận xét hương vị.",
        "sourcePrompt": "我喝茶。",
        "targetWords": ["今天", "和", "茶", "好喝"],
        "targetGrammar": ["gram-2-particles-de"],
        "outlineHintsVi": ["Thêm thời gian (hôm nay / chiều nay) và địa điểm (ở quán trà / ở nhà).", "Thêm câu nhận xét đồ uống rất ngon hoặc hơi nóng."],
        "minChars": 15,
        "maxChars": 100,
        "referenceAnswerZh": "今天下午我和朋友在茶馆喝茶，那里的绿茶很好喝。",
        "referencePinyin": "Jīntiān xiàwǔ wǒ hé péngyou zài cháguǎn hē chá, nàlǐ de lǜchá hěn hǎohē.",
        "referenceNotesVi": "Đặt thời gian và người đi cùng + địa điểm gọn gàng trước động từ chính 喝.",
        "acceptedPatterns": ["喝茶"],
        "provenance": {"sourceId": "hanpath-curated", "sourceVersion": "1.0", "verificationStatus": "automated_checked"}
    },
    {
        "id": "wr-3-combine",
        "hskLevel": 3,
        "taskType": "combine_sentences",
        "topicId": "topic-hoc-tap-ky-thi",
        "titleVi": "Kết hợp nhiều câu thành đoạn mạch lạc với 把",
        "instructionVi": "Viết đoạn ngắn 35 đến 70 chữ kể việc em dọn dẹp bàn học và hoàn thành bài tập tối nay (bắt buộc dùng 把).",
        "targetWords": ["把", "作业", "完", "然后"],
        "targetGrammar": ["gram-3-ba-sentence"],
        "outlineHintsVi": ["Mở đầu: Tối nay về nhà...", "Dùng 把 + đồ vật + động từ + kết quả (đặt sách lên giá, làm xong bài tập)."],
        "minChars": 30,
        "maxChars": 120,
        "referenceAnswerZh": "今天晚上回到家以后，我先把房间打扫干净，然后认真地把汉语作业做完了。做完作业后，我早早地就休息了。",
        "referencePinyin": "Jīntiān wǎnshang huídào jiā yǐhòu, wǒ xiān bǎ fángjiān dǎsǎo gānjìng, ránhòu rènzhēn de bǎ Hànyǔ zuòyè zuòwán le.",
        "referenceNotesVi": "Giữ nguyên bổ ngữ kết quả (干净, 完) sau động từ khi dùng câu chữ 把.",
        "acceptedPatterns": ["把", "完"],
        "provenance": {"sourceId": "hanpath-curated", "sourceVersion": "1.0", "verificationStatus": "automated_checked"}
    },
    {
        "id": "wr-4-paragraph",
        "hskLevel": 4,
        "taskType": "paragraph",
        "topicId": "topic-van-phong-dong-nghiep",
        "titleVi": "Viết đoạn văn giải thích thói quen học tập hiệu quả",
        "instructionVi": "Dùng tối thiểu 60 chữ viết một đoạn văn ngắn chia sẻ kinh nghiệm học ngoại ngữ của bản thân, có dùng ít nhất một cặp liên từ (ví dụ: 只要...就... hoặc 虽然...但是...).",
        "targetWords": ["坚持", "复习", "只要", "进步"],
        "targetGrammar": ["gram-4-complex-conjunctions"],
        "outlineHintsVi": ["Nêu khó khăn ban đầu khi học tiếng Trung.", "Nêu phương pháp kiên trì mỗi ngày (nghe, đọc, ôn tập).", "Kết luận về kết quả đạt được."],
        "minChars": 60,
        "maxChars": 200,
        "timeLimitMinutes": 15,
        "referenceAnswerZh": "刚开始学汉语的时候，我觉得汉字很难记。后来老师告诉我，学习语言最重要的是每天坚持复习。虽然有时候工作很忙，但是我还是尽量抽出半个小时看课文和练习写字。我相信只要方法合适并且不断努力，汉语水平就一定会慢慢提高，学习也会带来越来越明显的进步。",
        "referencePinyin": "Gāng kāishǐ xué Hànyǔ de shíhou, wǒ juéde Hànzì hěn nán jì...",
        "referenceNotesVi": "Kết hợp mượt mà 刚开始...的时候, 虽然...但是... và 只要...就....",
        "acceptedPatterns": ["坚持", "只要"],
        "provenance": {"sourceId": "hanpath-curated", "sourceVersion": "1.0", "verificationStatus": "automated_checked"}
    },
    {
        "id": "wr-5-opinion",
        "hskLevel": 5,
        "taskType": "opinion_essay",
        "topicId": "topic-cong-viec-nghe-nghiep",
        "titleVi": "Viết đoạn văn trình bày quan điểm (HSK 5)",
        "instructionVi": "Viết một đoạn văn tối thiểu 90 chữ bàn về chủ đề: 'Nên đọc sách giấy hay đọc trên thiết bị điện tử?' (Sử dụng văn phong chuẩn xác, mạch lạc).",
        "targetWords": ["阅读", "方便", "然而", "适合"],
        "targetGrammar": ["gram-5-written-structures"],
        "outlineHintsVi": ["Mở bài: Nêu thực tế hai hình thức đọc ngày nay.", "Thân bài: So sánh ưu điểm của sách điện tử (tiện mang theo) và sách giấy (tập trung sâu).", "Kết bài: Đưa quan điểm chọn cách phù hợp mục đích."],
        "minChars": 90,
        "maxChars": 300,
        "timeLimitMinutes": 20,
        "referenceAnswerZh": "如今，电子书的普及让随时随地阅读变得极为方便，只要带上一部手机就能查找大量资料。然而，长时间盯着屏幕容易使眼睛疲劳，也更容易被消息打断注意力。相比之下，纸质书虽然较重，却能帮助读者安静思考并做笔记。我认为与其争论哪种方式更好，不如根据阅读目的灵活选择最适合自己的形式。",
        "referencePinyin": "Rújīn, diànzǐshū de pǔjí ràng suíshí suídì yuèdú biànde jíwéi fāngbiàn...",
        "referenceNotesVi": "Sử dụng tốt từ nối văn viết 然而, 相比之下 và cấu trúc 与其...不如....",
        "acceptedPatterns": ["阅读", "适合"],
        "provenance": {"sourceId": "hanpath-curated", "sourceVersion": "1.0", "verificationStatus": "automated_checked"}
    },
    {
        "id": "wr-6-summary",
        "hskLevel": 6,
        "taskType": "summary",
        "topicId": "topic-suc-khoe-co-the",
        "titleVi": "Luyện tóm tắt văn bản ngắn (dạng HSK 6)",
        "instructionVi": "Đọc ý chính sau và viết lại thành đoạn tóm tắt mạch lạc khoảng 100 chữ bằng văn phong trung tính, không lặp nguyên văn dài dòng: Một nhóm nghiên cứu phát hiện người đi bộ 30 phút mỗi ngày cải thiện giấc ngủ và giảm căng thẳng rõ rệt hơn người chỉ tập dồn vào cuối tuần, từ đó kết luận nhịp vận động đều đặn quan trọng hơn cường độ nhất thời.",
        "targetWords": ["研究", "规律", "从而", "可见"],
        "targetGrammar": ["gram-6-formal-register"],
        "outlineHintsVi": ["Nêu phát hiện nghiên cứu (đi bộ hằng ngày so với tập dồn cuối tuần).", "Nêu kết quả về giấc ngủ và giảm căng thẳng.", "Chốt nhận định tổng quát bằng 从而 / 可见."],
        "minChars": 90,
        "maxChars": 260,
        "timeLimitMinutes": 25,
        "referenceAnswerZh": "一项研究表明，每天坚持步行三十分钟的人，在改善睡眠质量和缓解心理压力方面，效果明显优于只在周末集中高强度运动的人。规律而适度的日常活动能够持续调节身体状态，从而带来更稳定的健康收益。由此可见，保持长期规律的运动习惯，往往比短时间的突击锻炼更为重要。",
        "referencePinyin": "Yí xiàng yánjiū biǎomíng, měitiān jiānchí bùxíng sānshí fēnzhōng de rén...",
        "referenceNotesVi": "Giữ cấu trúc tóm tắt khách quan: Nghiên cứu chỉ ra -> So sánh cơ chế -> Kết luận.",
        "acceptedPatterns": ["研究", "从而"],
        "provenance": {"sourceId": "hanpath-curated", "sourceVersion": "1.0", "verificationStatus": "automated_checked"}
    }
]

TRANSLATIONS = [
    {"id": "tr-1-01", "hskLevel": 1, "topicId": "topic-chao-hoi-dai-tu", "vi": "Tôi là sinh viên, tôi học tiếng Trung.", "zh": "我是学生，我学习汉语。", "pinyin": "Wǒ shì xuésheng, wǒ xuéxí Hànyǔ.", "acceptedVariants": ["我是学生我学习汉语", "我是学生，我学汉语。"], "keyGrammarId": "gram-1-word-order", "hintWords": ["学生", "学习", "汉语"], "explanationVi": "Cấu trúc Chủ ngữ + 是 / 学习 + Tân ngữ.", "provenance": {"sourceId": "hanpath-curated", "sourceVersion": "1.0", "verificationStatus": "automated_checked"}},
    {"id": "tr-1-02", "hskLevel": 1, "topicId": "topic-gia-dinh-so-dem", "vi": "Nhà tôi có bốn người: bố, mẹ, chị gái và tôi.", "zh": "我家有四口人：爸爸、妈妈、姐姐和我。", "pinyin": "Wǒ jiā yǒu sì kǒu rén: bàba, māma, jiějie hé wǒ.", "acceptedVariants": ["我家有四个人，爸爸妈妈姐姐和我"], "keyGrammarId": "gram-1-word-order", "hintWords": ["口人", "姐姐", "和"], "explanationVi": "Đếm người trong gia đình dùng lượng từ 口 (hoặc 个).", "provenance": {"sourceId": "hanpath-curated", "sourceVersion": "1.0", "verificationStatus": "automated_checked"}},
    {"id": "tr-1-03", "hskLevel": 1, "topicId": "topic-an-uong-do-uong", "vi": "Tôi không uống cà phê, tôi muốn uống một ly trà nóng.", "zh": "我不喝咖啡，我想喝一杯热茶。", "pinyin": "Wǒ bù hē kāfēi, wǒ xiǎng hē yì bēi rè chá.", "acceptedVariants": ["我不喝咖啡，我要喝一杯热茶。"], "keyGrammarId": "gram-1-negation-bu-mei", "hintWords": ["咖啡", "杯", "热茶"], "explanationVi": "Phủ định thói quen dùng 不; lượng từ đồ uống đựng trong ly là 杯.", "provenance": {"sourceId": "hanpath-curated", "sourceVersion": "1.0", "verificationStatus": "automated_checked"}},
    {"id": "tr-2-01", "hskLevel": 2, "topicId": "topic-thoi-tiet-mua-gio", "vi": "Hôm nay lạnh hơn hôm qua nhiều.", "zh": "今天比昨天冷得多。", "pinyin": "Jīntiān bǐ zuótiān lěng de duō.", "acceptedVariants": ["今天比昨天冷多了。", "今天的天气比昨天冷得多。"], "keyGrammarId": "gram-2-compare-bi", "hintWords": ["比", "冷", "得多"], "explanationVi": "So sánh hơn dùng A + 比 + B + Tính từ + 得多 (không đặt 很 trước 冷).", "provenance": {"sourceId": "hanpath-curated", "sourceVersion": "1.0", "verificationStatus": "automated_checked"}},
    {"id": "tr-2-02", "hskLevel": 2, "topicId": "topic-hoc-tap-ky-thi", "vi": "Anh ấy viết chữ Hán rất đẹp.", "zh": "他写汉字写得很好看。", "pinyin": "Tā xiě Hànzì xiě de hěn hǎokàn.", "acceptedVariants": ["他汉字写得很好看。", "他写汉字写得很漂亮。"], "keyGrammarId": "gram-2-particles-de", "hintWords": ["写", "汉字", "得"], "explanationVi": "Động từ có tân ngữ (写汉字) cần lặp lại động từ trước 得 để nhận xét.", "provenance": {"sourceId": "hanpath-curated", "sourceVersion": "1.0", "verificationStatus": "automated_checked"}},
    {"id": "tr-2-03", "hskLevel": 2, "topicId": "topic-trai-nghiem-qua-khu", "vi": "Tôi chưa từng ăn vịt quay Bắc Kinh.", "zh": "我没吃过北京烤鸭。", "pinyin": "Wǒ méi chī guo Běijīng kǎoyā.", "acceptedVariants": ["我没有吃过北京烤鸭。"], "keyGrammarId": "gram-2-aspects-le-zhe-guo", "hintWords": ["没", "过", "北京烤鸭"], "explanationVi": "Phủ định trải nghiệm trong quá khứ dùng 没(有) + Động từ + 过.", "provenance": {"sourceId": "hanpath-curated", "sourceVersion": "1.0", "verificationStatus": "automated_checked"}},
    {"id": "tr-3-01", "hskLevel": 3, "topicId": "topic-nha-cua-do-dac", "vi": "Xin hãy đặt hộ chiếu lên trên bàn.", "zh": "请把护照放在桌子上。", "pinyin": "Qǐng bǎ hùzhào fàng zài zhuōzi shàng.", "acceptedVariants": ["请把护照放桌子上。"], "keyGrammarId": "gram-3-ba-sentence", "hintWords": ["把", "护照", "放在"], "explanationVi": "Dùng câu chữ 把 với bổ ngữ kết quả chỉ vị trí 放在...", "provenance": {"sourceId": "hanpath-curated", "sourceVersion": "1.0", "verificationStatus": "automated_checked"}},
    {"id": "tr-3-02", "hskLevel": 3, "topicId": "topic-du-lich-dat-phong", "vi": "Tôi đi máy bay tới Thượng Hải vào hôm qua đấy.", "zh": "我是昨天坐飞机来上海的。", "pinyin": "Wǒ shì zuótiān zuò fēijī lái Shànghǎi de.", "acceptedVariants": ["我是昨天坐飞机去上海的。"], "keyGrammarId": "gram-3-shi-de", "hintWords": ["是", "坐飞机", "的"], "explanationVi": "Cấu trúc 是……的 nhấn mạnh thời gian và phương tiện đã xảy ra.", "provenance": {"sourceId": "hanpath-curated", "sourceVersion": "1.0", "verificationStatus": "automated_checked"}},
    {"id": "tr-4-01", "hskLevel": 4, "topicId": "topic-hoc-tap-ky-thi", "vi": "Chỉ cần kiên trì luyện tập, trình độ của bạn nhất định sẽ nâng cao.", "zh": "只要坚持练习，你的水平就一定会提高。", "pinyin": "Zhǐyào jiānchí liànxí, nǐ de shuǐpíng jiù yídìng huì tígāo.", "acceptedVariants": ["只要你坚持练习，你的水平就会提高。"], "keyGrammarId": "gram-4-complex-conjunctions", "hintWords": ["只要", "坚持", "提高"], "explanationVi": "Cặp điều kiện đủ 只要...就...", "provenance": {"sourceId": "hanpath-curated", "sourceVersion": "1.0", "verificationStatus": "automated_checked"}},
    {"id": "tr-5-01", "hskLevel": 5, "topicId": "topic-cong-viec-nghe-nghiep", "vi": "Thay vì than phiền hoàn cảnh, chi bằng bắt đầu thay đổi từ việc nhỏ.", "zh": "与其抱怨环境，不如从小事开始改变。", "pinyin": "Yǔqí bàoyuàn huánjìng, bùrú cóng xiǎoshì kāishǐ gǎibiàn.", "acceptedVariants": ["与其抱怨环境，不如先从小事做起。"], "keyGrammarId": "gram-5-written-structures", "hintWords": ["与其", "不如", "环境"], "explanationVi": "Dùng mẫu câu so sánh lựa chọn văn viết 与其...不如...", "provenance": {"sourceId": "hanpath-curated", "sourceVersion": "1.0", "verificationStatus": "automated_checked"}},
    {"id": "tr-6-01", "hskLevel": 6, "topicId": "topic-cong-viec-nghe-nghiep", "vi": "Xin hãy sao lưu tài liệu trước để tránh bị mất dữ liệu quan trọng.", "zh": "请提前备份资料，以免丢失重要数据。", "pinyin": "Qǐng tíqián bèifèn zīliào, yǐmiǎn diūshī zhòngyào shùjù.", "acceptedVariants": ["请提前备份文件，以免丢失重要信息。"], "keyGrammarId": "gram-6-formal-register", "hintWords": ["提前", "以免", "丢失"], "explanationVi": "Từ nối mục đích phòng tránh trong văn viết trang trọng: 以免.", "provenance": {"sourceId": "hanpath-curated", "sourceVersion": "1.0", "verificationStatus": "automated_checked"}},
]


def main() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    (DATA_DIR / "writings.json").write_text(
        json.dumps(WRITING_TASKS, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    (DATA_DIR / "translations.json").write_text(
        json.dumps(TRANSLATIONS, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"[M11] Wrote {len(WRITING_TASKS)} writing tasks and {len(TRANSLATIONS)} translation items.")


if __name__ == "__main__":
    main()
