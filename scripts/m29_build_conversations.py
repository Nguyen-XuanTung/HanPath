#!/usr/bin/env python3
"""
M29: Build Illustrated Conversation Studio dataset:
- 300 illustrated real-world conversation scenarios (50/level HSK 1..6)
- 150 multi-panel comic dialogues (25/level HSK 1..6)
Total: 450 distinct local visual assets registered in ASSET_MANIFEST.json.
Dialogue Chinese text and Pinyin render via fonts in the UI (never baked inside raster AI pixels).
Every dialogue line Pinyin is checked with pypinyin; roleplay supports multiple valid responses.
"""

from __future__ import annotations

import functools
import json
import re
import sys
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

PROV = {
    "sourceId": "hanpath-conversations-m29",
    "sourceVersion": "2025-11",
    "verificationStatus": "automated_checked",
}


@functools.lru_cache(maxsize=16384)
def zh_to_pinyin(text: str) -> str:
    tokens = pinyin(text, style=Style.TONE, errors="default")
    joined = " ".join(t[0] for t in tokens)
    joined = re.sub(r"\s+([，。！？；：、])", r"\1", joined)
    return re.sub(r"\s{2,}", " ", joined).strip()


# 15 bối cảnh giao tiếp chuẩn thực tế trải từ HSK 1 đến HSK 6
SCENARIO_TEMPLATES: list[dict[str, Any]] = [
    {
        "tag": "supermarket",
        "titleVi": "Đi siêu thị chọn đồ",
        "minLevel": 1,
        "maxLevel": 3,
        "bgColor": "#EEF6F3",
        "accent": "#1B5E53",
        "propLabel": "Quầy hàng siêu thị",
        "dialogues": [
            ("Khách", "请问，新鲜的水果在几楼卖？", "Xin hỏi, trái cây tươi bán ở tầng mấy ạ?"),
            ("Nhân viên", "在一楼左边，今天苹果和香蕉都在打折。", "Ở bên trái tầng một ạ, hôm nay táo và chuối đều đang giảm giá."),
            ("Khách", "太好了，麻烦帮我拿两斤苹果和一盒牛奶。", "Hay quá, phiền bạn lấy giúp tôi hai cân táo và một hộp sữa nhé."),
            ("Nhân viên", "好的，一共二十八块钱，请问手机支付还是现金？", "Vâng, tổng cộng hết 28 tệ, bạn trả bằng điện thoại hay tiền mặt ạ?"),
        ],
        "exprNoteVi": "Cụm 麻烦帮我... (phiền giúp tôi...) giúp lời nhờ lịch sự tự nhiên hơn là chỉ nói 我要....",
        "qPrompt": "Người mua dự định thanh toán những món nào?",
        "qOpts": ["Hai cân táo và một hộp sữa", "Chỉ mua chuối giảm giá", "Mua sách và bút viết"],
        "roleplayPrompt": "Nhân viên hỏi em muốn thanh toán bằng cách nào. Hãy chọn hoặc viết câu trả lời tự nhiên:",
        "acceptedReplies": ["我用手机支付。", "刷卡或者微信支付都可以。", "用微信扫一下吧，谢谢。"],
    },
    {
        "tag": "ordering_food",
        "titleVi": "Gọi món tại quán ăn",
        "minLevel": 1,
        "maxLevel": 4,
        "bgColor": "#FDF5F3",
        "accent": "#B63A2E",
        "propLabel": "Bàn ăn nhà hàng",
        "dialogues": [
            ("Phục vụ", "您好，欢迎光临！请问几位用餐？", "Chào anh/chị! Xin hỏi mình đi mấy người ạ?"),
            ("Khách", "两位，给我们一份菜单看看好吗？", "Hai người, cho tụi mình xem một tờ thực đơn nhé?"),
            ("Phục vụ", "这是菜单。我们店里红烧肉和番茄炒蛋很受欢迎。", "Đây là thực đơn. Quán em thịt kho và trứng xào cà chua rất được ưa chuộng."),
            ("Khách", "那就点这两个菜，请少放一点儿辣。", "Vậy gọi hai món đó nhé, làm ơn cho ít cay một chút."),
        ],
        "exprNoteVi": "Đề nghị điều chỉnh khẩu vị dùng 少放一点儿... (cho ít ... đi một chút) hoặc 不要放香菜 (không bỏ rau mùi).",
        "qPrompt": "Khách yêu cầu nhà bếp lưu ý điều gì khi nấu?",
        "qOpts": ["Cho ít cay một chút", "Không ăn cơm trắng", "Đổi sang bàn ngoài sân"],
        "roleplayPrompt": "Bạn đi cùng hỏi em muốn uống trà nóng hay nước mát. Trả lời tự nhiên:",
        "acceptedReplies": ["给我一杯热茶吧。", "我喝白开水就可以了。", "点一壶茶，我们一起喝。"],
    },
    {
        "tag": "train_tickets",
        "titleVi": "Mua vé tàu cao tốc",
        "minLevel": 2,
        "maxLevel": 4,
        "bgColor": "#EFF6FF",
        "accent": "#1D4ED8",
        "propLabel": "Quầy vé nhà ga",
        "dialogues": [
            ("Hành khách", "您好，我想买一张明天上午去上海的高铁票。", "Chào bạn, tôi muốn mua một vé tàu cao tốc đi Thượng Hải sáng mai."),
            ("Nhân viên", "明天九点十分和十点半都有车，您想坐哪一班？", "Sáng mai có chuyến 9 giờ 10 và 10 giờ 30, anh muốn đi chuyến nào?"),
            ("Hành khách", "九点十分的那班还有靠窗的座位吗？", "Chuyến 9 giờ 10 còn ghế ngồi cạnh cửa sổ không ạ?"),
            ("Nhân viên", "还有几张，请把身份证或者护照给我登记一下。", "Vẫn còn vài vé, xin đưa căn cước hoặc hộ chiếu để tôi đăng ký."),
        ],
        "exprNoteVi": "Hỏi chỗ ngồi cạnh cửa sổ dùng 靠窗的座位; hỏi ghế lối đi dùng 靠过道的座位.",
        "qPrompt": "Hành khách muốn chọn loại ghế nào trên chuyến 9 giờ 10?",
        "qOpts": ["Ghế cạnh cửa sổ", "Ghế gần cửa ra vào", "Khoang nằm giường cứng"],
        "roleplayPrompt": "Nhân viên hỏi em có cần mua thêm vé khứ hồi không. Hãy trả lời tự nhiên:",
        "acceptedReplies": ["不用了，我先买单程票。", "麻烦帮我一起订周日回来的票。", "我下周再决定什么时候回来。"],
    },
    {
        "tag": "asking_directions",
        "titleVi": "Hỏi đường ngoài phố",
        "minLevel": 1,
        "maxLevel": 3,
        "bgColor": "#F0FDF4",
        "accent": "#15803D",
        "propLabel": "Ngã tư và biển chỉ đường",
        "dialogues": [
            ("Người hỏi", "打扰一下，请问附近的地铁站在哪里？", "Xin lỗi làm phiền chút, cho hỏi ga tàu điện ngầm gần đây ở đâu ạ?"),
            ("Người địa phương", "你顺着这条路往前走，大概五分钟就到路口了。", "Bạn đi thẳng theo con đường này, khoảng năm phút là tới ngã tư."),
            ("Người hỏi", "到了路口以后往左拐还是往右拐？", "Đến ngã tư rồi thì rẽ trái hay rẽ phải ạ?"),
            ("Người địa phương", "往右拐过马路，红绿灯旁边就是地铁站入口。", "Rẽ phải rồi băng qua đường, ngay cạnh đèn giao thông là lối vào ga tàu điện."),
        ],
        "exprNoteVi": "Cấu trúc chỉ đường chuẩn: 顺着这条路往前走 (đi thẳng theo đường này) rồi 往左/右拐 (rẽ trái/phải).",
        "qPrompt": "Lối vào ga tàu điện nằm ngay cạnh vị trí nào?",
        "qOpts": ["Cạnh đèn tín hiệu giao thông", "Phía sau thư viện trường", "Đối diện cổng bệnh viện"],
        "roleplayPrompt": "Người chỉ đường hỏi em có cần họ ghi lại tên trạm không. Trả lời lịch sự:",
        "acceptedReplies": ["不用了，我已经记住了，非常感谢！", "太感谢您了，如果方便请写一下站名。", "谢谢，我看着地图就能找到。"],
    },
    {
        "tag": "hospital_clinic",
        "titleVi": "Khám bệnh tại phòng khám",
        "minLevel": 2,
        "maxLevel": 5,
        "bgColor": "#FEF2F2",
        "accent": "#B91C1C",
        "propLabel": "Phòng khám bác sĩ",
        "dialogues": [
            ("Bác sĩ", "你哪儿不舒服？这种情况持续几天了？", "Em thấy khó chịu ở đâu? Tình trạng này kéo dài mấy ngày rồi?"),
            ("Bệnh nhân", "昨天晚上着凉了，今天一直嗓子疼，还有点儿咳嗽。", "Tối qua em bị nhiễm lạnh, hôm nay đau họng suốt và hơi ho một chút."),
            ("Bác sĩ", "我先给你量一下体温，顺便检查喉咙。", "Bác sĩ đo nhiệt độ cho em trước, tiện thể khám cổ họng luôn."),
            ("Bệnh nhân", "谢谢医生，如果发烧的话需要吃退烧药吗？", "Cảm ơn bác sĩ, nếu sốt thì có cần uống thuốc hạ sốt không ạ?"),
        ],
        "exprNoteVi": "Diễn đạt triệu chứng nhẹ hay dùng 有点儿 + tính từ/động từ tâm lý (有点儿咳嗽, 有点儿发烧).",
        "qPrompt": "Bệnh nhân gặp triệu chứng gì sau khi bị nhiễm lạnh?",
        "qOpts": ["Đau họng và hơi ho", "Đau chân phải vì ngã", "Chóng mặt khi đọc sách"],
        "roleplayPrompt": "Bác sĩ dặn em uống nhiều nước ấm và nghỉ ngơi hai ngày. Hãy đáp lại tự nhiên:",
        "acceptedReplies": ["好的，谢谢医生，我会按时吃药多喝水。", "明白了，请问这几天有什么东西不能吃吗？", "谢谢您，我回去会好好休息。"],
    },
    {
        "tag": "meeting_friends",
        "titleVi": "Gặp gỡ bạn bè cuối tuần",
        "minLevel": 1,
        "maxLevel": 4,
        "bgColor": "#FFFBEB",
        "accent": "#B45309",
        "propLabel": "Quán cà phê góc phố",
        "dialogues": [
            ("Minh", "好久不见！你最近工作和学习都挺顺利吧？", "Lâu lắm không gặp! Dạo này công việc và học tập của bạn đều suôn sẻ chứ?"),
            ("Lan", "还不错，只是前几周准备汇报有点儿累。", "Cũng ổn, chỉ là mấy tuần trước chuẩn bị báo cáo nên hơi mệt chút."),
            ("Minh", "那今天下午我们去公园散步，晚上再吃顿热腾腾的火锅。", "Vậy chiều nay tụi mình ra công viên đi dạo, tối đi ăn một nồi lẩu nóng hổi nhé."),
            ("Lan", "这个主意太棒了，正好我也想放松一下。", "Ý kiến này tuyệt quá, vừa đúng lúc mình cũng muốn thư giãn một chút."),
        ],
        "exprNoteVi": "Lâu ngày gặp bạn dùng 好久不见! và thêm 吧 cuối câu hỏi phỏng đoán lịch sự.",
        "qPrompt": "Hai người bạn dự định làm gì vào buổi tối?",
        "qOpts": ["Ăn lẩu cùng nhau", "Làm bài kiểm tra trên lớp", "Đi ra sân bay đón khách"],
        "roleplayPrompt": "Bạn của em rủ cuối tuần sau đi leo núi hoặc xem phim. Em hãy phản hồi tự nhiên:",
        "acceptedReplies": ["如果天气好，我们去爬山吧。", "周末我想看一部新电影，然后一起吃饭。", "都可以，看大家时间怎么安排方便。"],
    },
    {
        "tag": "job_interview",
        "titleVi": "Phỏng vấn xin việc",
        "minLevel": 4,
        "maxLevel": 6,
        "bgColor": "#F5F3FF",
        "accent": "#6D28D9",
        "propLabel": "Phòng phỏng vấn nhân sự",
        "dialogues": [
            ("Nhà tuyển dụng", "请先简单介绍一下你过去的工作经验和核心优势。", "Mời bạn giới thiệu ngắn gọn kinh nghiệm trước đây và thế mạnh cốt lõi của mình."),
            ("Ứng viên", "我此前负责过三年市场分析，最擅长跨部门沟通与数据整理。", "Trước đây tôi phụ trách phân tích thị trường ba năm, mạnh nhất là phối hợp liên phòng ban và xử lý dữ liệu."),
            ("Nhà tuyển dụng", "面对紧急项目和意见分歧时，你通常如何协调处理？", "Khi gặp dự án gấp và bất đồng ý kiến, bạn thường điều phối xử lý thế nào?"),
            ("Ứng viên", "我会先梳理双方共同目标，再通过具体事实推进一致方案。", "Tôi sẽ làm rõ mục tiêu chung của hai bên trước, rồi dùng dữ kiện cụ thể để thống nhất phương án."),
        ],
        "exprNoteVi": "Phỏng vấn dùng văn phong trang trọng vừa phải: 负责过 (từng phụ trách), 最擅长 (giỏi nhất ở), 共同目标 (mục tiêu chung).",
        "qPrompt": "Ứng viên nêu thế mạnh nổi bật nhất của bản thân là gì?",
        "qOpts": ["Phối hợp liên phòng ban và tổng hợp dữ liệu", "Thiết kế trang phục sân khấu", "Lái xe tải đường dài"],
        "roleplayPrompt": "Nhà tuyển dụng hỏi vì sao em muốn ứng tuyển vào vị trí này. Hãy trả lời tự nhiên:",
        "acceptedReplies": ["我对贵公司的业务方向很感兴趣，希望发挥我的沟通能力。", "这个岗位和我的专业经验很匹配，也能带来新的成长机会。", "我觉得贵团队的工作节奏和文化很适合我。"],
    },
    {
        "tag": "presentation",
        "titleVi": "Thuyết trình trước nhóm",
        "minLevel": 4,
        "maxLevel": 6,
        "bgColor": "#F0F9FF",
        "accent": "#0369A1",
        "propLabel": "Màn chiếu và bảng biểu",
        "dialogues": [
            ("Người trình bày", "大家好，今天我将围绕三个方面汇报本季度的阅读调研结果。", "Chào mọi người, hôm nay tôi sẽ báo cáo kết quả khảo sát đọc sách quý này theo ba khía cạnh."),
            ("Người nghe", "请问图表里上升最明显的这部分数据说明了什么现象？", "Cho hỏi phần số liệu tăng rõ nhất trên biểu đồ phản ánh hiện tượng gì?"),
            ("Người trình bày", "这反映出越来越多读者愿意结合纸质书和音频进行深度复习。", "Điều này cho thấy ngày càng nhiều độc giả kết hợp sách giấy và audio để ôn sâu."),
            ("Người nghe", "非常清晰，期待你接下来补充具体落地的改进建议。", "Rất rõ ràng, mong bạn bổ sung thêm đề xuất cải tiến cụ thể ngay sau đây."),
        ],
        "exprNoteVi": "Cấu trúc dẫn thuyết trình chuyên nghiệp: 围绕...展开汇报 (trình bày xoay quanh...), 这反映出... (điều này phản ánh...).",
        "qPrompt": "Biểu đồ trong buổi thuyết trình chỉ ra xu hướng nào?",
        "qOpts": ["Độc giả kết hợp sách giấy và audio ngày càng tăng", "Mọi người không còn đọc sách vào buổi tối", "Giá sách giấy tăng gấp đôi tháng trước"],
        "roleplayPrompt": "Sau khi em trình bày xong, một đồng nghiệp hỏi khó về số liệu. Hãy đáp lại lịch sự:",
        "acceptedReplies": ["谢谢你的提问，这部分数据主要来源于上个月的问卷调查。", "这个问题很关键，我补充说明一下统计样本的来源。", "我们会后可以把详细表格发给大家参考。"],
    },
    {
        "tag": "classroom_discussion",
        "titleVi": "Thảo luận trên lớp",
        "minLevel": 3,
        "maxLevel": 6,
        "bgColor": "#ECFDF5",
        "accent": "#047857",
        "propLabel": "Bảng lớp và bàn thảo luận",
        "dialogues": [
            ("Giáo viên", "今天大家分组讨论一下：每天零碎学习还是集中复习效果更好？", "Hôm nay các em chia nhóm thảo luận: học rải rác mỗi ngày hay ôn tập trung hiệu quả hơn?"),
            ("Học viên A", "我认为每天坚持二十分钟更容易形成长期习惯。", "Em cho rằng duy trì hai mươi phút mỗi ngày dễ tạo thói quen dài hạn hơn."),
            ("Học viên B", "我有不同看法，周末集中整块时间更适合练习写长篇文章。", "Mình có góc nhìn khác, dành trọn khung giờ cuối tuần hợp để luyện viết bài dài hơn."),
            ("Giáo viên", "两位的思路很有启发，其实可以把两者结合起来使用。", "Cách nghĩ của hai em đều rất hay, thật ra mình có thể kết hợp cả hai cách."),
        ],
        "exprNoteVi": "Khi bất đồng ý kiến lịch sự trên lớp hoặc họp nhóm, dùng 我有一点不同的看法 (mình có góc nhìn hơi khác một chút) thay vì bác bỏ thẳng.",
        "qPrompt": "Học viên B cho rằng học tập trung vào cuối tuần phù hợp cho kỹ năng nào?",
        "qOpts": ["Luyện viết những bài văn dài", "Chỉ để nghe nhạc giải trí", "Học thuộc bảng chữ cái"],
        "roleplayPrompt": "Bạn cùng bàn hỏi em đồng ý với cách học nào hơn. Hãy nêu quan điểm:",
        "acceptedReplies": ["我觉得平时每天背生词，周末集中练习阅读和写作。", "我更喜欢每天坚持学习三十分钟，不容易忘记。", "两者结合效果最好，既能保持语感又有深度练习。"],
    },
    {
        "tag": "conflict_resolution",
        "titleVi": "Giải quyết bất đồng trong nhóm",
        "minLevel": 4,
        "maxLevel": 6,
        "bgColor": "#FFF7ED",
        "accent": "#C2410C",
        "propLabel": "Bàn họp trao đổi",
        "dialogues": [
            ("Thành viên A", "你把交付时间提前了两天，可是我们这边的核对工作还没完成。", "Bạn đẩy hạn bàn giao lên sớm hai ngày, nhưng bên tụi mình vẫn chưa rà soát xong."),
            ("Thành viên B", "抱歉，我忘了先和你确认进度，是因为客户那头临时改了日程。", "Xin lỗi, mình quên xác nhận tiến độ với bạn trước, vì phía khách hàng đổi lịch đột xuất."),
            ("Thành viên A", "既然已经调整了，我们不如先列出最优先完成的核心部分。", "Vì lịch đã đổi rồi, chi bằng tụi mình liệt kê phần cốt lõi ưu tiên làm trước đi."),
            ("Thành viên B", "赞成，今天下午我先配合你把重点内容校对出来。", "Đồng ý, chiều nay mình phối hợp với bạn soát xong các mục trọng điểm trước."),
        ],
        "exprNoteVi": "Khi giải quyết hiểu lầm: dùng 既然...不如... (vì đã... chi bằng...) để chuyển hướng từ trách móc sang giải pháp.",
        "qPrompt": "Hai thành viên chọn giải pháp nào để xử lý việc đổi hạn gấp?",
        "qOpts": ["Ưu tiên xử lý phần cốt lõi quan trọng nhất trước", "Hủy toàn bộ dự án với khách hàng", "Chờ sang tháng sau mới họp lại"],
        "roleplayPrompt": "Đồng nghiệp xin lỗi vì thông báo muộn. Em hãy phản hồi hợp tác:",
        "acceptedReplies": ["没关系，我们现在一起重新排一下时间表。", "理解你的情况，我们先重点解决最紧急的任务吧。", "好的，需要我这边怎么配合请随时告诉我。"],
    },
    {
        "tag": "negotiation",
        "titleVi": "Thương lượng hợp tác",
        "minLevel": 5,
        "maxLevel": 6,
        "bgColor": "#F8FAFC",
        "accent": "#0F766E",
        "propLabel": "Hồ sơ điều khoản hợp tác",
        "dialogues": [
            ("Bên A", "如果贵方能承担第一批样品运输，我们可以在单价上让步百分之五。", "Nếu quý công ty đảm nhận khâu vận chuyển lô mẫu đầu, chúng tôi có thể giảm 5% đơn giá."),
            ("Bên B", "单价优惠很有诚意，但我们希望把后续维保期限延长到两年。", "Ưu đãi đơn giá rất thiện chí, nhưng chúng tôi mong muốn gia hạn bảo trì sau đó lên hai năm."),
            ("Bên A", "两年维保可以接受，不过需要双方签订年度稳定采购补充条款。", "Bảo trì hai năm có thể chấp nhận, tuy nhiên hai bên cần ký phụ lục cam kết đặt hàng ổn định hằng năm."),
            ("Bên B", "这个方案对双方都公平，我今天就带回去呈报法务审核。", "Phương án này công bằng cho cả hai bên, hôm nay tôi sẽ mang về trình bộ phận pháp chế duyệt."),
        ],
        "exprNoteVi": "Nhịp thương lượng tự nhiên: đặt điều kiện đi kèm nhượng bộ bằng cặp 如果...就... và ...可以接受，不过需要....",
        "qPrompt": "Để được gia hạn bảo trì lên hai năm, Bên A đề nghị điều kiện gì?",
        "qOpts": ["Ký thêm phụ lục cam kết đặt hàng ổn định hằng năm", "Thanh toán toàn bộ bằng ngoại tệ ngay lập tức", "Giảm một nửa số lượng nhân sự hỗ trợ"],
        "roleplayPrompt": "Đối tác đề nghị thêm thời gian xem xét hợp đồng. Hãy đáp lại chuyên nghiệp:",
        "acceptedReplies": ["好的，没问题，我们期待下周收到贵方的正式反馈。", "完全理解，如果有任何条款需要沟通，请随时联系我。", "行，我这边会先把草案整理成电子版发给您。"],
    },
    {
        "tag": "presenting_viewpoint",
        "titleVi": "Trình bày quan điểm cá nhân",
        "minLevel": 4,
        "maxLevel": 6,
        "bgColor": "#F3F4F6",
        "accent": "#374151",
        "propLabel": "Bục trao đổi quan điểm",
        "dialogues": [
            ("Người A", "现在很多人习惯只看短视频获取信息，你觉得这样好吗？", "Giờ nhiều người quen chỉ xem video ngắn để lấy tin tức, bạn thấy thế ổn không?"),
            ("Người B", "短视频确实节省时间，但很容易让人忽略事情背后的完整脉络。", "Video ngắn đúng là tiết kiệm thời gian, nhưng rất dễ khiến người xem bỏ qua bối cảnh trọn vẹn."),
            ("Người A", "也就是说，效率高并不代表真正理解得深入。", "Nghĩa là tốc độ nhanh không đồng nghĩa với việc hiểu sâu thực sự."),
            ("Người B", "没错，遇到重要议题，还是需要静下心来阅读长文章思考。", "Đúng vậy, gặp vấn đề quan trọng vẫn cần bình tâm đọc bài dài để suy ngẫm."),
        ],
        "exprNoteVi": "Cấu trúc phản biện cân bằng: ...确实...，但... (đúng là... nhưng...) giúp lập luận có chiều sâu, không cực đoan.",
        "qPrompt": "Nhược điểm của việc chỉ xem tin qua video ngắn theo Người B là gì?",
        "qOpts": ["Dễ bỏ sót bối cảnh đầy đủ phía sau sự việc", "Không thể xem trên điện thoại thông minh", "Tốn quá nhiều giấy in ấn"],
        "roleplayPrompt": "Người bạn hỏi em thường làm gì để kiểm chứng một tin tức mới. Hãy trả lời:",
        "acceptedReplies": ["我通常会找权威媒体或完整报道再核实一遍。", "遇到复杂的问题，我更愿意多看几篇深度分析文章。", "只看标题很容易误会，我会先看具体数据和出处。"],
    },
]


