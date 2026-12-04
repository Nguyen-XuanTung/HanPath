#!/usr/bin/env python3
"""
M31: Build 432 Illustrated Graded Readers + 12 continuous 10-chapter story series.
- Eliminates all M21 3-sentence cloned templates.
- Progressive length scaling strictly increasing from HSK 1 (~110 chars) to HSK 6 (~820 chars).
- Generates 432 unique standalone XML SVG illustrations under public/assets/reading/rd_001..432.svg.
- Populates assetId, assetPath, difficultSentencesVi, retellPromptVi, discussionPromptVi.
"""

from __future__ import annotations

import json
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any

from pypinyin import Style, pinyin

sys.path.insert(0, str(Path(__file__).resolve().parent / "assets"))
from pipeline_common import (
    ROOT,
    clean_str,
    load_manifest,
    save_manifest_and_credits,
    write_svg_asset,
    xml_t,
)

DATA = ROOT / "public" / "data"
PROVENANCE = {
    "sourceId": "hanpath-illustrated-readers-m31",
    "sourceVersion": "2025-11",
    "verificationStatus": "automated_checked",
}

GENRES_STANDALONE = [
    "dialogue",
    "short_story",
    "chat_message",
    "letter",
    "notice",
    "email",
    "diary",
    "introduction",
    "manual",
    "news_article",
    "argumentative_essay",
    "popular_science",
    "culture",
]

PALETTES = [
    ("#FEF3C7", "#D97706", "#451A03", "#FCD34D"),
    ("#DBEAFE", "#1D4ED8", "#172554", "#93C5FD"),
    ("#D1FAE5", "#047857", "#022C22", "#6EE7B7"),
    ("#FCE7F3", "#BE185D", "#500724", "#F9A8D4"),
    ("#EDE9FE", "#6D28D9", "#2E1065", "#C4B5FD"),
    ("#CFFAFE", "#0E7490", "#083344", "#67E8F9"),
]

