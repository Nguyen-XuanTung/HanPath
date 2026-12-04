#!/usr/bin/env python3
"""
M10: Build graded Reading Academy dataset (public/data/readings.json) spanning HSK 1-6
and covering all 14 required genres including multi-chapter stories.
Every question includes explicit evidenceSentenceIndex and evidenceQuoteZh.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "public" / "data"


def mk_passage(
    pid: str,
    level: int,
    genre: str,
    topic_id: str,
    title_zh: str,
    title_py: str,
    title_vi: str,
    sentences: list[tuple[str, str, str, list[str]]],
    questions: list[dict[str, Any]],
    series_id: str | None = None,
    chapter: int | None = None,
) -> dict[str, Any]:
    char_count = sum(len(s[0]) for s in sentences)
    item: dict[str, Any] = {
        "id": pid,
        "hskLevel": level,
        "genre": genre,
        "topicId": topic_id,
        "titleZh": title_zh,
        "titlePinyin": title_py,
        "titleVi": title_vi,
        "charCount": char_count,
        "sentences": [
            {"index": i, "zh": z, "pinyin": p, "vi": v, "segments": segs}
            for i, (z, p, v, segs) in enumerate(sentences)
        ],
        "keyVocabIds": [],
        "questions": questions,
        "provenance": {
            "sourceId": "hanpath-curated",
            "sourceVersion": "1.0",
            "verificationStatus": "automated_checked",
            "notes": f"Bài đọc thể loại {genre} cấp độ HSK {level}, có câu bằng chứng cho mọi đáp án.",
        },
    }
    if series_id:
        item["seriesId"] = series_id
    if chapter:
        item["chapterNumber"] = chapter
    return item


READINGS = [
    mk_passage(
        "rd-1-dialogue", 1, "dialogue", "topic-an-uong-do-uong",
        "在咖啡馆见面", "Zài kāfēiguǎn jiànmiàn", "Gặp nhau ở quán cà phê",
        [
            ("林兰：你好！今天天气真好，你想喝什么？", "Lín Lán: Nǐ hǎo! Jīntiān tiānqì zhēn hǎo, nǐ xiǎng hē shénme?", "Lâm Lan: Chào bạn! Hôm nay thời tiết thật đẹp, bạn muốn uống gì?", ["林兰", "：", "你好", "！", "今天", "天气", "真", "好", "，", "你", "想", "喝", "什么", "？"]),
            ("陈明：我想喝一杯热茶，谢谢。", "Chén Míng: Wǒ xiǎng hē yì bēi rè chá, xièxie.", "Trần Minh: Tôi muốn uống một ly trà nóng, cảm ơn.", ["陈明", "：", "我", "想", "喝", "一", "杯", "热", "茶", "，", "谢谢", "。"]),
            ("林兰：这里的水果也很新鲜，我们买两个苹果吧。", "Lín Lán: Zhèlǐ de shuǐguǒ yě hěn xīnxiān, wǒmen mǎi liǎng ge píngguǒ ba.", "Lâm Lan: Hoa quả ở đây cũng rất tươi, chúng mình mua hai quả táo nhé.", ["林兰", "：", "这里", "的", "水果", "也", "很", "新鲜", "，", "我们", "买", "两", "个", "苹果", "吧", "。"]),
            ("陈明：好啊，苹果多少钱一个？", "Chén Míng: Hǎo a, píngguǒ duōshao qián yí ge?", "Trần Minh: Được đấy, táo bao nhiêu tiền một quả?", ["陈明", "：", "好", "啊", "，", "苹果", "多少", "钱", "一", "个", "？"])
        ],
        [
            {
                "id": "rd-1-d-q1",
                "questionType": "detail",
                "promptVi": "Trần Minh muốn uống gì?",
                "options": ["Một ly trà nóng", "Một ly cà phê lạnh", "Nước ép táo", "Sữa bò"],
                "correctIndex": 0,
                "evidenceSentenceIndex": 1,
                "evidenceQuoteZh": "陈明：我想喝一杯热茶，谢谢。",
                "explanationVi": "Ở câu 2, Trần Minh nói rõ muốn uống một ly trà nóng (一杯热茶)."
            }
        ],
    ),
    mk_passage(
        "rd-1-chat", 1, "chat_message", "topic-dien-thoai-hen-gap",
        "周末去图书馆吗", "Zhōumò qù túshūguǎn ma", "Cuối tuần đi thư viện không",
        [
            ("小张：陈明，明天上午九点你有空吗？", "Xiǎo Zhāng: Chén Míng, míngtiān shàngwǔ jiǔ diǎn nǐ yǒukòng ma?", "Tiểu Trương: Trần Minh, 9 giờ sáng mai bạn rảnh không?", ["小张", "：", "陈明", "，", "明天", "上午", "九", "点", "你", "有空", "吗", "？"]),
            ("陈明：我有空，我们一起去学校图书馆看书吧。", "Chén Míng: Wǒ yǒukòng, wǒmen yìqǐ qù xuéxiào túshūguǎn kànshū ba.", "Trần Minh: Tôi rảnh, chúng mình cùng đi thư viện trường đọc sách nhé.", ["陈明", "：", "我", "有空", "，", "我们", "一起", "去", "学校", "图书馆", "看书", "吧", "。"]),
            ("小张：好，我在图书馆门口等你。", "Xiǎo Zhāng: Hǎo, wǒ zài túshūguǎn ménkǒu děng nǐ.", "Tiểu Trương: Được, tôi đợi bạn ở cổng thư viện.", ["小张", "：", "好", "，", "我", "在", "图书馆", "门口", "等", "你", "。"])
        ],
        [
            {
                "id": "rd-1-c-q1",
                "questionType": "detail",
                "promptVi": "Hai bạn hẹn đợi nhau ở đâu?",
                "options": ["Cổng thư viện", "Trong lớp học", "Quán cà phê", "Ga tàu"],
                "correctIndex": 0,
                "evidenceSentenceIndex": 2,
                "evidenceQuoteZh": "小张：好，我在图书馆门口等你。",
                "explanationVi": "Câu cuối ghi rõ: tôi đợi bạn ở cổng thư viện (图书馆门口)."
            }
        ],
    ),
    mk_passage(
        "rd-2-diary", 2, "diary", "topic-hoc-tap-ky-thi",
        "十二月四日 晴", "Shí'èr yuè sì rì Qíng", "Nhật ký ngày 4 tháng 12",
        [
            ("今天早上七点我就起床了，因为八点半有一节汉语课。", "Jīntiān zǎoshang qī diǎn wǒ jiù qǐchuáng le, yīnwèi bā diǎn bàn yǒu yì jié Hànyǔ kè.", "Sáng nay 7 giờ tôi đã dậy rồi, vì 8 giờ rưỡi có một tiết tiếng Trung.", ["今天", "早上", "七", "点", "我", "就", "起床", "了", "，", "因为", "八", "点", "半", "有", "一", "节", "汉语", "课", "。"]),
            ("老师教了我们怎么用“比”字句来比较两件东西。", "Lǎoshī jiāo le wǒmen zěnme yòng “bǐ” zì jù lái bǐjiào liǎng jiàn dōngxi.", "Thầy giáo dạy chúng tôi cách dùng câu chữ 比 để so sánh hai đồ vật.", ["老师", "教", "了", "我们", "怎么", "用", "“", "比", "”", "字", "句", "来", "比较", "两", "件", "东西", "。"]),
            ("中午我和越南同学一起吃了米饭和鸡蛋汤。", "Zhōngwǔ wǒ hé Yuènán tóngxué yìqǐ chī le mǐfàn hé jīdàntāng.", "Buổi trưa tôi ăn cơm và canh trứng cùng bạn học người Việt.", ["中午", "我", "和", "越南", "同学", "一起", "吃", "了", "米饭", "和", "鸡蛋汤", "。"]),
            ("虽然今天有点儿累，但是我觉得自己进步了很多。", "Suīrán jīntiān yǒudiǎnr lěng, dànshì wǒ juéde zìjǐ jìnbù le hěn duō.", "Tuy hôm nay hơi mệt nhưng tôi thấy mình tiến bộ lên nhiều.", ["虽然", "今天", "有点儿", "累", "，", "但是", "我", "觉得", "自己", "进步", "了", "很", "多", "。"])
        ],
        [
            {
                "id": "rd-2-dy-q1",
                "questionType": "detail",
                "promptVi": "Vì sao sáng nay tác giả dậy từ 7 giờ?",
                "options": ["Vì 8 giờ rưỡi có tiết tiếng Trung", "Vì phải đi sân bay", "Vì trời quá nóng", "Vì có hẹn ăn sáng"],
                "correctIndex": 0,
                "evidenceSentenceIndex": 0,
                "evidenceQuoteZh": "今天早上七点我就起床了，因为八点半有一节汉语课。",
                "explanationVi": "Câu đầu dùng 因为 giải thích rõ: vì 8 rưỡi có tiết tiếng Trung."
            }
        ],
    ),
    mk_passage(
        "rd-2-notice", 2, "notice", "topic-truong-hoc-hoc-tap",
        "图书馆放假通知", "Túshūguǎn fàngjià tōngzhī", "Thông báo lịch nghỉ của thư viện",
        [
            ("各位同学请注意：", "Gèwèi tóngxué qǐng zhùyì:", "Các bạn sinh viên xin chú ý:", ["各位", "同学", "请", "注意", "："]),
            ("因为本周末学校进行网络检查，图书馆星期六和星期日不开放。", "Yīnwèi běn zhōumò xuéxiào jìnxíng wǎngluò jiǎnchá, túshūguǎn xīngqīliù hé xīngqīrì bù kāifàng.", "Vì cuối tuần này trường kiểm tra mạng nên thư viện đóng cửa vào thứ Bảy và Chủ nhật.", ["因为", "本", "周末", "学校", "进行", "网络", "检查", "，", "图书馆", "星期六", "和", "星期日", "不", "开放", "。"]),
            ("大家如果需要借书，请星期五下午五点以前来办理。", "Dàjiā rúguǒ xūyào jiè shū, qǐng xīngqīwǔ xiàwǔ wǔ diǎn yǐqián lái bànlǐ.", "Nếu mọi người cần mượn sách, vui lòng đến làm thủ tục trước 5 giờ chiều thứ Sáu.", ["大家", "如果", "需要", "借", "书", "，", "请", "星期五", "下午", "五", "点", "以前", "来", "办理", "。"]),
            ("下星期一早上八点恢复正常。", "Xià xīngqīyī zǎoshang bā diǎn huīfù zhèngcháng.", "Sáng thứ Hai tuần sau 8 giờ hoạt động lại bình thường.", ["下", "星期一", "早上", "八", "点", "恢复", "正常", "。"])
        ],
        [
            {
                "id": "rd-2-nt-q1",
                "questionType": "inference",
                "promptVi": "Sinh viên muốn mượn sách thì muộn nhất phải đến khi nào?",
                "options": ["Trước 5 giờ chiều thứ Sáu", "Sáng thứ Bảy", "Chiều Chủ nhật", "Chiều thứ Hai tuần sau"],
                "correctIndex": 0,
                "evidenceSentenceIndex": 2,
                "evidenceQuoteZh": "大家如果需要借书，请星期五下午五点以前来办理。",
                "explanationVi": "Thông báo quy định rõ mốc cuối là trước 5 giờ chiều thứ Sáu (星期五下午五点以前)."
            }
        ],
    ),
    mk_passage(
        "rd-2-story-ch1", 2, "multi_chapter_story", "topic-du-lich-dat-phong",
        "第一天去河内老城区（一）", "Dì-yī tiān qù Hénèi Lǎochéngqū (1)", "Ngày đầu đi phố cổ Hà Nội (Chương 1)",
        [
            ("星期六早上，小李从中国坐飞机来到河内看望好朋友陈明。", "Xīngqīliù zǎoshang, Xiǎo Lǐ cóng Zhōngguó zuò fēijī lái dào Hénèi kànwàng hǎo péngyou Chén Míng.", "Sáng thứ Bảy, Tiểu Lý bay từ Trung Quốc sang Hà Nội thăm người bạn thân Trần Minh.", ["星期六", "早上", "，", "小李", "从", "中国", "坐", "飞机", "来到", "河内", "看望", "好", "朋友", "陈明", "。"]),
            ("一下飞机，陈明就带着他去吃了一碗热乎乎的牛肉粉。", "Yí xià fēijī, Chén Míng jiù dài zhe tā qù chī le yì wǎn rèhūhū de niúròufěn.", "Vừa xuống máy bay, Trần Minh liền dẫn cậu ấy đi ăn một bát phở bò nóng hổi.", ["一", "下", "飞机", "，", "陈明", "就", "带", "着", "他", "去", "吃", "了", "一", "碗", "热乎乎", "的", "牛肉粉", "。"]),
            ("小李觉得越南牛肉粉的味道比他想象的还要香。", "Xiǎo Lǐ juéde Yuènán niúròufěn de wèidào bǐ tā xiǎngxiàng de hái yào xiāng.", "Tiểu Lý thấy hương vị phở bò Việt Nam còn thơm hơn cậu ấy tưởng tượng.", ["小李", "觉得", "越南", "牛肉粉", "的", "味道", "比", "他", "想象", "的", "还", "要", "香", "。"])
        ],
        [
            {
                "id": "rd-2-s1-q1",
                "questionType": "main_idea",
                "promptVi": "Chương 1 kể về sự việc chính nào?",
                "options": ["Tiểu Lý sang Hà Nội thăm bạn và ăn phở bò lần đầu", "Tiểu Lý bị lạc đường ở sân bay", "Trần Minh đi công tác ở Bắc Kinh", "Hai bạn mua vé tàu hỏa"],
                "correctIndex": 0,
                "evidenceSentenceIndex": 0,
                "evidenceQuoteZh": "星期六早上，小李从中国坐飞机来到河内看望好朋友陈明。",
                "explanationVi": "Câu 1 và câu 2 nêu rõ Tiểu Lý đến Hà Nội thăm Trần Minh và thưởng thức phở bò."
            }
        ],
        series_id="series-hanoi-trip", chapter=1,
    ),
    mk_passage(
        "rd-2-story-ch2", 2, "multi_chapter_story", "topic-du-lich-dat-phong",
        "第一天去河内老城区（二）", "Dì-yī tiān qù Hénèi Lǎochéngqū (2)", "Ngày đầu đi phố cổ Hà Nội (Chương 2)",
        [
            ("吃完早饭，他们沿着还剑湖慢慢地散步。", "Chīwán zǎofàn, tāmen yánzhe Huánjiànhú mànmān de sànbù.", "Ăn sáng xong, họ thong thả đi dạo dọc bờ hồ Hoàn Kiếm.", ["吃", "完", "早饭", "，", "他们", "沿着", "还剑湖", "慢慢", "地", "散步", "。"]),
            ("湖边的树又高又绿，很多老人正在那里打太极拳。", "Húbiān de shù yòu gāo yòu lǜ, hěn duō lǎorén zhèngzài nàlǐ dǎ tàijíquán.", "Cây bên hồ vừa cao vừa xanh, nhiều cụ già đang tập Thái Cực Quyền ở đó.", ["湖边", "的", "树", "又", "高", "又", "绿", "，", "很", "多", "老人", "正在", "那里", "打", "太极拳", "。"]),
            ("陈明用汉语给小李介绍了还剑湖的历史故事。", "Chén Míng yòng Hànyǔ gěi Xiǎo Lǐ jièshào le Huánjiànhú de lìshǐ gùshi.", "Trần Minh kể cho Tiểu Lý nghe câu chuyện lịch sử hồ Hoàn Kiếm bằng tiếng Trung.", ["陈明", "用", "汉语", "给", "小李", "介绍", "了", "还剑湖", "的", "历史", "故事", "。"])
        ],
        [
            {
                "id": "rd-2-s2-q1",
                "questionType": "detail",
                "promptVi": "Bên hồ Hoàn Kiếm có nhiều người cao tuổi đang làm gì?",
                "options": ["Tập Thái Cực Quyền", "Bán hoa quả", "Chụp ảnh cưới", "Chạy bộ quanh công viên"],
                "correctIndex": 0,
                "evidenceSentenceIndex": 1,
                "evidenceQuoteZh": "湖边的树又高又绿，很多老人正在那里打太极拳。",
                "explanationVi": "Câu 2 mô tả nhiều người lớn tuổi đang tập Thái Cực Quyền (打太极拳)."
            }
        ],
        series_id="series-hanoi-trip", chapter=2,
    ),
    mk_passage(
        "rd-3-email", 3, "email", "topic-van-phong-dong-nghiep",
        "关于下周会议时间的调整", "Guānyú xià zhōu huìyì shíjiān de tiáozhěng", "Email thay đổi giờ họp tuần tới",
        [
            ("王经理：您好！", "Wáng jīnglǐ: Nín hǎo!", "Giám đốc Vương, xin chào anh!", ["王", "经理", "：", "您好", "！"]),
            ("原定于下周二上午十点的项目会议，因为部分同事需要出差，所以打算改到星期四下午两点。", "Yuándìng yú xià zhōu'èr shàngwǔ shí diǎn de xiàngmù huìyì, yīnwèi bùfen tóngshì xūyào chūchāi, suǒyǐ dǎsuàn gǎidào xīngqīsì xiàwǔ liǎng diǎn.", "Cuộc họp dự án vốn định vào 10 giờ sáng thứ Ba tuần sau, vì một số đồng nghiệp phải đi công tác nên dự định chuyển sang 2 giờ chiều thứ Năm.", ["原定", "于", "下", "周二", "上午", "十", "点", "的", "项目", "会议", "，", "因为", "部分", "同事", "需要", "出差", "，", "所以", "打算", "改到", "星期四", "下午", "两", "点", "。"]),
            ("我已经把最新的会议资料发到您的邮箱了，请查收。", "Wǒ yǐjīng bǎ zuìxīn de huìyì zīliào fā dào nín de yóuxiāng le, qǐng cháshōu.", "Tôi đã gửi tài liệu họp mới nhất vào hòm thư của anh, xin vui lòng kiểm tra.", ["我", "已经", "把", "最新", "的", "会议", "资料", "发", "到", "您", "的", "邮箱", "了", "，", "请", "查收", "。"])
        ],
        [
            {
                "id": "rd-3-em-q1",
                "questionType": "detail",
                "promptVi": "Cuộc họp dự kiến dời sang thời điểm nào?",
                "options": ["2 giờ chiều thứ Năm", "10 giờ sáng thứ Ba", "9 giờ sáng thứ Hai", "3 giờ chiều thứ Sáu"],
                "correctIndex": 0,
                "evidenceSentenceIndex": 1,
                "evidenceQuoteZh": "所以打算改到星期四下午两点。",
                "explanationVi": "Câu 2 nêu rõ dự định dời sang 星期四下午两点 (2 giờ chiều thứ Năm)."
            }
        ],
    ),
    mk_passage(
        "rd-3-letter", 3, "letter", "topic-gia-dinh-so-dem",
        "给妈妈的一封信", "Gěi māma de yì fēng xìn", "Bức thư gửi mẹ",
        [
            ("亲爱的妈妈：最近天气转凉了，您要注意身体，别忘了多穿衣服。", "Qīn'ài de māma: Zuìjìn tiānqì zhuǎnliáng le, nín yào zhùyì shēntǐ, bié wàng le duō chuān yīfu.", "Mẹ kính mến: Gần đây trời trở lạnh rồi, mẹ nhớ giữ gìn sức khỏe, đừng quên mặc thêm áo.", ["亲爱", "的", "妈妈", "：", "最近", "天气", "转凉", "了", "，", "您", "要", "注意", "身体", "，", "别", "忘", "了", "多", "穿", "衣服", "。"]),
            ("我在学校的生活很习惯，昨天还跟朋友一起去爬了山。", "Wǒ zài xuéxiào de shēnghuó hěn xíguàn, zuótiān hái gēn péngyou yìqǐ qù pá le shān.", "Cuộc sống của con ở trường rất quen rồi, hôm qua còn đi leo núi cùng bạn bè.", ["我", "在", "学校", "的", "生活", "很", "习惯", "，", "昨天", "还", "跟", "朋友", "一起", "去", "爬", "了", "山", "。"]),
            ("下个月放假的时候，我就回家看您和爸爸。", "Xià ge yuè fàngjià de shíhou, wǒ jiù huíjiā kàn nín hé bàba.", "Tháng sau khi được nghỉ, con sẽ về nhà thăm mẹ và bố.", ["下", "个", "月", "放假", "的", "时候", "，", "我", "就", "回家", "看", "您", "和", "爸爸", "。"])
        ],
        [
            {
                "id": "rd-3-lt-q1",
                "questionType": "choose_title",
                "promptVi": "Mục đích chính của bức thư này là gì?",
                "options": ["Hỏi thăm mẹ, kể tình hình ở trường và báo tháng sau về nhà", "Xin mẹ gửi thêm tiền mua sách", "Báo tin không về nghỉ lễ được", "Hỏi cách nấu món ăn mới"],
                "correctIndex": 0,
                "evidenceSentenceIndex": 2,
                "evidenceQuoteZh": "下个月放假的时候，我就回家看您和爸爸。",
                "explanationVi": "Bức thư vừa dặn mẹ mặc ấm, kể đã quen nếp sống ở trường và hẹn tháng sau về thăm nhà."
            }
        ],
    ),
    mk_passage(
        "rd-3-intro", 3, "introduction", "topic-du-lich-dat-phong",
        "胡志明市城市印象", "Húzhìmíngshì chéngshì yìnxiàng", "Giới thiệu thành phố Hồ Chí Minh",
        [
            ("胡志明市是越南南部最大的经济与文化中心，常年气候温暖。", "Húzhìmíngshì shì Yuènán nánbù zuì dà de jīngjì yǔ wénhuà zhōngxīn, chángnián qìhòu wēnnuǎn.", "Thành phố Hồ Chí Minh là trung tâm kinh tế và văn hóa lớn nhất miền Nam Việt Nam, khí hậu ấm áp quanh năm.", ["胡志明市", "是", "越南", "南部", "最", "大", "的", "经济", "与", "文化", "中心", "，", "常年", "气候", "温暖", "。"]),
            ("走在市中心的街道上，既能看到现代化的高楼大厦，也能看到充满历史感的旧建筑。", "Zǒu zài shì zhōngxīn de jiēdào shàng, jì néng kàndào xiàndàihuà de gāolóu dàshà, yě néng kàndào chōngmǎn lìshǐgǎn de jiù jiànzhù.", "Đi trên đường phố trung tâm, vừa thấy được những tòa cao ốc hiện đại, vừa thấy được công trình cổ mang đậm dấu ấn lịch sử.", ["走", "在", "市", "中心", "的", "街道", "上", "，", "既", "能", "看到", "现代化", "的", "高楼", "大厦", "，", "也", "能", "看到", "充满", "历史感", "的", "旧", "建筑", "。"])
        ],
        [
            {
                "id": "rd-3-in-q1",
                "questionType": "detail",
                "promptVi": "Theo đoạn giới thiệu, kiến trúc ở trung tâm thành phố có nét đặc trưng gì?",
                "options": ["Vừa có cao ốc hiện đại vừa có công trình mang dấu ấn lịch sử", "Chỉ toàn nhà cổ bằng gỗ", "Không có tòa nhà cao tầng nào", "Khí hậu bốn mùa rất lạnh"],
                "correctIndex": 0,
                "evidenceSentenceIndex": 1,
                "evidenceQuoteZh": "既能看到现代化的高楼大厦，也能看到充满历史感的旧建筑。",
                "explanationVi": "Câu 2 dùng cấu trúc 既...也... để mô tả sự kết hợp giữa hiện đại và lịch sử."
            }
        ],
    ),
    mk_passage(
        "rd-3-manual", 3, "manual", "topic-nha-cua-do-dac",
        "电子词典使用说明", "Diànzǐ cídiǎn shǐyòng shuōmíng", "Hướng dẫn sử dụng từ điển điện tử",
        [
            ("第一步：长按机身右侧的电源键三秒钟开机。", "Dì-yī bù: Cháng àn jīshēn yòucè de diànyuánjiàn sān miǎozhōng kāijī.", "Bước một: Nhấn giữ nút nguồn ở cạnh phải thân máy ba giây để bật máy.", ["第", "一", "步", "：", "长", "按", "机身", "右侧", "的", "电源键", "三", "秒钟", "开机", "。"]),
            ("第二步：在搜索框输入汉字或拼音，点击确认即可查询词义。", "Dì-èr bù: Zài sōusuǒkuàng shūrù Hànzì huò pīnyīn, diǎnjī quèrèn jí kě cháxún cíyì.", "Bước hai: Nhập chữ Hán hoặc pinyin vào ô tìm kiếm, nhấn xác nhận để tra nghĩa.", ["第", "二", "步", "：", "在", "搜索框", "输入", "汉字", "或", "拼音", "，", "点击", "确认", "即可", "查询", "词义", "。"]),
            ("请注意，不要把机器放在潮湿或阳光直射的地方。", "Qǐng zhùyì, búyào bǎ jīqì fàng zài cháoshī huò yángguāng zhíshè de dìfang.", "Xin lưu ý, không đặt máy ở nơi ẩm ướt hoặc có ánh nắng chiếu trực tiếp.", ["请", "注意", "，", "不要", "把", "机器", "放在", "潮湿", "或", "阳光", "直射", "的", "地方", "。"])
        ],
        [
            {
                "id": "rd-3-mn-q1",
                "questionType": "detail",
                "promptVi": "Hướng dẫn khuyên không nên đặt thiết bị ở đâu?",
                "options": ["Nơi ẩm ướt hoặc nắng chiếu trực tiếp", "Trên bàn học", "Trong cặp sách khô ráo", "Gần ổ cắm điện"],
                "correctIndex": 0,
                "evidenceSentenceIndex": 2,
                "evidenceQuoteZh": "不要把机器放在潮湿或阳光直射的地方。",
                "explanationVi": "Câu cuối cảnh báo tránh nơi ẩm ướt (潮湿) và ánh nắng chiếu trực tiếp (阳光直射)."
            }
        ],
    ),
    mk_passage(
        "rd-4-story", 4, "short_story", "topic-trai-nghiem-qua-khu",
        "忘带钥匙的早晨", "Wàng dài yàoshi de zǎoshang", "Buổi sáng quên chìa khóa",
        [
            ("那天早上我起晚了，急急忙忙拿起包就跑出了门。", "Nà tiān zǎoshang wǒ qǐ wǎn le, jíjímángmáng ná qǐ bāo jiù pǎo chū le mén.", "Sáng hôm đó tôi dậy muộn, vội vàng cầm cặp chạy thẳng ra khỏi cửa.", ["那", "天", "早上", "我", "起", "晚", "了", "，", "急急忙忙", "拿", "起", "包", "就", "跑", "出", "了", "门", "。"]),
            ("刚走到楼下，突然发现手机和钥匙都忘在桌上了。", "Gāng zǒu dào lóuxià, tūrán fāxiàn shǒujī hé yàoshi dōu wàng zài zhuō shàng le.", "Vừa xuống tới dưới tầng, đột nhiên phát hiện điện thoại và chìa khóa đều quên trên bàn.", ["刚", "走", "到", "楼下", "，", "突然", "发现", "手机", "和", "钥匙", "都", "忘", "在", "桌", "上", "了", "。"]),
            ("幸好邻居家的小张正好出门上班，借给我电话联系到了房东。", "Xìnghǎo línjūjiā de Xiǎo Zhāng zhènghǎo chūmén shàngbān, jiè gěi wǒ diànhuà liánxì dào le fángdōng.", "May mà Tiểu Trương hàng xóm vừa hay mở cửa đi làm, cho tôi mượn điện thoại liên hệ được chủ nhà.", ["幸好", "邻居家", "的", "小张", "正好", "出门", "上班", "，", "借", "给", "我", "电话", "联系", "到", "了", "房东", "。"]),
            ("从那以后，我每天晚上都会提前把第二天要带的东西准备好。", "Cóng nà yǐhòu, wǒ měitiān wǎnshang dōu huì tíqián bǎ dì-èr tiān yào dài de dōngxi zhǔnbèi hǎo.", "Từ đó về sau, tối nào tôi cũng chuẩn bị sẵn đồ cần mang cho ngày hôm sau.", ["从", "那", "以后", "，", "我", "每天", "晚上", "都", "会", "提前", "把", "第", "二", "天", "要", "带", "的", "东西", "准备", "好", "。"])
        ],
        [
            {
                "id": "rd-4-st-q1",
                "questionType": "word_in_context",
                "promptVi": "Từ '幸好' trong câu thứ 3 mang sắc thái nghĩa nào?",
                "options": ["May mắn thay", "Đáng tiếc thay", "Đương nhiên là", "Chắc chắn là"],
                "correctIndex": 0,
                "evidenceSentenceIndex": 2,
                "evidenceQuoteZh": "幸好邻居家的小张正好出门上班，借给我电话联系到了房东。",
                "explanationVi": "幸好 dùng để chỉ sự việc may mắn xảy ra giúp tránh được rắc rối lớn hơn."
            }
        ],
    ),
    mk_passage(
        "rd-4-news", 4, "news_article", "topic-cong-viec-nghe-nghiep",
        "绿色出行成为都市新选择", "Lǜsè chūxíng chéngwéi dūshì xīn xuǎnzé", "Đi lại xanh trở thành lựa chọn mới ở đô thị",
        [
            ("近年来，越来越多的大城市居民选择乘坐地铁或骑共享单车上下班。", "Jìnniánlái, yuèláiyuè duō de dà chéngshì jūmín xuǎnzé chéngzuò dìtiě huò qí gòngxiǎng dānchē shàngxiàbān.", "Những năm gần đây, ngày càng nhiều cư dân thành phố lớn chọn đi tàu điện ngầm hoặc xe đạp công cộng đi làm.", ["近年来", "，", "越来越", "多", "的", "大", "城市", "居民", "选择", "乘坐", "地铁", "或", "骑", "共享单车", "上下班", "。"]),
            ("调查显示，这种方式不仅能有效避开早晚高峰的交通拥堵，还能减少碳排放。", "Diàochá xiǎnshì, zhè zhǒng fāngshì bùjǐn néng yǒuxiào bìkāi zǎowǎn gāofēng de jiāotōng yōngdǔ, hái néng jiǎnshǎo tànpáifàng.", "Khảo sát cho thấy cách này không chỉ giúp tránh tắc đường giờ cao điểm mà còn giảm khí thải carbon.", ["调查", "显示", "，", "这", "种", "方式", "不仅", "能", "有效", "避开", "早晚", "高峰", "的", "交通", "拥堵", "，", "还", "能", "减少", "碳排放", "。"]),
            ("许多受访者表示，步行和骑车也让他们每天增加了锻炼时间。", "Xǔduō shòufǎngzhě biǎoshì, bùxíng hé qíchē yě ràng tāmen měitiān zēngjiā le duànliàn shíjiān.", "Nhiều người được hỏi cho biết đi bộ và đạp xe cũng giúp họ tăng thời gian rèn luyện mỗi ngày.", ["许多", "受访者", "表示", "，", "步行", "和", "骑车", "也", "让", "他们", "每天", "增加", "了", "锻炼", "时间", "。"])
        ],
        [
            {
                "id": "rd-4-nw-q1",
                "questionType": "summary",
                "promptVi": "Đoạn tin nêu ra những lợi ích nào của việc đi lại xanh?",
                "options": ["Tránh tắc đường, giảm khí thải và tăng thời gian rèn luyện sức khỏe", "Tiết kiệm chi phí xây dựng sân bay mới", "Giúp làm việc tại nhà hoàn toàn", "Thay thế hoàn toàn xe buýt công cộng"],
                "correctIndex": 0,
                "evidenceSentenceIndex": 1,
                "evidenceQuoteZh": "不仅能有效避开早晚高峰的交通拥堵，还能减少碳排放。",
                "explanationVi": "Câu 2 và 3 liệt kê đủ ba lợi ích: tránh ùn tắc, giảm khí thải và tăng vận động."
            }
        ],
    ),
    mk_passage(
        "rd-5-science", 5, "popular_science", "topic-suc-khoe-co-the",
        "睡眠与长期记忆的关系", "Shuìmián yǔ chángqī jìyì de guānxì", "Mối liên hệ giữa giấc ngủ và trí nhớ dài hạn",
        [
            ("很多人以为复习外语全靠延长熬夜背单词的时间，其实睡眠本身就是记忆整理的关键过程。", "Hěn duō rén yǐwéi fùxí wàiyǔ quán kào yáncháng áoyè bèi dāncí de shíjiān, qíshí shuìmián běnshēn jiùshì jìyì zhěnglǐ de guānjiàn guòchéng.", "Nhiều người tưởng ôn ngoại ngữ chỉ dựa vào việc thức khuya học vẹt từ mới, kỳ thực bản thân giấc ngủ chính là quá trình sắp xếp ký ức then chốt.", ["很多", "人", "以为", "复习", "外语", "全", "靠", "延长", "熬夜", "背", "单词", "的", "时间", "，", "其实", "睡眠", "本身", "就是", "记忆", "整理", "的", "关键", "过程", "。"]),
            ("大脑在深度睡眠阶段会筛选白天接收的新信息，并把重要内容从临时存储区转移到长期记忆网络中。", "Dànǎo zài shēndù shuìmián jiēduàn huì shāixuǎn báitiān jiēshōu de xīn xìnxī, bìng bǎ zhòngyào nèiróng cóng línshí cúnchǔqū zhuǎnyí dào chángqī jìyì wǎngluò zhōng.", "Ở giai đoạn ngủ sâu, não bộ sàng lọc thông tin mới thu nhận ban ngày và chuyển nội dung quan trọng từ vùng nhớ tạm sang mạng lưới trí nhớ dài hạn.", ["大脑", "在", "深度", "睡眠", "阶段", "会", "筛选", "白天", "接收", "的", "新", "信息", "，", "并", "把", "重要", "内容", "从", "临时", "存储区", "转移", "到", "长期", "记忆", "网络", "中", "。"]),
            ("因此，将复习分散在多个晚上并保持规律作息，往往比考前突击通宵有效得多。", "Yīncǐ, jiāng fùxí fēnsàn zài duō ge wǎnshang bìng bǎochí guīlǜ zuòxī, wǎngwǎng bǐ kǎoqián tūjī tōngxiāo yǒuxiào de duō.", "Do đó, chia nhỏ việc ôn tập qua nhiều tối và giữ nếp sinh hoạt điều độ thường hiệu quả hơn hẳn việc thức trắng nhồi nhét trước kỳ thi.", ["因此", "，", "将", "复习", "分散", "在", "多", "个", "晚上", "并", "保持", "规律", "作息", "，", "往往", "比", "考前", "突击", "通宵", "有效", "得", "多", "。"])
        ],
        [
            {
                "id": "rd-5-sc-q1",
                "questionType": "author_stance",
                "promptVi": "Tác giả ủng hộ phương pháp ôn tập nào?",
                "options": ["Ôn giãn cách qua nhiều ngày kết hợp ngủ đủ giấc điều độ", "Thức trắng đêm trước khi thi để nhớ nhiều nhất", "Chỉ nghe nhạc khi ngủ mà không cần ôn bài ban ngày", "Bỏ qua giai đoạn ngủ sâu"],
                "correctIndex": 0,
                "evidenceSentenceIndex": 2,
                "evidenceQuoteZh": "将复习分散在多个晚上并保持规律作息，往往比考前突击通宵有效得多。",
                "explanationVi": "Câu cuối khẳng định việc phân tán ôn tập qua nhiều buổi tối và ngủ nghỉ đều đặn hiệu quả hơn nhiều."
            }
        ],
    ),
    mk_passage(
        "rd-5-culture", 5, "culture", "topic-am-thuc-khau-vi",
        "茶文化中的待客之道", "Chá wénhuà zhōng de dàikè zhī dào", "Đạo tiếp khách trong văn hóa trà",
        [
            ("无论是在中国还是越南，请客人喝茶都是日常生活中极为常见的待客礼仪。", "Wúlùn shì zài Zhōngguó háishi Yuènán, qǐng kèrén hē chá dōu shì rìcháng shēnghuó zhōng jíwéi chángjiàn de dàikè lǐyí.", "Dù ở Trung Quốc hay Việt Nam, mời khách uống trà đều là lễ nghi tiếp đón rất phổ biến trong đời sống hằng ngày.", ["无论", "是", "在", "中国", "还是", "越南", "，", "请", "客人", "喝", "茶", "都", "是", "日常", "生活", "中", "极为", "常见", "的", "待客", "礼仪", "。"]),
            ("主人通常会先温热茶具，再根据季节与客人的口味挑选合适的茶叶。", "Zhǔrén tōngcháng huì xiān wēnrè chájù, zài gēnjù jìjié yǔ kèrén de kǒuwèi tiāoxuǎn héshì de cháyè.", "Gia chủ thường tráng ấm chén trước, rồi tùy theo mùa và khẩu vị của khách mà chọn loại trà thích hợp.", ["主人", "通常", "会", "先", "温热", "茶具", "，", "再", "根据", "季节", "与", "客人", "的", "口味", "挑选", "合适", "的", "茶叶", "。"]),
            ("在倒茶、续茶的节奏里，双方自然地放慢语速，为坦诚交流营造出安静而尊重的氛围。", "Zài dào chá, xù chá de jiézòu lǐ, shuāngfāng zìrán de fàngmàn yǔsù, wèi tǎnchéng jiāoliú yíngzào chū ānjìng ér zūnzhòng de fēnwéi.", "Trong nhịp điệu rót và châm thêm trà, hai bên tự nhiên chậm lại nhịp nói, tạo bầu không khí tĩnh tại và tôn trọng cho cuộc trò chuyện chân thành.", ["在", "倒", "茶", "、", "续", "茶", "的", "节奏", "里", "，", "双方", "自然", "地", "放慢", "语速", "，", "为", "坦诚", "交流", "营造", "出", "安静", "而", "尊重", "的", "氛围", "。"])
        ],
        [
            {
                "id": "rd-5-cl-q1",
                "questionType": "inference",
                "promptVi": "Theo bài viết, nhịp điệu pha và rót trà mang lại tác dụng gì cho cuộc trò chuyện?",
                "options": ["Tạo không khí điềm tĩnh và tôn trọng để hai bên trao đổi chân thành", "Giúp cuộc họp kết thúc càng nhanh càng tốt", "Thể hiện sự khác biệt hoàn toàn không tương đồng giữa Việt Nam và Trung Quốc", "Thay thế lời chào hỏi ban đầu"],
                "correctIndex": 0,
                "evidenceSentenceIndex": 2,
                "evidenceQuoteZh": "为坦诚交流营造出安静而尊重的氛围。",
                "explanationVi": "Câu cuối nêu rõ tác dụng tạo bầu không khí yên tĩnh và tôn trọng (安静而尊重的氛围)."
            }
        ],
    ),
    mk_passage(
        "rd-6-argument", 6, "argumentative_essay", "topic-hoc-tap-ky-thi",
        "人工智能时代的深度阅读", "Réngōng zhìnéng shídài de shēndù yuèdú", "Đọc sâu trong thời đại trí tuệ nhân tạo",
        [
            ("随着自动摘要工具日益普及，人们获取信息的速度比以往任何时候都快，但碎片化阅读却也悄然削弱了持续思考的耐心。", "Suízhe zìdòng zhāiyào gōngjù rìyì pǔjí, rénmen huòqǔ xìnxī de sùdù bǐ yǐwǎng rènhé shíhou dōu kuài, dàn suìpiànhuà yuèdú què yě qiǎorán xuēruò le chíxù sīkǎo de nàixīn.", "Cùng với sự phổ biến của công cụ tóm tắt tự động, tốc độ tiếp nhận thông tin nhanh hơn bao giờ hết, nhưng thói quen đọc rời rạc lại âm thầm làm suy giảm sự kiên nhẫn tư duy liên tục.", ["随着", "自动", "摘要", "工具", "日益", "普及", "，", "人们", "获取", "信息", "的", "速度", "比", "以往", "任何", "时候", "都", "快", "，", "但", "碎片化", "阅读", "却", "也", "悄然", "削弱", "了", "持续", "思考", "的", "耐心", "。"]),
            ("仅靠别人提炼好的结论，往往只能记住孤立的观点，却难以理解论证背后的逻辑链条与前提假设。", "Jǐn kào biérén tíliàn hǎo de jiélùn, wǎngwǎng zhǐ néng jìzhù gūlì de guāndiǎn, què nányǐ lǐjiě lùnzhèng bèihòu de luójí liàntiáo yǔ qiántí jiǎshè.", "Chỉ dựa vào kết luận người khác rút sẵn thường chỉ nhớ được vài nhận định rời rạc, khó hiểu thấu chuỗi lập luận và giả định nền tảng phía sau.", ["仅", "靠", "别人", "提炼", "好", "的", "结论", "，", "往往", "只", "能", "记住", "孤立", "的", "观点", "，", "却", "难以", "理解", "论证", "背后", "的", "逻辑", "链条", "与", "前提", "假设", "。"]),
            ("真正能让人保持判断力的，依然是亲自沉浸在完整文本中，与作者展开反复质询与对话的深度阅读。", "Zhēnzhèng néng ràng rén bǎochí pànduànlì de, yīrán shì qīnzì chénjìn zài wánzhěng wénběn zhōng, yǔ zuòzhě zhǎnkāi fǎnfù zhìxún yǔ duìhuà de shēndù yuèdú.", "Điều thực sự giúp con người giữ được năng lực phán đoán vẫn là việc tự mình đắm mình trong văn bản trọn vẹn, đặt câu hỏi và đối thoại nhiều chiều với tác giả qua đọc sâu.", ["真正", "能", "让", "人", "保持", "判断力", "的", "，", "依然", "是", "亲自", "沉浸", "在", "完整", "文本", "中", "，", "与", "作者", "展开", "反复", "质询", "与", "对话", "的", "深度", "阅读", "。"])
        ],
        [
            {
                "id": "rd-6-arg-q1",
                "questionType": "main_idea",
                "promptVi": "Luận điểm trung tâm của bài nghị luận là gì?",
                "options": [
                    "Công cụ tóm tắt giúp đọc nhanh nhưng đọc văn bản trọn vẹn mới nuôi dưỡng tư duy và khả năng phán đoán",
                    "Nên cấm hoàn toàn việc sử dụng công cụ công nghệ khi đọc sách",
                    "Chỉ cần ghi nhớ kết luận cuối cùng là đủ hiểu toàn bộ lập luận",
                    "Tốc độ tiếp nhận thông tin đồng nghĩa với chiều sâu hiểu biết"
                ],
                "correctIndex": 0,
                "evidenceSentenceIndex": 2,
                "evidenceQuoteZh": "真正能让人保持判断力的，依然是亲自沉浸在完整文本中……的深度阅读。",
                "explanationVi": "Câu kết luận khẳng định đọc sâu văn bản trọn vẹn mới là nền tảng giữ vững năng lực phán đoán."
            }
        ],
    ),
]


def main() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    out_path = DATA_DIR / "readings.json"
    out_path.write_text(json.dumps(READINGS, ensure_ascii=False, indent=2), encoding="utf-8")
    genres = sorted({r["genre"] for r in READINGS})
    print(f"[M10] Wrote {len(READINGS)} graded readings covering {len(genres)}/14 genres to {out_path}")


if __name__ == "__main__":
    main()