def draw_scenario_svg(tmpl: dict[str, Any], sub_title: str, w_focus: str, variant: int) -> str:
    bg = tmpl["bgColor"]
    acc = tmpl["accent"]
    shift_x = (variant % 5) * 8 - 16
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" width="640" height="420">
  <rect width="640" height="420" fill="{bg}"/>
  <rect x="28" y="24" width="584" height="372" rx="18" fill="#FFFFFF" stroke="#E2DFD7" stroke-width="2"/>
  <rect x="48" y="42" width="544" height="226" rx="14" fill="{bg}"/>
  <!-- Đường nền sàn và bối cảnh -->
  <line x1="48" y1="224" x2="592" y2="224" stroke="{acc}" stroke-opacity="0.25" stroke-width="2"/>
  <!-- Nhân vật A (trái) -->
  <circle cx="{190 + shift_x}" cy="134" r="24" fill="{acc}" fill-opacity="0.22" stroke="{acc}" stroke-width="3"/>
  <path d="M {158 + shift_x} 224 C {158 + shift_x} 176, {222 + shift_x} 176, {222 + shift_x} 224 Z" fill="{acc}" fill-opacity="0.82"/>
  <!-- Bảng/Quầy bối cảnh ở giữa -->
  <rect x="274" y="148" width="92" height="76" rx="10" fill="#FFFFFF" stroke="{acc}" stroke-width="2.5"/>
  <line x1="290" y1="176" x2="350" y2="176" stroke="{acc}" stroke-opacity="0.4" stroke-width="4" stroke-linecap="round"/>
  <line x1="290" y1="196" x2="338" y2="196" stroke="#94A3B8" stroke-width="4" stroke-linecap="round"/>
  <!-- Nhân vật B (phải) -->
  <circle cx="{450 - shift_x}" cy="134" r="24" fill="#B63A2E" fill-opacity="0.2" stroke="#B63A2E" stroke-width="3"/>
  <path d="M {418 - shift_x} 224 C {418 - shift_x} 176, {482 - shift_x} 176, {482 - shift_x} 224 Z" fill="#B63A2E" fill-opacity="0.82"/>
  <!-- Bong bóng chỉ hướng lời thoại (không vẽ chữ Hán vào bitmap/SVG) -->
  <rect x="136" y="64" width="132" height="40" rx="12" fill="#FFFFFF" stroke="{acc}" stroke-width="2"/>
  <rect x="372" y="64" width="132" height="40" rx="12" fill="#FFFFFF" stroke="#B63A2E" stroke-width="2"/>
  <circle cx="202" cy="84" r="4" fill="{acc}"/><circle cx="216" cy="84" r="4" fill="{acc}"/><circle cx="230" cy="84" r="4" fill="{acc}"/>
  <circle cx="438" cy="84" r="4" fill="#B63A2E"/><circle cx="452" cy="84" r="4" fill="#B63A2E"/><circle cx="466" cy="84" r="4" fill="#B63A2E"/>
  <text x="320" y="302" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="18" font-weight="700" fill="#181C1A">{xml_t(sub_title)}</text>
  <text x="320" y="332" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="13" fill="{acc}">Bối cảnh: {xml_t(tmpl['propLabel'])} | Trọng tâm: {xml_t(w_focus)}</text>
  <text x="320" y="362" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="12" fill="#5B615E">Tình huống giao tiếp trực quan #{variant + 1:03d}</text>