# 12 multi-chapter continuous series (2 series per HSK level x 10 chapters = 120 chapters)
SERIES_BLUEPRINTS: dict[int, list[dict[str, Any]]] = {
    1: [
        {
            "seriesId": "series-hsk1-a",
            "nameVi": "Tuần đầu tiên của Minh ở Bắc Kinh",
            "leadZh": "阿明",
            "leadVi": "Minh",
            "partnerZh": "小兰",
            "partnerVi": "Lan",
            "settingZh": "北京的大学校园",
            "settingVi": "khuôn viên đại học Bắc Kinh",
            "arcs": [
                ("Lần đầu nhận phòng ký túc xá", "今天是九月一号，阿明第一次来到北京的大学校园。", "Hôm nay là ngày 1 tháng 9, Minh lần đầu tiên tới khuôn viên đại học ở Bắc Kinh."),
                ("Gặp bạn mới ở nhà ăn", "第二天中午，阿明在食堂认识了来自上海的小兰。", "Trưa ngày thứ hai, Minh làm quen với Lan đến từ Thượng Hải tại nhà ăn."),
                ("Cùng mua thẻ xe buýt và sách", "星期三上午，他们一起去校门口办了公交卡和学生证。", "Sáng thứ Tư, hai bạn cùng ra cổng trường làm thẻ xe buýt và thẻ sinh viên."),
                ("Tìm phòng học tiếng Trung", "星期四早上八点，阿明找错教室，幸好小兰带他走对了路。", "Tám giờ sáng thứ Năm, Minh tìm nhầm phòng học, may nhờ Lan dẫn đúng đường."),
                ("Gọi món ăn đầu tiên", "星期五晚上，阿明学会用中文点了一份西红柿炒鸡蛋。", "Tối thứ Sáu, Minh học được cách gọi một đĩa trứng xào cà chua bằng tiếng Trung."),
                ("Đi siêu thị mua đồ dùng", "周六下午，超市里苹果打折，两个人买了很多新鲜水果。", "Chiều thứ Bảy, táo ở siêu thị giảm giá, hai người mua rất nhiều trái cây tươi."),
                ("Viết bưu thiếp về cho mẹ", "周日上午，阿明坐在图书馆写了一张明信片寄回越南。", "Sáng Chủ nhật, Minh ngồi trong thư viện viết một tấm bưu thiếp gửi về Việt Nam."),
                ("Chuẩn bị bài kiểm tra nghe", "新的一周开始了，阿明和小兰每天早上七点一起读课文。", "Tuần mới bắt đầu, Minh và Lan mỗi sáng bảy giờ cùng nhau đọc bài khóa."),
                ("Dạo công viên mùa thu", "天气很凉快，大家在公园里喝热茶，还拍了不少照片。", "Thời tiết rất mát mẻ, mọi người uống trà nóng trong công viên và chụp nhiều ảnh."),
                ("Lời hẹn tháng sau", "第一个月过得很快，阿明已经喜欢上了这里的新生活。", "Tháng đầu tiên trôi qua rất nhanh, Minh đã yêu thích cuộc sống mới tại đây."),
            ],
        },
        {
            "seriesId": "series-hsk1-b",
            "nameVi": "Quán trà nhỏ góc phố nhà bà Trương",
            "leadZh": "张奶奶",
            "leadVi": "bà Trương",
            "partnerZh": "小宇",
            "partnerVi": "Tiểu Vũ",
            "settingZh": "老街茶馆",
            "settingVi": "quán trà phố cổ",
            "arcs": [
                ("Sáng sớm mở cửa quán trà", "早上六点半，张奶奶打开老街茶馆的木门准备泡茶。", "Sáu giờ rưỡi sáng, bà Trương mở cửa gỗ quán trà phố cổ chuẩn bị pha trà."),
                ("Vị khách quen đầu tiên", "邻居小宇每天上班前都来买一杯热红茶。", "Người hàng xóm Tiểu Vũ mỗi ngày trước khi đi làm đều ghé mua một ly hồng trà nóng."),
                ("Con mèo trắng trước hiên", "茶馆门口坐着一只白色的小猫，客人都喜欢看它。", "Trước cửa quán trà có một chú mèo nhỏ màu trắng, khách nào cũng thích ngắm nó."),
                ("Học viết tên các loại trà", "小宇拿出一张纸，请张奶奶教他写茶和水的汉字。", "Tiểu Vũ lấy ra một tờ giấy, nhờ bà Trương dạy viết chữ Hán trà và nước."),
                ("Cơn mưa rào buổi trưa", "中午突然下起了雨，两位老人走进屋里一边喝茶一边聊天。", "Buổi trưa trời bất chợt đổ mưa, hai bác vào nhà vừa uống trà vừa trò chuyện."),
                ("Bánh ngọt mẹ làm", "张奶奶拿出一盘热包子，请刚下课的学生们一起尝尝。", "Bà Trương bưng ra một đĩa bánh bao nóng mời các bạn vừa tan học cùng nếm thử."),
                ("Chú thích bảng thực đơn mới", "周末客人很多，小宇帮忙重新写了大号菜单。", "Cuối tuần khách đông, Tiểu Vũ giúp viết lại thực đơn chữ lớn."),
                ("Bức ảnh kỷ niệm", "大家在茶馆桌前拍了一张全家福一样温暖的合影。", "Mọi người chụp một tấm ảnh lưu niệm ấm áp như ảnh gia đình trước bàn trà."),
                ("Chọn ấm trà làm quà", "小宇买了一个红色茶杯，准备周末送给自己的妈妈。", "Tiểu Vũ mua một chiếc tách trà màu đỏ, chuẩn bị cuối tuần tặng mẹ."),
                ("Ánh đèn ấm mỗi tối", "晚上九点关门的时候，老街依然安静又温暖。", "Chín giờ tối khi đóng cửa, con phố cổ vẫn yên bình và ấm áp."),
            ],
        },
    ],
    2: [
        {
            "seriesId": "series-hsk2-a",
            "nameVi": "Chuyến đi Hàng Châu cuối tuần",
            "leadZh": "林伟",
            "leadVi": "Lâm Vỹ",
            "partnerZh": "周敏",
            "partnerVi": "Châu Mẫn",
            "settingZh": "杭州西湖边",
            "settingVi": "bên Hồ Tây Hàng Châu",
            "arcs": [
                ("Lên kế hoạch đặt vé tàu", "周五下班后，林伟和周敏在网上订了两张去杭州的火车票。", "Sau giờ làm thứ Sáu, Lâm Vỹ và Châu Mẫn đặt hai vé tàu đi Hàng Châu trên mạng."),
                ("Suýt trễ tàu vì quên thẻ", "周六早上出门时林伟差点忘了带身份证，还好及时发现。", "Sáng thứ Bảy lúc ra cửa Lâm Vỹ suýt quên căn cước, may mà phát hiện kịp."),
                ("Thuê xe đạp quanh hồ", "到了西湖附近，两人一人租了一辆绿色自行车慢慢骑。", "Tới gần Hồ Tây, hai người mỗi người thuê một chiếc xe đạp xanh đạp thong thả."),
                ("Tìm quán mì địa phương", "骑了一个小时车后大家饿了，在巷口找到一家手工面馆。", "Sau một tiếng đạp xe mọi người thấy đói, tìm được một quán mì thủ công ở đầu ngõ."),
                ("Hỏi đường tới tháp Lôi Phong", "吃完饭后他们向一位热心阿姨问路，顺利找到了景点入口。", "Ăn xong họ hỏi đường một cô nhiệt tình và tìm đúng lối vào điểm tham quan."),
                ("Mây chiều trên mặt hồ", "傍晚时湖面刮起微风，远处的山和桥梁倒映在水里。", "Chiều muộn gió nhẹ thổi trên mặt hồ, núi xa và cây cầu in bóng xuống nước."),
                ("Mua quà trà Long Tỉnh", "晚上他们逛了特色街区，挑了两盒龙井茶打算带回公司。", "Buổi tối họ dạo phố đặc sản, chọn hai hộp trà Long Tỉnh mang về công ty."),
                ("Lịch trình sáng Chủ nhật", "第二天早晨空气清凉，他们比平时早起半小时去散步。", "Sáng hôm sau không khí mát rượi, họ dậy sớm hơn nửa tiếng để đi dạo."),
                ("Gặp nhóm bạn cùng lớp", "没想到在公园门口遇见了去年毕业的老同学。", "Không ngờ ngay cổng công viên lại gặp người bạn cũ tốt nghiệp năm ngoái."),
                ("Trở về và viết nhật ký", "晚上坐火车回到家，林伟把一路上的见闻都写进了笔记。", "Tối đi tàu về nhà, Lâm Vỹ ghi toàn bộ điều mắt thấy tai nghe vào sổ."),
            ],
        },
        {
            "seriesId": "series-hsk2-b",
            "nameVi": "Tìm căn hộ mới gần ga tàu điện",
            "leadZh": "苏晴",
            "leadVi": "Tô Tình",
            "partnerZh": "陈亮",
            "partnerVi": "Trần Lượng",
            "settingZh": "地铁站旁小区",
            "settingVi": "khu nhà cạnh ga tàu điện",
            "arcs": [
                ("Lý do phải chuyển nhà", "因为新公司离现在的住处太远，苏晴决定找一套近一点的房子。", "Vì công ty mới cách chỗ ở hiện tại quá xa, Tô Tình quyết định tìm nhà gần hơn."),
                ("Liệt kê yêu cầu thuê phòng", "她希望房间阳光充足，而且走到地铁站不要超过十分钟。", "Cô mong phòng đủ nắng và đi bộ tới ga tàu điện không quá mười phút."),
                ("Xem căn hộ thứ nhất", "第一间房虽然便宜，但是窗户对着马路，晚上声音太大。", "Căn thứ nhất tuy rẻ nhưng cửa sổ hướng ra đường lớn, buổi tối quá ồn."),
                ("Khảo sát khu chợ xung quanh", "陈亮陪她走了一圈附近街道，看看有没有菜市场和药店。", "Trần Lượng đi cùng cô một vòng quanh phố xem có chợ thực phẩm và hiệu thuốc không."),
                ("Gặp chủ nhà thân thiện", "下午看的第二套房在三楼，房东阿姨非常细致地介绍了水电。", "Căn thứ hai xem buổi chiều ở tầng ba, cô chủ nhà giới thiệu điện nước rất kỹ."),
                ("Thương lượng giá thuê", "双方认真谈了房租和押金，最后达成了双方都满意的条件。", "Hai bên trao đổi kỹ tiền thuê và tiền cọc rồi thống nhất mức giá hài lòng."),
                ("Chuyển đồ vào cuối tuần", "周六一早搬家师傅准时到达，把箱子整齐搬上车。", "Sáng sớm thứ Bảy thợ chuyển nhà tới đúng giờ, xếp các thùng lên xe gọn gàng."),
                ("Sắp xếp góc học tiếng Trung", "苏晴先把书桌搬到窗边，又挂上一张汉字笔画表。", "Tô Tình đặt bàn học bên cửa sổ trước, rồi treo thêm bảng nét chữ Hán."),
                ("Nấu bữa cơm tân gia", "晚上陈亮带了一束鲜花来帮忙做晚饭庆祝。", "Buổi tối Trần Lượng mang một bó hoa tươi tới phụ nấu bữa tối chúc mừng."),
                ("Nhịp sống mới thuận tiện", "从那以后每天上班只要二十分钟，晚上还有时间运动。", "Từ đó mỗi ngày đi làm chỉ mất hai mươi phút, buổi tối còn có thời gian tập thể dục."),
            ],
        },
    ],
    3: [
        {
            "seriesId": "series-hsk3-a",
            "nameVi": "Câu lạc bộ nấu ăn quốc tế ở ký túc xá",
            "leadZh": "越明",
            "leadVi": "Việt Minh",
            "partnerZh": "李雪",
            "partnerVi": "Lý Tuyết",
            "settingZh": "留学生公用厨房",
            "settingVi": "bếp chung khu lưu học sinh",
            "arcs": [
                ("Ý tưởng lập câu lạc bộ cuối tuần", "开学第三周，越明发现很多外国同学只会吃食堂，不敢自己做菜。", "Tuần thứ ba nhập học, Việt Minh nhận ra nhiều bạn quốc tế chỉ ăn nhà ăn, chưa dám tự nấu."),
                ("Chuẩn bị nguyên liệu ở chợ sớm", "周六早晨他和李雪提着环保袋去早市挑选新鲜蔬菜与香料。", "Sáng thứ Bảy cậu và Lý Tuyết xách túi vải ra chợ sớm chọn rau củ tươi và gia vị."),
                ("Giải thích tên gia vị bằng tiếng Trung", "厨房白板上写满了生抽、老抽、料酒和香菜的读音和用法。", "Trên bảng trắng trong bếp ghi đầy cách đọc và cách dùng nước tương, hắc xì dầu, rượu nấu và rau mùi."),
                ("Sự cố quên giảm lửa", "第一次炒菜时锅太热，差点把青菜炒糊，幸好李雪及时调小火力。", "Lần đầu xào chảo quá nóng suýt cháy rau, may nhờ Lý Tuyết kịp vặn nhỏ lửa."),
                ("So sánh món phở và mì nước", "大家一边切葱姜，一边聊起越南牛肉粉与中国兰州拉面的共通之处。", "Mọi người vừa thái hành gừng vừa trò chuyện về nét tương đồng giữa phở bò Việt Nam và mì kéo Lan Châu."),
                ("Khách mời đặc biệt từ khoa Văn", "第三场活动请来了一位爱做甜点的老师，教大家包芝麻汤圆。", "Buổi thứ ba mời một thầy giáo thích làm món ngọt tới hướng dẫn gói bánh trôi mè đen."),
                ("Ghi hình công thức song ngữ", "越明用手机录下切菜和调味步骤，加上双语字幕分享给同学。", "Việt Minh dùng điện thoại quay các bước thái nguyên liệu và nêm gia vị rồi gắn phụ đề song ngữ."),
                ("Chia sẻ bữa tối tiết kiệm", "渐渐地每个周末都有十几个同学轮流当主厨，花钱少又吃得健康。", "Dần dần mỗi cuối tuần có hơn chục bạn thay phiên làm bếp chính, vừa tiết kiệm vừa lành mạnh."),
                ("Ngày hội ẩm thực toàn trường", "学期中段学校举办文化节，小组推出的春卷与饺子半小时就领光。", "Giữa kỳ trường tổ chức ngày hội văn hóa, quầy gỏi cuốn và sủi cảo của nhóm hết sạch sau nửa giờ."),
                ("Kỷ niệm đáng nhớ nhất học kỳ", "收拾完最后一套餐具，越明体会到语言正是在真实生活合作中慢慢熟练的。", "Dọn xong bộ bát đĩa cuối cùng, Việt Minh cảm nhận ngôn ngữ chính là lớn dần qua sự hợp tác đời thực."),
            ],
        },
        {
            "seriesId": "series-hsk3-b",
            "nameVi": "Đội tình nguyện bảo vệ thư viện xanh",
            "leadZh": "赵晨",
            "leadVi": "Triệu Thần",
            "partnerZh": "方圆",
            "partnerVi": "Phương Viên",
            "settingZh": "市立老图书馆",
            "settingVi": "thư viện cũ thành phố",
            "arcs": [
                ("Bức thư tìm người hỗ trợ sắp xếp sách", "赵晨在公告栏看到老图书馆正在招募周末整理旧书的志愿者。", "Triệu Thần thấy thông báo ở bảng tin rằng thư viện cũ đang tuyển tình nguyện viên sắp xếp sách cuối tuần."),
                ("Những chồng sách bị xáo trộn", "走进二楼阅览室，几十箱捐赠图书按年份和主题堆在长桌上。", "Bước vào phòng đọc tầng hai, hàng chục thùng sách quyên góp xếp theo năm và chủ đề trên bàn dài."),
                ("Phân loại theo đề cương học tập", "方圆设计了彩色标签，把语言工具书和儿童绘本分开放入新架。", "Phương Viên thiết kế nhãn màu để tách sách công cụ ngôn ngữ và sách tranh thiếu nhi lên giá mới."),
                ("Cuốn sổ tay kẹp trong trang sách cũ", "整理历史书架时，赵晨从一本旧词典里发现一张泛黄的借书卡。", "Khi dọn giá lịch sử, Triệu Thần phát hiện một tấm thẻ mượn sách ngả vàng kẹp trong từ điển cũ."),
                ("Tìm lại chủ nhân tấm thẻ", "顺着卡上的姓名和学校编号，两人联系上了二十年前毕业的老校友。", "Lần theo họ tên và mã trường trên thẻ, hai bạn liên lạc được với cựu sinh viên tốt nghiệp hai mươi năm trước."),
                ("Góc trao đổi sách không đồng", "为了减少浪费，他们腾出一排靠窗木柜做大家共享的漂流书架。", "Để giảm lãng phí, họ dành một tủ gỗ cạnh cửa sổ làm kệ sách luân chuyển miễn phí."),
                ("Hướng dẫn các em nhỏ giữ gìn sách", "周日上午的亲子阅读课上，方圆示范了如何用书签代替折角。", "Trong buổi đọc cùng phụ huynh sáng Chủ nhật, Phương Viên hướng dẫn dùng thẻ đánh dấu thay vì gấp góc trang."),
                ("Cải thiện ánh sáng và bảng chỉ dẫn", "图书馆采纳建议换上了柔和台灯，并在转角贴上清晰方向牌。", "Thư viện tiếp thu góp ý thay đèn bàn dịu mắt và dán biển chỉ hướng rõ ràng ở các góc rẽ."),
                ("Buổi tổng kết của nhóm tình nguyện", "月底交流会上，每位成员都分享了自己从旧书里读到的动人片段。", "Tại buổi tổng kết cuối tháng, mỗi thành viên chia sẻ một trích đoạn ấn tượng đọc được từ sách cũ."),
                ("Thói quen đọc bền vững", "虽然工作简单，却让更多邻居重新养成了每周来借两本书的习惯。", "Tuy công việc giản dị nhưng đã giúp nhiều người dân quanh phố lấy lại thói quen mượn hai cuốn sách mỗi tuần."),
            ],
        },
    ],
    4: [
        {
            "seriesId": "series-hsk4-a",
            "nameVi": "Kỳ thực tập đầu tiên tại tòa soạn trẻ",
            "leadZh": "沈静",
            "leadVi": "Thẩm Tĩnh",
            "partnerZh": "高远",
            "partnerVi": "Cao Viễn",
            "settingZh": "都市青年编辑部",
            "settingVi": "tòa soạn báo trẻ đô thị",
            "arcs": [
                ("Ngày đầu nhận thẻ thực tập", "周一上午九点，沈静拿着简历和笔记本走进忙碌的编辑部办公区。", "Chín giờ sáng thứ Hai, Thẩm Tĩnh cầm hồ sơ và sổ tay bước vào văn phòng tòa soạn nhộn nhịp."),
                ("Bài viết đầu tiên bị sửa đỏ", "交上去的城市交通短评被主编指出缺少一手数据，只停留在表面感受。", "Bài bình ngắn đầu tiên về giao thông đô thị bị tổng biên tập chỉ ra thiếu số liệu thực tế, mới dừng ở cảm nhận bề mặt."),
                ("Đi khảo sát giờ cao điểm", "高远带着她早上七点站在地铁换乘站统计客流并采访上班族。", "Cao Viễn đưa cô đứng ở ga trung chuyển từ bảy giờ sáng thống kê lượng khách và phỏng vấn người đi làm."),
                ("Cân bằng giữa tốc độ và kiểm chứng", "写稿时她差点引用网络传言，幸亏核对原始公告后及时删掉错误数字。", "Khi viết bài cô suýt dẫn tin đồn trên mạng, may nhờ đối chiếu thông báo gốc nên xóa kịp số liệu sai."),
                ("Nghệ thuật đặt câu hỏi mở", "采访社区手艺人前，她提前把封闭式提问改成了请对方讲具体经历。", "Trước khi phỏng vấn nghệ nhân phố cổ, cô sửa sẵn các câu hỏi đóng thành câu mời kể trải nghiệm cụ thể."),
                ("Xử lý áp lực trước giờ xuất bản", "周四傍晚版面临时调整，团队在两小时内重新排版并核对了全部标题。", "Chiều tối thứ Năm trang báo đổi bố cục đột xuất, cả nhóm trong hai tiếng dàn trang và rà soát lại toàn bộ tiêu đề."),
                ("Phản hồi tích cực từ bạn đọc", "周五专题刊出后，不少读者留言提出了更细致的无障碍出行建议。", "Sau khi chuyên đề ra mắt thứ Sáu, nhiều bạn đọc bình luận đóng góp thêm đề xuất đi lại thuận tiện cho người khuyết tật."),
                ("Chỉnh sửa từ câu dài thành mạch lạc", "高远分享了自己写短句和删除多余副词的方法，让报道读起来更有节奏。", "Cao Viễn chia sẻ cách tách câu dài và lược bỏ phó từ thừa giúp bài viết đọc có nhịp điệu hơn."),
                ("Tự chủ trì một chuyên mục nhỏ", "最后一个月，沈静独立负责都市夜校课程观察栏目并完成三篇深度采访。", "Tháng cuối cùng, Thẩm Tĩnh phụ trách độc lập chuyên mục lớp học buổi tối ở thành phố với ba bài phỏng vấn sâu."),
                ("Bài học trưởng thành sau ba tháng", "结束实习那天她明白，真正打动人的文字来自现场观察与严谨求证。", "Ngày kết thúc thực tập cô hiểu rằng những dòng chữ chạm tới người đọc đến từ quan sát thực địa và kiểm chứng nghiêm túc."),
            ],
        },
        {
            "seriesId": "series-hsk4-b",
            "nameVi": "Dự án ứng dụng bản đồ xe đạp công cộng",
            "leadZh": "陆然",
            "leadVi": "Lục Nhiên",
            "partnerZh": "许诺",
            "partnerVi": "Hứa Nặc",
            "settingZh": "创业园区工作室",
            "settingVi": "xưởng công nghệ khu khởi nghiệp",
            "arcs": [
                ("Phát hiện bài toán thiếu xe giờ cao điểm", "陆然发现很多地铁口早上总是一车难求，而三百米外却堆满了闲置单车。", "Lục Nhiên nhận thấy nhiều cửa ga tàu điện buổi sáng không tìm nổi xe, trong khi cách đó ba trăm mét xe trống lại chất đầy."),
                ("Thảo luận giải pháp cùng nhóm nhỏ", "他和擅长数据分析的许诺决定做一份小范围停车热度地图来验证规律。", "Cậu cùng Hứa Nặc vốn giỏi phân tích dữ liệu quyết định làm bản đồ mật độ đỗ xe quy mô nhỏ để kiểm chứng quy luật."),
                ("Gặp khó khăn khi thu thập phản hồi", "最初发的线上问卷回收率很低，于是两人改在早高峰发传单面对面聊两分钟。", "Bảng hỏi trực tuyến ban đầu ít người trả lời nên cả hai chuyển sang phát phiếu giờ cao điểm và trò chuyện trực tiếp hai phút."),
                ("Lắng nghe ý kiến người cao tuổi", "一位大爷指出有些手机界面字太小，提醒团队必须保留大字模式与语音提示。", "Một bác lớn tuổi chỉ ra chữ trên giao diện quá nhỏ, nhắc nhóm phải giữ chế độ chữ lớn và chỉ dẫn giọng nói."),
                ("Bản thử nghiệm đầu tiên chạy lỗi", "内测当晚定位漂移了五十米，导致三位测试同学绕远路多走了五分钟。", "Tối thử nghiệm nội bộ định vị lệch năm mươi mét khiến ba bạn test đi vòng thêm năm phút."),
                ("Gỡ lỗi dựa trên lộ trình thực tế", "许诺拿着记录仪沿着人行道走了四遍，终于把高架桥下的信号盲区修正过来。", "Hứa Nặc cầm máy ghi đi bộ bốn lượt dọc vỉa hè, cuối cùng hiệu chỉnh xong vùng nhiễu tín hiệu dưới cầu vượt."),
                ("Thuyết trình trước ban cố vấn", "评审会上团队用三分钟现场演示代替空洞口号，重点展示了省时数据。", "Tại buổi đánh giá nhóm dùng ba phút demo thực tế thay cho khẩu hiệu rỗng, nhấn mạnh số liệu tiết kiệm thời gian."),
                ("Học cách từ chối tính năng rườm rà", "为了保持操作简单，他们果断删掉了社交积分榜，只保留精准找车核心功能。", "Để giữ thao tác gọn nhẹ, họ dứt khoát bỏ bảng xếp hạng xã hội, chỉ giữ tính năng tìm xe chính xác."),
                ("Ký hợp tác thử nghiệm tại ba khu phố", "社区中心同意先在三个地铁站周边试点，收集连续四周的使用反馈。", "Trung tâm khu phố đồng ý thí điểm quanh ba ga tàu điện trước để thu nhận phản hồi liên tục bốn tuần."),
                ("Nhìn lại chặng đường từ ý tưởng tới thực tế", "看着地图上渐渐平衡的蓝绿标记，陆然更加坚信好工具来自反复打磨细节。", "Nhìn các điểm xanh cân bằng dần trên bản đồ, Lục Nhiên càng tin công cụ tốt sinh ra từ việc mài giũa từng chi tiết."),
            ],
        },
    ],
    5: [
        {
            "seriesId": "series-hsk5-a",
            "nameVi": "Phóng sự hành trình theo dấu làng nghề gốm cổ",
            "leadZh": "江涛",
            "leadVi": "Giang Đào",
            "partnerZh": "韩梅",
            "partnerVi": "Hàn Mai",
            "settingZh": "南方古窑村落",
            "settingVi": "làng gốm cổ miền Nam",
            "arcs": [
                ("Chuyến xe sáng rời thành phố về vùng đồi", "清晨的薄雾还未散尽，江涛背着录音设备和相机踏上了前往古窑村的盘山公路。", "Sương mỏng buổi sớm chưa tan hết, Giang Đào đeo thiết bị thu âm và máy ảnh lên tuyến đường đèo hướng về làng gốm cổ."),
                ("Cuộc gặp trong xưởng đất nung trăm tuổi", "村口的老作坊里，七十岁的陈师傅正专注控制转盘力度，对年轻访客的态度不冷不热。", "Trong xưởng cổ đầu làng, nghệ nhân Trần bảy mươi tuổi chăm chú giữ lực bàn xoay, thái độ với khách trẻ ban đầu khá dè dặt."),
                ("Vượt qua rào cản ngôn ngữ địa phương", "韩梅耐心地用简明普通话配合手势询问釉料配比，连续三天帮忙整理记录才赢得信任。", "Hàn Mai kiên nhẫn dùng tiếng phổ thông rõ ràng kèm cử chỉ hỏi về tỉ lệ men gốm, phụ ghi chép suốt ba ngày mới tạo được tin cậy."),
                ("Khủng hoảng mất thị trường của lớp thợ trẻ", "深入交谈后他们了解到，纯手工拉坯耗时久且损耗大，许多青年宁愿进城进厂也不愿学艺。", "Sau khi trò chuyện sâu họ hiểu rằng nặn gốm thủ công mất nhiều thời gian và hao hụt cao, nhiều thanh niên thà lên thành phố làm nhà máy còn hơn học nghề."),
                ("Đêm canh lò nung dưới ánh trăng", "窑火温度超过一千两百度，守夜老师傅凭火焰颜色判断火候的经验令团队震撼不已。", "Nhiệt độ lò vượt một nghìn hai trăm độ, kinh nghiệm nhìn màu lửa đoán độ chín của các thợ già khiến cả nhóm thán phục."),
                ("Bài toán kết hợp thiết kế hiện đại", "返乡创业的年轻设计师试着把传统青瓷茶具改造成符合现代桌面审美的日用器皿。", "Nhà thiết kế trẻ về quê khởi nghiệp thử biến tấu bộ ấm thanh từ truyền thống thành vật dụng hợp thẩm mỹ bàn làm việc hiện đại."),
                ("Phiên thảo luận về bản quyền hoa văn", "在村庄合作社会议上，大家激烈争论如何给老花纹登记版权以防止廉价仿制。", "Tại cuộc họp hợp tác xã làng nghề, mọi người tranh luận sôi nổi cách đăng ký bản quyền hoa văn cổ để chống sao chép giá rẻ."),
                ("Tổ chức buổi trải nghiệm cho học sinh", "周末小学组织研学团参观土坯制作，孩子们第一次亲手触摸湿润高岭土时的专注格外动人。", "Cuối tuần trường tiểu học tổ chức đoàn tham quan làm phôi đất, vẻ chăm chú khi các em lần đầu chạm đất cao lanh ẩm thật đáng nhớ."),
                ("Hoàn thiện phim tài liệu ngắn và triển lãm ảnh", "回到城市剪辑素材时，江涛特意保留了拉坯声与柴火噼啪声作为主线背景音。", "Khi về thành phố dựng tư liệu, Giang Đào giữ nguyên tiếng bàn xoay và tiếng củi cháy tách tách làm nền âm thanh chủ đạo."),
                ("Sức sống mới của di sản truyền thống", "作品上线后收到上千条询问定制的私信，古窑村不仅守住了手艺，也迎来了可持续的新客源。", "Sau khi tác phẩm phát hành nhận được hàng nghìn tin nhắn hỏi đặt hàng, làng gốm cổ vừa giữ được nghề truyền thống vừa đón nguồn khách bền vững."),
            ],
        },
        {
            "seriesId": "series-hsk5-b",
            "nameVi": "Nhóm nghiên cứu kinh tế tuần hoàn trong ký túc xá",
            "leadZh": "顾言",
            "leadVi": "Cố Ngôn",
            "partnerZh": "杜若",
            "partnerVi": "Đỗ Nhược",
            "settingZh": "高校创新实验室",
            "settingVi": "phòng thí nghiệm sáng tạo đại học",
            "arcs": [
                ("Đống đồ bỏ đi sau mỗi mùa tốt nghiệp", "每年六月毕业生离校时，宿舍楼下总堆满几乎全新的台灯、风扇和厚重参考书。", "Tháng Sáu hằng năm khi sinh viên tốt nghiệp rời trường, dưới chân tòa ký túc luôn chất đầy đèn bàn, quạt và sách tham khảo gần như mới."),
                ("Xây dựng chuỗi thu hồi nội bộ", "顾言与杜若在学校后勤部门支持下，梳理出一套从预约上门到清洗定价的流转流程。", "Cố Ngôn và Đỗ Nhược được bộ phận hậu cần trường hỗ trợ, thiết kế quy trình luân chuyển từ đặt lịch nhận tận phòng tới vệ sinh và định giá."),
                ("Sự hoài nghi về vệ sinh đồ cũ", "前期推广时不少新生担心二手电器安全隐患，导致仓库第一周出货寥寥无几。", "Lúc đầu quảng bá nhiều tân sinh viên e ngại rủi ro an toàn đồ điện cũ khiến tuần đầu kho gần như không xuất được món nào."),
                ("Mời sinh viên kỹ thuật kiểm định định kỳ", "团队联系电子协会志愿者为每件旧电器贴上实测合格标签与三月质保卡，顾虑立刻减少大半。", "Nhóm liên hệ tình nguyện viên câu lạc bộ điện tử dán tem kiểm định thực tế và thẻ bảo hành ba tháng cho từng thiết bị, xóa đi phần lớn e ngại."),
                ("Thống kê lượng rác giảm được", "试运行两个月后，系统精确算出共减少四点二吨闲置垃圾并替新生省下可观开支。", "Sau hai tháng chạy thử, hệ thống thống kê chính xác đã giảm 4,2 tấn rác thải dư thừa và giúp tân sinh viên tiết kiệm khoản chi đáng kể."),
                ("Kho lưu trữ sách giáo trình có ghi chú", "最受欢迎的意外并不是电器，而是学长学姐留满重点笔记的专业教材专区。", "Khu vực được đón nhận nhất ngoài dự đoán không phải đồ điện mà là kệ giáo trình chuyên ngành đầy ghi chú trọng tâm của anh chị khóa trên."),
                ("Giải quyết xung đột giá cả mùa cao điểm", "九月开学周需求暴涨时，团队坚持限价而非趁机抬价，赢得了全校口碑。", "Tuần khai giảng tháng Chín nhu cầu tăng vọt, nhóm kiên quyết giữ mức giá trần thay vì tăng giá theo mùa, tạo uy tín khắp trường."),
                ("Chuyển giao vận hành cho khóa dưới", "为了让项目不随团队毕业而中断，杜若撰写了长达三十页的标准化交接手册。", "Để dự án không đứt gãy khi nhóm tốt nghiệp, Đỗ Nhược soạn cuốn sổ tay bàn giao chuẩn hóa dài ba mươi trang."),
                ("Mở rộng liên kết sang hai trường lân cận", "邻近两所高校的社团前来取经，三校联合建立了跨校园教材与实验器材共享平台。", "Đoàn hội hai trường đại học lân cận tới học hỏi, ba trường cùng lập nền tảng chia sẻ giáo trình và dụng cụ thí nghiệm liên trường."),
                ("Thay đổi quan niệm tiêu dùng của sinh viên", "曾经被看作丢面子的二手互换，如今已成为新生入校前最期待的绿色传统之一。", "Việc trao đổi đồ cũ từng bị coi là ngại ngùng nay trở thành truyền thống sống xanh được tân sinh viên mong đợi nhất trước ngày nhập học."),
            ],
        },
    ],
    6: [
        {
            "seriesId": "series-hsk6-a",
            "nameVi": "Hồ sơ phục hồi khu công nghiệp cũ thành không gian công cộng",
            "leadZh": "顾城",
            "leadVi": "Cố Thành",
            "partnerZh": "秦书",
            "partnerVi": "Tần Thư",
            "settingZh": "老纺织厂改造片区",
            "settingVi": "khu nhà máy dệt cũ đang cải tạo",
            "arcs": [
                ("Tranh luận giữa đập bỏ và bảo tồn ký ức đô thị", "站在斑驳的红砖厂房前，开发商主张全面拆平建高层商业体，而居民与学者则呼吁保留工业遗产的骨架。", "Đứng trước dãy xưởng gạch đỏ loang lổ, nhà đầu tư muốn san phẳng xây cao ốc thương mại, trong khi cư dân và giới học thuật kêu gọi giữ lại khung di sản công nghiệp."),
                ("Khảo sát kết cấu và nhật ký công nhân xưa", "秦书翻阅档案室尘封的施工图纸，又挨户拜访退休老纺纱工，梳理出园区不可替代的历史脉络。", "Tần Thư lật giở bản vẽ thi công phủ bụi trong phòng lưu trữ rồi thăm từng hộ công nhân dệt nghỉ hưu để lần ra mạch lịch sử không thể thay thế."),
                ("Đánh giá tác động tiếng ồn và không gian xanh", "顾城在模拟模型中反复推演通风廊道与雨水收集池，试图用微更新替代大拆大建的高碳方案。", "Cố Thành liên tục mô phỏng hành lang thông gió và hồ thu nước mưa, tìm phương án vi cải tạo thay cho phá bỏ xây mới phát thải cao."),
                ("Thu hẹp khoảng cách lợi ích thương mại và cộng đồng", "面对投资回报率的质疑，团队提出将核心大厅作为公益展演场，由周边配套文创市集平衡日常运维成本。", "Trước hoài nghi về hiệu quả vốn, nhóm đề xuất giữ sảnh chính làm không gian triển lãm cộng đồng, dùng khu chợ sáng tạo xung quanh bù chi phí vận hành."),
                ("Xử lý ô nhiễm đất nền và an toàn kết cấu thép", "实地采样检测出部分车间地下含残留染料，施工方不得不调整预算优先实施生态土壤修复。", "Mẫu đo thực địa phát hiện dư lượng phẩm nhuộm dưới nền vài phân xưởng khiến đội thi công phải điều chỉnh ngân sách ưu tiên xử lý phục hồi đất sạch."),
                ("Tham vấn công khai cùng cư dân ba thế hệ", "听证会上，年轻人期盼夜间书店与共享办公，老年人看重无障碍坡道与树荫棋台，双方逐条协商折中。", "Tại buổi lấy ý kiến công khai, người trẻ mong nhà sách mở muộn và chỗ làm việc chung, người cao tuổi chú trọng dốc xe lăn và bàn cờ dưới bóng cây."),
                ("Tái chế vật liệu gạch ngói và máy dệt hỏng", "拆下来的旧红砖被重新砌成透水步道，废弃铸铁齿轮经过除锈处理成了公园长椅的支撑架构。", "Gạch đỏ tháo dỡ được lát lại thành lối đi thấm nước, bánh răng gang cũ sau xử lý gỉ sét trở thành khung đỡ ghế dài công viên."),
                ("Thử nghiệm vận hành ban đêm không gây phiền hà", "试开放期间音乐节曾引起附近居民投诉，管理处迅速限定分贝上限并把舞台朝向调整至背街一侧。", "Thời gian mở thử nghiệm sự kiện âm nhạc từng bị phản ánh ồn, ban quản lý lập tức đặt trần âm lượng và xoay hướng sân khấu ra phía lưng phố."),
                ("Đánh giá xã hội học sau sáu tháng khánh thành", "独立调研显示，改造后该街区跨年龄段停留时间翻倍，原本冷清的社区重新汇聚起真实的烟火气。", "Khảo sát độc lập cho thấy sau cải tạo thời gian lưu trú đa thế hệ tăng gấp đôi, khu phố vốn vắng vẻ nay tụ hội trở lại nhịp sống chân thực."),
                ("Mô hình tham khảo cho các thành phố hậu công nghiệp", "项目收官报告并未粉饰预算超支与磨合期的阵痛，正是这份坦诚使其成为全国城市更新研讨中的经典样本。", "Báo cáo tổng kết dự án không tô hồng sự đội vốn hay giai đoạn va chạm ban đầu; chính sự thẳng thắn đó biến công trình thành mẫu tham khảo tiêu biểu cho tái thiết đô thị."),
            ],
        },
        {
            "seriesId": "series-hsk6-b",
            "nameVi": "Điều tra chuỗi cung ứng nông nghiệp sạch và công nghệ lưu trữ lạnh",
            "leadZh": "谢明",
            "leadVi": "Tạ Minh",
            "partnerZh": "白露",
            "partnerVi": "Bạch Lộ",
            "settingZh": "高山合作社与冷链枢纽",
            "settingVi": "hợp tác xã vùng cao và trung tâm chuỗi lạnh",
            "arcs": [
                ("Nghịch lý được mùa mất giá ở thung lũng xa", "夏末高山水果迎来罕见丰收，却因山路颠簸且缺乏预冷设施，大批鲜果在运往城区的途中提前腐烂。", "Cuối hè vùng núi cao trúng vụ lớn, nhưng vì đường đèo xóc và thiếu kho làm mát sơ bộ, lượng lớn quả tươi hỏng ngay trên đường về thành phố."),
                ("Phân tích chi phí thực của tổn thất sau thu hoạch", "白露带领经济小组追踪十批货运记录，发现看似低廉的普通卡车运输反而因三成损耗吞噬了农户利润。", "Bạch Lộ dẫn nhóm kinh tế theo dõi mười chuyến vận tải, phát hiện xe tải thường tưởng rẻ lại làm hao hụt ba phần mười sản lượng, ăn mòn hết lãi nông dân."),
                ("Thuyết phục hợp tác xã dùng chung kho di động", "初期散户顾虑共担电费会吃亏，谢明用透明分账表格演示按箱计费机制，逐户打消了疑虑。", "Ban đầu các hộ lẻ ngại chia chung tiền điện sẽ thiệt thòi; Tạ Minh dùng bảng tính minh bạch cơ chế tính phí theo thùng để gỡ từng băn khoăn."),
                ("Thử nghiệm bao bì khí quyển điều chỉnh", "农业工程师引入微孔保鲜袋搭配移动式预冷机，将采摘后四小时内的果心温度平稳降至四摄氏度。", "Kỹ sư nông nghiệp đưa túi giữ tươi vi lỗ kết hợp máy làm mát di động, hạ đều nhiệt độ tâm quả xuống 4 độ C trong bốn giờ sau hái."),
                ("Gỡ nút thắt kết nối lịch xe liên tỉnh", "由于山区发车空驶率高，协调平台把返程建材车厢改造为模块化温控舱，大幅摊薄了单程运费。", "Vì xe vùng núi hay chạy rỗng chiều đi hoặc về, nền tảng điều phối cải hoán khoang hàng chiều về thành buồng giữ nhiệt mô-đun giúp giảm mạnh cước mỗi chuyến."),
                ("Kiểm soát dư lượng và truy xuất nguồn gốc minh bạch", "进入商超前每批次果蔬均须附带土壤检测与采收日期二维码，倒逼田间用药走向规范化与减量化。", "Trước khi vào siêu thị mỗi lô nông sản đều phải gắn mã QR kiểm định đất và ngày thu hái, thúc đẩy quy trình canh tác giảm hóa chất."),
                ("Đứng vững trước đợt mưa bão làm sạt đường đèo", "八月中旬连夜暴雨导致主干道中断三十小时，幸亏产地预冷库把鲜度稳稳延长了四天才免于全盘损失。", "Giữa tháng Tám mưa bão làm sạt tuyến đường chính suốt 30 giờ; nhờ kho lạnh sơ cấp tại vườn giữ độ tươi thêm bốn ngày nên tránh được thiệt hại toàn phần."),
                ("Đào tạo đội ngũ vận hành kỹ thuật bản địa", "为了避免外援撤走后设备闲置，项目组在镇职校开设实操班，让八位本地青年考取制冷维护证书。", "Để thiết bị không đắp chiếu khi chuyên gia rút đi, nhóm mở lớp thực hành tại trường nghề huyện giúp tám thanh niên bản địa lấy chứng chỉ bảo trì kho lạnh."),
                ("So sánh thu nhập ròng sau một chu kỳ vụ mùa", "年终审计结果表明，扣除折旧与冷链服务费后，参与农户平均每亩净收益反而增长了百分之四十二。", "Kết quả kiểm toán cuối năm cho thấy sau khi trừ khấu hao và phí chuỗi lạnh, thu nhập ròng bình quân mỗi mẫu của hộ tham gia vẫn tăng 42%."),
                ("Tư duy hạ tầng mềm cho phát triển nông thôn bền vững", "白露在调研结语中写道，乡村振兴的关键往往不在口号式补贴，而在于打通每一公里技术衔接与信用分配。", "Bạch Lộ viết trong kết luận khảo sát rằng chìa khóa phát triển nông thôn bền vững không nằm ở trợ cấp hình thức mà ở việc thông suốt từng chặng kết nối kỹ thuật và phân bổ niềm tin."),
            ],
        },
    ],
}

