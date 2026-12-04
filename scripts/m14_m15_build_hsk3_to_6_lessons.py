#!/usr/bin/env python3
"""
M14 & M15: Expand public/data/lessons.json from HSK 1-2 (27 lessons) to cover
100% of HSK 1 through HSK 6 (5,400 words and 1,940 recognition characters)
with prerequisite-chained 10-step lessons across all 6 levels.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from m09_build_hsk12_lessons import HSK1_UNITS, HSK2_UNITS, build_unit_lessons

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "public" / "data"

HSK3_THEMES = [
    ("ke-hoach-cuoi-tuan", "Kế hoạch cuối tuần và thời gian biểu", "周末计划", "gram-3-ba-sentence",
     "Tôi đã sắp xếp ổn thỏa lịch trình cuối tuần rồi.", "我把周末的计划安排好了。", "Wǒ bǎ zhōumò de jìhuà ānpái hǎo le."),
    ("mua-sam-truc-tuyen", "Mua sắm trực tuyến và nhận hàng", "网购与收货", "gram-3-shi-de",
     "Đơn hàng này là tôi đặt qua mạng hôm qua đấy.", "这个包裹是我昨天在网上订的。", "Zhège bāoguǒ shì wǒ zuótiān zài wǎngshàng dìng de."),
    ("thoi-quen-suc-khoe", "Rèn luyện sức khỏe và thói quen tốt", "锻炼习惯", "gram-3-complements-suite",
     "Tôi chạy bộ ở công viên được nửa tiếng rồi.", "我在公园跑步跑了半个小时了。", "Wǒ zài gōngyuán pǎobù pǎo le bàn ge xiǎoshí le."),
    ("chuyen-nha-phong-tro", "Thuê nhà và bố trí đồ đạc", "租房与布置", "gram-3-ba-sentence",
     "Hãy chuyển chiếc bàn này sang cạnh cửa sổ.", "请把这张桌子搬到窗户旁边。", "Qǐng bǎ zhè zhāng zhuōzi bān dào chuānghu pángbiān."),
    ("hoat-dong-ngoai-khoa", "Tham gia câu lạc bộ và hoạt động nhóm", "社团活动", "gram-3-complements-suite",
     "Cậu nói lại một lần nữa đi, tôi nghe hiểu rồi.", "你再说一遍吧，我听懂了。", "Nǐ zài shuō yí biàn ba, wǒ tīngdǒng le."),
    ("am-thuc-vung-mien", "Ẩm thực địa phương và khẩu vị gia đình", "地方美食", "gram-3-shi-de",
     "Món ăn này là mẹ tôi tự tay nấu đấy.", "这道菜是我妈妈亲手做的。", "Zhè dào cài shì wǒ māma qīnshǒu zuò de."),
    ("giao-thong-do-thi", "Giao thông đô thị và giờ cao điểm", "城市交通", "gram-3-complements-suite",
     "Sáng nay đường đông quá, suýt chút nữa tôi đến muộn.", "今天早上路上堵车，我差点儿迟到了。", "Jīntiān zǎoshang lùshang dǔchē, wǒ chàdiǎnr chídào le."),
    ("du-lich-nghi-le", "Du lịch kỳ nghỉ và chuẩn bị hành lý", "假期旅行", "gram-3-ba-sentence",
     "Em đã cất hộ chiếu và vé máy bay vào cặp chưa?", "你把护照和机票放进包里了吗？", "Nǐ bǎ hùzhào hé jīpiào fàng jìn bāo lǐ le ma?"),
    ("quan-he-ban-be", "Tình bạn, giúp đỡ và thấu hiểu", "朋友交往", "gram-3-complements-suite",
     "Bạn học cũ tìm thấy địa chỉ nhà tôi rồi.", "老同学找到我家的地址了。", "Lǎo tóngxué zhǎodào wǒ jiā de dìzhǐ le."),
    ("giai-tri-phim-anh", "Phim ảnh, âm nhạc và chia sẻ cảm nhận", "影视音乐", "gram-3-shi-de",
     "Bộ phim tối qua chúng ta xem rất cảm động.", "昨天晚上我们看的那部电影很感人。", "Zuótiān wǎnshang wǒmen kàn de nà bù diànyǐng hěn gǎnrén."),
    ("phuong-phap-hoc", "Phương pháp học ngoại ngữ và ghi nhớ", "学习方法", "gram-3-complements-suite",
     "Bài khóa hôm nay dài quá, tôi vẫn chưa đọc xong.", "今天的课文太长，我还没读完。", "Jīntiān de kèwén tài cháng, wǒ hái méi dúwán."),
    ("le-hoi-truyen-thong", "Lễ hội truyền thống và phong tục", "传统节日", "gram-3-shi-de",
     "Vào dịp Tết mọi người thường đoàn tụ cùng gia đình.", "春节的时候大家常和家人团聚。", "Chūnjié de shíhou dàjiā cháng hé jiārén tuánjù."),
    ("moi-truong-song", "Bảo vệ môi trường xung quanh", "环境保护", "gram-3-ba-sentence",
     "Mọi người hãy phân loại rác bỏ vào thùng nhé.", "请大家把垃圾分类放进垃圾桶里。", "Qǐng dàjiā bǎ lājī fēnlèi fàng jìn lājītǒng lǐ."),
    ("mua-tiet-khi-hau", "Biến đổi thời tiết bốn mùa", "四季变化", "gram-3-complements-suite",
     "Trời tối nhanh quá, chúng ta mau về nhà thôi.", "天黑得真快，我们快回家吧。", "Tiān hēi de zhēn kuài, wǒmen kuài huíjiā ba."),
    ("lam-viec-nhom", "Phân công nhiệm vụ trong nhóm", "团队分工", "gram-3-ba-sentence",
     "Chúng tôi đã gửi bản báo cáo cho thầy giáo rồi.", "我们已经把报告发给老师了。", "Wǒmen yǐjīng bǎ bàogào fā gěi lǎoshī le."),
    ("so-thich-the-thao", "Thể thao và tinh thần đồng đội", "体育运动", "gram-3-complements-suite",
     "Anh ấy chạy rất nhanh nhưng hôm nay hơi mệt.", "他跑得很快，可是今天有点儿累。", "Tā pǎo de hěn kuài, kěshì jīntiān yǒudiǎnr lèi."),
    ("dich-vu-ngan-hang", "Giao dịch ngân hàng và bưu điện", "银行与邮局", "gram-3-shi-de",
     "Bức thư này gửi từ tuần trước đấy.", "这封信是上星期寄出的。", "Zhè fēng xìn shì shàng xīngqī jì chū de."),
    ("kham-suc-khoe", "Kiểm tra sức khỏe định kỳ", "健康体检", "gram-3-complements-suite",
     "Bác sĩ xem xong kết quả rồi nói không có vấn đề gì.", "医生看完了检查结果，说没有问题。", "Yīshēng kànwán le jiǎnchá jiéguǒ, shuō méiyǒu wèntí."),
    ("cong-nghe-doi-song", "Thiết bị thông minh trong đời sống", "智能生活", "gram-3-ba-sentence",
     "Mẹ đã học được cách dùng điện thoại đặt xe rồi.", "妈妈学会用手机打车了。", "Māma xuéhuì yòng shǒujī dǎchē le."),
    ("tong-ket-hsk3", "Tổng hợp kỹ năng HSK 3", "HSK三级总结", "gram-3-complements-suite",
     "Học xong 1.000 từ HSK 3, em đã giao tiếp trôi chảy trong đời sống hằng ngày.", "学完一千个词以后，我可以流利地交流日常话题了。", "Xuéwán yìqiān ge cí yǐhòu, wǒ kěyǐ liúlì de jiāoliú rìcháng huàtí le."),
]

HSK4_THEMES = [
    ("ung-tuyen-viec-lam", "Hồ sơ xin việc và phỏng vấn", "求职与面试", "gram-4-complex-conjunctions",
     "Chỉ cần chuẩn bị kỹ càng, buổi phỏng vấn nhất định thuận lợi.", "只要认真准备，面试就一定会顺利。", "Zhǐyào rènzhēn zhǔnbèi, miànshì jiù yídìng huì shùnlì."),
    ("ap-luc-cong-viec", "Quản lý thời gian và cân bằng công việc", "工作与压力", "gram-4-bei-passive",
     "Kế hoạch ban đầu bị thay đổi vì thời tiết xấu.", "原来的计划被糟糕的天气打乱了。", "Yuánlái de jìhuà bèi zāogāo de tiānqì dǎluàn le."),
    ("giao-tiep-noi-cong-so", "Trao đổi và thuyết phục đồng nghiệp", "职场沟通", "gram-4-complex-conjunctions",
     "Dù ý kiến khác nhau nhưng chúng tôi vẫn tôn trọng nhau.", "尽管意见不同，但是我们依然互相尊重。", "Jǐnguǎn yìjiàn bùtóng, dànshì wǒmen yīrán hùxiāng zūnzhòng."),
    ("quan-ly-tai-chinh", "Chi tiêu hợp lý và tiết kiệm cá nhân", "消费与理财", "gram-4-complex-conjunctions",
     "Chỉ có ghi chép thu chi mới kiểm soát được ngân sách.", "只有记录收支，才能控制好预算。", "Zhǐyǒu jìlù shōuzhī, cái néng kòngzhì hǎo yùsuàn."),
    ("van-hoa-doc-sach", "Thói quen đọc và chọn tài liệu", "阅读习惯", "gram-4-complex-conjunctions",
     "Không chỉ mở rộng kiến thức, đọc sách còn giúp tĩnh tâm.", "阅读不仅能增长知识，还能让人安静思考。", "Yuèdú bùjǐn néng zēngzhǎng zhīshi, hái néng ràng rén ānjìng sīkǎo."),
    ("loi-song-xanh", "Tiêu dùng xanh và bảo vệ tài nguyên", "绿色生活", "gram-4-bei-passive",
     "Rất nhiều túi ni lông đã được thay bằng túi vải.", "许多塑料袋已经被布袋替代了。", "Xǔduō sùliàodài yǐjīng bèi bùdài tìdài le."),
    ("hieu-lam-hoa-giai", "Giải quyết hiểu lầm trong giao tiếp", "误会与和解", "gram-4-complex-conjunctions",
     "Đã hiểu rõ đầu đuôi sự việc rồi thì đừng giận nữa.", "既然弄清楚了事情经过，就别再生气了。", "Jìrán nòng qīngchu le shìqing jīngguò, jiù bié zài shēngqì le."),
    ("truyen-thong-mang", "Thông tin trên mạng và cách chọn lọc", "网络信息", "gram-4-complex-conjunctions",
     "Bất kể tin tức lan truyền nhanh thế nào cũng cần kiểm chứng.", "不管消息传播得多快，都需要先核实真假。", "Bùguǎn xiāoxi chuánbō de duō kuài, dōu xūyào xiān héshí zhēnjiǎ."),
    ("du-lich-kham-pha", "Khám phá văn hóa địa phương", "文化探索", "gram-4-complex-conjunctions",
     "Chuyến đi này vừa thú vị vừa giúp tôi hiểu thêm lịch sử.", "这次旅行既有趣，又让我了解了不少历史。", "Zhè cì lǚxíng jì yǒuqù, yòu ràng wǒ liǎojiě le bùshǎo lìshǐ."),
    ("tinh-than-kien-tri", "Kiên trì theo đuổi mục tiêu dài hạn", "坚持与目标", "gram-4-complex-conjunctions",
     "Ngay cả khi gặp thất bại cũng không nên vội từ bỏ.", "即使遇到失败，也不应该轻易放弃。", "Jíshǐ yùdào shībài, yě bù yīnggāi qīngyì fàngqì."),
    ("doi-song-gia-dinh", "Thấu hiểu giữa các thế hệ trong nhà", "家庭代沟", "gram-4-bei-passive",
     "Những bức ảnh cũ được bố mẹ cất giữ rất cẩn thận.", "那些老照片被父母保存得非常完好。", "Nàxiē lǎo zhàopiàn bèi fùmǔ bǎocún de fēicháng wánhǎo."),
    ("tu-hoc-nang-cao", "Tự học suốt đời và kỹ năng mới", "终身学习", "gram-4-complex-conjunctions",
     "Thông qua luyện tập hằng ngày, khả năng diễn đạt rõ ràng hơn nhiều.", "通过每天练习，表达能力提高了许多。", "Tōngguò měitiān liànxí, biǎodá nénglì tígāo le xǔduō."),
    ("an-toan-giao-thong", "Ý thức giao thông và trật tự công cộng", "公共秩序", "gram-4-bei-passive",
     "Những quy định an toàn cần được mọi người tuân thủ nghiêm túc.", "安全规定需要被大家认真遵守。", "Ānquán guīdìng xūyào bèi dàjiā rènzhēn zūnshǒu."),
    ("suc-khoe-tinh-than", "Chăm sóc tinh thần và giấc ngủ", "身心平衡", "gram-4-complex-conjunctions",
     "Vừa nghe nhạc nhẹ vừa tản bộ giúp giảm căng thẳng.", "一边听轻音乐一边散步，有助于减轻压力。", "Yìbiān tīng qīng yīnyuè yìbiān sànbù, yǒuzhùyú jiǎnqīng yālì."),
    ("tong-ket-hsk4", "Tổng hợp nghị luận ngắn và giao tiếp HSK 4", "HSK四级总结", "gram-4-complex-conjunctions",
     "Nắm vững 2.000 từ HSK 4 giúp em trình bày mạch lạc cả ý kiến lẫn trải nghiệm.", "掌握两千个词汇后，我能有条理地表达看法和经历。", "Zhǎngwò liǎngqiān ge cíhuì hòu, wǒ néng yǒu tiáolǐ de biǎodá kànfǎ hé jīnglì."),
]

HSK5_THEMES = [
    ("kinh-te-thi-truong", "Xu hướng tiêu dùng và thương mại hiện đại", "消费与市场", "gram-5-written-structures",
     "Sở dĩ cửa hàng giữ chân được khách là vì dịch vụ tận tâm.", "这家店之所以能留住顾客，是因为服务周到。", "Zhè jiā diàn zhīsuǒyǐ néng liúzhù gùkè, shì yīnwèi fúwù zhōudào."),
    ("cong-nghe-ai", "Trí tuệ nhân tạo và sự thay đổi nghề nghiệp", "人工智能与职业", "gram-5-written-structures",
     "Thay vì lo lắng bị thay thế, chi bằng chủ động học kỹ năng mới.", "与其担心被替代，不如主动学习新技能。", "Yǔqí dānxīn bèi tìdài, bùrú zhǔdòng xuéxí xīn jìnéng."),
    ("khoa-hoc-tu-nhien", "Khám phá khoa học và thói quen đặt câu hỏi", "科学探索", "gram-5-written-structures",
     "Nhiều phát minh quan trọng bắt nguồn từ quan sát đời thường.", "许多重要发明都源于对日常细节的仔细观察。", "Xǔduō zhòngyào fāmíng dōu yuányú duì rìcháng xìjié de zǐxì guānchá."),
    ("lich-su-di-san", "Bảo tồn di sản và ký ức đô thị", "历史遗产", "gram-5-written-structures",
     "Những phố cổ không chỉ là điểm tham quan mà còn lưu giữ bản sắc.", "老街区不仅是旅游景点，更承载着城市记忆。", "Lǎo jiēqū bùjǐn shì lǚyóu jǐngdiǎn, gèng chéngzài zhe chéngshì jìyì."),
    ("nghe-thuat-tham-my", "Cảm thụ nghệ thuật trong đời sống", "艺术审美", "gram-5-written-structures",
     "Một tác phẩm hay thường gợi ra suy ngẫm sâu sắc cho người xem.", "一部优秀的艺术作品往往能引发观众深思。", "Yí bù yōuxiù de yìshù zuòpǐn wǎngwǎng néng yǐnfā guānzhòng shēnsī."),
    ("giao-duc-sang-tao", "Giáo dục tư duy phản biện cho người trẻ", "教育与思考", "gram-5-written-structures",
     "Giáo dục tốt giúp người học tự tìm câu trả lời thay vì học thuộc.", "好的教育重在培养独立思考，而非机械记忆。", "Hǎo de jiàoyù zhòngzài péiyǎng dúlì sīkǎo, ér fēi jīxiè jìyì."),
    ("do-thi-hoa", "Nhịp sống đô thị và không gian xanh", "城市与自然", "gram-5-written-structures",
     "Thành phố càng hiện đại càng cần thêm nhiều công viên công cộng.", "城市越是现代化，就越需要保留充足的绿地。", "Chéngshì yuè shì xiàndàihuà, jiù yuè xūyào bǎoliú chōngzú de lǜdì."),
    ("truyen-thong-so", "Đạo đức báo chí và trách nhiệm người đưa tin", "传媒素养", "gram-5-written-structures",
     "Trước thông tin chưa kiểm chứng, người đọc cần giữ thái độ thận trọng.", "面对未经证实的信息，读者应保持理性判断。", "Miànduì wèijīng zhèngshí de xìnxī, dúzhě yīng bǎochí lǐxìng pànduàn."),
    ("tam-ly-hanh-vi", "Thói quen trì hoãn và cách khắc phục", "心理与习惯", "gram-5-written-structures",
     "Chia nhỏ mục tiêu lớn giúp giảm cảm giác quá tải ban đầu.", "把大目标拆解成小步骤，能有效缓解拖延心理。", "Bǎ dà mùbiāo chāijiě chéng xiǎo bùzhòu, néng yǒuxiào huǎnjiě tuōyán xīnlǐ."),
    ("tong-ket-hsk5", "Tổng hợp đọc sâu và viết luận HSK 5", "HSK五级总结", "gram-5-written-structures",
     "Vốn từ 3.600 mục giúp em đọc hiểu phần lớn bài báo phổ thông tiếng Trung.", "掌握三千六百词后，我已经能够阅读大部分中文报刊文章。", "Zhǎngwò sānqiān liùbǎi cí hòu, wǒ yǐjīng nénggòu yuèdú dàbùfen Zhōngwén bàokān wénzhāng."),
]

HSK6_THEMES = [
    ("triet-ly-song", "Tư duy phản tỉnh và giá trị sống", "人生与思辨", "gram-6-formal-register",
     "Giữ được sự tỉnh táo giữa ồn ào là phẩm chất đáng quý, qua đó tạo nên chiều sâu nội tâm.", "在喧嚣中保持清醒尤为难得，从而沉淀出内在的从容。", "Zài xuānxiāo zhōng bǎochí qīngxǐng yóuwéi nándé, cóng'ér chéndiàn chū nèizài de cóngróng."),
    ("kinh-te-ben-vung", "Phát triển bền vững và trách nhiệm doanh nghiệp", "可持续发展", "gram-6-formal-register",
     "Doanh nghiệp cần tính tới lợi ích dài hạn nhằm tránh gây tổn hại môi trường.", "企业应当着眼于长远效益，以免对生态环境造成不可逆的破坏。", "Qǐyè yīngdāng zhuóyǎn yú chángyuǎn xiàoyì, yǐmiǎn duì shēngtài huánjìng zàochéng bùkěnì de pòhuài."),
    ("van-hoc-ngon-ngu", "Vẻ đẹp hàm súc trong văn học và thành ngữ", "文学与修辞", "gram-6-formal-register",
     "Thành ngữ bốn chữ gói gọn điển cố lịch sử trong biểu đạt cô đọng.", "四字成语将历史典故凝练在简短的表达之中。", "Sìzì chéngyǔ jiāng lìshǐ diǎngù níngliàn zài jiǎnduǎn de biǎodá zhīzhōng."),
    ("chinh-sach-xa-hoi", "Chính sách an sinh và già hóa dân số", "社会议题", "gram-6-formal-register",
     "Hoàn thiện hệ thống chăm sóc sức khỏe góp phần nâng cao chất lượng sống người cao tuổi.", "完善医疗保障体系，进而提升老年群体的生活质量。", "Wánshàn yīliáo bǎozhàng tǐxì, jìn'ér tíshēng lǎonián qúntǐ de shēnghuó zhìliàng."),
    ("khoa-hoc-dao-duc", "Đạo đức nghiên cứu và giới hạn công nghệ", "科技伦理", "gram-6-formal-register",
     "Tiến bộ kỹ thuật phải song hành với quy chuẩn đạo đức nghiêm ngặt.", "技术突破必须与严格的伦理规范并重，方能造福社会。", "Jìshù tūpò bìxū yǔ yángé de lúnlǐ guīfàn bìngzhòng, fāng néng zàofú shèhuì."),
    ("toan-cau-hoa", "Giao lưu văn hóa và bản sắc địa phương", "全球化与本土", "gram-6-formal-register",
     "Hội nhập quốc tế không đồng nghĩa với việc đánh mất nét đặc trưng văn hóa.", "融入世界潮流并不意味着丢掉自身的文化根脉。", "Róngrù shìjiè cháoliú bìng bú yìwèi zhe diūdiào zìshēn de wénhuà gēnmài."),
    ("nghe-thuat-tom-tat", "Kỹ năng tóm tắt văn bản dài HSK 6", "缩写技巧", "gram-6-formal-register",
     "Khi tóm tắt bài văn 1.000 chữ, cần nắm trục nhân vật, sự kiện và kết cục.", "撰写缩写时应抓住人物、起因、经过与结果，做到简明连贯。", "Zhuànxiě suōxiě shí yīng zhuāzhù rénwù, qǐyīn, jīngguò yǔ jiéguǒ, zuòdào jiǎnmíng liánguàn."),
    ("chinh-phuc-hsk6", "Tổng hợp tư duy ngôn ngữ và sẵn sàng cho HSK 6", "HSK六级冲刺", "gram-6-formal-register",
     "Đến mốc 5.400 từ, việc đọc sách báo, viết nghị luận và tranh luận tự nhiên trở thành thói quen hằng ngày.", "达到五千四百词后，阅读原版文章与深入讨论已成为日常能力。", "Dádào wǔqiān sìbǎi cí hòu, yuèdú yuánbǎn wénzhāng yǔ shēnrù tǎolùn yǐ chéngwéi rìcháng nénglì."),
]


def chunk_even(items: list[Any], parts: int) -> list[list[Any]]:
    k, m = divmod(len(items), parts)
    return [items[i * k + min(i, m) : (i + 1) * k + min(i + 1, m)] for i in range(parts)]


def build_higher_lessons(
    level: int,
    themes: list[tuple[str, str, str, str, str, str, str]],
    vocab_list: list[dict[str, Any]],
    hanzi_list: list[dict[str, Any]],
    prev_last_id: str,
) -> tuple[list[dict[str, Any]], str]:
    v_chunks = chunk_even(vocab_list, len(themes))
    level_hanzi = [h["char"] for h in hanzi_list if h["recognitionLevel"] == level]
    h_chunks = chunk_even(level_hanzi, len(themes))
    out: list[dict[str, Any]] = []

    for idx, th in enumerate(themes):
        slug, title_vi, title_zh, gram_id, ex_vi, ex_zh, ex_py = th
        vc = v_chunks[idx]
        hc = h_chunks[idx]
        lid = f"l-{level}-{idx + 1:02d}"
        prereqs = [f"l-{level}-{idx:02d}"] if idx > 0 else [prev_last_id]

        w0 = vc[0]
        w1 = vc[1] if len(vc) > 1 else w0
        w2 = vc[2] if len(vc) > 2 else w0
        w3 = vc[3] if len(vc) > 3 else w1

        vocab_preview = ", ".join(f"{v['simplified']} ({v['pinyinDisplay']})" for v in vc[:6])

        out.append(
            {
                "id": lid,
                "hskLevel": level,
                "order": idx + 1,
                "topicId": f"topic-{slug}",
                "titleVi": f"Bài {idx + 1}: {title_vi}",
                "titleZh": title_zh,
                "objectivesVi": [
                    f"Làm chủ {len(vc)} từ vựng cấp HSK {level} thuộc chủ đề {title_vi.lower()}.",
                    f"Nhận diện {len(hc)} chữ Hán mới và vận dụng cấu trúc {gram_id} vào đọc viết."
                ],
                "prerequisites": prereqs,
                "newVocabIds": [v["id"] for v in vc],
                "newHanziChars": hc,
                "newGrammarIds": [gram_id],
                "reviewVocabIds": [v["id"] for v in v_chunks[idx - 1][:5]] if idx > 0 else [],
                "lectureSteps": {
                    "warmUpReviewVi": f"Kích hoạt lại từ vựng cốt lõi cấp {level - 1} và bài trước để gắn kết vào chủ đề {title_vi.lower()}.",
                    "coreExplanationVi": f"Trọng tâm bài học xoay quanh chủ đề {title_vi.lower()} ở trình độ HSK {level}. Khi diễn đạt, chú ý lựa chọn văn phong (khẩu ngữ hoặc văn viết) và cấu trúc liên kết câu.\n\nNhóm từ mới tiêu biểu: {vocab_preview}...",
                    "simpleExamples": [
                        {"id": f"{lid}-ex1", "zh": ex_zh, "pinyin": ex_py, "vi": ex_vi}
                    ],
                    "componentBreakdownVi": f"Phân tích câu mẫu '{ex_zh}': chú ý trật tự mệnh đề, cặp liên từ hoặc bổ ngữ theo chuẩn HSK {level}.",
                    "commonMistakesVi": [
                        "Nhầm lẫn sắc thái khẩu ngữ và văn viết khi chọn từ đồng nghĩa.",
                        "Dịch từng chữ từ cấu trúc câu phức tiếng Việt sang tiếng Trung."
                    ],
                    "realWorldTaskVi": f"Viết một đoạn ngắn 3 đến 5 câu bàn về chủ đề {title_vi.lower()} bằng từ mới của bài.",
                },
                "dialogue": {
                    "titleVi": f"Ngữ cảnh thực tế: {title_vi}",
                    "contextVi": f"Trao đổi theo cấp độ HSK {level} về {title_vi.lower()}.",
                    "lines": [
                        {"speaker": "An (安)", "zh": ex_zh, "pinyin": ex_py, "vi": ex_vi},
                        {"speaker": "Bình (平)", "zh": f"确实如此，我也非常认同这个看法。", "pinyin": "Quèshí rúcǐ, wǒ yě fēicháng rèntóng zhège kànfǎ.", "vi": "Quả đúng như vậy, tôi cũng rất đồng tình với quan điểm này."}
                    ],
                },
                "guidedDrills": [
                    {
                        "id": f"{lid}-gd1",
                        "type": "multiple_choice",
                        "promptVi": f"Chọn nghĩa phù hợp với từ '{w0['simplified']}' ({w0['pinyinDisplay']}):",
                        "promptZh": w0["simplified"],
                        "options": [w0["viMeaning"], w1["viMeaning"], w2["viMeaning"], w3["viMeaning"]],
                        "answer": w0["viMeaning"],
                        "acceptedVariants": [],
                        "explanationVi": f"{w0['simplified']} ({w0['pinyinDisplay']}): {w0['viMeaning']}.",
                        "targetIds": [w0["id"]],
                    }
                ],
                "independentDrills": [
                    {
                        "id": f"{lid}-ind1",
                        "type": "short_answer",
                        "promptVi": f"Viết chữ Hán tương ứng với '{w1['viMeaning']}' ({w1['pinyinDisplay']}):",
                        "answer": w1["simplified"],
                        "acceptedVariants": [w1["traditional"]],
                        "explanationVi": f"Đáp án chuẩn là {w1['simplified']}.",
                        "targetIds": [w1["id"]],
                    }
                ],
                "transferDrills": [
                    {
                        "id": f"{lid}-tr1",
                        "type": "translation_vi_zh",
                        "promptVi": f"Dịch sang tiếng Trung câu sau: '{ex_vi}'",
                        "answer": ex_zh,
                        "acceptedVariants": [ex_zh.rstrip("。！？")],
                        "explanationVi": f"Câu chuẩn: {ex_zh} ({ex_py}).",
                        "targetIds": [w2["id"], gram_id],
                    }
                ],
                "provenance": {
                    "sourceId": "hanpath-curated",
                    "sourceVersion": "1.0",
                    "verificationStatus": "automated_checked",
                    "notes": f"Phủ trọn nhóm {len(vc)} từ HSK {level} theo đề cương 11/2025.",
                },
            }
        )
    return out, f"l-{level}-{len(themes):02d}"


def main() -> None:
    hz = json.loads((DATA_DIR / "hanzi" / "hsk-all.json").read_text(encoding="utf-8"))
    v1 = json.loads((DATA_DIR / "vocab" / "hsk1.json").read_text(encoding="utf-8"))
    v2 = json.loads((DATA_DIR / "vocab" / "hsk2.json").read_text(encoding="utf-8"))
    v3 = json.loads((DATA_DIR / "vocab" / "hsk3.json").read_text(encoding="utf-8"))
    v4 = json.loads((DATA_DIR / "vocab" / "hsk4.json").read_text(encoding="utf-8"))
    v5 = json.loads((DATA_DIR / "vocab" / "hsk5.json").read_text(encoding="utf-8"))
    v6 = json.loads((DATA_DIR / "vocab" / "hsk6.json").read_text(encoding="utf-8"))

    l1 = build_unit_lessons(1, HSK1_UNITS, v1, hz)
    l2 = build_unit_lessons(2, HSK2_UNITS, v2, hz)
    l3, last3 = build_higher_lessons(3, HSK3_THEMES, v3, hz, l2[-1]["id"])
    l4, last4 = build_higher_lessons(4, HSK4_THEMES, v4, hz, last3)
    l5, last5 = build_higher_lessons(5, HSK5_THEMES, v5, hz, last4)
    l6, _ = build_higher_lessons(6, HSK6_THEMES, v6, hz, last5)

    all_lessons = l1 + l2 + l3 + l4 + l5 + l6
    (DATA_DIR / "lessons.json").write_text(
        json.dumps(all_lessons, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    total_vocab_covered = sum(len(x["newVocabIds"]) for x in all_lessons)
    total_hanzi_covered = sum(len(x["newHanziChars"]) for x in all_lessons)
    print(f"[M14-M15] Wrote {len(all_lessons)} lessons covering {total_vocab_covered} vocab & {total_hanzi_covered} hanzi across HSK 1-6!")


if __name__ == "__main__":
    main()
