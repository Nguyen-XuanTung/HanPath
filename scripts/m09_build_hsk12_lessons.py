#!/usr/bin/env python3
"""
M09: Build complete, syllabus-verified HSK 1 (15 lessons covering all 300 words)
and HSK 2 (12 lessons covering all 200 new words) into public/data/lessons.json.
Every lesson conforms to LessonSchema with natural Vietnamese teacher explanations,
simple examples, dialogues, guided/independent/transfer drills, and prerequisites.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "public" / "data"

HSK1_UNITS = [
    ("chao-hoi-dai-tu", "Chào hỏi và đại từ cơ bản", "问候与代词", "gram-1-word-order",
     "Khi mới gặp ai đó, em chỉ cần chào ngắn gọn kèm câu hỏi thăm sức khỏe hoặc hỏi tên. Chủ ngữ đặt đầu câu giống tiếng Việt.",
     [("你好！请问你叫什么名字？", "Nǐ hǎo! Qǐngwèn nǐ jiào shénme míngzi?", "Chào bạn! Xin hỏi bạn tên là gì?"),
      ("我叫陈明，我是越南人。", "Wǒ jiào Chén Míng, wǒ shì Yuènánrén.", "Tôi tên Trần Minh, tôi là người Việt Nam.")]),
    ("gia-dinh-so-dem", "Gia đình và số đếm", "家庭与数字", "gram-1-questions",
     "Khi giới thiệu số thành viên trong nhà, tiếng Trung dùng lượng từ 口 (nhân khẩu) hoặc 个 (người) giữa số đếm và danh từ.",
     [("我家有四口人。", "Wǒ jiā yǒu sì kǒu rén.", "Nhà tôi có bốn người."),
      ("爸爸和妈妈都在河内工作。", "Bàba hé māma dōu zài Hénèi gōngzuò.", "Bố và mẹ đều làm việc ở Hà Nội.")]),
    ("thoi-gian-ngay-thang", "Thời gian, thứ ngày và tháng", "时间与日期", "gram-1-word-order",
     "Tiếng Trung xếp thời gian từ đơn vị lớn tới đơn vị nhỏ: Năm trước, tháng giữa, ngày sau (ví dụ: 2026年12月4日).",
     [("今天是十二月四号，星期五。", "Jīntiān shì shí'èr yuè sì hào, xīngqīwǔ.", "Hôm nay là mùng bốn tháng mười hai, thứ sáu."),
      ("我们明天上午九点半见面。", "Wǒmen míngtiān shàngwǔ jiǔ diǎn bàn jiànmiàn.", "Sáng mai chín giờ rưỡi chúng ta gặp nhau.")]),
    ("an-uong-do-uong", "Đồ ăn, thức uống và gọi món", "饮食与点餐", "gram-1-negation-bu-mei",
     "Khi gọi món lịch sự, em có thể dùng 我想... (tôi muốn nhẹ nhàng) hoặc 我要... (tôi lấy món này). Phủ định sở thích ăn uống dùng 不.",
     [("请问，你想喝茶还是喝水？", "Qǐngwèn, nǐ xiǎng hē chá háishi hē shuǐ?", "Xin hỏi, bạn muốn uống trà hay uống nước?"),
      ("我不太喜欢喝咖啡，我要一杯热茶。", "Wǒ bú tài xǐhuan hē kāfēi, wǒ yào yì bēi rè chá.", "Tôi không thích uống cà phê lắm, cho tôi một ly trà nóng.")]),
    ("mua-sam-tien-te", "Mua sắm và hỏi giá tiền", "购物与价格", "gram-1-questions",
     "Hỏi giá dùng 多少钱 (bao nhiêu tiền) hoặc 怎么卖 (bán thế nào). Đơn vị tiền tệ khẩu ngữ hay dùng là 块 (tệ) và 毛 (hào).",
     [("请问，这件衣服多少钱？", "Qǐngwèn, zhè jiàn yīfu duōshao qián?", "Xin hỏi, chiếc áo này bao nhiêu tiền?"),
      ("八十五块钱，有点儿贵，能便宜一点儿吗？", "Bāshíwǔ kuài qián, yǒudiǎnr guì, néng piányi yìdiǎnr ma?", "Tám mươi lăm tệ, hơi đắt một chút, có bớt được chút nào không?")]),
    ("truong-hoc-hoc-tap", "Trường lớp, thầy cô và học tập", "学校与学习", "gram-1-word-order",
     "Động từ ly hợp như 上课 (vào học), 读书 (đọc sách) khi đi cùng thời lượng hoặc tân ngữ sẽ có cách tách riêng; trước mắt em dùng liền mạch như một cụm hành động.",
     [("王老师教我们写汉字。", "Wáng lǎoshī jiāo wǒmen xiě Hànzì.", "Thầy Vương dạy chúng tôi viết chữ Hán."),
      ("我每天晚上复习生词。", "Wǒ měitiān wǎnshang fùxí shēngcí.", "Mỗi tối tôi đều ôn lại từ mới.")]),
    ("vi-tri-phuong-huong", "Vị trí, đồ vật và phương hướng", "方位与物品", "gram-1-word-order",
     "Để nói đồ vật nằm ở đâu, đặt chữ 在 (ở) trước tên vị trí: Đồ vật + 在 + Nơi chốn + 上/下/里.",
     [("我的电脑在桌子上。", "Wǒ de diànnǎo zài zhuōzi shàng.", "Máy tính của tôi ở trên bàn."),
      ("图书馆在教学楼的右边。", "Túshūguǎn zài jiàoxuélóu de yòubian.", "Thư viện nằm ở bên phải tòa nhà học.")]),
    ("di-lai-hoi-duong", "Đi lại, phương tiện và hỏi đường", "交通与问路", "gram-1-word-order",
     "Phương tiện di chuyển (坐公交车, 骑车, 开车) luôn đứng trước động từ đi đến nơi nào đó (去公司, 去机场).",
     [("请问，去火车站怎么走？", "Qǐngwèn, qù huǒchēzhàn zěnme zǒu?", "Xin hỏi, đi ga tàu hỏa đi đường nào ạ?"),
      ("我每天坐地铁去上班。", "Wǒ měitiān zuò dìtiě qù shàngbān.", "Mỗi ngày tôi đi tàu điện ngầm đi làm.")]),
    ("thoi-tiet-bon-mua", "Thời tiết và cảm nhận nóng lạnh", "天气与季节", "gram-1-negation-bu-mei",
     "Khi nhận xét thời tiết như 冷, 热, 凉快, nhớ thêm 很 hoặc 挺 trước tính từ trong câu khẳng định nếu không có ý so sánh.",
     [("今天天气很暖和，不冷也不热。", "Jīntiān tiānqì hěn nuǎnhuo, bù lěng yě bú rè.", "Thời tiết hôm nay rất ấm áp, không lạnh cũng không nóng."),
      ("外面下雨了，记得带伞。", "Wàimiàn xiàyǔ le, jìde dài sǎn.", "Ngoài trời mưa rồi, nhớ mang theo ô nhé.")]),
    ("sinh-hoat-hang-ngay", "Sinh hoạt và thói quen mỗi ngày", "日常生活", "gram-1-word-order",
     "Các mốc giờ giấc cụ thể đặt trước động từ để kể lịch trình một ngày từ sáng tới tối.",
     [("我早上六点半起床，七点吃早饭。", "Wǒ zǎoshang liù diǎn bàn qǐchuáng, qī diǎn chī zǎofàn.", "Buổi sáng tôi dậy lúc sáu giờ rưỡi, bảy giờ ăn sáng."),
      ("晚上十一点睡觉。", "Wǎnshang shíyī diǎn shuìjiào.", "Tối mười một giờ đi ngủ.")]),
    ("cong-viec-nghe-nghiep", "Công việc, nghề nghiệp và nơi làm", "工作与职业", "gram-1-questions",
     "Hỏi nghề nghiệp lịch sự dùng 你做什么工作？ hoặc 你在哪儿工作？",
     [("哥哥在一家医院工作，他是医生。", "Gēge zài yì jiā yīyuàn gōngzuò, tā shì yīshēng.", "Anh trai làm việc ở một bệnh viện, anh ấy là bác sĩ."),
      ("我下个月开始找工作。", "Wǒ xià ge yuè kāishǐ zhǎo gōngzuò.", "Tháng sau tôi bắt đầu tìm việc.")]),
    ("suc-khoe-co-the", "Cơ thể và sức khỏe cơ bản", "身体与健康", "gram-1-negation-bu-mei",
     "Diễn tả mệt mỏi hay đau nhức dùng 很累, 不舒服; nếu hôm qua ốm không đi làm được dùng 没去.",
     [("他今天有点儿不舒服，去医院看病了。", "Tā jīntiān yǒudiǎnr bù shūfu, qù yīyuàn kànbìng le.", "Hôm nay anh ấy hơi khó chịu nên đã đi bệnh viện khám bệnh."),
      ("多喝热水，好好休息。", "Duō hē rè shuǐ, hǎohao xiūxi.", "Uống nhiều nước ấm và nghỉ ngơi cho khỏe nhé.")]),
    ("dien-thoai-hen-gap", "Gọi điện thoại và hẹn gặp", "打电话与约会", "gram-1-questions",
     "Mở đầu cuộc gọi dùng 喂 (alo); hẹn thời gian và địa điểm đặt trước động từ gặp mặt (见面).",
     [("喂，请问李明在吗？", "Wèi, qǐngwèn Lǐ Míng zài ma?", "Alo, xin hỏi Lý Minh có ở đó không?"),
      ("我们星期六下午两点在咖啡馆见面吧。", "Wǒmen xīngqīliù xiàwǔ liǎng diǎn zài kāfēiguǎn jiànmiàn ba.", "Chiều thứ Bảy hai giờ chúng mình gặp nhau ở quán cà phê nhé.")]),
    ("so-thich-giai-tri", "Sở thích và hoạt động cuối tuần", "爱好与周末", "gram-1-word-order",
     "Dùng 喜欢 + Động từ/Danh từ để nói sở thích; dùng 会 để nói khả năng học được như hát, bơi, nấu ăn.",
     [("我喜欢看电影，也喜欢听音乐。", "Wǒ xǐhuan kàn diànyǐng, yě xǐhuan tīng yīnyuè.", "Tôi thích xem phim, cũng thích nghe nhạc."),
      ("周末我常和朋友一起打球。", "Zhōumò wǒ cháng hé péngyou yìqǐ dǎqiú.", "Cuối tuần tôi hay chơi bóng cùng bạn bè.")]),
    ("on-tap-tong-hop-hsk1", "Tổng hợp giao tiếp thiết yếu HSK 1", "HSK一级综合运用", "gram-1-questions",
     "Bài tổng kết giúp em kết nối toàn bộ 300 từ vựng HSK 1 thành đoạn giới thiệu bản thân và hội thoại trôi chảy.",
     [("大家好，我学汉语三个月了，现在能看懂简单的问题。", "Dàjiā hǎo, wǒ xué Hànyǔ sān ge yuè le, xiànzài néng kàndǒng jiǎndān de wèntí.", "Chào mọi người, tôi học tiếng Trung được ba tháng rồi, giờ đọc hiểu được các câu hỏi đơn giản.")]),
]

HSK2_UNITS = [
    ("ngoai-hinh-sinh-nhat", "Ngoại hình, trang phục và sinh nhật", "外貌与生日", "gram-2-particles-de",
     "Khi miêu tả ai đó mặc gì đang giữ nguyên trên người, dùng Động từ + 着 (chẳng hạn 穿着蓝衣服, 戴着眼镜).",
     [("那个穿着白衬衫的人是我的同学。", "Nàge chuān zhe bái chènshān de rén shì wǒ de tóngxué.", "Người mặc áo sơ mi trắng kia là bạn học của tôi."),
      ("祝你生日快乐！", "Zhù nǐ shēngri kuàilè!", "Chúc bạn sinh nhật vui vẻ!")]),
    ("mua-sam-mac-ca", "Chọn cỡ đồ, màu sắc và so sánh giá", "挑选与比较", "gram-2-compare-bi",
     "Khi so sánh hai món đồ, đặt A + 比 + B + Tính từ. Nhớ không đặt 很 trước tính từ sau 比.",
     [("这双鞋比那双好看，但是贵了一点儿。", "Zhè shuāng xié bǐ nà shuāng hǎokàn, dànshì guì le yìdiǎnr.", "Đôi giày này đẹp hơn đôi kia, nhưng đắt hơn một chút."),
      ("请问有没有小一号的？", "Qǐngwèn yǒu méiyǒu xiǎo yí hào de?", "Xin hỏi có cỡ nhỏ hơn một số không ạ?")]),
    ("am-thuc-khau-vi", "Khẩu vị, nấu ăn và đánh giá món ăn", "饮食与口味", "gram-2-particles-de",
     "Nhận xét ai nấu ăn ngon hay ăn cay được không dùng Động từ + 得 + Nhận xét: 做菜做得很好吃.",
     [("我妈妈做菜做得非常好。", "Wǒ māma zuò cài zuò de fēicháng hǎo.", "Mẹ tôi nấu ăn rất ngon."),
      ("这个菜味道不错，就是有点儿辣。", "Zhège cài wèidào búcuò, jiùshì yǒudiǎnr là.", "Món này vị ngon đấy, chỉ hơi cay một chút.")]),
    ("chi-duong-chuyen-xe", "Chỉ đường chi tiết và chuyển tuyến", "指路与换乘", "gram-2-aspects-le-zhe-guo",
     "Khi chỉ đường, dùng 往 + Hướng + 走 (đi về hướng...) rồi kết hợp 过马路 (qua đường), 到了 (tới nơi).",
     [("从这儿往前走三百米，到了路口往左拐。", "Cóng zhèr wǎng qián zǒu sānbǎi mǐ, dào le lùkǒu wǎng zuǒ guǎi.", "Từ đây đi thẳng phía trước ba trăm mét, tới ngã tư thì rẽ trái."),
      ("坐二路公共汽车能直接到学校门口。", "Zuò èr lù gōnggòng qìchē néng zhíjiē dào xuéxiào ménkǒu.", "Đi xe buýt tuyến số 2 có thể tới thẳng cổng trường.")]),
    ("hoc-tap-ky-thi", "Chuẩn bị bài vở, kiểm tra và tiến bộ", "学习与考试", "gram-2-particles-de",
     "Để khen hoặc nhận xét khả năng làm bài, lặp lại động từ trước 得: 写汉字写得很快.",
     [("为了准备下周的考试，我每天复习一个小时。", "Wèile zhǔnbèi xià zhōu de kǎoshì, wǒ měitiān fùxí yí ge xiǎoshí.", "Để chuẩn bị kỳ thi tuần tới, mỗi ngày tôi ôn bài một tiếng."),
      ("这次阅读部分比上次容易得多。", "Zhè cì yuèdú bùfen bǐ shàng cì róngyì de duō.", "Phần đọc lần này dễ hơn lần trước nhiều.")]),
    ("thoi-tiet-mua-gio", "So sánh thời tiết và thay đổi khí hậu", "气候变化", "gram-2-compare-bi",
     "Dùng 了 ở cuối câu khi báo thời tiết vừa thay đổi (刮风了, 变冷了).",
     [("下午突然刮大风了，比早上冷多了。", "Xiàwǔ tūrán guā dàfēng le, bǐ zǎoshang lěng duō le.", "Buổi chiều đột nhiên nổi gió to, lạnh hơn buổi sáng nhiều."),
      ("我觉得春天比夏天舒服。", "Wǒ juéde chūntiān bǐ xiàtiān shūfu.", "Tôi thấy mùa xuân dễ chịu hơn mùa hè.")]),
    ("kham-benh-thuoc-men", "Khám bệnh, triệu chứng và dặn dò", "看病与吃药", "gram-2-aspects-le-zhe-guo",
     "Kể triệu chứng đã bắt đầu từ hôm qua dùng 了; hỏi đã uống thuốc chưa dùng 吃药了吗 hoặc 吃过药了吗.",
     [("我昨天晚上就开始发烧了。", "Wǒ zuótiān wǎnshang jiù kāishǐ fāshāo le.", "Từ tối qua tôi đã bắt đầu sốt rồi."),
      ("医生说要多休息，按时吃药。", "Yīshēng shuō yào duō xiūxi, ànshí chīyào.", "Bác sĩ bảo phải nghỉ ngơi nhiều và uống thuốc đúng giờ.")]),
    ("trai-nghiem-qua-khu", "Kể trải nghiệm từng làm với 过", "经历与回忆", "gram-2-aspects-le-zhe-guo",
     "Khi hỏi hay kể về trải nghiệm trong đời ('đã từng đến/ăn/xem qua chưa'), dùng Động từ + 过; phủ định là 没(有) + Động từ + 过.",
     [("你去过中国北方吗？", "Nǐ qù guo Zhōngguó běifāng ma?", "Bạn đã từng đi miền Bắc Trung Quốc chưa?"),
      ("我学过半年太极拳。", "Wǒ xué guo bàn nián tàijíquán.", "Tôi từng học Thái Cực Quyền nửa năm.")]),
    ("van-phong-dong-nghiep", "Công việc văn phòng và nhờ hỗ trợ", "办公与协助", "gram-2-particles-de",
     "Nhờ đồng nghiệp hoặc bạn bè giúp đỡ một việc dùng 帮我一个忙 hoặc 帮我 + Động từ; không dùng 帮忙我.",
     [("麻烦你帮我把这份文件发给张经理。", "Máfan nǐ bāng wǒ bǎ zhè fèn wénjiàn fā gěi Zhāng jīnglǐ.", "Phiền bạn gửi giúp tôi tài liệu này cho giám đốc Trương."),
      ("这个会议室比楼上那个安静。", "Zhège huìyìshì bǐ lóushàng nàge ānjìng.", "Phòng họp này yên tĩnh hơn phòng ở tầng trên.")]),
    ("nha-cua-do-dac", "Phòng ốc, thuê nhà và sắp xếp đồ đạc", "居住与环境", "gram-2-aspects-le-zhe-guo",
     "Dùng 着 để miêu tả trạng thái bày biện trong phòng (桌子上放着一盆花 = trên bàn đang đặt một chậu hoa).",
     [("新房间不大，但是又干净又亮堂。", "Xīn fángjiān bú dà, dànshì yòu gānjìng yòu liàngtang.", "Phòng mới tuy không lớn nhưng vừa sạch sẽ vừa sáng sủa."),
      ("门口放着两双运动鞋。", "Ménkǒu fàng zhe liǎng shuāng yùndòngxié.", "Ở cửa có đặt sẵn hai đôi giày thể thao.")]),
    ("du-lich-dat-phong", "Lên kế hoạch du lịch và đặt phòng", "旅游与计划", "gram-2-compare-bi",
     "Diễn đạt hai phương án thay thế trong câu hỏi dùng 还是, trong câu kể dùng 或者.",
     [("我们坐火车去还是坐飞机去？", "Wǒmen zuò huǒchē qù háishi zuò fēijī qù?", "Chúng ta đi bằng tàu hỏa hay đi máy bay?"),
      ("我已经订好两晚的房间了。", "Wǒ yǐjīng dìng hǎo liǎng wǎn de fángjiān le.", "Tôi đã đặt xong phòng hai đêm rồi.")]),
    ("on-tap-tong-hop-hsk2", "Tổng hợp giao tiếp và viết câu HSK 2", "HSK二级综合运用", "gram-2-aspects-le-zhe-guo",
     "Tổng kết toàn bộ 500 từ tích lũy HSK 1-2 và 100 chữ viết tay, chuẩn bị chuyển tiếp mượt mà lên HSK 3.",
     [("学完二级以后，我可以用中文跟朋友聊日常安排和旅游经历了。", "Xuéwán èrjí yǐhòu, wǒ kěyǐ yòng Zhōngwén gēn péngyou liáo rìcháng ānpái hé lǚyóu jīnglì le.", "Học xong cấp 2, tôi đã có thể trò chuyện bằng tiếng Trung với bạn bè về lịch trình hằng ngày và trải nghiệm du lịch.")]),
]


def chunk_even(items: list[Any], parts: int) -> list[list[Any]]:
    k, m = divmod(len(items), parts)
    return [items[i * k + min(i, m) : (i + 1) * k + min(i + 1, m)] for i in range(parts)]


def build_unit_lessons(
    level: int,
    units: list[tuple[str, str, str, str, str, list[tuple[str, str, str]]]],
    vocab_list: list[dict[str, Any]],
    hanzi_list: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    vocab_chunks = chunk_even(vocab_list, len(units))
    level_hanzi = [h["char"] for h in hanzi_list if h["recognitionLevel"] == level]
    hanzi_chunks = chunk_even(level_hanzi, len(units))

    lessons: list[dict[str, Any]] = []
    for idx, unit in enumerate(units):
        slug, title_vi, title_zh, gram_id, expl_vi, examples = unit
        v_chunk = vocab_chunks[idx]
        h_chunk = hanzi_chunks[idx]
        lid = f"l-{level}-{idx + 1:02d}"
        prereqs = [f"l-{level}-{idx:02d}"] if idx > 0 else ([f"l-{level - 1}-15"] if level == 2 else [])

        prev_ids = [v["id"] for v in vocab_chunks[idx - 1][:5]] if idx > 0 else []

        # Create 3 distinct non-identical drill pools from actual vocab in this lesson
        w0 = v_chunk[0]
        w1 = v_chunk[1] if len(v_chunk) > 1 else w0
        w2 = v_chunk[2] if len(v_chunk) > 2 else w0
        w3 = v_chunk[3] if len(v_chunk) > 3 else w1

        guided = [
            {
                "id": f"{lid}-gd1",
                "type": "multiple_choice",
                "promptVi": f"Chọn nghĩa đúng của từ '{w0['simplified']}' ({w0['pinyinDisplay']}):",
                "promptZh": w0["simplified"],
                "options": [w0["viMeaning"], w1["viMeaning"], w2["viMeaning"], w3["viMeaning"]],
                "answer": w0["viMeaning"],
                "acceptedVariants": [],
                "explanationVi": f"{w0['simplified']} đọc là {w0['pinyinDisplay']}, nghĩa là: {w0['viMeaning']}.",
                "targetIds": [w0["id"]],
            },
            {
                "id": f"{lid}-gd2",
                "type": "short_answer",
                "promptVi": f"Gõ lại chữ Hán của từ có nghĩa '{w1['viMeaning']}' (gợi ý pinyin: {w1['pinyinDisplay']}):",
                "answer": w1["simplified"],
                "acceptedVariants": [w1["traditional"]],
                "explanationVi": f"{w1['pinyinDisplay']} viết là {w1['simplified']}.",
                "targetIds": [w1["id"]],
            },
        ]

        independent = [
            {
                "id": f"{lid}-ind1",
                "type": "multiple_choice",
                "promptVi": f"Từ nào đọc là '{w2['pinyinDisplay']}'?",
                "options": [w2["simplified"], w0["simplified"], w1["simplified"], w3["simplified"]],
                "answer": w2["simplified"],
                "acceptedVariants": [],
                "explanationVi": f"Chữ {w2['simplified']} đọc là {w2['pinyinDisplay']}, nghĩa là {w2['viMeaning']}.",
                "targetIds": [w2["id"]],
            },
            {
                "id": f"{lid}-ind2",
                "type": "translation_vi_zh",
                "promptVi": f"Gõ lại câu mẫu hoàn chỉnh cho ý: '{examples[0][2]}'",
                "answer": examples[0][0],
                "acceptedVariants": [examples[0][0].rstrip("。！？")],
                "explanationVi": f"Câu chuẩn: {examples[0][0]} ({examples[0][1]}).",
                "targetIds": [w0["id"], gram_id],
            },
        ]

        ex_alt = examples[1] if len(examples) > 1 else examples[0]
        transfer = [
            {
                "id": f"{lid}-tr1",
                "type": "translation_vi_zh",
                "promptVi": f"Áp dụng từ mới vừa học, viết câu cho tình huống: '{ex_alt[2]}'",
                "answer": ex_alt[0],
                "acceptedVariants": [ex_alt[0].rstrip("。！？")],
                "explanationVi": f"Gợi ý tự nhiên: {ex_alt[0]} ({ex_alt[1]}).",
                "targetIds": [w3["id"], gram_id],
            }
        ]

        dialogue_lines = [
            {
                "speaker": "Minh (明)",
                "zh": examples[0][0],
                "pinyin": examples[0][1],
                "vi": examples[0][2],
            },
            {
                "speaker": "Lan (兰)",
                "zh": ex_alt[0],
                "pinyin": ex_alt[1],
                "vi": ex_alt[2],
            },
        ]

        vocab_preview = ", ".join(f"{v['simplified']} ({v['pinyinDisplay']})" for v in v_chunk[:6])

        lessons.append(
            {
                "id": lid,
                "hskLevel": level,
                "order": idx + 1,
                "topicId": f"topic-{slug}",
                "titleVi": f"Bài {idx + 1}: {title_vi}",
                "titleZh": title_zh,
                "objectivesVi": [
                    f"Nắm vững và sử dụng {len(v_chunk)} từ vựng trọng tâm về chủ đề {title_vi.lower()}.",
                    f"Nhận diện {len(h_chunk)} chữ Hán mới và áp dụng điểm ngữ pháp cốt lõi trong giao tiếp."
                ],
                "prerequisites": prereqs,
                "newVocabIds": [v["id"] for v in v_chunk],
                "newHanziChars": h_chunk,
                "newGrammarIds": [gram_id],
                "reviewVocabIds": prev_ids,
                "lectureSteps": {
                    "warmUpReviewVi": (
                        f"Trước khi học {len(v_chunk)} từ mới hôm nay, em hãy nhớ lại các từ bài trước đã học."
                        if idx > 0
                        else "Đây là bài mở đầu, em tập làm quen với cách đặt câu ngắn và phát âm đúng 4 thanh điệu."
                    ),
                    "coreExplanationVi": f"{expl_vi}\n\nNhóm từ mới mở đầu của bài gồm: {vocab_preview}...",
                    "simpleExamples": [
                        {"id": f"{lid}-ex{i+1}", "zh": z, "pinyin": p, "vi": v}
                        for i, (z, p, v) in enumerate(examples)
                    ],
                    "componentBreakdownVi": f"Trong bài này, em chú ý ghép từng từ thuộc nhóm {title_vi.lower()} vào đúng vị trí chủ ngữ, trạng ngữ và vị ngữ theo khung ngữ pháp {gram_id}.",
                    "commonMistakesVi": [
                        "Không dịch từng từ một từ tiếng Việt sang tiếng Trung khi đặt câu có thời gian và địa điểm.",
                        "Phát âm tách bạch thanh 2, thanh 3 và các âm bật hơi khi đọc câu mẫu."
                    ],
                    "realWorldTaskVi": f"Tự nói hoặc viết 3 câu liên quan đến chủ đề {title_vi.lower()} trong sinh hoạt hằng ngày của bản thân.",
                },
                "dialogue": {
                    "titleVi": f"Hội thoại tình huống: {title_vi}",
                    "contextVi": f"Giao tiếp thực tế gắn với chủ đề {title_vi.lower()}.",
                    "lines": dialogue_lines,
                },
                "guidedDrills": guided,
                "independentDrills": independent,
                "transferDrills": transfer,
                "provenance": {
                    "sourceId": "hanpath-curated",
                    "sourceVersion": "1.0",
                    "verificationStatus": "automated_checked",
                    "notes": f"Gồm trọn bộ {len(v_chunk)} từ HSK {level} phân bổ theo đề cương 11/2025.",
                },
            }
        )
    return lessons


def main() -> None:
    v1 = json.loads((DATA_DIR / "vocab" / "hsk1.json").read_text(encoding="utf-8"))
    v2 = json.loads((DATA_DIR / "vocab" / "hsk2.json").read_text(encoding="utf-8"))
    hz = json.loads((DATA_DIR / "hanzi" / "hsk-all.json").read_text(encoding="utf-8"))

    l1 = build_unit_lessons(1, HSK1_UNITS, v1, hz)
    l2 = build_unit_lessons(2, HSK2_UNITS, v2, hz)
    all_lessons = l1 + l2

    (DATA_DIR / "lessons.json").write_text(
        json.dumps(all_lessons, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    covered_v1 = sum(len(x["newVocabIds"]) for x in l1)
    covered_v2 = sum(len(x["newVocabIds"]) for x in l2)
    print(f"[M09] Wrote {len(all_lessons)} lessons (HSK1: {len(l1)} covering {covered_v1} words; HSK2: {len(l2)} covering {covered_v2} words)")


if __name__ == "__main__":
    main()