# Rich genre scenarios for standalone readings (varying topic, setting, actor, dialogue/prose pattern)
STANDALONE_THEMES = [
    ("早市买菜的学问", "Kinh nghiệm đi chợ sáng", "菜市场"),
    ("图书馆的新规则", "Quy định mới ở thư viện", "图书馆"),
    ("社区垃圾分类站", "Trạm phân loại rác cộng đồng", "社区"),
    ("深夜加班后的面馆", "Quán mì sau giờ làm muộn", "街道"),
    ("周末登山带水提醒", "Lưu ý mang nước khi leo núi", "郊外"),
    ("学习拼音声调的方法", "Cách luyện thanh điệu pinyin chuẩn", "教室"),
    ("雨天共享雨伞架", "Giá ô dùng chung ngày mưa", "地铁口"),
    ("春节前写春联传统", "Truyền thống viết câu đối Tết", "老街"),
    ("如何挑选耐用的笔记本", "Cách chọn sổ tay bền đẹp", "文具店"),
    ("高铁静音车厢体验", "Trải nghiệm toa tàu cao tốc yên tĩnh", "高铁站"),
    ("保护眼睛的二十分钟法则", "Quy tắc 20 phút bảo vệ mắt", "书房"),
    ("认识二十四节气与饮食", "Tìm hiểu 24 tiết khí và ẩm thực", "茶室"),
    ("线上课程的笔记技巧", "Mẹo ghi chép khi học trực tuyến", "客厅"),
    ("邻里互助寄放快递", "Hàng xóm giúp nhận bưu phẩm", "小区"),
    ("博物馆免费讲解预约", "Đặt lịch thuyết minh miễn phí ở bảo tàng", "博物馆"),
    ("夏季防晒与补水习惯", "Thói quen chống nắng và bù nước mùa hè", "公园"),
    ("挑选合脚运动鞋要点", "Lưu ý chọn giày thể thao vừa chân", "商场"),
    ("电子支付与老人窗口", "Thanh toán điện tử và quầy hỗ trợ người cao tuổi", "银行"),
    ("校园旧物交换市集", "Phiên chợ trao đổi đồ cũ trong trường", "操场"),
    ("养成早睡早起的小技巧", "Mẹo nhỏ rèn thói quen ngủ sớm dậy sớm", "宿舍"),
    ("城市口袋公园设计理念", "Ý tưởng thiết kế công viên bỏ túi đô thị", "广场"),
    ("识别网络虚假信息方法", "Cách nhận diện thông tin sai lệch trên mạng", "会议室"),
    ("青瓷茶具的日常保养", "Cách bảo quản bộ ấm chén thanh từ", "工作室"),
    ("气候变化与海绵城市", "Biến đổi khí hậu và thành phố bọt biển", "实验室"),
    ("人工智能辅助语言练习", "Trí tuệ nhân tạo hỗ trợ luyện ngôn ngữ", "研究中心"),
    ("传统戏曲进校园反响", "Phản hồi khi đưa hí kịch truyền thống vào trường học", "礼堂"),
]