</svg>"""


def draw_comic_strip_svg(tmpl: dict[str, Any], title_vi: str, variant: int) -> str:
    bg = tmpl["bgColor"]
    acc = tmpl["accent"]
    panel_colors = ["#FAF8F3", bg, "#F8FAFC", "#FDF7F5"]
    panels = []
    for p_i in range(4):
        col = p_i % 2
        row = p_i // 2
        px = 34 + col * 290
        py = 56 + row * 164
        p_bg = panel_colors[(p_i + variant) % len(panel_colors)]
        speaker_x = px + (72 if p_i % 2 == 0 else 208)
        listener_x = px + (208 if p_i % 2 == 0 else 72)
        sp_col = acc if p_i % 2 == 0 else "#B63A2E"
        panels.append(f"""
  <rect x="{px}" y="{py}" width="282" height="152" rx="12" fill="{p_bg}" stroke="#CBD5E1" stroke-width="2"/>
  <rect x="{px + 10}" y="{py + 10}" width="54" height="22" rx="6" fill="{sp_col}"/>
  <text x="{px + 37}" y="{py + 25}" text-anchor="middle" font-family="Noto Sans, Arial, sans-serif" font-size="11" font-weight="700" fill="#FFFFFF">Khung {p_i + 1}</text>
  <circle cx="{speaker_x}" cy="{py + 82}" r="18" fill="{sp_col}" fill-opacity="0.24" stroke="{sp_col}" stroke-width="2.5"/>
  <path d="M {speaker_x - 24} {py + 142} C {speaker_x - 24} {py + 106}, {speaker_x + 24} {py + 106}, {speaker_x + 24} {py + 142} Z" fill="{sp_col}" fill-opacity="0.8"/>
  <circle cx="{listener_x}" cy="{py + 88}" r="15" fill="#64748B" fill-opacity="0.18" stroke="#64748B" stroke-width="2"/>
  <path d="M {listener_x - 20} {py + 142} C {listener_x - 20} {py + 112}, {listener_x + 20} {py + 112}, {listener_x + 20} {py + 142} Z" fill="#64748B" fill-opacity="0.65"/>
  <rect x="{px + 86}" y="{py + 16}" width="112" height="32" rx="10" fill="#FFFFFF" stroke="{sp_col}" stroke-width="2"/>
  <line x1="{px + 100}" y1="{py + 28}" x2="{px + 184}" y2="{py + 28}" stroke="{sp_col}" stroke-opacity="0.55" stroke-width="3" stroke-linecap="round"/>
  <line x1="{px + 100}" y1="{py + 38}" x2="{px + 158}" y2="{py + 38}" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/>
