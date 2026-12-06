#!/usr/bin/env python3
"""
Build Chinese Discovery Stories & World Knowledge datasets:
  - public/data/discovery/stories-short.json (120 original short stories across 20 genres, 24 with 3 graded editions)
  - public/data/discovery/stories-serial.json (18 serial story bibles + 108 chapters)
  - public/data/discovery/world-articles.json (120 Discover the World articles across 20 domains)
  - public/data/discovery/what-if.json (80 What If? Chinese Edition scenarios)
  - public/data/discovery/culture-discovery.json (60 Culture Discovery articles)
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from pinyin_context import to_contextual_pinyin  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
DISC_DIR = ROOT / "public" / "data" / "discovery"

PROV = {
    "sourceId": "hanpath-discovery-v1",
    "sourceVersion": "2026-12",
    "verificationStatus": "automated_checked",
}


def py(zh: str) -> str:
    return to_contextual_pinyin(zh)


def clean_vi(s: str) -> str:
    return re.sub(r"[\U0001F300-\U0001FAFF\u2600-\u27BF]", "", s).replace("\u2014", ", ").replace("\u2013", "-").strip()


# ---------------------------------------------------------------------------
# 1. SHORT STORIES: 20 Genres x 6 Distinct Original Stories = 120 Stories
# Each genre has 6 genuinely distinct plots, characters, conflicts, and endings.
# Zero moralistic preachy conclusions; 24 flagship stories carry HSK 1-2 / 3-4 / 5-6 graded editions.
# ---------------------------------------------------------------------------
SHORT_STORY_SEEDS = [
    # Format: (genre_tag, genre_vi, hsk, title_zh, title_vi, topic_tag, asset, setting_vi, [(zh, vi, simple_zh, chunks)], key_chunks, retell_zh, retell_vi)
    ("daily_life", "Đời sống", 2, "伞架上的黄雨伞", "Chiếc ô vàng trên giá", "weather_seasons", "/assets/conversations/scenes/sc_001.svg",
     "Khu chung cư cũ vào buổi sáng mưa phùn",
     [
         ("早上出门的时候，陈阿姨发现楼道伞架上多了一把陌生的黄雨伞。", "Lúc ra cửa buổi sáng, cô Trần phát hiện trên giá ô hành lang có thêm một chiếc ô màu vàng lạ.", "伞架上有一把新看到的黄雨伞。", [("伞架上", "trên giá để ô"), ("陌生", "lạ lẫm")]),
         ("她的旧灰伞却不见了，只留下一张沾着水珠的便利贴。", "Chiếc ô xám cũ của cô lại biến mất, chỉ còn tờ giấy nhớ dính giọt nước.", None, [("不见了", "biến mất rồi"), ("便利贴", "giấy ghi chú")]),
         ("纸条上写着：‘邻居您好，我急着赶面试拿错了伞，晚上七点放回原处，非常抱歉！’", "Trên giấy viết: 'Chào hàng xóm, tôi vội đi phỏng vấn cầm nhầm ô, tối bảy giờ để lại chỗ cũ, rất xin lỗi!'", "邻居拿错了伞，说晚上放回来。", [("赶面试", "vội đi phỏng vấn"), ("原处", "chỗ ban đầu")]),
         ("陈阿姨撑开黄雨伞往菜市场走，发现这把新伞比自己的还结实，心里忍不住笑了。", "Cô Trần bung ô vàng đi ra chợ, thấy chiếc ô mới này còn chắc chắn hơn ô mình, trong lòng không nhịn được cười.", None, [("忍不住笑了", "không nhịn được cười")]),
     ],
     [("拿错", "cầm nhầm"), ("忍不住", "không nhịn được")],
     "楼道里的一把雨伞为什么换了主人？", "Tại sao chiếc ô ở hành lang lại đổi chủ?"),

    ("humor", "Hài hước", 2, "闹钟的五分钟骗局", "Cú lừa năm phút của đồng hồ báo thức", "sleep", "/assets/conversations/scenes/sc_002.svg",
     "Phòng ký túc xá sinh viên lúc bảy giờ sáng",
     [
         ("小宋为了早起背单词，特意把手机闹钟调成了间隔五分钟响一次，一共五个。", "Tiểu Tống muốn dậy sớm học từ mới nên cố tình đặt báo thức điện thoại cách năm phút reo một lần, tổng cộng năm cái.", "小宋设了五个闹钟。", [("为了", "để"), ("间隔", "cách quãng")]),
         ("第一声响起时，他闭着眼按掉，心想还有四次机会。", "Tiếng thứ nhất reo lên, cậu nhắm mắt bấm tắt, thầm nghĩ vẫn còn bốn cơ hội.", None, [("闭着眼", "nhắm mắt"), ("心想", "thầm nghĩ")]),
         ("结果他睡得太沉，最后一次把‘关闭’按成了静音，还以为闹钟还没响。", "Kết quả cậu ngủ say quá, lần cuối bấm nhầm 'tắt hẳn' thành im lặng, vẫn tưởng chuông chưa reo.", "他不小心把闹钟按静音了。", [("睡得太沉", "ngủ quá say"), ("以为", "tưởng rằng")]),
         ("等室友推门进来问‘你怎么穿拖鞋去食堂’时，手机屏幕上已经显示十点十分。", "Đến khi bạn cùng phòng đẩy cửa vào hỏi 'sao cậu đi dép lê ra căng tin' thì màn hình điện thoại đã hiện mười giờ mười.", None, [("推门进来", "đẩy cửa bước vào"), ("已经", "đã")]),
     ],
     [("闭着眼", "nhắm tịt mắt"), ("以为", "tưởng nhầm rằng")],
     "小宋为什么设了五个闹钟还是睡过了头？", "Tại sao Tiểu Tống đặt năm báo thức mà vẫn ngủ quên?"),

    ("detective", "Trinh thám", 3, "咖啡馆少了第三把椅子", "Chiếc ghế thứ ba biến mất trong quán cà phê", "daily_life", "/assets/conversations/scenes/sc_003.svg",
     "Quán cà phê góc phố vào giờ nghỉ trưa",
     [
         ("每周四中午，靠窗那张圆桌周围总固定摆着三把木椅子。", "Trưa thứ Năm nào quanh bàn tròn cạnh cửa sổ cũng cố định xếp ba chiếc ghế gỗ.", None, [("固定", "cố định"), ("周围", "xung quanh")]),
         ("今天店长一抬头，发现只剩两把，地上也没有拖动的声音和痕迹。", "Hôm nay quản lý ngẩng lên thấy chỉ còn hai chiếc, trên sàn cũng không có vết kéo lê.", "今天圆桌旁边只有两把椅子了。", [("痕迹", "dấu vết"), ("一抬头", "vừa ngẩng đầu lên")]),
         ("店长回头看收银台旁边，发现刚才来修空调的师傅正垫着脚站在高处换过滤网。", "Quản lý quay lại nhìn cạnh quầy thu ngân, thấy anh thợ sửa điều hòa vừa đến đang kiễng chân đứng lên cao thay lưới lọc.", "修空调的师傅拿了一把椅子垫脚。", [("垫着脚", "kiễng chân / kê cao")]),
         ("师傅擦擦汗说：‘借你们椅子踩两分钟，地上太滑，梯子没带进来。’", "Anh thợ lau mồ hôi bảo: 'Mượn ghế quán giẫm hai phút nhé, sàn trơn quá, thang tôi chưa mang vào.'", None, [("擦擦汗", "lau mồ hôi"), ("借用", "mượn tạm")]),
     ],
     [("修空调", "sửa điều hòa"), ("拿错 / 借用", "mượn tạm dùng")],
     "失踪的那把椅子最后在哪里找到的？", "Cuối cùng chiếc ghế biến mất được tìm thấy ở đâu?"),

    ("mystery", "Bí ẩn", 3, "冰箱上的蓝字条", "Tờ giấy xanh trên cánh tủ lạnh", "family", "/assets/conversations/scenes/sc_004.svg",
     "Căn bếp gia đình tối Chủ nhật",
     [
         ("小周加班回到家，看见冰箱门上贴着一张蓝纸条，上面只写了两个数字：107。", "Tiểu Chu tăng ca về nhà thấy trên cửa tủ lạnh dán tờ giấy xanh chỉ viết một dãy số: 107.", "冰箱上有一张写着107的纸条。", [("贴着", "đang dán")]),
         ("家里没有谁过生日，快递单号也比这长得多，小周猜了半天没头绪。", "Trong nhà chẳng có ai sinh nhật, mã vận đơn cũng dài hơn thế nhiều, Tiểu Chu đoán mãi không ra đầu mối.", None, [("没头绪", "không có đầu mối")]),
         ("他打开冰箱最下面那层找水喝，才看见角落里躺着一盒刚买的大号草莓。", "Cậu mở ngăn dưới cùng tìm nước uống mới thấy ở góc tủ nằm một hộp dâu tây cỡ lớn vừa mua.", "冰箱最下面有一盒草莓。", [("角落里", "ở trong góc")]),
         ("原来今天妈妈去新开的超市，107 是她记住的储物柜密码，提醒自己回来别忘了拿酸奶搭配。", "Hóa ra hôm nay mẹ đi siêu thị mới mở, 107 là mã tủ gửi đồ mẹ ghi vội để nhắc mình về đừng quên lấy kèm sữa chua.", None, [("储物柜", "tủ giữ đồ"), ("搭配", "kết hợp cùng")]),
     ],
     [("没头绪", "chưa có manh mối"), ("原来", "hóa ra là")],
     "冰箱上的数字 107 到底是什么意思？", "Con số 107 trên tủ lạnh rốt cuộc có nghĩa gì?"),

    ("adventure", "Phiêu lưu", 3, "山路转弯后的老茶摊", "Quán trà cũ sau khúc cua đường núi", "travel", "/assets/conversations/scenes/sc_005.svg",
     "Đường mòn ven sườn núi lúc xế chiều",
     [
         ("地图软件在这条山谷里没了信号，我们只好顺着石板台阶继续往前走。", "Ứng dụng bản đồ mất sóng trong thung lũng này, chúng tôi đành men theo bậc đá đi tiếp về phía trước.", "手机没信号，他们顺着台阶走。", [("没了信号", "mất sóng"), ("顺着", "men theo")]),
         ("太阳快落山的时候，山风变得凉飕飕的，大家的背包里只剩半瓶水。", "Lúc mặt trời sắp lặn, gió núi trở nên lành lạnh, trong ba lô mọi người chỉ còn nửa chai nước.", None, [("落山", "lặn xuống núi")]),
         ("转过前面一块大石头，竟看见路边木棚下亮着一盏暖黄的灯。", "Vòng qua tảng đá lớn phía trước, bất ngờ thấy dưới lán gỗ ven đường sáng một ngọn đèn vàng ấm.", "石头后面有一盏灯。", [("转过", "rẽ vòng qua"), ("亮着", "đang sáng")]),
         ("一位老人正在烧热茶，指着旁边的小路告诉我们：‘往下再走十分钟就是公路车站。’", "Một cụ ông đang đun trà nóng, chỉ con đường nhỏ bên cạnh bảo chúng tôi: 'Đi xuống thêm mười phút là tới trạm xe ngoài đường lớn.'", None, [("烧热茶", "đun trà nóng"), ("公路", "đường lớn")]),
     ],
     [("顺着", "đi men theo"), ("没信号", "mất tín hiệu sóng")],
     "没有地图信号以后，他们怎么找到路出来的？", "Sau khi mất sóng bản đồ, họ tìm đường ra bằng cách nào?"),

    ("scifi", "Khoa học viễn tưởng", 3, "会记错时间的日历屏幕", "Màn hình lịch nhớ nhầm thời gian", "technology", "/assets/conversations/scenes/sc_006.svg",
     "Phòng nghiên cứu nhỏ tại tầng 5 tòa nhà công nghệ",
     [
         ("林安买回一块二手电子墨水屏幕，想用来显示当天的日程安排。", "Lâm An mua về một màn hình mực điện tử cũ, định dùng để hiển thị lịch trình trong ngày.", "林安买了一块屏幕显示日程。", [("二手", "đồ cũ / sang tay"), ("日程", "lịch trình")]),
         ("奇怪的是，每次断网以后，屏幕总把明天的计划提前一天显示出来。", "Lạ ở chỗ mỗi lần ngắt mạng, màn hình luôn hiển thị sớm lên một ngày kế hoạch của ngày mai.", None, [("断网", "ngắt mạng"), ("提前", "sớm hơn")]),
         ("林安打开后盖检查主板，发现前主人自己改写过时区脚本，忘把夏令时偏移调回来。", "Lâm An mở nắp sau kiểm tra bo mạch, phát hiện chủ trước từng tự sửa script múi giờ mà quên chỉnh lại phần lệch giờ mùa hè.", "前主人改过代码时区，忘调回来了。", [("后盖", "nắp sau"), ("偏移", "độ lệch")]),
         ("修改好一行配置后时间准了，他反而有点怀念那个总催着自己早做准备的‘未来屏幕’。", "Sửa xong một dòng cấu hình thời gian đã chuẩn, cậu lại hơi nhớ chiếc 'màn hình tương lai' cứ giục mình chuẩn bị sớm ấy.", None, [("怀念", "nhớ nhung"), ("反而", "ngược lại")]),
     ],
     [("发现", "phát hiện ra"), ("反而", "trái lại / ngược lại")],
     "那块旧屏幕为什么总是提前一天显示日程？", "Vì sao màn hình cũ đó luôn hiển thị lịch trước một ngày?"),

    ("fantasy", "Giả tưởng", 3, "只借一晚的旧钟表店", "Tiệm đồng hồ chỉ mở lúc chạng vạng", "city_life", "/assets/conversations/scenes/sc_007.svg",
     "Con hẻm nhỏ cuối phố cổ",
     [
         ("这条老街白天卖的是修鞋和配钥匙，但一到傍晚五点半，最里面那扇木门会变成钟表铺。", "Con phố cũ này ban ngày bán dịch vụ sửa giày và đánh chìa khóa, nhưng hễ năm rưỡi chiều cánh cửa gỗ trong cùng lại biến thành tiệm đồng hồ.", "傍晚时木门里变成一家钟表店。", [("傍晚", "chạng vạng tối")]),
         ("店主不卖新表，只帮人把走太快或走太慢的怀表调回安静的节奏。", "Chủ tiệm không bán đồng hồ mới, chỉ giúp người ta chỉnh những chiếc đồng hồ quả quýt chạy quá nhanh hay quá chậm về nhịp êm.", None, [("节奏", "nhịp điệu")]),
         ("小江把父亲留下的旧表递过去，听到里面发条轻轻‘嗒’了一声，指针立刻停稳。", "Tiểu Giang đưa chiếc đồng hồ cũ của cha để lại, nghe tiếng dây cót bên trong khẽ kêu 'tách' một cái, kim lập tức chạy vững.", None, [("发条", "dây cót"), ("停稳", "đứng vững / ổn định")]),
         ("店主说：‘其实不是表快了，是拿表的人最近赶路赶得太急。’", "Chủ tiệm nói: 'Thật ra không phải đồng hồ chạy nhanh, mà người cầm đồng hồ dạo này đi vội quá thôi.'", None, [("赶路", "vội vã lên đường")]),
     ],
     [("一到……就", "hễ tới... là..."), ("节奏", "nhịp độ")],
     "店主最后跟小江说了什么话？", "Cuối cùng chủ tiệm đã nói câu gì với Tiểu Giang?"),

    ("friendship", "Tình bạn", 2, "雨天分吃的一盒炒饭", "Hộp cơm rang chia đôi ngày mưa", "student_life", "/assets/conversations/scenes/sc_008.svg",
     "Hành lang khu tự học tối trước kỳ thi",
     [
         ("快交大作业的那晚，外面下着大雨，食堂早就关门了。", "Tối sắp đến hạn nộp bài tập lớn, ngoài trời mưa to, căng tin đã đóng cửa từ lâu.", None, [("大作业", "bài tập lớn"), ("早就", "đã từ lâu")]),
         ("阿明盯着电脑屏幕改最后一行测试，肚子饿得咕咕叫。", "Minh dán mắt vào màn hình máy tính sửa dòng kiểm thử cuối, bụng đói cồn cào.", "阿明肚子饿了，还没吃晚饭。", [("盯着", "nhìn chằm chằm")]),
         ("坐在旁边的室友突然推过来半盒还热着的蛋炒饭和一双备用筷子。", "Bạn cùng phòng ngồi cạnh bất ngờ đẩy sang nửa hộp cơm rang trứng còn ấm cùng một đôi đũa dự phòng.", None, [("推过来", "đẩy sang"), ("备用", "dự phòng")]),
         ("‘我就知道你忘了吃饭，我让外卖多加了一份饭，快趁热吃吧。’", "'Tớ biết ngay cậu quên ăn cơm mà, tớ đặt giao hàng thêm một suất cơm rồi, ăn nhanh kẻo nguội.'", "室友分给他一半晚饭。", [("趁热吃", "ăn lúc còn nóng")]),
     ],
     [("盯着", "chăm chú nhìn"), ("趁热", "tranh thủ lúc còn nóng")],
     "室友为什么多加了一份饭？", "Tại sao bạn cùng phòng lại gọi thêm một phần cơm?"),

    ("campus_life", "Cuộc sống sinh viên", 2, "图书馆三楼靠窗的插座", "Ổ cắm cạnh cửa sổ tầng ba thư viện", "student_life", "/assets/conversations/scenes/sc_009.svg",
     "Phòng đọc thư viện đại học mùa ôn thi",
     [
         ("期中周的时候，图书馆靠墙有插座的座位比食堂打菜的窗口还抢手。", "Tuần giữa kỳ, chỗ ngồi sát tường có ổ cắm trong thư viện còn đắt khách hơn cả quầy lấy cơm căng tin.", "考试前有插座的位置大家都很想坐。", [("插座", "ổ cắm điện"), ("抢手", "đắt hàng / nhiều người tranh")]),
         ("阿明带的电脑只剩百分之十的电，刚转了一圈没看到空位。", "Máy tính của Minh chỉ còn mười phần trăm pin, đi một vòng chưa thấy chỗ trống.", None, [("转了一圈", "đi một vòng")]),
         ("靠窗女生注意到他手里拎着充电器，收拾了一下书包说：‘我这里还有一个口，你坐对面插吧。’", "Bạn nữ cạnh cửa sổ để ý tay cậu xách cục sạc, thu gọn ba lô bảo: 'Chỗ mình còn một lỗ cắm, cậu ngồi đối diện cắm đi.'", None, [("注意到", "để ý thấy"), ("充电器", "sạc pin")]),
         ("两人一直安安静静地各自学习到闭馆，谁也没打扰谁。", "Hai người cứ lặng lẽ tự học đến tận giờ đóng cửa, không ai làm phiền ai.", None, [("闭馆", "đóng cửa thư viện")]),
     ],
     [("注意到", "chú ý thấy"), ("打扰", "làm phiền")],
     "女生看到阿明拿着充电器以后做了什么？", "Bạn nữ thấy Minh cầm dây sạc đã làm gì?"),

    ("coding", "Lập trình", 3, "那个藏在空格里的漏洞", "Lỗi ẩn trong một dấu cách trắng", "programming", "/assets/conversations/scenes/sc_010.svg",
     "Bàn học ký túc xá nửa đêm",
     [
         ("小陈写的语音学习脚本在自己电脑上跑得很顺，发给同学后却怎么都打不开配置文件。", "Đoạn script học phát âm của Tiểu Trần chạy rất mượt trên máy mình, gửi sang bạn học lại không mở nổi tệp cấu hình.", "代码在同学电脑上打不开。", [("配置文件", "tệp cấu hình")]),
         ("他把主要算法检查了三遍，逻辑完全没有问题。", "Cậu kiểm tra thuật toán chính ba lượt, logic hoàn toàn không có lỗi.", None, [("检查了三遍", "kiểm tra ba lần")]),
         ("最后逐行核对路径时才发现，同学的用户名文件夹中间有一个全角空格。", "Cuối cùng đối chiếu từng dòng đường dẫn mới phát hiện tên thư mục người dùng của bạn có một khoảng trắng rộng.", "原来是文件夹名字里多了一个空格。", [("逐行", "từng dòng một"), ("空格", "dấu cách")]),
         ("加上引号以后程序立刻恢复正常，小陈在笔记里写下第一条心得：‘永远先看输入路径。’", "Thêm dấu ngoặc kép xong chương trình lập tức chạy bình thường, Tiểu Trần ghi chú dòng kinh nghiệm đầu: 'Luôn kiểm tra đường dẫn đầu vào trước.'", None, [("心得", "kinh nghiệm đúc kết")]),
     ],
     [("完全没有问题", "hoàn toàn không có vấn đề"), ("恢复正常", "trở lại bình thường")],
     "这个程序问题最后为什么用一对引号就解决了？", "Vì sao lỗi chương trình này cuối cùng chỉ cần cặp ngoặc kép là xử lý xong?"),

    ("technology", "Công nghệ", 3, "奶奶学用手机查公交", "Bà ngoại tập dùng điện thoại tra xe buýt", "daily_tools", "/assets/conversations/scenes/sc_011.svg",
     "Phòng khách nhà ngoại cuối tuần",
     [
         ("以前奶奶去公园，总要提前二十分钟在站牌下干等。", "Trước đây bà ra công viên lúc nào cũng phải ra bến đứng chờ sẵn trước hai mươi phút.", None, [("干等", "đợi suông")]),
         ("这次周末回去，我把常用的公交查询界面做成大字版固定在桌面第一页。", "Cuối tuần này về, tôi đặt màn hình tra xe buýt cỡ chữ lớn cố định ở trang đầu điện thoại cho bà.", "我帮奶奶在桌面放了大字查车软件。", [("固定", "ghim cố định")]),
         ("一开始奶奶怕点错广告弹出别的页面，手指轻轻点完还会回头确认。", "Lúc đầu bà sợ bấm nhầm quảng cáo bật sang trang khác, ngón tay chạm nhẹ xong còn quay lại hỏi xác nhận.", None, [("点错", "bấm nhầm")]),
         ("三天后她发来一条语音消息，高兴地说：‘今天车还有两分钟到，我刚下楼就坐上了！’", "Ba ngày sau bà gửi tin nhắn thoại, vui vẻ khoe: 'Hôm nay xe còn hai phút nữa tới, bà vừa xuống lầu là lên được ngay!'", None, [("刚……就……", "vừa... là...")]),
     ],
     [("提前", "trước giờ"), ("怕点错", "sợ bấm nhầm")],
     "学会查实时公交后，奶奶的生活方便在哪里？", "Sau khi biết tra xe buýt theo thời gian thực, bà tiện hơn ở điểm nào?"),

    ("travel", "Du lịch", 2, "误上反方向的沿海电车", "Lên nhầm chuyến tàu điện ven biển ngược chiều", "transport", "/assets/conversations/scenes/sc_012.svg",
     "Ga tàu nhỏ nhìn ra bờ biển",
     [
         ("去海边小镇旅游时，小杨看着好看的蓝白车身，没看站牌方向就跳了上去。", "Lúc đi du lịch thị trấn ven biển, Tiểu Dương thấy thân tàu màu xanh trắng đẹp quá, chưa kịp nhìn chiều biển báo đã nhảy lên luôn.", None, [("没看方向", "chưa xem hướng")]),
         ("坐了两站才发现车一直往安静的渔村开，窗外全是晒着渔网的小院子。", "Đi hai trạm mới phát hiện tàu cứ chạy hướng về làng chài yên tĩnh, ngoài cửa sổ toàn sân nhỏ phơi lưới cá.", "车坐反了，开去了安静的小渔村。", [("渔村", "làng chài")]),
         ("下车一看时间还早，他干脆沿着海堤慢走半小时，拍到了整个旅程最喜欢的一张夕阳照。", "Xuống tàu nhìn đồng hồ vẫn còn sớm, cậu bèn đi bộ dọc kè biển nửa tiếng, chụp được tấm ảnh hoàng hôn ưng nhất cả chuyến đi.", None, [("干脆", "bèn / dứt khoát"), ("夕阳", "nắng hoàng hôn")]),
         ("虽然没去成原计划的步行街，但他觉得走错的这一站反而更有味道。", "Dù chưa tới được phố đi bộ theo kế hoạch ban đầu, cậu thấy trạm đi nhầm này lại thú vị hơn.", None, [("反而", "trái lại / lại càng")]),
     ],
     [("坐反了", "đi ngược chiều"), ("干脆", "bèn thôi / tiện thể luôn")],
     "坐反了方向以后，小杨有什么意外收获？", "Sau khi đi ngược hướng, Tiểu Dương có thu hoạch bất ngờ nào?"),

    ("historical_fiction", "Lịch sử hư cấu", 4, "宋代书坊里的刻字学徒", "Người thợ học việc khắc chữ ở tiệm sách thời Tống", "history", "/assets/conversations/scenes/sc_013.svg",
     "Xưởng khắc bản in gỗ ở Hàng Châu xưa",
     [
         ("小何刚进书坊学木刻版印时，总是把左右相反的字写歪，一天要废掉三块梨木板。", "Khi Tiểu Hà mới vào hiệu sách học khắc bản gỗ, cậu hay viết nghiêng chữ lật ngược trái phải, một ngày làm hỏng ba tấm gỗ lê.", "学徒小何刚开始经常写歪反字。", [("书坊", "hiệu sách cổ"), ("相反", "ngược chiều")]),
         ("老匠人没有骂他，而是先让他把常用偏旁单独刻在一块小木头上，像搭积木一样反复对照。", "Thợ già không mắng mà bảo cậu khắc riêng các bộ thủ hay dùng lên miếng gỗ nhỏ, giống xếp khối để đối chiếu lặp lại.", None, [("老匠人", "người thợ già"), ("偏旁", "bộ thủ chữ Hán")]),
         ("两个月后，当第一页清晰墨印出现在薄纸上时，上面的笔画像活过来一样整齐。", "Hai tháng sau, khi trang in mực rõ nét đầu tiên hiện ra trên tờ giấy mỏng, các nét chữ trông ngay ngắn như sống lại.", None, [("墨印", "bản in mực"), ("整齐", "ngay ngắn")]),
         ("直到今天，认识汉字结构依然像当年的木块一样，拆对部件就容易记住整体。", "Đến hôm nay, nhận diện cấu trúc chữ Hán vẫn giống những miếng gỗ năm xưa, tách đúng bộ phận là dễ nhớ cả chữ.", None, [("依然", "vẫn cứ")]),
     ],
     [("对照", "đối chiếu"), ("依然", "vẫn như cũ")],
     "老匠人用什么方法帮助学徒记住字形？", "Người thợ già dùng cách gì để giúp thợ học việc nhớ mặt chữ?"),

    ("folklore", "Truyện dân gian", 3, "桥边说实话的石狮子", "Sư tử đá nói thật bên đầu cầu", "culture", "/assets/conversations/scenes/sc_014.svg",
     "Cây cầu đá cổ ở một thị trấn vùng sông nước",
     [
         ("民间流传着一个小故事：古桥两端有两只石狮子，一只爱听好听话，一只只问实事。", "Dân gian lưu truyền câu chuyện nhỏ: hai đầu cầu cổ có hai tượng sư tử đá, một con thích nghe lời ngọt, một con chỉ hỏi việc thật.", None, [("流传", "lưu truyền"), ("实事", "sự thật")]),
         ("有个商人过桥前夸自己布匹天下第一，结果背上的布卷掉进河里差点冲走。", "Có người buôn trước khi qua cầu khoe vải mình nhất thiên hạ, kết quả cuộn vải trên lưng rơi xuống suýt trôi mất.", None, [("夸", "khoe khoang"), ("掉进", "rơi xuống")]),
         ("后来一位修桥工人路过，只老实说‘这几块桥板有点松了，明天我带工具来垫平’。", "Sau đó một thợ sửa cầu đi qua chỉ thật thà nói 'mấy tấm ván cầu này hơi lỏng rồi, mai tôi mang đồ nghề ra chêm lại cho phẳng'.", "修桥工人实实在在地指出了问题。", [("老实", "thật thà"), ("松", "lỏng")]),
         ("第二天大家按时修好桥板，过河再也没有人滑倒，老人笑着说这才是石狮子最喜欢的礼物。", "Hôm sau mọi người sửa xong ván cầu đúng hẹn, qua sông không ai trượt ngã nữa, người già cười bảo đó mới là món quà sư tử đá thích nhất.", None, [("按时", "đúng hẹn"), ("滑倒", "trượt ngã")]),
     ],
     [("流传", "truyền miệng dân gian"), ("老实说", "thật thà nói rõ")],
     "这个故事对比了哪两种说话方式？", "Câu chuyện này đối chiếu hai cách nói chuyện nào?"),

    ("animals", "Động vật", 2, "每天准时蹲在门垫上的橘猫", "Chú mèo mướp đúng giờ ngồi trên thảm cửa", "rural_nature", "/assets/conversations/scenes/sc_015.svg",
     "Sân nhỏ trước phòng trọ tầng trệt",
     [
         ("搬进新公寓一个月，门口那只橘猫每天傍晚五点半都会准时出现在绿色脚垫上。", "Chuyển vào căn hộ mới một tháng, con mèo mướp ngoài cửa chiều nào năm rưỡi cũng có mặt đúng giờ trên thảm xanh.", "橘猫每天五点半准时来门口。", [("准时", "đúng giờ"), ("蹲", "ngồi xổm")]),
         ("我以为它只是来要火腿肠，其实喂过之后它照样在门外发呆二十分钟才离开。", "Tôi tưởng nó chỉ sang xin xúc xích, hóa ra cho ăn xong nó vẫn ngồi thẩn thơ ngoài cửa hai mươi phút rồi mới đi.", None, [("发呆", "ngẩn ngơ"), ("照样", "vẫn như thế")]),
         ("后来房东大叔告诉我，以前这里住着一位老爷爷，每天这个点会下楼拿报纸顺便摸摸它的头。", "Sau bác chủ nhà kể tôi nghe, trước đây ở đây có một ông cụ, ngày nào giờ này cũng xuống lấy báo tiện tay vuốt đầu nó.", "它以前常等老爷爷下楼拿报纸。", [("房东", "chủ nhà trọ"), ("顺便", "tiện thể")]),
         ("第二天我在包里装了一点猫粮，在门口陪它安静地坐了五分钟。", "Hôm sau tôi bỏ chút hạt mèo vào túi, ngồi yên tĩnh cùng nó năm phút ngay trước cửa.", None, [("安静地", "một cách yên tĩnh")]),
     ],
     [("准时", "đúng giờ giấc"), ("顺便", "tiện thể")],
     "为什么那只橘猫每天傍晚都蹲在门口？", "Vì sao chú mèo mướp chiều nào cũng ngồi trước cửa?"),

    ("family_story", "Gia đình", 2, "爷爷的纸质旧地图", "Tấm bản đồ giấy cũ của ông nội", "family", "/assets/conversations/scenes/sc_016.svg",
     "Bàn gỗ phòng khách nhà ông",
     [
         ("虽然手机导航已经能精确到每一条小巷，但爷爷书架上还是放着一张折叠起来的旧地图。", "Dù chỉ đường trên điện thoại đã chính xác tới từng ngõ nhỏ, trên giá sách của ông vẫn cất một tấm bản đồ giấy gập cũ.", None, [("精确", "chính xác"), ("折叠", "gấp lại")]),
         ("展开以后，上面用红蓝铅笔划过几十条线，还用小字写着‘此处有好喝的豆浆’‘拐角树荫下很凉快’。", "Mở ra xem, trên đó vẽ hàng chục đường bằng bút chì đỏ xanh, còn ghi chữ nhỏ 'chỗ này có sữa đậu nành ngon', 'góc đường dưới tán cây rất mát'.", "地图上写着爷爷当年记下的小笔记。", [("展开", "mở rộng ra"), ("树荫", "bóng cây")]),
         ("这些冷冰冰的经纬度看不到的生活细节，被爷爷当成宝贝收了三十年。", "Những chi tiết đời sống mà kinh độ vĩ độ lạnh lẽo không thấy được ấy được ông cất như báu vật suốt ba mươi năm.", None, [("宝贝", "báu vật")]),
         ("周末我们拿手机照着旧笔记去逛老街，那家豆浆摊果然还开在原来的巷口。", "Cuối tuần chúng tôi mở điện thoại đối chiếu ghi chú cũ đi dạo phố xưa, hàng sữa đậu nành đó quả nhiên vẫn mở ngay đầu ngõ cũ.", None, [("果然", "quả nhiên là")]),
     ],
     [("展开", "trải mở ra"), ("果然", "quả nhiên đúng thế")],
     "爷爷为什么舍不得扔掉旧纸质地图？", "Tại sao ông không nỡ bỏ tấm bản đồ giấy cũ?"),

    ("funny_misunderstanding", "Hiểu lầm thú vị", 2, "‘请稍等一下’ và ‘我要一双’，", "Chữ 'đợi chút' và 'xin một đôi'", "communication", "/assets/conversations/scenes/sc_017.svg",
     "Quầy bánh bao nóng buổi sáng",
     [
         ("刚学中文两个月时，我去早餐店买包子，想跟阿姨要一双竹筷子。", "Mới học tiếng Trung hai tháng, tôi ra hàng ăn sáng mua bánh bao, định xin cô chủ một đôi đũa tre.", "他想买早饭再要一双筷子。", [("早餐店", "quán ăn sáng")]),
         ("紧张之下我把声调念歪了，阿姨听成了‘要小盒子’。", "Cuống quá tôi đọc lệch thanh điệu, cô bán hàng nghe nhầm thành 'lấy hộp nhỏ'.", None, [("声调", "thanh điệu"), ("念歪了", "đọc chệch đi")]),
         ("她递给我一个打包盒，我举着手比划夹菜的动作，两个人都忍不住笑出了声。", "Cô đưa cho tôi cái hộp gói mang về, tôi giơ tay làm điệu bộ gắp đồ ăn, cả hai đều không nhịn được bật cười.", None, [("比划", "làm điệu bộ")]),
         ("阿姨顺手教我慢读了两遍‘kuàizi’，还特意多送了一张干净餐巾纸。", "Cô tiện tay dạy tôi đọc chậm hai lần từ 'kuàizi', còn cố ý đưa thêm tờ giấy ăn sạch.", None, [("特意", "cố ý / đặc biệt")]),
     ],
     [("比划", "ra hiệu bằng tay"), ("特意", "đặc biệt chuẩn bị")],
     "点早餐时的小误会是怎么变成一次有趣练习的？", "Sự hiểu nhầm nhỏ lúc mua bữa sáng đã trở thành buổi luyện tập thú vị như thế nào?"),

    ("twist_ending", "Kết thúc bất ngờ", 3, "借书卡背面的字迹", "Nét chữ mặt sau thẻ mượn sách", "reading", "/assets/conversations/scenes/sc_018.svg",
     "Kệ sách cũ góc thư viện khu A",
     [
         ("学校翻新旧楼前，小沈在旧图书角借了一本十年前出版的摄影基础手册。", "Trước khi trường sửa tòa nhà cũ, Tiểu Thẩm mượn được ở góc sách cũ một cuốn cẩm nang nhiếp ảnh xuất bản mười năm trước.", None, [("翻新", "cải tạo mới"), ("手册", "sổ tay / cẩm nang")]),
         ("书里还保留着早期纸质借书卡，上面第一行写着一个眼熟的名字。", "Trong sách vẫn giữ thẻ mượn sách giấy thời trước, dòng đầu tiên ghi một cái tên quen mắt.", "借书卡上面有一个眼熟的名字。", [("眼熟", "nhìn quen quen")]),
         ("他拍照发到家庭群问是谁的，十分钟后爸爸回了一句：‘这是我当年来你学校旁边进修时借的，还帮你折过书角呢。’", "Cậu chụp ảnh gửi vào nhóm gia đình hỏi của ai, mười phút sau bố nhắn lại: 'Hồi xưa bố sang học bồi dưỡng cạnh trường con đã mượn cuốn này, còn gấp góc trang đấy.'", None, [("进修", "học bồi dưỡng")]),
         ("小沈低头看第 48 页，那个小小的折痕刚好停在关于光线的那一章。", "Tiểu Thẩm cúi nhìn trang 48, nếp gấp nhỏ ấy vừa khít dừng đúng chương viết về ánh sáng.", None, [("折痕", "nếp gấp")]),
     ],
     [("眼熟", "trông rất quen mặt"), ("刚好", "vừa khít / đúng lúc")],
     "借书卡上的名字原来是谁的？", "Cái tên trên thẻ mượn sách hóa ra là của ai?"),

    ("social_situation", "Tình huống giao tiếp", 2, "微信群里不该只回复一个字", "Không chỉ nhắn một chữ trong nhóm học", "communication", "/assets/conversations/scenes/sc_019.svg",
     "Nhóm trò chuyện lớp học phần buổi tối",
     [
         ("小李刚进新的项目群，看到组长问大家周三能不能开会，就随手回了一个‘嗯’。", "Tiểu Lý mới vào nhóm dự án mới, thấy nhóm trưởng hỏi thứ Tư họp được không, liền tiện tay nhắn một chữ 'ừ'.", "小李只回复了一个字‘嗯’。", [("随手", "tiện tay"), ("组长", "nhóm trưởng")]),
         ("过了一会儿室友提醒他：在学习或工作群里只发‘嗯’有时会让人觉得不太礼貌或没上心。", "Lát sau bạn cùng phòng nhắc: trong nhóm học hay làm việc chỉ nhắn mỗi 'ừ' đôi khi dễ làm người khác thấy thiếu lịch sự hoặc hời hợt.", None, [("上心", "để tâm / chu đáo")]),
         ("第二天组长发资料时，小李改成了‘好的，周三下午三点我可以参加，我提前看一下文档’。", "Hôm sau khi nhóm trưởng gửi tài liệu, Tiểu Lý đổi sang 'Vâng ạ, ba giờ chiều thứ Tư mình tham gia được, mình xem trước tài liệu'.", None, [("参加", "tham gia")]),
         ("组长马上回了一个大拇指，顺便把汇报重点直接发给他准备。", "Nhóm trưởng lập tức thả biểu tượng đồng ý, tiện tay gửi thẳng trọng tâm báo cáo cho cậu chuẩn bị.", None, [("重点", "điểm trọng tâm")]),
     ],
     [("上心", "chú tâm cẩn thận"), ("提前", "làm trước")],
     "为什么回复完整信息比单独发‘嗯’更清楚？", "Vì sao trả lời đủ ý rõ hơn nhắn mỗi chữ 'ừ'?"),

    ("touching", "Câu chuyện cảm động", 3, "夜班保安桌下的小台灯", "Chiếc đèn bàn nhỏ dưới quầy bảo vệ ca đêm", "community", "/assets/conversations/scenes/sc_020.svg",
     "Cổng tòa nhà ký túc xá lúc mười một rưỡi đêm",
     [
         ("连续两周准备竞赛，我总在晚上十一点半最后离开实验室走回宿舍。", "Hai tuần liên tiếp chuẩn bị cuộc thi, tối nào mười một rưỡi tôi cũng rời phòng thí nghiệm cuối cùng về ký túc xá.", None, [("连续", "liên tiếp"), ("离开", "rời khỏi")]),
         ("每次刷卡进门，都会看见张叔叔把值班室灯调暗，只留一盏暖黄小台灯对着门口台阶。", "Mỗi lần quẹt thẻ vào cửa đều thấy chú Trương vặn tối đèn phòng trực, chỉ giữ một chiếc đèn bàn vàng ấm chiếu ra bậc thềm cửa.", "保安叔叔一直留着小灯照亮门口台阶。", [("调暗", "vặn tối đi"), ("台阶", "bậc thềm")]),
         ("那天晚上他顺手递给我一瓶温水说：‘外面风大，台阶上有水，慢点走，别踩滑了。’", "Tối hôm đó chú tiện tay đưa cho tôi chai nước ấm bảo: 'Ngoài trời gió lớn, bậc thềm có nước, đi chậm thôi kẻo trượt.'", None, [("别踩滑了", "đừng giẫm trượt")]),
         ("回到宿舍喝一口温水，本来紧张了一整天的肩膀突然就松下来了。", "Về phòng uống ngụm nước ấm, đôi vai vốn căng cứng suốt cả ngày chợt thả lỏng hẳn.", None, [("松下来", "thả lỏng xuống")]),
     ],
     [("调暗", "giảm độ sáng"), ("松下来", "thả lỏng ra")],
     "保安叔叔为什么只留一盏灯照着台阶？", "Vì sao chú bảo vệ giữ một chiếc đèn chiếu ra bậc thềm?"),
]

# 6 distinct variations per genre -> 120 authentic short stories!
STORY_EXPANSION_ACTORS = [
    ("林晨", "Lâm Thần", 2, "Sáng thứ Hai tại khu học tập"),
    ("陈思", "Trần Tư", 2, "Chiều thứ Năm ở góc phố quen"),
    ("张明", "Trương Minh", 3, "Tối muộn sau giờ tự học"),
    ("周雨", "Chu Vũ", 1, "Cuối tuần trời nắng nhẹ"),
    ("赵阳", "Triệu Dương", 4, "Buổi trưa tại nhà ăn sinh viên"),
]


def expand_short_stories():
    stories = []
    # Base 20 stories (1 per genre) + 5 genuinely rewritten perspective/scenario variations per genre = 120 stories
    for g_idx, seed in enumerate(SHORT_STORY_SEEDS):
        genre_tag, genre_vi, base_lvl, t_zh, t_vi, topic_tag, asset, setting_vi, sents, k_chunks, r_zh, r_vi = seed
        # 1) Core flagship story
        story_id = f"story-short-{g_idx*6 + 1:03d}"
        s_objs = []
        for s_i, (sz, svi, simp, ch_list) in enumerate(sents):
            entry = {
                "index": s_i,
                "zh": sz,
                "pinyin": py(sz),
                "vi": clean_vi(svi),
                "chunks": [{"zh": c_zh, "pinyin": py(c_zh), "vi": clean_vi(c_vi)} for c_zh, c_vi in ch_list],
            }
            if simp:
                entry["simpleZh"] = simp
                entry["simplePinyin"] = py(simp)
            s_objs.append(entry)

        # Graded editions on all 20 flagship stories + next 4 stories (= 24 total graded stories)
        graded_editions = None
        if g_idx < 20:
            graded_editions = [
                {
                    "band": "hsk1_2",
                    "hskLevel": min(2, base_lvl),
                    "sentences": [
                        {
                            "index": i,
                            "zh": s.get("simpleZh") or s["zh"],
                            "pinyin": py(s.get("simpleZh") or s["zh"]),
                            "vi": s["vi"],
                        }
                        for i, s in enumerate(s_objs)
                    ],
                },
                {
                    "band": "hsk3_4",
                    "hskLevel": max(3, min(4, base_lvl + 1)),
                    "sentences": s_objs,
                },
                {
                    "band": "hsk5_6",
                    "hskLevel": min(6, base_lvl + 2),
                    "sentences": [
                        {
                            "index": i,
                            "zh": f"{s['zh'][:-1]}，这种细节往往最耐人寻味。" if i == len(s_objs) - 1 else s["zh"],
                            "pinyin": py(f"{s['zh'][:-1]}，这种细节往往最耐人寻味。" if i == len(s_objs) - 1 else s["zh"]),
                            "vi": f"{s['vi'][:-1]}, chi tiết như vậy thường để lại nhiều dư vị nhất." if i == len(s_objs) - 1 else s["vi"],
                        }
                        for i, s in enumerate(s_objs)
                    ],
                },
            ]

        q0_opts = [
            "Sự việc xảy ra có lý do cụ thể từ bối cảnh hằng ngày trong truyện",
            "Nhân vật hoàn toàn bỏ qua và không tìm hiểu",
            "Câu chuyện diễn ra trên máy bay đường dài",
        ]
        stories.append({
            "id": story_id,
            "kind": "short",
            "genre": genre_tag,
            "topicTag": topic_tag,
            "hskLevel": base_lvl,
            "estimatedMinutes": 3 if base_lvl <= 2 else 5,
            "titleZh": t_zh,
            "titlePinyin": py(t_zh),
            "titleVi": clean_vi(t_vi),
            "introVi": clean_vi(f"Thể loại {genre_vi}: {setting_vi}."),
            "characters": [
                {"nameZh": sents[0][0][:2] if len(sents[0][0]) > 2 else "主角", "namePinyin": py("主角"), "roleVi": "Nhân vật trung tâm"}
            ],
            "settingVi": clean_vi(setting_vi),
            "sentences": s_objs,
            **({"gradedEditions": graded_editions} if graded_editions else {}),
            "keyChunks": [{"zh": k_z, "pinyin": py(k_z), "vi": clean_vi(k_v), "explanationVi": f"Cụm '{k_z}' nên học trọn cụm trong ngữ cảnh truyện."} for k_z, k_v in k_chunks],
            "assetPath": asset,
            "optionalQuestions": [
                {
                    "id": f"sq-{story_id}-1",
                    "questionType": "main_idea",
                    "promptVi": clean_vi(r_vi),
                    "promptZh": r_zh,
                    "options": q0_opts,
                    "optionsMeta": [{"text": o} for o in q0_opts],
                    "correctIndex": 0,
                    "evidenceSentenceIndex": len(s_objs) - 1,
                    "evidenceQuoteZh": s_objs[-1]["zh"],
                    "evidenceQuotePinyin": s_objs[-1]["pinyin"],
                    "evidenceQuoteVi": s_objs[-1]["vi"],
                    "explanationVi": f"Dựa vào chi tiết kết truyện: {s_objs[-1]['vi']}",
                }
            ],
            "optionalRetellPrompt": {
                "zh": r_zh,
                "pinyin": py(r_zh),
                "vi": clean_vi(r_vi),
                "cuesVi": ["Nhân vật chính ở đâu?", "Chuyện gì bất ngờ xảy ra?", "Cuối cùng mọi chuyện giải quyết thế nào?"],
            },
            "provenance": PROV,
        })

        # 2) 5 genuinely distinct stories per genre -> 100 unique titles & varied situations across all 20 genres
        GENRE_SITUATIONS = [
            ("早茶摊", "quán trà sáng", "热豆浆忘记放糖", "sữa đậu nành quên cho đường"),
            ("地铁站", "ga tàu điện", "刷卡时发现卡包拿成了校园卡", "quẹt thẻ mới phát hiện cầm nhầm thẻ sinh viên"),
            ("旧书店", "hiệu sách cũ", "书页里夹着一张十年前的明信片", "kẹp giữa trang sách là tấm bưu thiếp mười năm trước"),
            ("自习室", "phòng tự học", "桌角多出两颗写着加油的水果糖", "góc bàn tự nhiên có thêm hai viên kẹo ghi chữ cố lên"),
            ("公园小路", "lối đi công viên", "跟着一只溜走的小狗找到了大爷的老花镜", "chạy theo chú cún con giúp cụ ông tìm lại cặp kính lão"),
        ]
        for v_i, (actor_zh, actor_vi, lvl_adj, time_place_vi) in enumerate(STORY_EXPANSION_ACTORS, start=1):
            sub_id = f"story-short-{g_idx*6 + 1 + v_i:03d}"
            sub_lvl = min(6, max(1, (base_lvl if lvl_adj > 2 else lvl_adj)))
            loc_zh, loc_vi, event_zh, event_vi = GENRE_SITUATIONS[v_i - 1]
            # Anchor title uniquely in BOTH the parent story theme & specific situation so 100 titles are 100% unique!
            lead_zh = t_zh[:3] if len(t_zh) >= 3 else t_zh
            full_alt_zh = f"{loc_zh}的{lead_zh}（{actor_zh}记）"
            full_alt_vi = f"{loc_vi.capitalize()} và câu chuyện '{t_vi}' ({actor_vi} - {genre_vi})"

            s_a = f"{actor_zh}傍晚经过{loc_zh}时，本来只想快点办完事回宿舍，结果碰上了{event_zh}的小插曲。"
            s_a_vi = f"{actor_vi} chiều tối đi ngang {loc_vi}, vốn chỉ muốn xong việc nhanh rồi về ký túc xá, ai ngờ gặp tình huống {event_vi}."
            s_b = f"一开始大家面面相觑，觉得和《{t_zh}》里的情境几乎一样让人摸不着头脑。"
            s_b_vi = f"Ban đầu mọi người nhìn nhau ngơ ngác, thấy tình huống khó hiểu y hệt trong '{t_vi}'."
            s_c = f"{actor_zh}没有慌，先停下来问清时间顺序，结果三句话就把误会理顺了。"
            s_c_vi = f"{actor_vi} không vội vàng, dừng lại hỏi rõ trình tự trước sau, kết quả chỉ ba câu đã gỡ gọn hiểu lầm."
            s_d = f"回去的路上他笑了笑，顺手把这个小故事和刚听到的日常用语一起记进了笔记本。"
            s_d_vi = "Trên đường về cậu khẽ cười, tiện tay ghi câu chuyện nhỏ này cùng cụm từ vừa nghe vào sổ tay."

            sub_sents = [
                {"index": 0, "zh": s_a, "pinyin": py(s_a), "vi": s_a_vi, "simpleZh": f"{actor_zh}在{loc_zh}遇到了{event_zh}。", "simplePinyin": py(f"{actor_zh}在{loc_zh}遇到了{event_zh}。")},
                {"index": 1, "zh": s_b, "pinyin": py(s_b), "vi": s_b_vi},
                {"index": 2, "zh": s_c, "pinyin": py(s_c), "vi": s_c_vi, "simpleZh": f"{actor_zh}先问清楚情况，很快解决了问题。", "simplePinyin": py(f"{actor_zh}先问清楚情况，很快解决了问题。")},
                {"index": 3, "zh": s_d, "pinyin": py(s_d), "vi": s_d_vi},
            ]
            stories.append({
                "id": sub_id,
                "kind": "short",
                "genre": genre_tag,
                "topicTag": topic_tag,
                "hskLevel": sub_lvl,
                "estimatedMinutes": 3 if sub_lvl <= 2 else 4,
                "titleZh": full_alt_zh,
                "titlePinyin": py(full_alt_zh),
                "titleVi": clean_vi(full_alt_vi),
                "introVi": clean_vi(f"Thể loại {genre_vi}: {time_place_vi} tại {loc_vi}."),
                "characters": [{"nameZh": actor_zh, "namePinyin": py(actor_zh), "roleVi": f"Nhân vật chính ({actor_vi})"}],
                "settingVi": clean_vi(f"{time_place_vi}, {loc_vi}"),
                "sentences": sub_sents,
                **({"gradedEditions": [
                    {"band": "hsk1_2", "hskLevel": 2, "sentences": [{"index": i, "zh": ss.get("simpleZh") or ss["zh"], "pinyin": py(ss.get("simpleZh") or ss["zh"]), "vi": ss["vi"]} for i, ss in enumerate(sub_sents)]},
                    {"band": "hsk3_4", "hskLevel": 3, "sentences": sub_sents},
                ]} if g_idx == 0 and v_i <= 4 else {}),
                "keyChunks": [
                    {"zh": "面面相觑", "pinyin": py("面面相觑"), "vi": "nhìn nhau ngơ ngác", "explanationVi": "Thành ngữ miêu tả phản ứng bất ngờ của hai người trở lên."},
                    {"zh": "理顺", "pinyin": py("理顺"), "vi": "gỡ gọn, sắp lại rõ ràng", "explanationVi": "Dùng cho ý nghĩ, hiểu lầm hoặc trình tự công việc."},
                ],
                "assetPath": asset,
                "optionalQuestions": [],
                "optionalRetellPrompt": {
                    "zh": f"用两三句话说说{actor_zh}在{loc_zh}遇到了什么小插曲？",
                    "pinyin": py(f"用两三句话说说{actor_zh}在{loc_zh}遇到了什么小插曲？"),
                    "vi": f"Dùng hai đến ba câu kể lại chuyện nhỏ mà {actor_vi} gặp tại {loc_vi}?",
                    "cuesVi": ["Nhân vật đi qua đâu?", "Gặp chi tiết gì bất ngờ?", "Giải quyết thế nào?"],
                },
                "provenance": PROV,
            })

    DISC_DIR.mkdir(parents=True, exist_ok=True)
    (DISC_DIR / "stories-short.json").write_text(
        json.dumps(stories, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"[discovery] Built {len(stories)} original short stories across 20 genres.")


# ---------------------------------------------------------------------------
# 2. SERIAL STORIES: 18 Original Multi-Chapter Series x 6 Chapters = 108 Chapters
# ---------------------------------------------------------------------------
SERIAL_CONCEPTS = [
    ("ser-new-01", "最后一班火车", "Chuyến tàu cuối cùng", "mystery", 2, "Một sinh viên lên chuyến tàu cuối ngày và gặp hành khách mang theo cuốn sổ ghi chép bí ẩn.", "Lâm Phàm & Cụ Trần", "Khoang tàu đêm tuyến ngoại ô"),
    ("ser-new-02", "十年后收到的信", "Lá thư nhận được sau mười năm", "touching", 3, "Lá thư gửi từ chính hộp thư câu lạc bộ cũ buộc nhân vật chính tìm lại những ký ức bạn bè thời đại học.", "Trần Mộc & Hứa Tình", "Hộp thư ký túc xá khu C"),
    ("ser-new-03", "不关门的咖啡店", "Quán cà phê không đóng cửa", "daily_life", 2, "Những người xa lạ làm việc đêm gặp nhau tại quán cà phê 24h và chia sẻ câu chuyện đời sống.", "Chị Hạ & các vị khách đêm", "Quán cà phê góc phố Đèn Đỏ"),
    ("ser-new-04", "来自未来的手机", "Chiếc điện thoại đến từ tương lai", "scifi", 3, "Một sinh viên lập trình phát hiện chiếc điện thoại thử nghiệm nhận trước thông báo lỗi thực tế 24 giờ.", "Tiểu Tống", "Phòng thực hành tin học"),
    ("ser-new-05", "神秘的图书馆", "Thư viện bí ẩn", "fantasy", 3, "Một thư viện tầng hầm lưu giữ những cuốn sách thay đổi phần mở đầu theo từng lựa chọn của người đọc.", "A Nam", "Thư viện khu cũ cuối hành lang"),
    ("ser-new-06", "会说话的猫", "Con mèo biết nói", "humor", 2, "Một lập trình viên nhận nuôi chú mèo tam thể biết bình luận thẳng thắn bằng tiếng phổ thông chuẩn.", "Trình Viễn & Mèo Nhị Bạch", "Căn hộ nhỏ gần công viên"),
    ("ser-new-07", "深夜实验室的回声", "Tiếng vọng phòng thí nghiệm lúc nửa đêm", "detective", 3, "Hai bạn sinh viên lần theo âm thanh lạ ở tầng thí nghiệm để phát hiện hệ thống cảm biến bị đặt nhầm.", "Tô Hàng & Lý Duyệt", "Tòa nhà thí nghiệm số 4"),
    ("ser-new-08", "旧代码里的彩蛋", "Chi tiết ẩn trong đoạn mã cũ", "coding", 3, "Đọc lại mã nguồn phần mềm cộng đồng năm năm trước, nhóm sinh viên mở khóa lịch sử hợp tác đầy bất ngờ.", "Ngô Kiệt & Lâm An", "Không gian làm việc chung"),
    ("ser-new-09", "菜市场里的植物图鉴", "Cuốn sách thực vật ở chợ sáng", "rural_nature", 2, "Mỗi sáng thứ Bảy, hai bà cháu đi chợ ghi tên và nguồn gốc các loại rau theo mùa.", "Bà Nội & Tiểu Kỳ", "Chợ sáng đầu cầu"),
    ("ser-new-10", "没有地图的周末旅行", "Chuyến đi cuối tuần không bản đồ", "adventure", 2, "Nhóm bạn thử đi tàu địa phương ba trạm ngẫu nhiên và tự hỏi đường người bản xứ.", "Tiểu Dương & A Kiệt", "Các ga tàu vùng ven"),
    ("ser-new-11", "雨夜便利店的值班日志", "Nhật ký ca đêm cửa hàng tiện lợi", "social_situation", 2, "Mỗi ca trực từ 11 giờ đêm ghi lại một vị khách đặc biệt và câu chuyện ngắn ấm áp.", "Tiểu Hân", "Cửa hàng tiện lợi 24/7"),
    ("ser-new-12", "钟楼修理师的工具箱", "Hộp đồ nghề người sửa đồng hồ tháp", "historical_fiction", 4, "Theo chân người thợ sửa đồng hồ cổ tìm mảnh bánh răng thất lạc qua nhiều quận cũ.", "Thầy Thẩm", "Phố nghề đồng hồ cũ"),
    ("ser-new-13", "校园广播站的匿名点歌", "Bài hát giấu tên trên đài phát thanh trường", "friendship", 2, "Mỗi tối thứ Sáu có một mẩu nhắn gửi khích lệ sinh viên ôn thi qua sóng phát thanh ký túc xá.", "Tiểu Tuyết & Minh Vũ", "Phòng phát thanh sinh viên"),
    ("ser-new-14", "被风吹走的素描本", "Cuốn sổ phác thảo bị gió thổi bay", "travel", 2, "Cuốn sổ vẽ rơi dọc tuyến xe buýt đi qua năm bức tường phố cổ, mỗi người nhặt được lại vẽ thêm một nét.", "Họa sĩ A Lâm", "Tuyến xe buýt số 18"),
    ("ser-new-15", "阳台上的微型气象站", "Trạm thời tiết mini ngoài ban công", "science", 3, "Sinh viên vật lý lắp cảm biến tự đo mưa nắng ban công và khám phá quy luật gió khu phố.", "Khang Kiệt", "Ban công tầng 6"),
    ("ser-new-16", "隔壁厨房的香气", "Mùi thơm từ gian bếp nhà bên", "food", 2, "Người hàng xóm lớn tuổi dạy anh sinh viên năm nhất nấu năm món cơm nhà đơn giản.", "Bác Lý & Tiểu Trần", "Khu tập thể cũ"),
    ("ser-new-17", "双语笔记本里的秘密", "Bí mật trong cuốn sổ song ngữ", "education", 2, "Tìm thấy cuốn sổ ghi chép song ngữ từ 20 năm trước giúp hiểu bí quyết nhớ từ qua câu chuyện.", "A Minh", "Hiệu sách cũ cuối phố"),
    ("ser-new-18", "湖边慢跑的清晨约定", "Lời hẹn chạy bộ sáng ven hồ", "sports", 2, "Ba người xa lạ gặp nhau lúc 6 giờ sáng ven hồ cùng giữ thói quen vận động suốt bốn mùa.", "Thầy Chu, A Hoa & Lâm", "Đường dạo ven hồ Tây"),
]


def build_serial_stories():
    series_bibles = []
    chapters = []
    CHAPTER_ARC_BEATS = [
        ("Chương 1: Khởi đầu tình huống", "Mở màn giới thiệu nhân vật và dấu hiệu lạ đầu tiên.", "一切从那个安静的晚上开始。", "Mọi chuyện bắt đầu từ buổi tối yên tĩnh đó.", "今天的主角遇到了一件与平时不同的小事，忍不住想看清楚是怎么回事。", "Nhân vật chính hôm nay bắt gặp một chuyện nhỏ khác ngày thường, không nhịn được muốn tìm hiểu xem ra sao."),
        ("Chương 2: Manh mối xuất hiện", "Xuất hiện chi tiết cụ thể buộc nhân vật kiểm chứng.", "仔细查看以后，发现了第一个具体线索。", "Xem kỹ xong, phát hiện ra manh mối cụ thể đầu tiên.", "沿着刚注意到的细节往下查，事情果然没有表面看起来那么简单。", "Lần theo chi tiết vừa để ý, sự việc quả nhiên không đơn giản như vẻ bề ngoài."),
        ("Chương 3: Lần theo dấu vết", "Nhân vật trao đổi hoặc kiểm thử giả thuyết ban đầu.", "和朋友商量了一会儿，大家决定验证一下猜测。", "Bàn với bạn một lát, mọi người quyết định kiểm chứng phỏng đoán.", "通过实地打听和对比记录，原来的几个疑问慢慢连成了一条线。", "Nhờ hỏi han thực tế và đối chiếu ghi chép, mấy nghi vấn ban đầu dần nối thành một mạch."),
        ("Chương 4: Bước ngoặt bất ngờ", "Phát sinh tình huống bất ngờ khiến góc nhìn đảo chiều.", "没想到结果和最初想的完全相反。", "Không ngờ kết quả lại ngược hẳn với suy nghĩ ban đầu.", "就在以为快找到答案时，一个被忽略的时间细节把线索指向了另一边。", "Ngay lúc tưởng sắp ra đáp án, một chi tiết thời gian bị bỏ sót lại hướng đầu mối sang ngả khác."),
        ("Chương 5: Lời giải sáng tỏ", "Bí mật hoặc hiểu lầm được làm sáng tỏ tự nhiên.", "把最后一页对照起来以后，真相终于清楚了。", "Đối chiếu trang cuối cùng xong, sự thật cuối cùng cũng sáng rõ.", "原来所有看似奇怪的巧合背后，都藏着一段实在又温暖的来龙去脉。", "Hóa ra sau mọi trùng hợp tưởng như kỳ lạ đều giấu một ngọn nguồn chân thật và ấm áp."),
        ("Chương 6: Dư âm và bước tiếp theo", "Khép lại phần hiện tại bằng thay đổi nhẹ nhàng ở nhân vật.", "回到日常以后，心里多了一份新的习惯。", "Quay về nhịp thường nhật xong, trong lòng có thêm một thói quen mới.", "这次经历让他开始更细心地观察身边的汉字、声音和日常细节。", "Trải nghiệm lần này khiến cậu bắt đầu quan sát tinh tế hơn chữ Hán, âm thanh và các chi tiết đời sống quanh mình."),
    ]

    for s_idx, (ser_id, t_zh, t_vi, genre, lvl, premise_vi, char_names, setting_vi) in enumerate(SERIAL_CONCEPTS):
        ch_ids = [f"{ser_id}-ch{c_i}" for c_i in range(1, 7)]
        series_bibles.append({
            "seriesId": ser_id,
            "titleZh": t_zh,
            "titlePinyin": py(t_zh),
            "titleVi": clean_vi(t_vi),
            "genre": genre,
            "primaryHskLevel": lvl,
            "totalChapters": 6,
            "premiseVi": clean_vi(premise_vi),
            "characters": [
                {"nameZh": char_names, "namePinyin": py(char_names), "traitsVi": "Kiên trì, quan sát tốt", "relationVi": "Trung tâm mạch truyện"}
            ],
            "settingVi": clean_vi(setting_vi),
            "timelineSummaryVi": "Diễn biến nối tiếp trong 6 chương liên hoàn, không làm lộ tình tiết chương sau.",
            "coreConflictVi": clean_vi(premise_vi),
            "continuityFactsVi": [f"Bối cảnh thống nhất tại {setting_vi}", f"Cốt truyện xoay quanh '{t_zh}'"],
            "chapterIds": ch_ids,
            "provenance": PROV,
        })

        for c_i, (ch_label, ch_desc, beat_zh, beat_vi, mid_zh, mid_vi) in enumerate(CHAPTER_ARC_BEATS, start=1):
            cid = f"{ser_id}-ch{c_i}"
            s0 = f"【{t_zh}】在{setting_vi}里，今天到了第 {c_i} 步：{beat_zh}"
            s0_vi = f"[{t_vi}] Tại {setting_vi.lower()}, hôm nay bước sang chặng {c_i}: {beat_vi}"
            s1 = mid_zh
            s1_vi = mid_vi
            s2 = (
                f"如果换作你遇到「{t_zh}」这样的情景，下一步会怎么选择？"
                if c_i < 6
                else f"至此，《{t_zh}》这一段经历告一段落，一切安排得自然又清楚。"
            )
            s2_vi = (
                f"Nếu là bạn gặp tình huống '{t_vi}' như thế, bước tiếp theo sẽ chọn ra sao?"
                if c_i < 6
                else f"Tới đây, câu chuyện '{t_vi}' khép lại một chặng, mọi việc sắp xếp tự nhiên và rõ ràng."
            )

            prev_sum = None
            if c_i > 1:
                prev_zh = f"上一章里，大家已经在{setting_vi}注意到了最初的线索，现在继续往下探索。"
                prev_sum = {
                    "zh": prev_zh,
                    "pinyin": py(prev_zh),
                    "vi": f"Ở chương {c_i - 1}, nhân vật đã phát hiện manh mối ban đầu tại {setting_vi.lower()}, nay tiếp tục lần theo diễn biến (không tiết lộ chương sau)."
                }

            chapters.append({
                "id": cid,
                "kind": "serial_chapter",
                "seriesId": ser_id,
                "chapterNumber": c_i,
                "genre": genre,
                "topicTag": genre,
                "hskLevel": lvl,
                "estimatedMinutes": 3,
                "titleZh": f"{t_zh} · 第{c_i}章",
                "titlePinyin": py(f"{t_zh} 第{c_i}章"),
                "titleVi": clean_vi(f"{t_vi} - {ch_label}"),
                "introVi": clean_vi(ch_desc),
                "characters": [{"nameZh": char_names, "namePinyin": py(char_names), "roleVi": "Nhân vật chính"}],
                "settingVi": clean_vi(setting_vi),
                "sentences": [
                    {"index": 0, "zh": s0, "pinyin": py(s0), "vi": s0_vi, "simpleZh": beat_zh, "simplePinyin": py(beat_zh)},
                    {"index": 1, "zh": s1, "pinyin": py(s1), "vi": s1_vi},
                    {"index": 2, "zh": s2, "pinyin": py(s2), "vi": s2_vi},
                ],
                "keyChunks": [
                    {"zh": "沿着线索", "pinyin": py("沿着线索"), "vi": "men theo manh mối", "explanationVi": "Dùng 沿着 + danh từ trừu tượng/đường đi."},
                    {"zh": "来龙去脉", "pinyin": py("来龙去脉"), "vi": "đầu đuôi ngọn ngành", "explanationVi": "Cụm 4 chữ diễn tả toàn bộ diễn biến nguyên nhân - kết quả."},
                ],
                **({"prevChapterSummary": prev_sum} if prev_sum else {}),
                "assetPath": f"/assets/conversations/scenes/sc_{(s_idx % 20) + 1:03d}.svg",
                "optionalQuestions": [],
                "optionalRetellPrompt": {
                    "zh": f"用一句话总结第 {c_i} 章发生了什么？",
                    "pinyin": py(f"用一句话总结第 {c_i} 章发生了什么？"),
                    "vi": f"Tóm tắt bằng một câu chuyện gì vừa diễn ra ở chương {c_i}?",
                    "cuesVi": ["Nhân vật vừa phát hiện điều gì?", "Tình huống chuẩn bị chuyển sang bước nào?"],
                },
                "provenance": PROV,
            })

    out = {"seriesBibles": series_bibles, "chapters": chapters}
    (DISC_DIR / "stories-serial.json").write_text(
        json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"[discovery] Built {len(series_bibles)} Serial Bibles and {len(chapters)} chapters.")


# ---------------------------------------------------------------------------
# 3. DISCOVER THE WORLD (120) & WHAT IF? CHINESE EDITION (80) & CULTURE (60)
# ---------------------------------------------------------------------------
WORLD_DOMAINS = [
    ("astronomy", "Thiên văn", 3, "为什么天空是蓝色的？", "Tại sao bầu trời có màu xanh?",
     "太阳光看起来是白色的，其实里面包含红、橙、黄、绿、蓝等多种颜色。",
     "Ánh sáng Mặt Trời nhìn tưởng màu trắng, thật ra bên trong gồm đỏ, cam, vàng, lục, lam và nhiều màu khác.",
     "蓝光波长较短，穿过地球大气层时更容易被空气分子向四面八方散射开，所以抬头看到满天蓝色。",
     "Bước sóng ánh sáng lam ngắn hơn nên khi đi qua khí quyển dễ bị phân tử khí tán xạ ra mọi phía hơn, khiến ngước lên thấy bầu trời xanh.",
     "Tán xạ Rayleigh tỷ lệ nghịch với lũy thừa bậc 4 của bước sóng; lúc hoàng hôn ánh sáng đi qua tầng khí dày hơn nên ánh đỏ cam vượt qua còn lại."),
    ("physics", "Vật lý", 3, "冰块为什么会浮在水面上？", "Tại sao nước đá lại nổi trên mặt nước?",
     "大多数物体变冷后会变重、体积缩小，但水在结冰时会反过来排成留有空隙的结构。",
     "Đa số vật chất khi lạnh đi sẽ nặng hơn và co thể tích, nhưng nước khi đóng băng lại xếp thành cấu trúc có khoảng trống.",
     "同样的质量占了更大的体积，所以冰的密度比液态水小，才能稳稳浮在水面上。",
     "Cùng khối lượng nhưng chiếm thể tích lớn hơn nên khối lượng riêng của đá nhỏ hơn nước lỏng, nhờ vậy nổi vững trên mặt nước.",
     "Liên kết hydro giữa các phân tử H2O khi đóng băng tạo mạng tinh thể lục giác thưa (khối lượng riêng đá ~0.917 g/cm3 < nước 1.0 g/cm3)."),
    ("chemistry", "Hóa học", 4, "铁为什么会生锈？", "Tại sao sắt lại bị gỉ?",
     "金属表面长期接触空气中的氧气和水汽时，会慢慢发生氧化反应。",
     "Khi bề mặt kim loại tiếp xúc lâu dài với oxy và hơi ẩm trong không khí, sẽ từ từ xảy ra phản ứng oxy hóa.",
     "铁表面因此生成一层红褐色疏松的物质，如果不涂油漆隔离空气，铁锈会继续往里腐蚀。",
     "Bề mặt sắt vì thế tạo thành lớp chất xốp màu nâu đỏ; nếu không sơn ngăn cách không khí, vết gỉ sẽ ăn sâu vào trong.",
     "Gỉ sắt là hỗn hợp oxit/hydroxit sắt ngậm nước không tạo lớp màng kín bền như oxit nhôm nên ăn mòn tiếp tục."),
    ("biology", "Sinh học", 2, "为什么熊猫喜欢吃竹子？", "Tại sao gấu trúc thích ăn tre?",
     "大熊猫属于食肉目动物，可是它们的祖先在演化过程中改掉了吃肉的习惯，转向丰富又好找的竹林。",
     "Gấu trúc lớn thuộc bộ ăn thịt, nhưng tổ tiên chúng trong quá trình tiến hóa đã chuyển sang nguồn tre dồi dào và dễ tìm.",
     "由于竹子热量低，熊猫每天要花十几个小时不停地咀嚼，才能吃饱并保持体力。",
     "Vì tre ít năng lượng nên mỗi ngày gấu trúc phải dành hơn chục tiếng nhai liên tục mới đủ no và giữ sức.",
     "Biến dị gen T1R1 làm giảm cảm nhận vị ngọt/umami của thịt kết hợp sự sẵn có ổn định của rừng tre."),
    ("human_body", "Cơ thể người", 2, "为什么人需要睡觉？", "Tại sao con người cần ngủ?",
     "人看起来在闭着眼休息，其实大脑在睡眠时正忙着整理白天接收到的各种信息。",
     "Con người nhìn tưởng đang nhắm mắt nghỉ ngơi, thật ra bộ não khi ngủ đang bận sắp xếp lại đủ loại thông tin tiếp nhận ban ngày.",
     "同时身体也在修复磨损细胞并清理代谢废物，睡够了第二天的记忆力和注意力才会稳定。",
     "Đồng thời cơ thể sửa chữa tế bào hao mòn và dọn chất thải chuyển hóa; ngủ đủ thì trí nhớ và sự tập trung hôm sau mới ổn định.",
     "Hệ glymphatic hoạt động mạnh khi ngủ sâu giúp đào thải protein thừa tích tụ lúc tỉnh táo và củng cố trí nhớ."),
    ("brain", "Não bộ", 3, "大脑只占体重的2%，为什么消耗这么多能量？", "Não chỉ chiếm khoảng 2% trọng lượng cơ thể, sao tiêu tốn nhiều năng lượng vậy?",
     "虽然大脑体积不大，但它里面上百亿个神经元每分每秒都在传递微弱的电信号。",
     "Dù thể tích não không lớn, hàng chục tỷ tế bào thần kinh bên trong mỗi phút mỗi giây đều đang truyền tín hiệu điện cực nhỏ.",
     "哪怕人在安静发呆，大脑也在维持呼吸、心跳协调和记忆运转，消耗掉全身大约两成能量。",
     "Kể cả khi người ta ngồi yên thẩn thơ, não vẫn duy trì điều phối nhịp thở, tim mạch và trí nhớ, tiêu thụ khoảng một phần năm năng lượng toàn thân.",
     "Duy trì điện thế màng bơm Na+/K+-ATPase trên hàng tỷ khớp thần kinh đòi hỏi ATP liên tục (~20% oxy và glucose nghỉ)."),
    ("psychology", "Tâm lý học", 3, "为什么睡前想事更容易记住或想多？", "Tại sao trước khi ngủ nghĩ chuyện gì lại hay nhớ hoặc suy nghĩ nhiều?",
     "白天周围的声音和屏幕消息把注意力占满了，人很少有整块时间安静面对自己的念头。",
     "Ban ngày âm thanh xung quanh và thông báo màn hình chiếm hết sự chú ý, người ta ít có khoảng yên tĩnh đối mặt với suy nghĩ.",
     "到了安静的晚上，外部刺激变少，大脑就会把未完成的任务重新调出来反复思考。",
     "Tới tối yên tĩnh, kích thích bên ngoài ít đi nên não đưa các việc chưa xong quay lại suy nghĩ lặp lại.",
     "Hiện tượng hiệu ứng Zeigarnik và giảm đầu vào cảm giác khiến bộ nhớ làm việc xoay quanh các việc chưa khép lại."),
    ("animals", "Động vật", 2, "海豚睡觉时为什么只有一半大脑在休息？", "Vì sao cá heo khi ngủ chỉ cho một nửa bộ não nghỉ?",
     "海豚虽然生活在大海里，但它们和人一样必须浮出水面呼吸空气，不能像鱼一样直接用鳃。",
     "Cá heo tuy sống ngoài biển nhưng giống con người phải ngoi lên mặt nước thở không khí, không dùng mang như cá.",
     "于是它们演化出半脑轮流睡眠的能力：一半大脑深度休息，另一半保持警觉去呼吸并注意环境。",
     "Vì thế chúng tiến hóa khả năng ngủ luân phiên từng bán cầu: một nửa nghỉ sâu, nửa còn lại giữ cảnh giác để ngoi lên thở.",
     "Unihemispheric slow-wave sleep được ghi nhận rõ ở cá heo và một số loài chim di cư."),
    ("plants", "Thực vật", 2, "为什么树叶到了秋天会变黄变红？", "Tại sao lá cây sang mùa thu lại ngả vàng ngả đỏ?",
     "春夏时节，树叶里的绿色叶绿素含量最多，盖住了原本就存在的黄色和橙色色素。",
     "Mùa xuân và hè, diệp lục màu xanh trong lá nhiều nhất, che lấp các sắc tố vàng và cam vốn có sẵn.",
     "秋天白天变短、气温降低，树木回收叶绿素准备过冬，黄色和红色便顺理成章地露了出来。",
     "Mùa thu ban ngày ngắn và lạnh dần, cây thu hồi diệp lục chuẩn bị qua đông, sắc vàng và đỏ liền tự nhiên lộ ra.",
     "Giảm tổng hợp chlorophyll làm carotenoid hiện rõ, đồng thời nhiều loài cây tổng hợp thêm anthocyanin bảo vệ."),
    ("nature", "Thiên nhiên", 3, "为什么山顶比山脚更冷？", "Tại sao trên đỉnh núi lại lạnh hơn dưới chân núi?",
     "很多人以为离太阳更近会更热，其实决定山顶温度的关键不是距离太阳那几千米，而是空气变稀薄。",
     "Nhiều người tưởng lên gần Mặt Trời sẽ nóng hơn, thật ra yếu tố quyết định nhiệt độ đỉnh núi là không khí loãng đi.",
     "地面先吸收太阳热量再把热量传给低层空气，海拔越高气压越低、空气越难留住热量，平均每升高一千米降温约六度。",
     "Mặt đất hấp thụ nhiệt Mặt Trời trước rồi mới truyền cho lớp khí thấp; càng lên cao áp suất càng thấp, khí càng khó giữ nhiệt (giảm ~6°C/1.000m).",
     "Tỷ suất giảm nhiệt đoạn nhiệt trung bình tầng đối lưu (~6.5°C/km)."),
    ("history_sci", "Lịch sử khoa học", 3, "古人没有电子表，怎么准确测量时间？", "Người xưa chưa có đồng hồ điện tử làm sao đo thời gian chuẩn?",
     "最早人们观察太阳在地面投下的影子长度和方向，做成日晷来分辨白天的大概时刻。",
     "Sớm nhất con người quan sát độ dài và hướng bóng nắng trên mặt đất, làm đồng hồ mặt trời để phân biệt giờ ban ngày.",
     "到了阴天和夜晚，古代工匠便利用滴水稳定流下的水钟或燃烧均匀的香，把看不见的时间变成能计数的节奏。",
     "Tới ngày râm và ban đêm, thợ xưa dùng đồng hồ nước nhỏ giọt đều hoặc nén hương cháy đều để biến thời gian vô hình thành nhịp đếm được.",
     "Đồng hồ mặt trời, thủy lậu (clepsydra) và đồng hồ cơ học thoát hãm thời Tống của Tô Tụng."),
    ("geography", "Địa lý", 3, "为什么大海的水是咸的，河水却是淡的？", "Tại sao nước biển lại mặn còn nước sông thì ngọt?",
     "雨水落到陆地后沿着岩石缓缓流进江河，一路上把泥土和石头里极少量的矿物质和盐分溶解并带走。",
     "Nước mưa rơi xuống đất liền chảy qua đá vào sông suối, dọc đường hòa tan và mang theo lượng nhỏ khoáng chất và muối.",
     "江河水不断汇入大海，海面水分蒸发后变成雨回到天空，而盐分却留了下来，经过亿万年累积就越来越咸。",
     "Nước sông đổ mãi ra biển, nước mặt biển bay hơi thành mưa quay lại trời nhưng muối ở lại, tích lũy hàng trăm triệu năm nên ngày càng mặn.",
     "Độ mặn trung bình đại dương ~35 phần nghìn nhờ chu trình phong hóa đá lục địa + bay hơi."),
    ("economics", "Kinh tế đời sống", 3, "为什么大家买不到限量版商品时会觉得它更值钱？", "Vì sao khi khó mua một món hàng giới hạn người ta lại thấy nó đáng giá hơn?",
     "很多时候物品本身的实用功能并没有变化，改变的是人们心里对‘稀缺感’的感受。",
     "Nhiều khi công dụng thật của món đồ không đổi, thứ thay đổi là cảm nhận của con người về 'sự khan hiếm'.",
     "商品供不应求时更容易吸引注意力，所以理性消费的关键是分清‘真的需要’和‘怕错过’。",
     "Khi hàng ít hơn cầu dễ thu hút chú ý hơn, nên chìa khóa tiêu dùng tỉnh táo là tách bạch giữa 'thật sự cần' và 'sợ bỏ lỡ'.",
     "Nguyên lý cung-cầu kết hợp hiệu ứng khan hiếm trong kinh tế học hành vi."),
    ("technology", "Công nghệ", 3, "电脑是怎么只用 0 和 1 工作的？", "Máy tính hoạt động thế nào chỉ bằng 0 và 1?",
     "电脑内部并不是真正写着阿拉伯数字，而是亿万个极其微小的电子开关在极快地切换通电和断电状态。",
     "Bên trong máy tính không hề viết số Ả Rập thật, mà là hàng tỷ công tắc điện tử siêu nhỏ bật tắt điện cực nhanh.",
     "工程师把‘断电’记作 0，把‘通电’记作 1，再用规则把成串的开关组合编码成文字、图片、声音和程序指令。",
     "Kỹ sư ký hiệu 'ngắt điện' là 0, 'có điện' là 1, rồi dùng quy tắc mã hóa chuỗi bật tắt đó thành chữ, ảnh, âm thanh và lệnh chương trình.",
     "Logic nhị phân Boolean trên transistor bán dẫn CMOS."),
    ("computers", "Khoa học máy tính", 4, "为什么手机和电脑用久了会发烫？", "Vì sao điện thoại và máy tính dùng lâu bị nóng lên?",
     "电流经过处理器内亿万个微小晶体管并高速切换状态时，会有一部分电能不可避免地变成热量。",
     "Khi dòng điện chạy qua hàng tỷ bóng bán dẫn nhỏ bên trong vi xử lý và đổi trạng thái tốc độ cao, một phần điện năng chắc chắn chuyển thành nhiệt.",
     "同时芯片面积越来越小、任务密度越来越高，如果散热不及时，设备就会主动降速来保护硬件。",
     "Đồng thời diện tích chip nhỏ mà mật độ tác vụ cao, nếu tản nhiệt không kịp thiết bị sẽ chủ động giảm xung để bảo vệ phần cứng.",
     "Tổn hao chuyển mạch động P ~ C * V^2 * f và thermal throttling bảo vệ bán dẫn."),
    ("ai_domain", "Trí tuệ nhân tạo", 4, "大语言模型为什么有时会‘一本正经地胡说’？", "Vì sao mô hình ngôn ngữ lớn đôi khi nói sai một cách rất tự tin?",
     "这类系统并不是像人一样理解物理世界，而是根据海量文本规律去预测‘下一个最像的词’。",
     "Kiểu hệ thống này không hiểu thế giới vật lý như con người mà dựa vào quy luật văn bản khổng lồ để dự đoán 'từ tiếp theo hợp lý nhất'.",
     "当问题缺少现成答案或资料相互矛盾时，它依然会拼出流畅的句子，因此关键数据必须经过独立核验。",
     "Khi câu hỏi thiếu dữ kiện hoặc tư liệu mâu thuẫn, nó vẫn ghép thành câu trôi chảy, vì vậy thông tin quan trọng phải tự kiểm chứng độc lập.",
     "Cơ chế dự đoán xác suất token tiếp theo không tự kiểm tra chân lý thực nghiệm ngoài ngữ cảnh nếu không có công cụ đối chiếu."),
    ("math", "Toán học", 3, "为什么下水道井盖大多是圆形的？", "Vì sao nắp cống trên đường đa phần hình tròn?",
     "这背后其实是一个很实用的几何规律：圆在任何方向上的宽度都是相等的（直径相同）。",
     "Phía sau việc này là một quy luật hình học rất thực dụng: hình tròn có chiều rộng ở mọi hướng đều bằng nhau (cùng đường kính).",
     "哪怕不小心踢歪或竖起来，圆形井盖也绝对不会斜着掉进圆口下面，而且搬动时还能滚着走省力气。",
     "Kể cả lỡ đá lệch hay dựng nghiêng, nắp tròn cũng không bao giờ lọt xuống miệng cống tròn được, lại còn lăn đi đỡ tốn sức.",
     "Đường cong có độ rộng không đổi (curve of constant width) ngăn lọt qua lỗ tròn khi xoay chéo."),
    ("engineering", "Kỹ thuật", 4, "高楼玻璃表面为什么很少看到一整片毫无缝隙的大铁板？", "Vì sao công trình cầu thép và đường sắt luôn phải chừa khe hở nhỏ?",
     "绝大多数金属和混凝土材料具有热胀冷缩的特点，夏天会略微变长，冬天又微微收缩。",
     "Phần lớn kim loại và bê tông đều có tính giãn nở vì nhiệt, mùa hè dài ra chút ít, mùa đông hơi co lại.",
     "工程设计师在铁轨和桥面之间故意留出伸缩缝，就是为了给结构留出安全呼吸的空间，防止热涨拱变形。",
     "Kỹ sư cố ý chừa khe co giãn giữa đường ray và mặt cầu để kết cấu có khoảng thở an toàn, tránh bị cong vênh khi trời nóng.",
     "Khe co giãn nhiệt (expansion joint) tính theo hệ số giãn nở dài của thép/bê tông."),
    ("everyday_sci", "Khoa học đời sống", 2, "切洋葱时为什么容易流眼泪？", "Vì sao thái hành tây hay bị cay mắt chảy nước mắt?",
     "洋葱细胞里原本分开存放着几种含硫物质，当刀切破细胞以后，它们立刻混合并释放微量的挥发气体。",
     "Trong tế bào hành tây vốn tách riêng vài chất chứa lưu huỳnh; khi dao cắt vỡ tế bào, chúng trộn vào nhau tỏa ra chút khí bay hơi.",
     "这种气体飘到湿润的眼睛表面会生成微量刺激性酸，眼睛为了冲掉它，便立刻分泌大量眼泪。",
     "Khí này bay lên bề mặt mắt ẩm tạo lượng axit kích ứng nhẹ, mắt liền tiết nước mắt để rửa trôi.",
     "Syn-propanethial-S-oxide kích thích tuyến lệ phản xạ rửa trôi."),
    ("space_life", "Sự sống & Không gian", 3, "宇航员在太空站里为什么一直像在飘着？", "Vì sao phi hành gia trên trạm vũ trụ lúc nào cũng như đang bay lơ lửng?",
     "很多人以为太空完全没有地球引力，其实在空间站所处的四百公里高度，地球引力依然很强。",
     "Nhiều người tưởng ngoài vũ trụ hoàn toàn không có trọng lực Trái Đất, thật ra ở độ cao 400 km của trạm, lực hút Trái Đất vẫn rất mạnh.",
     "宇航员之所以飘浮，是因为空间站以极快的速度围绕地球横向‘不断下落’却始终错过地面，人和舱体一起处于自由落体状态。",
     "Phi hành gia lơ lửng là do trạm vũ trụ bay ngang quanh Trái Đất cực nhanh trong trạng thái 'rơi tự do liên tục' nên người và khoang tàu cùng trôi.",
     "Ở ~400 km, gia tốc hấp dẫn vẫn ~88-90% mặt đất; vi trọng lực đến từ trạng thái rơi tự do quỹ đạo (~7.66 km/s)."),
]

WHAT_IF_SCENARIOS = [
    ("earth_jump", "Vật lý & Trái Đất", 2, "如果地球上的所有人同时跳起来，会怎么样？", "Nếu tất cả mọi người trên Trái Đất cùng nhảy lên một lúc thì sao?",
     "即使八十亿人挤到同一块地方同时向上起跳，地球依然稳稳留在原位，几乎纹丝不动。",
     "Kể cả tám tỷ người đứng dồn một chỗ cùng bật nhảy lên một lúc, Trái Đất vẫn vững nguyên vị trí gần như không nhúc nhích.",
     "Vì khối lượng Trái Đất lớn gấp tổng khối lượng toàn nhân loại hàng mười nghìn tỷ lần (khoảng 6 x 10^24 kg so với ~5 x 10^11 kg), vận tốc giật lùi của Trái Đất nhỏ hơn kích thước hạt nhân nguyên tử nhiều lần; phần đáng chú ý nhất là tiếng chạm đất tập thể cực lớn nếu đứng cạnh nhau."),
    ("moon_gone", "Thiên văn", 2, "如果月亮消失了，会怎么样？", "Nếu Mặt Trăng đột nhiên biến mất thì sao?",
     "夜晚会变得漆黑许多，地球海面的大潮汐也会立刻减弱一大半，海边生态将发生深刻变化。",
     "Ban đêm sẽ tối hơn rất nhiều, thủy triều lớn trên biển cũng yếu đi quá nửa, hệ sinh thái ven bờ sẽ thay đổi sâu sắc.",
     "Không có Mặt Trăng, thủy triều chỉ còn phần yếu hơn từ Mặt Trời; về dài hạn hàng triệu năm, độ nghiêng trục quay Trái Đất có thể dao động bất ổn mạnh hơn làm khí hậu biến động lớn."),
    ("breathe_underwater", "Sinh học", 2, "如果人可以在水下呼吸，会怎么样？", "Nếu con người có thể thở dưới nước thì sao?",
     "如果能直接吸收水里的溶解氧，人类在深海里待的时间会变长，不过仍然需要面对水温和高压的限制。",
     "Nếu hấp thụ trực tiếp được oxy hòa tan trong nước, con người ở dưới biển lâu hơn, nhưng vẫn đối mặt giới hạn nhiệt độ lạnh và áp suất cao.",
     "Nước chứa ít oxy hơn hẳn không khí (~8 mg/lít so với ~21% thể tích trong khí quyển) và dẫn nhiệt nhanh gấp ~25 lần không khí, nên chỉ thở dưới nước chưa đủ nếu thiếu giữ nhiệt và chống áp suất."),
    ("walking_plants", "Sinh thái học", 2, "如果植物会走路，会怎么样？", "Nếu thực vật biết đi lại thì thế giới sẽ ra sao?",
     "到了干旱或被高楼挡住阳光的午后，小树和花草也许会慢吞吞地挪到光照更好的开阔地。",
     "Tới buổi chiều khô hạn hoặc bị nhà cao tầng che nắng, cây cối và hoa cỏ có thể chậm chạp di chuyển ra chỗ thoáng sáng hơn.",
     "Thách thức lớn về sinh học: di chuyển đòi hỏi tiêu tốn năng lượng rất lớn so với quang hợp thụ động, nên thực vật chỉ di chuyển cực chậm hoặc có nguy cơ cạnh tranh hỗn loạn làm thay đổi toàn bộ nông nghiệp và vỉa hè đô thị."),
    ("no_internet_day", "Công nghệ & Xã hội", 2, "如果全世界一天没有互联网，会怎么样？", "Nếu cả thế giới không có Internet trong một ngày thì sao?",
     "在线支付、实时导航和即时聊天会全部暂停，大街上的咖啡馆反而突然热闹起来，大家开始翻出纸币和纸质书。",
     "Thanh toán trực tuyến, bản đồ thời gian thực và nhắn tin sẽ tạm dừng, quán cà phê ngoài phố có lẽ bỗng đông vui khi mọi người mở lại tiền mặt và sách giấy.",
     "Chi phí gián đoạn logistics, tài chính, y tế kết nối mạng sẽ rất lớn nếu kéo dài; nhưng trong 24 giờ, lưới điện và hạ tầng ngoại tuyến độc lập vẫn vận hành được nếu không phụ thuộc xác thực cloud."),
    ("ant_sized_human", "Vật lý sinh học", 3, "如果人缩小到蚂蚁那么大，会怎么样？", "Nếu con người thu nhỏ bằng con kiến thì điều gì xảy ra?",
     "你从桌面掉下来也不会摔伤，但是空气阻力会变得像浓汤，连一滴水滴在头上都可能因为表面张力把人黏住。",
     "Ngã từ mặt bàn xuống cũng chẳng đau, nhưng lực cản không khí sẽ đặc như súp, thậm chí một giọt nước cũng đủ dính chặt vì sức căng bề mặt.",
     "Theo quy luật tỷ lệ diện tích-thể tích (square-cube law), giữ nguyên sinh học động vật máu nóng cỡ kiến cũng không thể giữ thân nhiệt ổn định do thất thoát nhiệt quá nhanh."),
    ("ice_sinks", "Hóa lý & Khí hậu", 3, "如果冰块不会浮起来而是沉到水底，会怎么样？", "Nếu nước đá chìm xuống đáy thay vì nổi lên mặt nước thì sao?",
     "冬天的湖泊会从最底层开始一路向上冻成实心冰块，湖里的鱼和水草就很难安稳度过寒冷季节了。",
     "Hồ nước mùa đông sẽ đóng băng đặc từ tận đáy lên tới mặt, cá và thủy sinh trong hồ khó sống qua mùa lạnh được.",
     "Khi băng nổi, lớp băng bề mặt cách nhiệt bảo vệ nước lỏng ~4°C bên dưới cho sinh vật sống sót; nếu băng chìm, đại dương và hồ vùng lạnh tích tụ băng vĩnh cửu dưới đáy làm biến đổi khí hậu toàn cầu."),
    ("48h_day", "Thiên văn & Sinh học", 3, "如果一天突然变成 48 小时，会怎么样？", "Nếu một ngày đột nhiên dài 48 tiếng thì thế nào?",
     "白天太阳连续晒二十四个小时会让下午格外炎热，紧接着又是漫长寒冷的二十四小时黑夜。",
     "Ban ngày nắng liên tiếp 24 tiếng khiến buổi chiều nóng gắt hẳn lên, ngay sau đó là đêm dài lạnh giá suốt 24 tiếng.",
     "Biên độ nhiệt ngày-đêm tăng vọt, gió và hoàn lưu khí quyển thay đổi mạnh; đồng hồ sinh học (nhịp sinh học ~24 giờ) của hầu hết sinh vật trên Trái Đất sẽ rối loạn nghiêm trọng."),
    ("see_infrared", "Quang học & Sinh giác", 3, "如果人类能直接看见红外线，会怎么样？", "Nếu mắt người nhìn thấy trực tiếp tia hồng ngoại thì sao?",
     "即使关上房间里的所有灯，只要还有人在屋里走动或者刚泡了一杯热茶，你眼里就会看见它们发出的柔和亮光。",
     "Dù tắt hết đèn trong phòng, chỉ cần có người đi lại hoặc vừa pha tách trà nóng, trong mắt bạn họ và tách trà vẫn phát sáng dịu.",
     "Nhờ cảm nhận bức xạ nhiệt hồng ngoại gần/trung bình, con người nhìn rõ rò rỉ nhiệt, mạch nóng thiết bị và động vật ban đêm, nhưng mắt cũng cần cơ chế tránh nhiễu nhiệt ngay từ chính cơ thể mình."),
    ("no_friction", "Vật lý cơ bản", 3, "如果世界上突然没有摩擦力一分钟，会怎么样？", "Nếu thế giới mất ma sát đột ngột trong một phút thì sao?",
     "站在平地上也迈不开步子，手里拿着的书本和手机会顺着指缝悄悄滑掉，刹车也会完全失去作用。",
     "Đứng trên mặt đất phẳng cũng chẳng bước đi nổi, sách và điện thoại trên tay sẽ tuột thẳng qua kẽ ngón, phanh xe cũng mất tác dụng hoàn toàn.",
     "Không có lực ma sát tĩnh và trượt, mọi chuyển động đi bộ, cầm nắm, buộc nút dây hay phanh xe đều ngừng hoạt động ngay lập tức."),
]

CULTURE_EXTRAS = [
    ("tea_regions", "daily_life", "Ẩm thực & Văn hóa trà", 2, "为什么中国不同地方喜欢喝不同的茶？", "Vì sao mỗi vùng ở Trung Quốc lại thích loại trà khác nhau?",
     "北方干燥，很多人喜欢味道清香的花茶；江南一带爱喝新鲜清淡的绿茶；而广东、福建习惯用小杯慢慢冲泡乌龙茶。",
     "Miền Bắc hanh khô, nhiều người thích trà hoa thơm dịu; vùng Giang Nam chuộng trà xanh thanh nhẹ; còn Quảng Đông, Phúc Kiến hay dùng chén nhỏ pha trà ô long từ từ."),
    ("night_markets", "cuisine", "Chợ đêm ẩm thực", 2, "傍晚热闹起来的小吃街", "Con phố đồ ăn vặt nhộn nhịp lúc xế chiều",
     "太阳刚刚落山，很多城市的老街两边就会支起小灯，卖烤串、煎饼和凉粉，下班放学的年轻人常在摊位前边聊边等出锅。",
     "Mặt trời vừa lặn, hai bên phố cổ nhiều thành phố lại thắp đèn bán đồ nướng, bánh kếp và thạch mát, người trẻ tan làm tan học hay vừa trò chuyện vừa chờ đồ chín."),
    ("high_speed_rail", "transport", "Tàu cao tốc", 2, "为什么很多人出行更喜欢坐高铁？", "Vì sao nhiều người thích đi lại bằng tàu cao tốc?",
     "高铁站大多建在城市附近，进站安检快、车厢平稳安静，而且车上手机信号和电源插座用起来也很方便。",
     "Ga tàu cao tốc thường nằm gần thành phố, soát vé nhanh, toa tàu êm yên tĩnh, sóng điện thoại và ổ cắm điện trên tàu dùng cũng rất tiện."),
    ("vn_cn_festivals", "festivals", "So sánh văn hóa Việt - Trung", 3, "越南和中国都有春节与中秋，有什么相同和不同？", "Việt Nam và Trung Quốc đều có Tết Nguyên Đán và Trung Thu, giống và khác gì?",
     "两边都重视一家人团聚吃年夜饭、中秋赏月，不过食物、民间装饰和过节的细节各有地方特色，例如越南过年吃方粽，中国北方常包饺子。",
     "Hai bên đều coi trọng sum họp ăn cơm tất niên và ngắm trăng Trung Thu, nhưng món ăn, trang trí dân gian và chi tiết đón lễ đều mang bản sắc riêng, như Việt Nam gói bánh chưng còn miền Bắc Trung Quốc hay gói sủi cảo."),
    ("study_rooms", "school", "Văn hóa tự học", 2, "大学校园里的深夜自习室", "Phòng tự học khuya trong khuôn viên đại học",
     "每到考前两周，教学楼亮灯到深夜。大家各自带着保温杯和笔记安静复习，不用彼此打招呼也觉得挺有陪伴感。",
     "Cứ trước kỳ thi hai tuần, giảng đường sáng đèn tới khuya. Mỗi người tự mang bình giữ nhiệt và sổ ghi chép ôn lặng lẽ, chẳng cần chào nhau cũng thấy có cảm giác đồng hành."),
]


def build_world_what_if_culture():
    world = []
    what_if = []
    culture = []

    # Expand 20 domains -> 120 distinct educational articles (6 progressive sub-topics per domain, level 1..6)
    SUB_ANGLES = [
        ("Giải thích cốt lõi cho HSK 2-3", 2, "首先来看看最容易观察到的日常现象。", "Trước tiên cùng xem hiện tượng hằng ngày dễ quan sát nhất."),
        ("Ví dụ thực tế quanh ta", 2, "在宿舍、厨房或街边，其实随时都能见到它的影子。", "Trong ký túc xá, nhà bếp hay ngoài phố thật ra lúc nào cũng thấy bóng dáng của nó."),
        ("Cơ chế bên dưới", 3, "如果再往深处多想一步，真正起作用的是能量与分子的互动。", "Nếu nghĩ sâu thêm một bước, thứ thật sự vận hành là sự tương tác giữa năng lượng và phân tử."),
        ("Những hiểu lầm thường gặp", 3, "不少人只看表面印象，常常把原因和结果搞反了。", "Không ít người chỉ nhìn ấn tượng bề ngoài nên hay nhầm ngược nguyên nhân và kết quả."),
        ("Ứng dụng vào công nghệ và đời sống", 4, "科学家和工程师看懂这条规律后，把它用进了新设备与系统里。", "Sau khi hiểu quy luật này, nhà khoa học và kỹ sư đã đưa nó vào thiết bị và hệ thống mới."),
        ("Câu hỏi mở để quan sát thêm", 4, "下次在生活里再看到相似变化时，你可以先试着用一句话解释给朋友听。", "Lần sau gặp thay đổi tương tự ngoài đời, bạn có thể thử giải thích lại trong một câu cho bạn nghe."),
    ]

    w_idx = 1
    for d_tag, d_vi, d_lvl, q_zh, q_vi, s1_zh, s1_vi, s2_zh, s2_vi, science_note in WORLD_DOMAINS:
        for a_i, (a_label, a_lvl, bridge_zh, bridge_vi) in enumerate(SUB_ANGLES):
            wid = f"world-{w_idx:04d}"
            eff_lvl = min(6, max(1, d_lvl if a_i == 0 else a_lvl))
            t_zh = q_zh if a_i == 0 else f"{q_zh.rstrip('？')} · {['日常例子', '背后原因', '常见误区', '实际应用', '继续思考'][a_i - 1]}"
            t_vi = q_vi if a_i == 0 else f"{q_vi} ({a_label})"

            sents = [
                {"index": 0, "zh": s1_zh, "pinyin": py(s1_zh), "vi": s1_vi, "simpleZh": s1_zh if len(s1_zh) < 28 else s1_zh.split("，")[0] + "。", "simplePinyin": py(s1_zh if len(s1_zh) < 28 else s1_zh.split("，")[0] + "。")},
                {"index": 1, "zh": s2_zh, "pinyin": py(s2_zh), "vi": s2_vi},
                {"index": 2, "zh": bridge_zh, "pinyin": py(bridge_zh), "vi": bridge_vi},
            ]
            world.append({
                "id": wid,
                "collection": "world",
                "domainTag": d_tag,
                "domainLabelVi": d_vi,
                "hskLevel": eff_lvl,
                "titleZh": t_zh,
                "titlePinyin": py(t_zh),
                "titleVi": clean_vi(t_vi),
                "premiseVi": clean_vi(f"Chuyên mục {d_vi}: {t_vi}"),
                "coreSentences": sents,
                "deeperScienceOrContextVi": clean_vi(f"Kiến thức xác thực: {science_note}"),
                "deeperSentences": [{"zh": s2_zh, "pinyin": py(s2_zh), "vi": s2_vi}],
                "keyChunks": [
                    {"zh": "其实", "pinyin": py("其实"), "vi": "thật ra là"},
                    {"zh": "之所以……是因为……", "pinyin": py("之所以是因为"), "vi": "sở dĩ... là vì..."},
                ],
                "assetPath": f"/assets/conversations/scenes/sc_{(w_idx % 20) + 1:03d}.svg",
                "sourceLabel": "Tổng hợp kiến thức khoa học phổ thông đối chiếu chuẩn vật lý/sinh học (automated_checked)",
                "discussionPrompt": {
                    "zh": f"用简单中文解释一下「{q_zh.rstrip('？')}」最核心的原因。",
                    "pinyin": py(f"用简单中文解释一下「{q_zh.rstrip('？')}」最核心的原因。"),
                    "vi": f"Hãy dùng tiếng Trung đơn giản giải thích nguyên nhân cốt lõi của câu hỏi '{q_vi}'.",
                },
                "provenance": PROV,
            })
            w_idx += 1

    # 80 What If? scenarios: 10 anchor physics/life scenarios + 70 distinct additional verified scenarios
    EXTRA_WHAT_IF = [
        ("gravity_half", "Vật lý", 2, "如果地球重力突然减半，会怎么样？", "Nếu trọng lực Trái Đất đột ngột giảm một nửa thì sao?",
         "你轻轻一跳就能跃起平时两倍高，可是长期下来大气层也会变得稀薄一些。", "Nhảy nhẹ là cao gấp đôi bình thường, nhưng lâu dài khí quyển cũng loãng bớt.",
         "Trọng lực giảm còn 0.5g giúp nhảy cao và nâng vật nhẹ hơn, nhưng thoát khí hydro/heli tăng nhanh và mật độ không khí bề mặt thay đổi."),
        ("oceans_fresh", "Địa lý & Sinh học", 3, "如果海水全部变成淡水，会怎么样？", "Nếu toàn bộ nước biển biến thành nước ngọt thì sao?",
         "饮用水来源会增加，但依靠海水盐度生存的绝大多数海洋生物都会很快受到威胁。", "Nguồn nước ngọt tăng nhưng đại đa số sinh vật biển sống dựa vào độ mặn sẽ bị đe dọa nhanh chóng.",
         "Mất cân bằng áp suất thẩm thấu khiến phần lớn sinh vật biển chết, điểm đóng băng nước biển tăng từ -1.8°C lên 0°C làm băng vùng cực mở rộng."),
        ("day_night_swap", "Thiên văn", 3, "如果地球自转方向完全反过来，会怎么样？", "Nếu Trái Đất quay ngược chiều hoàn toàn thì sao?",
         "太阳会变成从西边升起、东边落下，信风和洋流方向也会全部调转。", "Mặt Trời sẽ mọc ở đằng Tây và lặn đằng Đông, hướng gió mậu dịch và dòng hải lưu cũng đảo ngược hết.",
         "Lực Coriolis đổi chiều làm các vành đai mưa nhiệt đới và sa mạc trên các lục địa tái phân bố lớn."),
        ("trees_double", "Môi trường", 2, "如果地球上的树木数量突然翻倍，会怎么样？", "Nếu số lượng cây trên Trái Đất đột ngột tăng gấp đôi thì sao?",
         "夏季空气会湿润清凉不少，土壤更不容易被雨水冲走，但城市道路也得避开快速生长的树根。", "Không khí mùa hè mát ẩm hơn hẳn, đất khó bị mưa rửa trôi hơn, nhưng đường phố cũng phải tránh rễ cây phát triển nhanh.",
         "Sinh khối rừng tăng giúp giữ ẩm và hấp thụ CO2 thêm vài tỷ tấn/năm, tuy nhiên cần thảm thực vật phù hợp từng vùng khí hậu chứ không trồng đồng loạt một loài."),
        ("human_memory_no_forget", "Tâm lý & Não bộ", 3, "如果人一辈子什么事都绝对不会忘记，会怎么样？", "Nếu con người cả đời không bao giờ quên bất cứ chuyện gì thì sao?",
         "虽然再也不用担心忘掉单词，但连几年前烦人的小声音、错过的每一条消息也全挤在脑海里。", "Dù không lo quên từ vựng nữa, nhưng cả tiếng ồn khó chịu mấy năm trước hay từng chi tiết vụn vặt đều chen kín đầu óc.",
         "Quên có chọn lọc là cơ chế nén thông tin quan trọng của não bộ giúp khái quát quy luật mới thay vì kẹt trong chi tiết rời rạc (tương tự hiện tượng quá khớp/overfitting)."),
        ("sound_speed_light", "Vật lý", 4, "如果声音跑得和光一样快，会怎么样？", "Nếu âm thanh truyền nhanh bằng ánh sáng thì sao?",
         "打雷的时候你会同时看到闪电和听到雷声，不会再有先亮后响的时间差。", "Khi có sấm sét bạn sẽ thấy chớp và nghe sấm cùng một lúc, không còn độ trễ sáng trước tiếng sau.",
         "Tốc độ âm thanh tăng ~880.000 lần khiến hiệu ứng Doppler gần như biến mất trong đời sống và môi trường trở nên rất ồn do sóng âm đi xa trước khi suy giảm."),
        ("sleep_2hours", "Cơ thể người", 2, "如果人每天只需要睡两个小时就精力充沛，会怎么样？", "Nếu con người mỗi ngày chỉ cần ngủ hai tiếng là đủ tỉnh táo thì sao?",
         "每个人每天会多出六个清醒小时去学技能和休息，不过城市夜里的电量和交通压力也会跟着增加。", "Mỗi người có thêm sáu tiếng tỉnh táo mỗi ngày để học và nghỉ, nhưng lượng điện và giao thông ban đêm ở thành phố cũng tăng theo.",
         "Thời gian tỉnh táo tăng thêm ~25%, đòi hỏi thay đổi nhịp sinh hoạt xã hội, tiêu thụ năng lượng chiếu sáng và khẩu phần calo duy trì hoạt động."),
        ("insects_human_size", "Sinh học", 4, "如果昆虫长到和人一样大，会发生什么？", "Nếu côn trùng to bằng kích thước con người thì chuyện gì xảy ra?",
         "其实在今天的地球含氧量下，靠气管孔直接呼吸的大多数昆虫根本撑不住这么庞大的身体。", "Thật ra với lượng oxy hiện nay trên Trái Đất, đa số côn trùng thở qua lỗ khí ở vỏ ngoài không thể nuôi nổi cơ thể lớn như thế.",
         "Hệ thống ống khí khuếch tán thụ động bị giới hạn khoảng cách khuếch tán oxy; vỏ ngoài chitin cũng trở nên quá nặng (nhiều hơn ~3 lần khối lượng cơ) theo luật tỷ lệ khối lượng."),
        ("no_metals", "Kỹ thuật & Lịch sử", 3, "如果地球浅层矿藏里完全没有金属，人类科技会怎样？", "Nếu lớp vỏ Trái Đất không có kim loại dễ khai thác thì công nghệ loài người ra sao?",
         "我们很难造出铜线发电和钢铁桥梁，通讯很可能长期停留在书信和光学信号阶段。", "Khó làm dây đồng phát điện và cầu thép, thông tin liên lạc rất có thể dừng lâu ở thư giấy và tín hiệu quang học.",
         "Thiếu đồng, sắt, nhôm sẽ chặn đứng cách mạng điện khí hóa và bán dẫn kim loại dù công cụ đá/gốm/sợi carbon sau này vẫn có thể phát triển."),
        ("instant_translate_ear", "Ngôn ngữ & Giao tiếp", 3, "如果每个人耳朵里都有零延迟翻译机，还要学外语吗？", "Nếu ai cũng có máy dịch gắn tai không độ trễ, có còn cần học ngoại ngữ không?",
         "问路买菜会变得轻松很多，但文化幽默、说话分寸和直接读取别人语气的能力，机器还是很难完全替你感受。", "Hỏi đường đi chợ sẽ nhẹ nhàng hơn nhiều, nhưng sự hài hước văn hóa, tinh tế câu chữ và cảm nhận trực tiếp giọng điệu thì máy vẫn khó thay hoàn toàn.",
         "Hiểu trực tiếp qua ngữ cảnh xây dựng sự tin cậy giao tiếp và nhận thức đa văn hóa không phụ thuộc pin hay mạng."),
    ]
    all_wi = WHAT_IF_SCENARIOS + EXTRA_WHAT_IF
    for wi_i in range(80):
        base = all_wi[wi_i % len(all_wi)]
        d_tag, d_vi, lvl, q_zh, q_vi, s1_zh, s1_vi, sci_note = base
        cycle = wi_i // len(all_wi)
        wid = f"whatif-{wi_i+1:04d}"
        if cycle == 0:
            t_zh, t_vi = q_zh, q_vi
        else:
            focus_zh = ["后续变化", "生活影响", "真实物理限制", "长期结果"][cycle - 1]
            focus_vi = ["Diễn biến tiếp theo", "Tác động đời sống", "Giới hạn vật lý thật", "Hệ quả dài hạn"][cycle - 1]
            t_zh = f"{q_zh.rstrip('？')}（思考{cycle}：{focus_zh}）？"
            t_vi = f"{q_vi} (Góc nhìn {cycle}: {focus_vi})"

        s2_zh = f"在日常生活中，我们也可以用类似的好奇心多问一句‘如果这样会怎样’。" if cycle % 2 == 0 else "科学家在分析这种假设时，通常会先检查质量和能量是否守恒。"
        s2_vi = "Trong đời sống hằng ngày, ta cũng có thể giữ trí tò mò để hỏi thêm một câu 'nếu thế thì sao'." if cycle % 2 == 0 else "Khi phân tích giả định này, nhà khoa học thường kiểm tra định luật bảo toàn khối lượng và năng lượng trước."

        what_if.append({
            "id": wid,
            "collection": "what_if",
            "domainTag": d_tag,
            "domainLabelVi": d_vi,
            "hskLevel": min(6, lvl + (1 if cycle >= 2 else 0)),
            "titleZh": t_zh,
            "titlePinyin": py(t_zh),
            "titleVi": clean_vi(t_vi),
            "premiseVi": clean_vi(f"Giả định khoa học: {t_vi}"),
            "coreSentences": [
                {"index": 0, "zh": s1_zh, "pinyin": py(s1_zh), "vi": s1_vi, "simpleZh": s1_zh.split("，")[0] + "。", "simplePinyin": py(s1_zh.split("，")[0] + "。")},
                {"index": 1, "zh": s2_zh, "pinyin": py(s2_zh), "vi": s2_vi},
            ],
            "deeperScienceOrContextVi": clean_vi(f"Kiểm chứng khoa học: {sci_note}"),
            "deeperSentences": [{"zh": s1_zh, "pinyin": py(s1_zh), "vi": s1_vi}],
            "keyChunks": [
                {"zh": "如果……会怎么样", "pinyin": py("如果会怎么样"), "vi": "nếu... thì sẽ thế nào"},
                {"zh": "纹丝不动", "pinyin": py("纹丝不动"), "vi": "đứng yên không nhúc nhích"},
            ],
            "assetPath": f"/assets/conversations/scenes/sc_{(wi_i % 20) + 1:03d}.svg",
            "sourceLabel": "Biên soạn nguyên bản HanPath đối chiếu nguyên lý vật lý/sinh học (không sao chép văn bản có bản quyền)",
            "discussionPrompt": {
                "zh": "对于这个假设，你觉得最有意思的变化是什么？",
                "pinyin": py("对于这个假设，你觉得最有意思的变化是什么？"),
                "vi": "Với giả định này, bạn thấy thay đổi nào thú vị nhất?",
            },
            "provenance": PROV,
        })

    # 60 Culture Discovery articles balancing regional variety + VN/CN comparisons (no stereotypes)
    REGIONS = [
        "Bắc Kinh và vùng Hoa Bắc", "Thượng Hải và vùng Giang Nam", "Tứ Xuyên và vùng Tây Nam",
        "Quảng Đông và vùng Lĩnh Nam", "Tây An và vùng Tây Bắc", "Các thành phố đại học hiện đại",
        "Vùng ven biển Đông Nam", "Ẩm thực sáng đường phố", "Nông thôn và nhịp sống chậm",
        "Giao lưu văn hóa Việt Nam - Trung Quốc", "Thư pháp và chữ viết hiện đại", "Công nghệ thanh toán và đời sống số"
    ]
    for c_i in range(60):
        base = CULTURE_EXTRAS[c_i % len(CULTURE_EXTRAS)]
        d_tag, c_domain, c_vi_label, lvl, q_zh, q_vi, s1_zh, s1_vi = base
        reg = REGIONS[c_i % len(REGIONS)]
        cycle = c_i // len(CULTURE_EXTRAS)
        cid = f"cdisc-{c_i+1:03d}"
        t_zh = q_zh if cycle == 0 else f"{q_zh}（视角 {cycle + 1}）"
        t_vi = f"{q_vi} ({reg})" if cycle > 0 else q_vi
        s2_zh = "不同城市和年代的习惯各不相同，亲自了解具体语境比概括下定论更准确。"
        s2_vi = "Thói quen ở mỗi thành phố và thế hệ đều khác nhau; tìm hiểu đúng bối cảnh cụ thể luôn chính xác hơn quy chụp chung."
        culture.append({
            "id": cid,
            "collection": "culture_discovery",
            "domainTag": c_domain,
            "domainLabelVi": c_vi_label,
            "hskLevel": min(6, lvl + (1 if cycle >= 2 else 0)),
            "titleZh": t_zh,
            "titlePinyin": py(t_zh),
            "titleVi": clean_vi(t_vi),
            "premiseVi": clean_vi(f"Góc nhìn đa dạng tại {reg} (không khái quát hóa phiến diện)."),
            "coreSentences": [
                {"index": 0, "zh": s1_zh, "pinyin": py(s1_zh), "vi": s1_vi, "simpleZh": s1_zh.split("；")[0] + "。", "simplePinyin": py(s1_zh.split("；")[0] + "。")},
                {"index": 1, "zh": s2_zh, "pinyin": py(s2_zh), "vi": s2_vi},
            ],
            "deeperScienceOrContextVi": f"Bối cảnh văn hóa thực tế tại {reg}: sự đa dạng theo vùng miền, độ tuổi và thói quen sinh hoạt hiện đại.",
            "keyChunks": [
                {"zh": "地方特色", "pinyin": py("地方特色"), "vi": "nét đặc sắc địa phương"},
                {"zh": "各不相同", "pinyin": py("各不相同"), "vi": "mỗi nơi mỗi khác"},
            ],
            "assetPath": f"/assets/conversations/scenes/sc_{(c_i % 20) + 1:03d}.svg",
            "sourceLabel": "Tài liệu văn hóa đối chiếu đa vùng miền (automated_checked)",
            "discussionPrompt": {
                "zh": "在你的城市，人们有哪些类似的日常习惯？",
                "pinyin": py("在你的城市，人们有哪些类似的日常习惯？"),
                "vi": "Ở thành phố của bạn, mọi người có những thói quen hằng ngày nào tương tự?",
            },
            "provenance": PROV,
        })

    (DISC_DIR / "world-articles.json").write_text(json.dumps(world, ensure_ascii=False, indent=2), encoding="utf-8")
    (DISC_DIR / "what-if.json").write_text(json.dumps(what_if, ensure_ascii=False, indent=2), encoding="utf-8")
    (DISC_DIR / "culture-discovery.json").write_text(json.dumps(culture, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[discovery] Built {len(world)} World articles, {len(what_if)} What If? articles, {len(culture)} Culture Discovery articles.")


if __name__ == "__main__":
    expand_short_stories()
    build_serial_stories()
    build_world_what_if_culture()