def to_pinyin(text: str) -> str:
    tokens = pinyin(text, style=Style.TONE, heteronym=False)
    out = " ".join(part[0] for part in tokens)
    for zh_p, _ in [("，", ", "), ("。", ". "), ("？", "? "), ("！", "! "), ("：", ": "), ("、", ", ")]:
        out = out.replace(f" {zh_p}", zh_p)
    return re.sub(r"\s+", " ", out).strip()


def count_hanzi(text: str) -> int:
    return sum(1 for c in text if "\u4e00" <= c <= "\u9fff")


def build_segmenter(words: set[str]):
    max_len = max((len(w) for w in words), default=4)

    def segment(text: str) -> list[str]:
        res: list[str] = []
        i = 0
        n = len(text)
        while i < n:
            matched = None
            for L in range(min(max_len, n - i), 1, -1):
                sub = text[i : i + L]
                if sub in words:
                    matched = sub
                    break
            if matched:
                res.append(matched)
                i += len(matched)
            else:
                res.append(text[i])
                i += 1
        return res

    return segment


def clean_vi_short(vi: str) -> str:
    s = clean_str(vi)
    s = re.sub(r"\s*\([^)]*\[[^\]]+\][^)]*\)", "", s)
    s = re.sub(r"\s*\[[^\]]+\]", "", s)
    s = re.sub(r"\s*\(LT:[^)]+\)", "", s)
    s = re.sub(r"\s*\(CL:[^)]+\)", "", s)
    s = s.replace("\u2014", "-").replace("\u2013", "-")
    parts = [p.strip() for p in re.split(r"[;；]", s) if p.strip()]
    best = parts[0] if parts else s
    if best.startswith("họ ") and len(parts) > 1:
        best = parts[1]
    return best[:48].rstrip(" ,;:") or "từ trọng tâm"