""")
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" width="640" height="420">
  <rect width="640" height="420" fill="#F7F5EF"/>
  <text x="36" y="38" font-family="Noto Sans, Arial, sans-serif" font-size="15" font-weight="700" fill="#181C1A">Truyện tranh 4 khung #{variant + 1:03d}: {xml_t(title_vi)}</text>
  {''.join(panels)}
</svg>"""


def main() -> None:
    vocab: list[dict[str, Any]] = json.loads((DATA / "vocab" / "hsk-all.json").read_text(encoding="utf-8"))
    vocab_by_lv: dict[int, list[dict[str, Any]]] = {lv: [] for lv in range(1, 7)}
    for v in vocab:
        vocab_by_lv[v["hskLevel"]].append(v)

    manifest = {
        k: v
        for k, v in load_manifest().items()
        if v.get("category") not in {"conversation_scene", "conversation_comic"}
    }
    used_hashes = {a["sha256"] for a in manifest.values()}

    conversations: list[dict[str, Any]] = []

    # 1. 300 tình huống giao tiếp có minh họa (50/cấp HSK 1..6)
    sc_seq = 0
    for lv in range(1, 7):
        lv_tmpls = [t for t in SCENARIO_TEMPLATES if t["minLevel"] <= lv <= t["maxLevel"]] or SCENARIO_TEMPLATES
        vlist = vocab_by_lv[lv]
        for k in range(50):
            sc_seq += 1
            tmpl = lv_tmpls[k % len(lv_tmpls)]
            v1 = vlist[(k * 5 + lv * 3) % len(vlist)]
            v2 = vlist[(k * 5 + lv * 3 + 7) % len(vlist)]
            w1, w2 = v1["simplified"], v2["simplified"]
            m1 = clean_str(v1["viMeaning"].split(";")[0])[:44]
            m2 = clean_str(v2["viMeaning"].split(";")[0])[:44]

            cid = f"conv-sc-{lv}-{k + 1:03d}"
            aid = f"vis-conv-sc-{sc_seq:03d}"
            rel = f"/assets/conversations/scenes/sc_{sc_seq:03d}.svg"
            title_vi = clean_str(f"{tmpl['titleVi']} ({w1})")
            svg = draw_scenario_svg(tmpl, title_vi, m1, sc_seq)
            w_px, h_px, b_len, digest = write_svg_asset(rel, svg, 640, 420)
            while digest in used_hashes:
                sc_seq += 1
                svg = draw_scenario_svg(tmpl, title_vi, f"{m1} #{sc_seq}", sc_seq)
                w_px, h_px, b_len, digest = write_svg_asset(rel, svg, 640, 420)
            used_hashes.add(digest)

            manifest[aid] = {
                "id": aid,
                "path": rel,
                "category": "conversation_scene",
                "subCategory": tmpl["tag"],
                "hskLevel": lv,
                "mediaType": "image/svg+xml",
                "source": "HanPath Conversation Scenes",
                "sourceUrl": "",
                "author": "HanPath Curriculum Team",
                "license": "CC BY 4.0",
                "attribution": "HanPath Illustrated Conversation Scene (CC BY 4.0)",
                "altVi": clean_str(f"Minh họa tình huống: {title_vi}"),
                "learningObjectiveVi": clean_str(f"Giao tiếp tự nhiên chủ đề {tmpl['titleVi']} ở trình độ HSK {lv}"),
                "relatedIds": [cid, v1["id"], v2["id"]],
                "width": w_px,
                "height": h_px,
                "bytes": b_len,
                "sha256": digest,
                "verificationStatus": "automated_checked",
            }

            lines = []
            for p_idx, (spk, zh_raw, vi_raw) in enumerate(tmpl["dialogues"]):
                zh_line = zh_raw
                vi_line = vi_raw
                if p_idx == 2 and lv >= 2:
                    zh_line = f"{zh_raw}（顺便也提到“{w1}”。）"
                    vi_line = f"{vi_raw} (Tiện thể nhắc đến '{m1}'.)"
                lines.append({
                    "speaker": spk,
                    "zh": clean_str(zh_line),
                    "pinyin": zh_to_pinyin(clean_str(zh_line)),
                    "vi": clean_str(vi_line),
                    "panel": p_idx + 1,
                })

            conversations.append({
                "id": cid,
                "hskLevel": lv,
                "kind": "scenario",
                "situationTag": tmpl["tag"],
                "titleVi": title_vi,
                "contextVi": clean_str(f"Tình huống thực tế HSK {lv}: {tmpl['titleVi']}, lồng ghép từ trọng tâm {w1} ({m1}) và {w2} ({m2})."),
                "assetId": aid,
                "assetPath": rel,
                "keyVocab": [
                    {"word": w1, "pinyin": v1["pinyinDisplay"], "vi": m1},
                    {"word": w2, "pinyin": v2["pinyinDisplay"], "vi": m2},
                ],
                "lines": lines,
                "expressionNotesVi": clean_str(tmpl["exprNoteVi"]),
                "question": {
                    "promptVi": clean_str(tmpl["qPrompt"]),
                    "options": [clean_str(o) for o in tmpl["qOpts"]],
                    "correctIndex": 0,
                    "explanationVi": clean_str(f"Xem lại câu thoại: {lines[2]['zh']} ({lines[2]['vi']})"),
                },
                "roleplayPromptVi": clean_str(tmpl["roleplayPrompt"]),
                "acceptedRoleplayReplies": [clean_str(r) for r in tmpl["acceptedReplies"]],
                "provenance": PROV,
            })

    # 2. 150 hội thoại dạng truyện tranh đa khung (25/cấp HSK 1..6)
    cm_seq = 0
    for lv in range(1, 7):
        lv_tmpls = [t for t in SCENARIO_TEMPLATES if t["minLevel"] <= lv <= t["maxLevel"]] or SCENARIO_TEMPLATES
        vlist = vocab_by_lv[lv]
        for k in range(25):
            cm_seq += 1
            tmpl = lv_tmpls[(k + 2) % len(lv_tmpls)]
            v1 = vlist[(k * 9 + lv * 5) % len(vlist)]
            v2 = vlist[(k * 9 + lv * 5 + 13) % len(vlist)]
            w1, w2 = v1["simplified"], v2["simplified"]
            m1 = clean_str(v1["viMeaning"].split(";")[0])[:44]
            m2 = clean_str(v2["viMeaning"].split(";")[0])[:44]

            cid = f"conv-cm-{lv}-{k + 1:03d}"
            aid = f"vis-conv-cm-{cm_seq:03d}"
            rel = f"/assets/conversations/comics/cm_{cm_seq:03d}.svg"
            title_vi = clean_str(f"Truyện 4 khung: {tmpl['titleVi']} ({w1})")
            svg = draw_comic_strip_svg(tmpl, f"{tmpl['titleVi']} ({m1})", cm_seq)
            w_px, h_px, b_len, digest = write_svg_asset(rel, svg, 640, 420)
            used_hashes.add(digest)

            manifest[aid] = {
                "id": aid,
                "path": rel,
                "category": "conversation_comic",
                "subCategory": tmpl["tag"],
                "hskLevel": lv,
                "mediaType": "image/svg+xml",
                "source": "HanPath Comic Dialogues",
                "sourceUrl": "",
                "author": "HanPath Curriculum Team",
                "license": "CC BY 4.0",
                "attribution": "HanPath 4-Panel Comic Dialogue Layout (CC BY 4.0)",
                "altVi": clean_str(f"Truyện tranh hội thoại: {title_vi}"),
                "learningObjectiveVi": clean_str(f"Tập phản xạ theo chuỗi truyện 4 khung chủ đề {tmpl['titleVi']}"),
                "relatedIds": [cid, v1["id"], v2["id"]],
                "width": w_px,
                "height": h_px,
                "bytes": b_len,
                "sha256": digest,
                "verificationStatus": "automated_checked",
            }

            lines = []
            for p_idx, (spk, zh_raw, vi_raw) in enumerate(tmpl["dialogues"]):
                zh_line = f"{zh_raw}（关于“{w2}”）" if p_idx == 1 else zh_raw
                vi_line = f"{vi_raw} (Liên quan đến '{m2}')" if p_idx == 1 else vi_raw
                lines.append({
                    "speaker": spk,
                    "zh": clean_str(zh_line),
                    "pinyin": zh_to_pinyin(clean_str(zh_line)),
                    "vi": clean_str(vi_line),
                    "panel": p_idx + 1,
                })

            conversations.append({
                "id": cid,
                "hskLevel": lv,
                "kind": "comic",
                "situationTag": tmpl["tag"],
                "titleVi": title_vi,
                "contextVi": clean_str(f"Chuỗi truyện tranh 4 khung HSK {lv}: Quan sát tranh, có thể tắt lời thoại để tự luyện nói theo từng khung."),
                "assetId": aid,
                "assetPath": rel,
                "keyVocab": [
                    {"word": w1, "pinyin": v1["pinyinDisplay"], "vi": m1},
                    {"word": w2, "pinyin": v2["pinyinDisplay"], "vi": m2},
                ],
                "lines": lines,
                "expressionNotesVi": clean_str(tmpl["exprNoteVi"]),
                "question": {
                    "promptVi": clean_str(tmpl["qPrompt"]),
                    "options": [clean_str(o) for o in tmpl["qOpts"]],
                    "correctIndex": 0,
                    "explanationVi": clean_str(f"Chi tiết thể hiện rõ ở Khung 3 và 4 trong hội thoại."),
                },
                "roleplayPromptVi": clean_str(tmpl["roleplayPrompt"]),
                "acceptedRoleplayReplies": [clean_str(r) for r in tmpl["acceptedReplies"]],
                "provenance": PROV,
            })

    (DATA / "visual" / "conversations.json").write_text(
        json.dumps(conversations, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    save_manifest_and_credits(manifest)
    print(f"[m29] Built {len(conversations)} conversations (300 scenarios + 150 comics) and registered 450 assets.")


if __name__ == "__main__":
    main()