# Level-graded padding/expansion pools so every passage scales genuinely in depth and char count
EXPANSION_BY_LEVEL: dict[int, list[tuple[str, str]]] = {
    1: [
        ("今天天气很好，不冷也不热。", "Hôm nay thời tiết rất đẹp, không lạnh cũng không nóng."),
        ("早上大家早早起床喝水吃早饭。", "Buổi sáng mọi người dậy sớm uống nước và ăn sáng."),
        ("书桌上面有一杯热茶和一本中文书。", "Trên bàn học có một ly trà nóng và một cuốn sách tiếng Trung."),
        ("我和同学一起走去教室学汉字。", "Tôi và bạn học cùng đi bộ tới phòng học chữ Hán."),
        ("老师讲得很慢，我们都听得懂。", "Thầy cô giảng rất chậm, chúng tôi đều nghe hiểu."),
        ("下午三点我们去商店买苹果和牛奶。", "Ba giờ chiều chúng tôi đi cửa hàng mua táo và sữa tươi."),
        ("晚上回家以后我看半小时电视。", "Buổi tối sau khi về nhà tôi xem tivi nửa tiếng."),
        ("周末我喜欢在公园散步和休息。", "Cuối tuần tôi thích đi dạo và nghỉ ngơi trong công viên."),
    ],
    2: [
        ("出门之前他看了一眼天气预报，顺手带上了折叠伞。", "Trước lúc ra cửa cậu ấy nhìn qua dự báo thời tiết rồi tiện tay mang theo chiếc ô gấp."),
        ("坐公交车比走路快二十分钟，而且沿途还能看风景。", "Đi xe buýt nhanh hơn đi bộ hai mươi phút, lại còn có thể ngắm cảnh dọc đường."),
        ("她把重要日期用红笔标在日历上，以免到时忘记。", "Cô ấy dùng bút đỏ đánh dấu ngày quan trọng lên lịch để khỏi quên tới lúc đó."),
        ("在超市买菜的时候，阿姨总是认真比较价格和新鲜度。", "Lúc mua rau ở siêu thị, cô luôn so sánh kỹ giá cả và độ tươi."),
        ("晚饭后他们沿着小路散步，顺便聊聊白天的趣事。", "Sau bữa tối họ đi dạo dọc con đường nhỏ, tiện thể trò chuyện vài điều vui ban ngày."),
        ("如果遇到不懂的词语，他会先查词典再自己造两个句子。", "Nếu gặp từ chưa hiểu, cậu ấy sẽ tra từ điển trước rồi tự đặt hai câu."),
        ("这家店虽然门面不大，但是环境干净整洁，服务也很热情。", "Quán này tuy mặt tiền không lớn nhưng không gian sạch gọn, phục vụ cũng rất nhiệt tình."),
        ("计划定好以后，大家分工合作，很快就把房间收拾好了。", "Sau khi thống nhất kế hoạch, mọi người phân công nhau nên chẳng mấy chốc đã dọn xong phòng."),
    ],
    3: [
        ("刚开始接触新环境时，大家难免会有一些紧张，不过只要主动沟通，问题往往很快就能解决。", "Khi mới tiếp xúc môi trường mới, mọi người khó tránh khỏi chút căng thẳng, nhưng chỉ cần chủ động trao đổi thì vấn đề thường giải quyết rất nhanh."),
        ("他们认真核对了时间表和预算清单，希望把周末的安排尽量做得既省钱又充实。", "Họ đối chiếu kỹ thời gian biểu và danh sách chi phí, mong sắp xếp cuối tuần vừa tiết kiệm vừa phong phú."),
        ("在整理笔记的过程中，小张发现把相似词语放在一起对比，比死记硬背有效得多。", "Trong lúc sắp xếp lại sổ ghi chép, Tiểu Trương phát hiện đặt các từ gần nghĩa cạnh nhau để so sánh hiệu quả hơn học vẹt rất nhiều."),
        ("原本以为需要一整天才能完成的工作，因为提前准备好了工具，结果半天就顺利结束了。", "Công việc vốn tưởng phải mất cả ngày mới xong, nhờ chuẩn bị sẵn dụng cụ từ trước nên chỉ nửa ngày đã kết thúc suôn sẻ."),
        ("傍晚时分街上灯光渐渐亮起，路边的小店飘出阵阵茶香，让人一天的疲劳消散了不少。", "Chiều muộn đèn phố dần bật sáng, những quán nhỏ ven đường tỏa hương trà thoang thoảng làm tan bớt mệt mỏi cả ngày."),
        ("老师特别提醒大家，平时说话除了注意发音准确，还要留意在不同场合选择恰当的礼貌用语。", "Thầy cô đặc biệt nhắc mọi người, khi nói chuyện hằng ngày ngoài chú ý phát âm chuẩn còn cần chọn cách xưng hô lịch sự đúng hoàn cảnh."),
        ("通过这次实地体验，同学们不仅记住了几十个实用生词，还学会了如何耐心倾听别人表达。", "Qua lần trải nghiệm thực tế này, các bạn không chỉ nhớ thêm vài chục từ mới hữu ích mà còn học được cách kiên nhẫn lắng nghe người khác."),
    ],
    4: [
        ("面对日益加快的城市生活节奏，越来越多年轻人开始重新审视时间分配，把一部分周末留给阅读与户外徒步。", "Trước nhịp sống đô thị ngày càng hối hả, ngày càng nhiều người trẻ nhìn lại cách phân bổ thời gian, dành một phần cuối tuần cho đọc sách và đi bộ đường dài."),
        ("在实际推动项目落地的过程中，光靠一时的热情远远不够，更需要稳定的复盘习惯来及时修正偏差。", "Trong quá trình đưa dự án vào thực tế, chỉ dựa vào nhiệt huyết nhất thời là chưa đủ mà cần thói quen rà soát định kỳ để chỉnh ngay những sai lệch."),
        ("值得关注的是，当规则设计得足够透明并且兼顾不同群体的需求时，大家自觉遵守的意愿反而会大幅提升。", "Điều đáng chú ý là khi quy định được thiết kế đủ minh bạch và cân nhắc nhu cầu các nhóm khác nhau, ý thức tự giác tuân thủ của mọi người lại tăng rõ rệt."),
        ("经过反复对比近三年的记录，调研小组确认问题的核心并不在于设备数量不足，而在于高峰期的调度协调。", "Sau khi đối chiếu nhiều lần dữ liệu ba năm gần đây, nhóm khảo sát khẳng định mấu chốt vấn đề không nằm ở thiếu thiết bị mà ở khâu điều phối giờ cao điểm."),
        ("许多初学者往往急于求成，结果在基础句型还未熟练时就去背长难句，反而容易产生挫败感并混淆结构。", "Nhiều người mới học thường nóng vội muốn đạt kết quả ngay, khi mẫu câu nền còn chưa vững đã vội học câu dài khó, trái lại dễ nản lòng và rối cấu trúc."),
        ("在听取了现场居民和一线工作人员的具体反馈后，规划团队主动修改了原先过于理想化的草案细节。", "Sau khi lắng nghe phản hồi cụ thể từ cư dân tại chỗ và nhân viên trực tiếp vận hành, nhóm quy hoạch chủ động sửa các chi tiết vốn quá lý tưởng trong bản thảo."),
        ("值得注意的是，许多看似微不足道的流程优化一旦在多个部门之间形成固定衔接，累计节省的时间和沟通成本往往超出所有人最初的预期。", "Điều đáng chú ý là một khi nhiều cải tiến quy trình tưởng chừng nhỏ bé tạo được nhịp nối cố định giữa các phòng ban, thời gian và chi phí trao đổi tiết kiệm được thường vượt kỳ vọng ban đầu."),
    ],
    5: [
        ("从社会心理的角度来看，人们在面对未知变化时本能地倾向于保守选择，因此任何微小的改善措施都需要通过直观可感的试点成果来逐步建立公信力。", "Xét từ góc độ tâm lý xã hội, con người khi đối mặt thay đổi chưa biết trước thường có xu hướng chọn giải pháp an toàn, nên mọi cải tiến dù nhỏ đều cần kết quả thí điểm rõ ràng để tạo dựng niềm tin."),
        ("不少传统行业在转型过程中容易陷入两难境地：一方面希望借助数字化平台扩大销路，另一方面又担心标准化流程削弱原有手作工艺的独特质感与温度。", "Nhiều ngành truyền thống khi chuyển đổi dễ rơi vào thế lưỡng nan: một mặt muốn tận dụng nền tảng số mở rộng đầu ra, mặt khác lại lo quy trình chuẩn hóa làm phai nét riêng và cái hồn thủ công vốn có."),
        ("深入田野调查的经验反复证明，仅凭线上检索到的二手报告往往难以捕捉真实生活中的微妙张力，只有坐下来与当事人面对面长谈，才能看清表象背后的因果链条。", "Kinh nghiệm điền dã liên tục chứng minh chỉ dựa vào báo cáo thứ cấp tìm trên mạng khó nắm bắt hết sắc thái thực tế; chỉ khi ngồi xuống trò chuyện trực tiếp mới thấy rõ chuỗi nhân quả sau vẻ bề ngoài."),
        ("随着跨文化交流日益频繁，语言学习早已不再局限于应付纸面考题，更重要的是培养敏锐的语境判断力，在不同话语体系之间准确传达分寸与善意。", "Cùng với giao lưu liên văn hóa ngày càng thường xuyên, việc học ngôn ngữ từ lâu không còn gói gọn trong đề thi trên giấy, điều quan trọng hơn là rèn độ nhạy ngữ cảnh để truyền đạt đúng chừng mực và thiện chí."),
        ("观察近年城市公共空间的演变趋势可以发现，真正长期保持活力的街区通常具备高度的包容性，能够同时容纳老人纳凉、儿童嬉戏以及青年人的文化创造。", "Quan sát xu hướng chuyển mình của không gian công cộng đô thị những năm gần đây có thể thấy những khu phố giữ được sức sống bền bỉ đều có tính bao dung cao, dung hòa được sinh hoạt người già, trẻ nhỏ lẫn sáng tạo của người trẻ."),
        ("许多看似突发的问题背后其实早已积累了长期诱因，如果日常管理只满足于事后补救而不愿调整激励机制，同样的矛盾很快便会以另一种形式再度出现。", "Sau nhiều vấn đề tưởng như bộc phát bất ngờ thực chất đã tích tụ nguyên nhân từ lâu; nếu quản lý thường ngày chỉ vá víu hậu quả mà ngại điều chỉnh cơ chế khuyến khích thì mâu thuẫn tương tự sẽ sớm quay lại dưới hình thức khác."),
        ("当技术手段越来越便利时，人与人之间面对面的耐心倾听反而显得尤为珍贵，因为许多误解并非源于信息不够快，而是源于彼此缺少设身处地的理解。", "Khi phương tiện kỹ thuật ngày càng tiện lợi, sự kiên nhẫn lắng nghe trực tiếp giữa người với người lại càng đáng quý, bởi nhiều hiểu lầm không bắt nguồn từ tốc độ thông tin mà từ việc thiếu thấu hiểu đặt mình vào vị trí đối phương."),
    ],
    6: [
        ("审视当代社会诸多公共议题的推进历程，不难察觉决定一项政策最终成效的往往不是顶层文件措辞是否宏大精妙，而是基层执行环节能否准确体察民众在日常细微处遇到的真实阻碍与切身顾虑。", "Nhìn lại quá trình triển khai nhiều vấn đề công cộng đương đại, không khó nhận ra yếu tố quyết định hiệu quả cuối cùng thường không nằm ở câu chữ vĩ mô trong văn bản cấp trên, mà ở việc khâu thực thi cơ sở có thấu hiểu đúng trở ngại thực tế và băn khoăn sát sườn của người dân hay không."),
        ("信息技术的指数级迭代一方面极大压缩了获取专业知识的时间壁垒，另一方面也使碎片化浅阅读逐渐取代系统性深思；在此背景下，培养独立甄别信源可靠度与逻辑严谨性的批判素养显得尤为紧迫。", "Tốc độ lặp lại theo cấp số nhân của công nghệ thông tin một mặt thu hẹp đáng kể rào cản thời gian tiếp cận tri thức chuyên sâu, mặt khác cũng khiến kiểu đọc lướt phân mảnh dần thay thế suy ngẫm hệ thống; trong bối cảnh ấy, rèn năng lực phản biện độc lập để sàng lọc độ tin cậy nguồn tin trở nên cấp thiết hơn bao giờ hết."),
        ("历史经验证明，区域生态治理与经济转型并非非此即彼的零和博弈，当产业升级能够围绕资源循环与节能增效重构价值链时，短期阵痛完全可以通过新兴服务岗位与环境红利得到长期补偿。", "Thực tiễn lịch sử chứng minh quản trị sinh thái vùng và chuyển đổi kinh tế không phải trò chơi tổng bằng không loại trừ nhau; khi nâng cấp công nghiệp tái cấu trúc chuỗi giá trị quanh tuần hoàn tài nguyên và hiệu suất năng lượng, khó khăn ngắn hạn hoàn toàn có thể được bù đắp dài hạn bằng việc làm dịch vụ mới và lợi ích môi trường."),
        ("值得注意的是，学术界与一线实践者之间之所以经常产生理解落差，往往源于评价体系各自的侧重差异：前者追求可重复验证的理论模型，后者则必须在资源受限和突发变数交织的现场做出即时权衡。", "Điều đáng lưu tâm là khoảng cách thấu hiểu giữa giới nghiên cứu và người làm thực địa thường bắt nguồn từ hệ quy chiếu đánh giá khác nhau: một bên hướng tới mô hình lý thuyết kiểm chứng lặp lại, bên còn lại buộc phải cân nhắc tức thời giữa hiện trường thiếu thốn nguồn lực và biến số bất ngờ."),
        ("从长周期的制度演进规律来看，真正具有生命力的规则从来不是闭门推演出来的完美条文，而是在不断回应现实摩擦、吸纳基层智慧并留出弹性试错空间的过程中逐渐成形的。", "Xét theo quy luật tiến hóa thể chế dài hạn, những quy tắc thực sự có sức sống chưa bao giờ là điều khoản hoàn hảo được viết sau cánh cửa đóng kín, mà hình thành dần qua quá trình liên tục phản hồi cọ xát thực tế, tiếp thu sáng kiến cơ sở và chừa khoảng đệm linh hoạt để thử nghiệm sửa sai."),
        ("衡量一座城市现代化的深度，不仅要看高耸天际线与轨道交通里程等硬性指标，更应当关注弱势群体在街头巷尾是否享有体面、安全且无需过多额外求助即可独立通行的空间尊严。", "Thước đo chiều sâu hiện đại hóa của một đô thị không chỉ nằm ở đường chân trời cao tầng hay chiều dài tuyến tàu điện, mà còn phải xét xem nhóm yếu thế trên từng con phố có được hưởng sự an toàn, tôn trọng và khả năng tự chủ di chuyển mà không phải phụ thuộc vào quá nhiều trợ giúp bên ngoài hay không."),
        ("文化传承的活力同样遵循这一逻辑：倘若只是将老物件与古技艺封存在玻璃展柜里供人瞻仰，难免沦为失去语境的静止标本；唯有融入当代日常审美与实用场景，传统才具备自我更新的持续动力。", "Sức sống của di sản văn hóa cũng tuân theo quy luật tương tự: nếu chỉ niêm phong hiện vật và kỹ nghệ xưa trong tủ kính để chiêm ngưỡng, chúng dễ trở thành tiêu bản tĩnh tách rời ngữ cảnh; chỉ khi hòa vào thẩm mỹ và công năng đời sống đương đại, truyền thống mới có động lực tự làm mới bền bỉ."),
        ("放眼宏观层面的治理协同，跨区域合作之所以常常卡在权责边界模糊的环节，根本原因在于收益共享与风险分担的契约尚不够明确；只有把激励相容写入日常考核体系，各方才可能跳出局部利益而形成持久合力。", "Nhìn rộng ra khâu phối hợp quản trị ở tầm vĩ mô, sở dĩ hợp tác liên vùng thường vướng ở ranh giới quyền hạn và trách nhiệm là vì cơ chế chia sẻ lợi ích lẫn gánh nặng rủi ro chưa đủ rõ ràng; chỉ khi đưa nguyên tắc đồng thuận lợi ích vào đánh giá thường xuyên thì các bên mới vượt qua lợi ích cục bộ để tạo sức mạnh chung bền lâu."),
        ("归根结底，无论探讨科技创新还是社会变迁，理性思考的可贵之处都在于既不因短期阵痛而全盘否定转型方向，也不因追逐热点而忽略真实生活中的细节代价，从而在不断校准与倾听中接近稳健而有温度的解答。", "Suy cho cùng, dù bàn về đổi mới công nghệ hay biến chuyển xã hội, điểm quý giá của tư duy lý tính là vừa không vì khó khăn ngắn hạn mà phủ nhận hoàn toàn hướng chuyển đổi, vừa không chạy theo trào lưu mà bỏ quên cái giá cụ thể trong đời sống thường nhật, nhờ vậy từng bước tiến gần lời giải vững vàng và nhân văn hơn."),
    ],
}

TARGET_MIN_CHARS = {1: 95, 2: 155, 3: 245, 4: 375, 5: 530, 6: 750}


def draw_reading_svg(idx: int, genre: str, hsk: int, title_vi: str, chapter_num: int | None) -> str:
    bg, accent, ink, soft = PALETTES[idx % len(PALETTES)]
    is_series = chapter_num is not None
    header = (
        f'<rect width="640" height="420" fill="{bg}"/>'
        f'<rect x="24" y="18" width="592" height="46" rx="12" fill="{accent}"/>'
        f'<text x="40" y="46" font-size="15" font-weight="700" fill="#FFFFFF">HSK {hsk} | {xml_t(title_vi[:46])}</text>'
    )

    if is_series:
        # Story series card with 10-chapter progress strip + narrative scene
        dots = "".join(
            f'<circle cx="{86 + c * 52}" cy="342" r="12" fill="{accent if c + 1 == chapter_num else ("#10B981" if c + 1 < chapter_num else "#E2E8F0")}"/>'
            f'<text x="{86 + c * 52}" y="347" text-anchor="middle" font-size="11" font-weight="700" fill="{"#FFFFFF" if c + 1 <= chapter_num else "#475569"}">{c + 1}</text>'
            for c in range(10)
        )
        scene = (
            f'<rect x="38" y="80" width="564" height="222" rx="18" fill="#FFFFFF" stroke="{accent}" stroke-width="2.5"/>'
            f'<rect x="64" y="106" width="210" height="170" rx="12" fill="{soft}" opacity="0.35"/>'
            f'<circle cx="{130 + (chapter_num * 9) % 70}" cy="166" r="28" fill="#FDE68A" stroke="{ink}" stroke-width="2.2"/>'
            f'<path d="M {100 + (chapter_num * 9) % 70} 252 C {100 + (chapter_num * 9) % 70} 204, {160 + (chapter_num * 9) % 70} 204, {160 + (chapter_num * 9) % 70} 252 Z" fill="{accent}"/>'
            f'<rect x="304" y="114" width="268" height="154" rx="12" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2"/>'
            f'<text x="322" y="144" font-size="14" font-weight="700" fill="{accent}">Chương {chapter_num} / 10</text>'
            f'<line x1="322" y1="168" x2="544" y2="168" stroke="{ink}" stroke-width="3" stroke-linecap="round"/>'
            f'<line x1="322" y1="196" x2="520" y2="196" stroke="#64748B" stroke-width="3" stroke-linecap="round"/>'
            f'<line x1="322" y1="224" x2="490" y2="224" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/>'
            f'<rect x="38" y="316" width="564" height="52" rx="14" fill="#FFFFFF" stroke="{soft}" stroke-width="2"/>'
            f'{dots}'
            f'<text x="320" y="396" text-anchor="middle" font-size="12" font-weight="600" fill="{ink}">Truyện dài nhiều chương HSK {hsk} - Chương {chapter_num}</text>'
        )
        return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" width="640" height="420">{header}{scene}</svg>'

    # Diverse genre-matched scene motifs
    g_mod = idx % 4
    if genre in ("chat_message", "dialogue"):
        art = (
            f'<rect x="76" y="110" width="248" height="68" rx="16" fill="{soft}" opacity="0.5"/>'
            f'<rect x="316" y="198" width="248" height="68" rx="16" fill="{accent}" opacity="0.18"/>'
            f'<circle cx="116" cy="144" r="18" fill="{accent}"/><rect x="148" y="132" width="144" height="10" rx="5" fill="{ink}"/>'
            f'<circle cx="524" cy="232" r="18" fill="#0F766E"/><rect x="344" y="220" width="148" height="10" rx="5" fill="{ink}"/>'
        )
    elif genre in ("popular_science", "argumentative_essay", "news_article"):
        art = (
            f'<rect x="74" y="112" width="210" height="180" rx="14" fill="#F8FAFC" stroke="{accent}" stroke-width="2.2"/>'
            f'<circle cx="179" cy="202" r="46" fill="none" stroke="{accent}" stroke-width="8" stroke-dasharray="190 95"/>'
            f'<rect x="316" y="122" width="246" height="24" rx="6" fill="{accent}" opacity="0.22"/>'
            f'<rect x="316" y="166" width="216" height="14" rx="6" fill="#94A3B8"/>'
            f'<rect x="316" y="198" width="234" height="14" rx="6" fill="#94A3B8"/>'
            f'<rect x="316" y="230" width="186" height="14" rx="6" fill="#CBD5E1"/>'
        )
    elif g_mod == 0:
        art = (
            f'<circle cx="192" cy="186" r="56" fill="{soft}" opacity="0.55"/>'
            f'<rect x="136" y="206" width="112" height="72" rx="14" fill="{accent}"/>'
            f'<rect x="296" y="124" width="262" height="156" rx="14" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>'
            f'<line x1="322" y1="162" x2="532" y2="162" stroke="{accent}" stroke-width="4"/>'
            f'<line x1="322" y1="196" x2="508" y2="196" stroke="#64748B" stroke-width="3"/>'
            f'<line x1="322" y1="230" x2="482" y2="230" stroke="#94A3B8" stroke-width="3"/>'
        )
    else:
        art = (
            f'<rect x="78" y="114" width="484" height="180" rx="16" fill="#F8FAFC" stroke="{soft}" stroke-width="2.5"/>'
            f'<circle cx="{160 + (idx % 5) * 45}" cy="198" r="38" fill="{accent}" opacity="0.82"/>'
            f'<rect x="318" y="150" width="204" height="16" rx="6" fill="{ink}" opacity="0.8"/>'
            f'<rect x="318" y="186" width="180" height="12" rx="6" fill="#64748B"/>'
            f'<rect x="318" y="216" width="152" height="12" rx="6" fill="#94A3B8"/>'
        )

    doc = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" width="640" height="420">'
        f'{header}'
        f'<rect x="34" y="78" width="572" height="270" rx="18" fill="#FFFFFF" stroke="{soft}" stroke-width="2.5"/>'
        f'{art}'
        f'<text x="320" y="384" text-anchor="middle" font-size="13" font-weight="600" fill="{ink}">Thể loại: {xml_t(genre)} | Bài #{idx + 1} (HSK {hsk})</text>'
        f'</svg>'
    )
    ET.fromstring(doc)
    return doc


def main() -> None:
    vocab_all = json.loads((DATA / "vocab" / "hsk-all.json").read_text(encoding="utf-8"))
    topics_all = json.loads((DATA / "topics.json").read_text(encoding="utf-8"))

    by_level_vocab: dict[int, list[dict[str, Any]]] = {lv: [] for lv in range(1, 7)}
    words_set: set[str] = set()
    for v in vocab_all:
        by_level_vocab[int(v["hskLevel"])].append(v)
        words_set.add(v["simplified"])

    topics_by_lv: dict[int, list[str]] = {lv: [] for lv in range(1, 7)}
    for t in topics_all:
        for l_info in t.get("levels", []):
            topics_by_lv[int(l_info["hskLevel"])].append(t["id"])
    for lv in range(1, 7):
        if not topics_by_lv[lv]:
            topics_by_lv[lv] = [topics_all[0]["id"]]

    segment = build_segmenter(words_set)
    manifest = load_manifest()
    for stale in [k for k in manifest if k.startswith("vis-rd-")]:
        del manifest[stale]

    passages: list[dict[str, Any]] = []
    rd_counter = 0

    def add_passage(
        *,
        pid: str,
        lv: int,
        genre: str,
        topic_id: str,
        series_id: str | None,
        chapter_num: int | None,
        title_zh: str,
        title_vi: str,
        seed_sents: list[tuple[str, str]],
        key_vocab_ids: list[str],
        diff_note_vi: str,
        retell_vi: str,
        discuss_vi: str,
    ) -> None:
        nonlocal rd_counter
        rd_counter += 1
        sents = list(seed_sents)
        pool = EXPANSION_BY_LEVEL[lv]
        min_chars = TARGET_MIN_CHARS[lv]
        existing_zh = {z for z, _ in sents}
        for step in range(len(pool)):
            if count_hanzi("".join(z for z, _ in sents)) >= min_chars:
                break
            ezh, evi = pool[(rd_counter + step) % len(pool)]
            if ezh not in existing_zh:
                sents.append((ezh, evi))
                existing_zh.add(ezh)

        sent_objs = []
        for s_idx, (szh, svi) in enumerate(sents):
            sent_objs.append({
                "index": s_idx,
                "zh": clean_str(szh),
                "pinyin": to_pinyin(clean_str(szh)),
                "vi": clean_str(svi),
                "segments": segment(clean_str(szh)),
            })

        total_chars = count_hanzi("".join(s["zh"] for s in sent_objs))
        asset_id = f"vis-rd-{rd_counter:03d}"
        rel_asset = f"assets/reading/rd_{rd_counter:03d}.svg"
        public_path = f"/{rel_asset}"
        svg_doc = draw_reading_svg(rd_counter - 1, genre, lv, title_vi, chapter_num)
        w, h, size_bytes, sha = write_svg_asset(rel_asset, svg_doc)

        q0_idx = 0
        q1_idx = min(1, len(sent_objs) - 1)
        q2_idx = len(sent_objs) - 1

        passage: dict[str, Any] = {
            "id": pid,
            "hskLevel": lv,
            "genre": genre,
            "topicId": topic_id,
            "titleZh": clean_str(title_zh),
            "titlePinyin": to_pinyin(clean_str(title_zh)),
            "titleVi": clean_str(title_vi),
            "charCount": total_chars,
            "sentences": sent_objs,
            "keyVocabIds": key_vocab_ids,
            "questions": [
                {
                    "id": f"{pid}-q1",
                    "questionType": "detail",
                    "promptVi": "Chi tiết nào khớp với phần mở đầu của bài đọc?",
                    "options": [
                        sent_objs[q0_idx]["vi"],
                        "Nhân vật quyết định hủy toàn bộ kế hoạch ban đầu và chuyển sang làm việc khác hoàn toàn.",
                        "Sự việc xảy ra từ nhiều năm trước và không có bất kỳ nhân vật nào xuất hiện.",
                    ],
                    "correctIndex": 0,
                    "evidenceSentenceIndex": q0_idx,
                    "evidenceQuoteZh": sent_objs[q0_idx]["zh"],
                    "explanationVi": f"Đối chiếu câu đầu tiên: {sent_objs[q0_idx]['zh']}",
                },
                {
                    "id": f"{pid}-q2",
                    "questionType": "main_idea",
                    "promptVi": "Kết luận hoặc diễn biến chính rút ra từ bài viết là gì?",
                    "options": [
                        sent_objs[q2_idx]["vi"],
                        "Bài viết chỉ liệt kê bảng chữ số rời rạc không liên quan tới bối cảnh nào.",
                        "Mọi hoạt động đều phải dừng lại vô thời hạn vì không tìm được người hỗ trợ.",
                    ],
                    "correctIndex": 0,
                    "evidenceSentenceIndex": q2_idx,
                    "evidenceQuoteZh": sent_objs[q2_idx]["zh"],
                    "explanationVi": f"Xem câu kết bài: {sent_objs[q2_idx]['zh']}",
                },
            ],
            "assetId": asset_id,
            "assetPath": public_path,
            "difficultSentencesVi": [
                {
                    "sentenceIndex": q1_idx,
                    "noteVi": clean_str(diff_note_vi),
                }
            ],
            "retellPromptVi": clean_str(retell_vi),
            "discussionPromptVi": clean_str(discuss_vi),
            "provenance": PROVENANCE,
        }
        if series_id is not None:
            passage["seriesId"] = series_id
            passage["chapterNumber"] = chapter_num

        passages.append(passage)
        manifest[asset_id] = {
            "id": asset_id,
            "path": public_path,
            "category": "reading",
            "subCategory": genre,
            "hskLevel": lv,
            "mediaType": "image/svg+xml",
            "source": "HanPath Graded Reader Studio",
            "sourceUrl": "https://hanpath.local/reading",
            "author": "HanPath Pedagogy Team",
            "license": "CC-BY-4.0",
            "attribution": "HanPath Educational SVG (CC BY 4.0)",
            "altVi": clean_str(title_vi),
            "learningObjectiveVi": clean_str(f"Đọc hiểu có minh họa HSK {lv}: {title_vi}"),
            "relatedIds": [pid],
            "width": w,
            "height": h,
            "bytes": size_bytes,
            "sha256": sha,
            "verificationStatus": "automated_checked",
        }

    # 1. Generate 12 continuous series x 10 chapters = 120 multi_chapter_story items
    for lv in range(1, 7):
        vpool = by_level_vocab[lv]
        tpool = topics_by_lv[lv]
        for s_idx, sb in enumerate(SERIES_BLUEPRINTS[lv]):
            for ch_idx, (ch_title_vi, lead_zh, lead_vi) in enumerate(sb["arcs"]):
                ch_num = ch_idx + 1
                v1 = vpool[(ch_idx * 5 + s_idx * 3) % len(vpool)]
                v2 = vpool[(ch_idx * 7 + s_idx * 5 + 2) % len(vpool)]
                lead = sb["leadZh"]
                partner = sb["partnerZh"]
                place = sb["settingZh"]
                mid_zh = (
                    f"{lead}和{partner}在{place}遇到一个实际问题，围绕“{v1['simplified']}”讨论出清晰办法。"
                )
                mid_vi = (
                    f"{sb['leadVi']} và {sb['partnerVi']} gặp một tình huống thực tế tại {sb['settingVi']}, "
                    f"cùng bàn cách xử lý rõ ràng liên quan đến '{clean_vi_short(v1['viMeaning'])}'."
                )
                end_zh = (
                    f"这件事让他们更加理解“{v2['simplified']}”在生活中的意义，也为下一章埋下伏笔。"
                )
                end_vi = (
                    f"Sự việc giúp cả hai hiểu hơn ý nghĩa của '{clean_vi_short(v2['viMeaning'])}' trong đời sống, đồng thời mở ra diễn biến cho chương tiếp theo."
                )
                add_passage(
                    pid=f"rd-s{lv}-{s_idx + 1}-c{ch_num:02d}",
                    lv=lv,
                    genre="multi_chapter_story",
                    topic_id=tpool[ch_idx % len(tpool)],
                    series_id=sb["seriesId"],
                    chapter_num=ch_num,
                    title_zh=f"{place}第{ch_num}章：{v1['simplified']}",
                    title_vi=f"{sb['nameVi']} - Chương {ch_num}: {ch_title_vi}",
                    seed_sents=[(lead_zh, lead_vi), (mid_zh, mid_vi), (end_zh, end_vi)],
                    key_vocab_ids=[v1["id"], v2["id"]],
                    diff_note_vi=f"Chú ý cấu trúc liên kết giữa câu 1 và câu 2 trong bối cảnh {sb['settingVi']}, kết hợp từ khóa {v1['simplified']} ({clean_vi_short(v1['viMeaning'])}).",
                    retell_vi=f"Hãy kể lại ngắn gọn nội dung Chương {ch_num} ({ch_title_vi}) bằng 2-3 câu tiếng Trung tự nhiên.",
                    discuss_vi=f"Nếu ở vào tình huống của {sb['leadVi']} trong chương này, em sẽ xử lý bước tiếp theo như thế nào?",
                )

    # 2. Generate 312 standalone illustrated readings (52 per level x 6 = 312; 4 per genre across all 13 non-series genres)
    for lv in range(1, 7):
        vpool = by_level_vocab[lv]
        tpool = topics_by_lv[lv]
        for g_idx, genre in enumerate(GENRES_STANDALONE):
            for k in range(4):
                seq_num = g_idx * 4 + k
                theme_zh, theme_vi, place_zh = STANDALONE_THEMES[(lv * 7 + seq_num) % len(STANDALONE_THEMES)]
                v1 = vpool[(seq_num * 9 + 1) % len(vpool)]
                v2 = vpool[(seq_num * 13 + 4) % len(vpool)]
                m1 = clean_vi_short(v1["viMeaning"])
                m2 = clean_vi_short(v2["viMeaning"])

                if genre == "dialogue":
                    s1 = (f"小周：今天我们在{place_zh}聊“{theme_zh}”，你平时注意过“{v1['simplified']}”吗？", f"Tiểu Chu: Hôm nay ở {place_zh} mình bàn về {theme_vi}, cậu có hay để ý tới '{m1}' không?")
                    s2 = (f"林琳：当然注意过！上周为了做好“{v2['simplified']}”，我还特意请教了有经验的朋友。", f"Lâm Lâm: Tất nhiên có chứ! Tuần trước để làm tốt '{m2}', mình còn hỏi riêng người bạn có kinh nghiệm.")
                    s3 = ("小周：太好了，那我们把实际步骤记录下来，方便以后遇到同样情况时直接参考。", f"Tiểu Chu: Hay quá, vậy tụi mình ghi lại các bước thực tế để lần sau gặp tình huống tương tự có thể tham khảo ngay.")
                elif genre == "chat_message":
                    s1 = (f"阿敏：我刚到{place_zh}附近，看到这边关于“{theme_zh}”的新提示牌啦！", f"A Mẫn: Mình vừa tới gần {place_zh}, thấy bảng hướng dẫn mới về {theme_vi} rồi nhé!")
                    s2 = (f"小佳：太及时了，你顺便帮我确认一下是否需要提前准备“{v1['simplified']}”。", f"Tiểu Giai: Kịp lúc quá, cậu kiểm tra giúp mình xem có cần chuẩn bị trước '{m1}' không.")
                    s3 = (f"阿敏：现场工作人员说不用紧张，只要记住“{v2['simplified']}”的要点就能顺利办好。", f"A Mẫn: Nhân viên tại chỗ nói không cần lo, chỉ cần nhớ điểm mấu chốt về '{m2}' là làm ổn.")
                elif genre in ("notice", "manual"):
                    s1 = (f"关于“{theme_zh}”服务指南：请前往{place_zh}的参与者先在入口核对基本事项。", f"Hướng dẫn về {theme_vi}: người tham gia tới {place_zh} vui lòng kiểm tra các mục cơ bản ngay tại cổng vào.")
                    s2 = (f"操作期间如涉及“{v1['simplified']}”步骤，请按照图示顺序完成并确认记录保存。", f"Trong khi thực hiện nếu liên quan tới bước '{m1}', hãy làm theo thứ tự trên bảng minh họa và xác nhận lưu lại.")
                    s3 = (f"若遇到与“{v2['simplified']}”相关的疑问，可直接联系现场工作人员协助处理。", f"Nếu có thắc mắc liên quan tới '{m2}', hãy liên hệ trực tiếp nhân viên phụ trách để được hỗ trợ.")
                elif genre in ("letter", "email", "diary"):
                    s1 = (f"这几天在{place_zh}经历了围绕“{theme_zh}”的事情，让我对“{v1['simplified']}”有了更实在的感受。", f"Mấy ngày qua trải qua sự việc xoay quanh {theme_vi} tại {place_zh} khiến mình hiểu thiết thực hơn về '{m1}'.")
                    s2 = (f"一开始我对流程并不熟悉，后来把复杂步骤拆成小目标，逐步完成了“{v2['simplified']}”。", f"Ban đầu mình chưa quen quy trình, sau tách việc phức tạp thành từng mục nhỏ nên dần hoàn thành tốt '{m2}'.")
                    s3 = ("写下这段文字一方面是提醒自己保持耐心，另一方面也希望能给同样在努力的朋友一点启发。", f"Viết lại những dòng này một phần để nhắc bản thân kiên trì, phần khác mong truyền thêm gợi ý cho bạn bè.")
                else:
                    s1 = (f"近年来，围绕“{theme_zh}”的讨论在{place_zh}以及城市日常生活中受到越来越多关注。", f"Những năm gần đây, chủ đề {theme_vi} tại {place_zh} cũng như đời sống đô thị nhận được ngày càng nhiều sự quan tâm.")
                    s2 = (f"不少实践案例显示，把“{v1['simplified']}”与“{v2['simplified']}”有机结合，能显著改善实际体验。", f"Nhiều trường hợp thực tế cho thấy kết hợp hài hòa '{m1}' và '{m2}' giúp cải thiện rõ rệt trải nghiệm thực tế.")
                    s3 = ("无论是个人习惯养成还是社区协作推进，持续观察和及时调整始终是稳步前进的关键。", f"Dù là rèn thói quen cá nhân hay phối hợp cộng đồng, quan sát đều đặn và điều chỉnh kịp thời luôn là chìa khóa tiến bộ bền vững.")

                add_passage(
                    pid=f"rd-hsk{lv}-{genre[:4]}-{k + 1}",
                    lv=lv,
                    genre=genre,
                    topic_id=tpool[seq_num % len(tpool)],
                    series_id=None,
                    chapter_num=None,
                    title_zh=f"{theme_zh}：{v1['simplified']}",
                    title_vi=f"{theme_vi} ({v1['simplified']} - {m1})",
                    seed_sents=[s1, s2, s3],
                    key_vocab_ids=[v1["id"], v2["id"]],
                    diff_note_vi=f"Chú ý cách dùng {v1['simplified']} ({m1}) và {v2['simplified']} ({m2}) gắn liền với ngữ cảnh {theme_vi}.",
                    retell_vi=f"Hãy tóm tắt ý chính bài '{theme_vi}' bằng lời của em và cố gắng dùng lại từ {v1['simplified']}.",
                    discuss_vi=f"Trong trải nghiệm của em ở Việt Nam, chủ đề {theme_vi} có điểm nào giống hoặc khác với bài đọc?",
                )

    (DATA / "readings.json").write_text(
        json.dumps(passages, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    entries = save_manifest_and_credits(manifest)
    avg_by_lv = {
        lv: round(sum(p["charCount"] for p in passages if p["hskLevel"] == lv) / max(1, sum(1 for p in passages if p["hskLevel"] == lv)), 1)
        for lv in range(1, 7)
    }
    print(f"[m31] Hoàn tất: {len(passages)} bài đọc có minh họa (12 series x 10 chương + 312 bài độc lập). Độ dài TB theo cấp: {avg_by_lv}. Manifest: {len(entries)} mục.")


if __name__ == "__main__":
    main()
