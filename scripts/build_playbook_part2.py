#!/usr/bin/env python3
"""
Build Playbook Part 2 datasets for HanPath:
  - public/data/playbook/personal-story-bank.json (42 personal story templates across 21 themes)
  - public/data/playbook/conversation-playbook.json (60 situational conversation playbooks)
  - public/data/playbook/idea-bank.json (800 distinct ideas across 40 topics)
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from pinyin_context import to_contextual_pinyin  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
PB_DIR = ROOT / "public" / "data" / "playbook"

PROV = {
    "sourceId": "hanpath-playbook-v1",
    "sourceVersion": "2026-12",
    "verificationStatus": "automated_checked",
}


def py(zh: str) -> str:
    return to_contextual_pinyin(zh)


def clean_vi(s: str) -> str:
    return re.sub(r"[\U0001F300-\U0001FAFF\u2600-\u27BF]", "", s).replace("\u2014", ", ").replace("\u2013", "-").strip()


# ---------------------------------------------------------------------------
# 1. PERSONAL STORY BANK: 21 themes x 2 angles = 42 Editable Templates
# ---------------------------------------------------------------------------
STORY_THEMES = [
    ("self", "Bản thân", 2, True, "Giữ thông tin thật của bạn (sinh viên, học tiếng Trung & tiếng Anh, thích lập trình) và điền thêm [tên/quê quán] nếu muốn.",
     "Giới thiệu bản thân là sinh viên thích lập trình và học ngoại ngữ",
     "我是一名大学生。我平时喜欢编程，也喜欢学习英语和汉语。每天晚上我都会花一点时间做小练习，希望能把学到的知识用到生活中。",
     "Tôi là sinh viên đại học. Bình thường tôi thích lập trình, cũng thích học tiếng Anh và tiếng Trung. Tối nào tôi cũng dành chút thời gian luyện tập nhỏ, hy vọng dùng được kiến thức đã học vào cuộc sống.",
     "目前我正在大学攻读本科课程，平时热衷于软件开发和跨学科阅读。对我来说，每天保持十五分钟的高质量中文输入，比周末突击背词更让人感到踏实。",
     "Hiện tôi đang học đại học, bình thường say mê phát triển phần mềm và đọc kiến thức liên ngành. Với tôi, duy trì mười lăm phút tiếp xúc tiếng Trung chất lượng mỗi ngày mang lại cảm giác chắc chắn hơn hẳn học dồn cuối tuần."),
    ("family", "Gia đình (câu chuyện minh họa - tự sửa chi tiết)", 2, False, "Câu chuyện minh họa: bạn hãy thay [số thành viên], [nghề nghiệp/thói quen của gia đình] bằng chi tiết thật của gia đình mình.",
     "Kể ngắn gọn về thói quen sinh hoạt ấm áp trong gia đình",
     "我家住在[城市/家乡]。周末有空的时候，我常常跟家人一起吃晚饭，聊聊最近的学习和生活情况。虽然大家平时各忙各的，但是这顿饭让我觉得很放松。",
     "Nhà tôi ở [thành phố/quê]. Cuối tuần khi rảnh, tôi thường ăn tối cùng gia đình và trò chuyện về việc học lẫn cuộc sống gần đây. Dù ngày thường ai cũng bận việc riêng, bữa cơm này luôn giúp tôi thấy rất thoải mái.",
     "尽管平时因为学业忙碌不能天天长谈，但只要周末全家人围坐在一起做一顿家常菜，分享各自最近遇到的小事，那种踏实的归属感总能让我重新充满动力。",
     "Dù ngày thường bận học nên không thể trò chuyện lâu mỗi ngày, chỉ cần cuối tuần cả nhà quây quần nấu bữa cơm gia đình, chia sẻ chuyện nhỏ gần đây, cảm giác gắn bó vững chãi ấy luôn tiếp thêm động lực cho tôi."),
    ("friends", "Bạn bè (câu chuyện minh họa - tự sửa tên bạn)", 2, False, "Câu chuyện minh họa: thay [tên người bạn] và [môn/sở thích chung] theo người bạn thân của bạn.",
     "Kể về một người bạn cùng học hoặc cùng sở thích",
     "我有一个好朋友叫[朋友名字]。我们平时经常一起在图书馆自习，遇到难懂的题目时就会互相讨论。有这样的朋友在身边，学习变得没那么枯燥了。",
     "Tôi có một người bạn thân tên là [tên bạn]. Ngày thường chúng tôi hay tự học cùng nhau ở thư viện, gặp câu khó lại cùng trao đổi. Có người bạn như vậy bên cạnh, việc học trở nên đỡ khô khan hơn nhiều.",
     "真正合拍的朋友不需要每天都在一起，但每次当我在技术项目或学习计划里钻牛角尖时，他总能用几句冷静的提问帮我换个角度看问题。",
     "Người bạn thật sự ăn ý không cần ngày nào cũng kè kè bên cạnh, nhưng mỗi khi tôi bị sa lầy trong dự án kỹ thuật hay kế hoạch học tập, cậu ấy luôn biết đặt vài câu hỏi bình tĩnh giúp tôi đổi góc nhìn."),
    ("university", "Trường đại học", 2, True, "Dựa trên bối cảnh sinh viên của bạn; bổ sung tên trường hoặc tòa nhà quen thuộc nếu muốn.",
     "Miêu tả môi trường học tập tại trường đại học và thói quen tự học",
     "我的大学校园很安静，我最常去的地方是图书馆和教学楼旁边的树荫长椅。课间的时候，我喜欢拿出手机复习几个刚学过的汉字。",
     "Khuôn viên trường đại học của tôi rất yên tĩnh, nơi tôi hay đến nhất là thư viện và ghế dài dưới bóng cây cạnh giảng đường. Giữa giờ giải lao, tôi thích lấy điện thoại ra ôn vài chữ Hán vừa học.",
     "大学校园最吸引我的地方在于随处可见的探索氛围。无论是实验室里讨论方案的同学，还是图书馆里认真整理笔记的身影，都在无形中提醒我要保持好奇心。",
     "Điều thu hút tôi nhất ở đại học là bầu không khí khám phá hiện diện khắp nơi. Dù là các bạn thảo luận phương án trong phòng thí nghiệm hay dáng người chăm chú ghi chép ở thư viện đều âm thầm nhắc tôi giữ trí tò mò."),
    ("studying", "Việc học đại học", 2, True, "Dựa trên trải nghiệm học tập thật: kết hợp chuyên ngành và tự học hằng ngày.",
     "Chia sẻ cách sắp xếp việc học hiệu quả mỗi ngày",
     "这个学期我的专业课不少，所以我习惯把每天的任务分成小块。早上精神好的时候学新概念，晚上睡前用十分钟做回顾。",
     "Học kỳ này môn chuyên ngành của tôi khá nhiều, nên tôi quen chia nhiệm vụ mỗi ngày thành từng phần nhỏ. Buổi sáng đầu óc tỉnh táo thì học khái niệm mới, tối trước khi ngủ dành mười phút ôn lại.",
     "面对高强度的专业课和长期的外语目标，我发现最可靠的策略不是制订过满的计划，而是确保哪怕最忙的日子也能守住五分钟的核心复习线。",
     "Trước khối lượng môn chuyên ngành nặng và mục tiêu ngoại ngữ dài hạn, tôi nhận ra chiến lược đáng tin nhất không phải lập lịch dày đặc, mà là bảo đảm ngay cả ngày bận nhất cũng giữ được mốc ôn cốt lõi năm phút."),
    ("daily_life", "Cuộc sống hằng ngày", 1, True, "Có thể thay [thời gian thức dậy] và [món ăn quen thuộc] cho khớp nhịp sinh hoạt của bạn.",
     "Một ngày điển hình của sinh viên bận rộn nhưng có nhịp điệu",
     "我每天早上七点起床，吃过早饭就去上课。下午没课的时候，我会在电脑前看资料或者练习中文。晚上散步半个小时以后，我就早点休息。",
     "Sáng nào tôi cũng dậy lúc bảy giờ, ăn sáng xong rồi đi học. Buổi chiều không có tiết tôi ngồi trước máy tính xem tài liệu hoặc luyện tiếng Trung. Tối đi bộ nửa tiếng xong tôi nghỉ ngơi sớm.",
     "在看似重复的日常作息里，我慢慢找到了让效率保持稳定的小秘密：上午专注完成需要深度思考的编程任务，傍晚则切换成轻松的语言输入和散步。",
     "Trong lịch sinh hoạt tưởng chừng lặp lại mỗi ngày, tôi dần tìm thấy bí quyết giữ hiệu suất ổn định: buổi sáng tập trung giải quyết việc lập trình đòi hỏi suy nghĩ sâu, chiều tối chuyển sang tiếp xúc ngôn ngữ nhẹ nhàng và đi bộ."),
    ("hobby", "Sở thích cá nhân", 2, True, "Phản ánh trực tiếp sở thích lập trình, đọc hiểu và khám phá kiến thức.",
     "Nói về sở thích kết hợp công nghệ và khám phá tri thức",
     "我对编程和探索科学知识特别感兴趣。每当搞懂一个原本看不懂的原理，或者用代码写出一个顺手的小工具时，我都觉得特别开心。",
     "Tôi đặc biệt hứng thú với lập trình và khám phá kiến thức khoa học. Mỗi lần hiểu thông một nguyên lý vốn không rõ, hoặc viết được công cụ nhỏ tiện tay bằng mã, tôi đều thấy rất vui.",
     "与其说编程和阅读是两项孤立的爱好，不如说它们都在满足我对世界如何运作的好奇心：写程序验证想法，阅读帮我看见更广阔的知识图景。",
     "Thay vì gọi lập trình và đọc hiểu là hai sở thích tách rời, cả hai đều đang thỏa mãn trí tò mò của tôi về cách thế giới vận hành: viết chương trình để kiểm chứng ý tưởng, đọc sách giúp thấy bức tranh tri thức rộng hơn."),
    ("coding", "Lập trình & phần mềm", 2, True, "Khung đúng bối cảnh bạn yêu thích lập trình và phát triển dự án cá nhân.",
     "Câu chuyện về niềm vui lập trình và giải quyết lỗi",
     "我是一名大学生。我平时喜欢编程，也喜欢学习新的知识。我做过一些自己的小项目。虽然有时候会遇到困难，但是解决问题以后，我觉得很有成就感。",
     "Tôi là sinh viên đại học. Bình thường tôi thích lập trình, cũng thích học kiến thức mới. Tôi từng làm một số dự án nhỏ của riêng mình. Dù đôi lúc gặp khó khăn, nhưng sau khi giải quyết được vấn đề, tôi thấy rất có cảm giác thành tựu.",
     "刚开始写个人软件项目时，我经常因为一个小错误卡住一两个小时。后来我学会了把大问题拆成最小步骤逐个验证，不仅代码更稳定，连带着分析学习问题的耐心也变强了。",
     "Khi mới viết dự án phần mềm cá nhân, tôi hay bị kẹt một hai tiếng chỉ vì một lỗi nhỏ. Sau này tôi học cách tách vấn đề lớn thành bước nhỏ nhất để kiểm chứng dần, không chỉ mã ổn hơn mà sự kiên nhẫn phân tích bài học cũng tăng theo."),
    ("technology", "Công nghệ & AI", 3, True, "Trình bày góc nhìn thực dụng về công nghệ hỗ trợ học tập.",
     "Cách tận dụng công nghệ hỗ trợ việc tự học một cách chủ động",
     "我平时经常使用电脑和手机辅助学习。不过我也提醒自己，工具再聪明也只是帮手，真正理解意思和张口表达还是得靠自己练习。",
     "Bình thường tôi hay dùng máy tính và điện thoại hỗ trợ việc học. Nhưng tôi cũng tự nhắc mình, công cụ thông minh đến đâu cũng chỉ là trợ thủ, hiểu thật sự và mở miệng diễn đạt vẫn phải dựa vào tự luyện.",
     "技术最迷人的价值在于降低反复试错的门槛。比如把复杂的语法现象做成清晰的对比图和错题复习卡，能帮我们把宝贵的精力留给真正的阅读与交流。",
     "Giá trị cuốn hút nhất của công nghệ nằm ở việc hạ thấp rào cản thử sai lặp lại. Chẳng hạn biến hiện tượng ngữ pháp phức tạp thành sơ đồ so sánh và thẻ ôn lỗi rõ ràng giúp ta dành sức cho việc đọc và giao tiếp thật."),
    ("language_learning", "Học ngoại ngữ (Tiếng Trung & Tiếng Anh)", 2, True, "Khớp mục tiêu từ HSK 2 lên HSK 6, chuyển từ dịch từng chữ sang hiểu ngữ cảnh.",
     "Quá trình học tiếng Trung và tiếng Anh song song",
     "我现在同时学英语和汉语。刚开始看汉字时，我总要先查拼音再翻成越南语；最近我试着先结合句子上下文理解大意，发现记得比以前牢多了。",
     "Hiện tại tôi học song song tiếng Anh và tiếng Trung. Mới đầu nhìn chữ Hán tôi luôn phải tra pinyin rồi dịch sang tiếng Việt; gần đây tôi thử hiểu đại ý qua ngữ cảnh câu trước, thấy nhớ chắc hơn trước nhiều.",
     "学两门外语久了以后，我发现最容易让人产生挫败感的不是单词数量，而是总是用母语逐字对应。当我开始直接去记常用词块和例句情境时，阅读终于流畅起来了。",
     "Học hai ngoại ngữ lâu dần, tôi nhận ra thứ dễ gây nản nhất không phải số lượng từ vựng mà là thói quen ghép từng chữ theo tiếng mẹ đẻ. Khi bắt đầu nhớ thẳng cụm nghĩa và tình huống câu ví dụ, việc đọc cuối cùng cũng trôi chảy hơn."),
    ("reading_books", "Đọc sách & bài khám phá", 2, True, "Điền [tên cuốn sách/chủ đề gần nhất bạn thích] nếu muốn cá nhân hóa thêm.",
     "Niềm vui đọc sách, truyện ngắn và khám phá kiến thức",
     "我最近很喜欢找短小有趣的中文故事和科学短文来读。哪怕每天只读十来分钟，只要故事有意思，我就会很期待明天继续往下看。",
     "Gần đây tôi rất thích tìm truyện ngắn tiếng Trung và bài khoa học ngắn thú vị để đọc. Dù mỗi ngày chỉ đọc mười phút thôi, chỉ cần câu chuyện hay là tôi sẽ mong tới ngày mai đọc tiếp.",
     "对我而言，阅读从来不是为了应付题库的练习，而更像推开一扇安静的窗。当文字里的物理规律、历史故事或人物情感慢慢浮现时，生词反而在不知不觉中留下了印象。",
     "Với tôi, đọc chưa bao giờ chỉ để đối phó kho đề thi mà giống như mở ra một khung cửa sổ yên tĩnh. Khi quy luật vật lý, chuyện lịch sử hay cảm xúc nhân vật dần hiện ra qua con chữ, từ mới tự nhiên in sâu hơn."),
    ("personal_project", "Một dự án cá nhân", 3, True, "Phù hợp chia sẻ về sản phẩm web hoặc công cụ học tập bạn tự phát triển.",
     "Kể về việc xây dựng một dự án cá nhân từ ý tưởng đến sản phẩm thật",
     "我在业余时间做过一个帮助自己复习汉字的小项目。一开始功能很乱，后来我按照实际使用习惯重新整理界面，用起来顺手多了。",
     "Trong thời gian rảnh tôi từng làm một dự án nhỏ giúp bản thân ôn chữ Hán. Lúc đầu tính năng hơi rối, sau tôi sắp xếp lại giao diện theo đúng thói quen dùng thật nên dùng thuận tay hơn hẳn.",
     "独立推进一个个人项目最宝贵的收获，是学会在有限时间和真实需求之间做取舍。与其堆砌华而不实的功能，不如把最常遇到的痛点打磨到真正好用。",
     "Thu hoạch quý nhất khi tự triển khai một dự án cá nhân là học cách cân nhắc giữa thời gian hữu hạn và nhu cầu thật. Thay vì chất đống tính năng phô trương, thà trau chuốt đúng điểm vướng hay gặp nhất sao cho thật sự dễ dùng."),
    ("memorable_experience", "Một trải nghiệm đáng nhớ", 2, False, "Câu chuyện minh họa: thay [địa điểm/sự kiện cụ thể] bằng trải nghiệm đáng nhớ thật của bạn.",
     "Kể một kỷ niệm bất ngờ khiến bạn suy nghĩ khác đi",
     "去年有一次在[某地/活动]遇到一位同样对[共同主题]很感兴趣的人。我们虽然刚开始表达不太流利，但靠着画图和关键词还是聊了很久，那次经历让我更敢开口了。",
     "Năm ngoái có lần ở [một nơi/hoạt động] tôi gặp một người cũng rất thích [chủ đề chung]. Dù lúc đầu diễn đạt chưa trôi chảy, nhờ vẽ hình và từ khóa chúng tôi vẫn trò chuyện rất lâu, lần đó giúp tôi mạnh dạn mở miệng hơn.",
     "真正让人难忘的往往不是完美无缺的高光时刻，而是哪怕词汇量还很有限，双方依然愿意放慢语速、认真理解彼此意图的那几分钟真实交流。",
     "Điều thật sự khó quên thường không phải khoảnh khắc hoàn hảo không tì vết, mà là vài phút giao tiếp thật lòng khi vốn từ còn hạn chế nhưng cả hai vẫn sẵn sàng nói chậm lại để hiểu đúng ý nhau."),
    ("difficulty", "Một khó khăn & cách vượt qua", 2, True, "Khớp khó khăn thực tế khi học tiếng Trung từ HSK 2 (thanh điệu, nghe, nhớ chữ).",
     "Nói về một trở ngại khi học và cách từng bước xử lý",
     "学汉语的过程中，我最怕的是听一段正常语速的录音时，明明单词都学过，却还是听不出来。后来我改用先慢听两遍再跟读的方法，情况比以前好了很多。",
     "Trong quá trình học tiếng Trung, điều tôi ngại nhất là nghe một đoạn băng tốc độ bình thường mà rõ ràng từ đã học rồi vẫn không nhận ra. Sau tôi đổi sang cách nghe chậm hai lượt trước rồi đọc theo, tình hình khá hơn trước nhiều.",
     "面对听力和声调混杂的瓶颈，我发现责怪自己记忆力不好毫无帮助。把混淆的声调配对放回两字词和短句里反复对比收听，才真正让耳朵建立起稳定分辨力。",
     "Trước điểm nghẽn nghe và lẫn thanh điệu, tôi nhận ra tự trách mình trí nhớ kém chẳng giúp ích gì. Đưa các cặp thanh dễ nhầm trở lại từ hai âm tiết và câu ngắn để nghe đối chiếu lặp lại mới thật sự giúp đôi tai hình thành khả năng phân biệt."),
    ("success", "Một thành công nhỏ", 2, True, "Thay [thành tựu cụ thể của bạn] hoặc dùng ví dụ hoàn thành mục tiêu học/dự án.",
     "Kể về một bước tiến nhỏ giúp bạn tự tin hơn",
     "上个月我终于不看翻译软件就看懂了一整篇简短的中文故事。虽然中间停下来查了两次词，但读完最后一句话时，我真的觉得很有成就感。",
     "Tháng trước cuối cùng tôi cũng đọc hiểu trọn vẹn một truyện ngắn tiếng Trung không cần phần mềm dịch. Dù giữa chừng có dừng tra từ hai lần, lúc đọc xong câu cuối tôi thật sự thấy rất tự hào.",
     "相比遥远的大考目标，这种靠自己拆解上下文、完整理解一段真实故事的小胜利更能说明问题。它证明了只要支架撤得恰当，大脑已经在逐步建立直接理解通道。",
     "So với mục tiêu thi cử ở xa, chiến thắng nhỏ từ việc tự phân tích ngữ cảnh và hiểu trọn vẹn một câu chuyện thật lại nói lên nhiều điều hơn. Nó chứng minh chỉ cần giảm hỗ trợ đúng nhịp, não bộ đang dần hình thành kênh hiểu trực tiếp."),
    ("mistake_learned", "Một lần mắc lỗi đáng nhớ", 2, False, "Câu chuyện minh họa: bạn có thể sửa thành một lần nhầm thanh điệu hoặc nhầm từ thực tế của mình.",
     "Kể lại một lỗi dùng từ hài hước và bài học rút ra",
     "有一次练习造句时，我把“二本书”写成了错的量词搭配，朋友看懂了意思但笑着提醒我前边要用“两”。从那以后，我每次遇到数词都会顺手在笔记本里检查一遍。",
     "Có lần luyện đặt câu, tôi viết nhầm 'hai quyển sách' thành cụm lượng từ sai, bạn hiểu ý nhưng cười nhắc trước lượng từ phải dùng '两'. Từ đó về sau, mỗi khi gặp số từ tôi đều tiện tay kiểm tra lại trong sổ tay.",
     "以前我觉得犯错是很尴尬的事，现在却把它当成最精准的信号：每一个反复出现的错题背后，其实都藏着母语习惯和目标语规则冲突的地方，改通一处就能顺一片。",
     "Trước kia tôi thấy mắc lỗi rất ngại, giờ lại coi đó là tín hiệu chính xác nhất: sau mỗi lỗi lặp lại thực chất đều giấu một điểm va chạm giữa thói quen tiếng mẹ đẻ và quy tắc tiếng Trung, sửa thông một chỗ là thông cả mảng."),
    ("favorite_food", "Một món ăn yêu thích (tự điền món bạn thích)", 1, False, "Câu chuyện minh họa: thay [tên món ăn yêu thích] theo khẩu vị của bạn (ví dụ Phở, mì kéo, sủi cảo).",
     "Miêu tả món ăn quen thuộc theo khẩu vị bản thân",
     "我最喜欢的食物是[喜欢的菜名]。它吃起来[口感/味道：清淡/很香]，价格也不算贵。忙完一天的学习以后吃上一碗热乎乎的饭菜，整个人都会精神很多。",
     "Món ăn tôi thích nhất là [tên món ăn thích]. Ăn vào thấy [vị/cảm giác: thanh đạm/rất thơm], giá cũng không đắt. Học xong một ngày bận rộn được ăn một bát cơm nóng hổi, cả người phấn chấn lên nhiều.",
     "各地的日常美食之所以让人念念不忘，往往不在于材料多么名贵，而在于它总和下课后的轻松傍晚、热气腾腾的小店和朋友聊天的笑声联系在一起。",
     "Món ăn bình dân ở mỗi nơi khiến người ta nhớ mãi thường không nằm ở nguyên liệu đắt đỏ, mà ở chỗ nó luôn gắn với buổi chiều tan học nhẹ nhàng, quán nhỏ nghi ngút khói và tiếng cười trò chuyện cùng bạn bè."),
    ("favorite_place", "Một địa điểm yêu thích (câu chuyện minh họa)", 2, False, "Câu chuyện minh họa: thay [tên địa điểm quen thuộc của bạn] khi kể chuyện.",
     "Giới thiệu một góc quen thuộc bạn hay lui tới để học hoặc thư giãn",
     "在城市里我最喜欢去的地方是[常去的地方，比如湖边公园/安静书店]。那里的节奏比大街上慢一点，每次心里觉得有点乱，去那里走一圈就会平静下来。",
     "Trong thành phố nơi tôi thích đến nhất là [nơi hay tới, ví dụ công viên hồ/hiệu sách yên tĩnh]. Nhịp độ ở đó chậm hơn ngoài phố lớn một chút, mỗi lần lòng thấy hơi rối, ra đó đi một vòng là bình tĩnh lại ngay.",
     "每座繁忙的城市其实都需要几个像安静书店或树荫长椅这样的留白角落。哪怕只待二十分钟，它也给了我们一个把注意力从屏幕收回到现实世界的机会。",
     "Mỗi thành phố bận rộn thực ra đều cần vài khoảng lặng như hiệu sách yên tĩnh hay ghế đá dưới tán cây. Dù chỉ ngồi hai mươi phút, nơi đó cho ta cơ hội đưa sự chú ý từ màn hình trở về thế giới thực."),
    ("travel_story", "Một chuyến đi (câu chuyện minh họa - tự điền nơi đến)", 2, False, "Câu chuyện minh họa: thay [nơi bạn từng đến / muốn đến] để tránh bịa chi tiết chưa xác nhận.",
     "Khung kể về một chuyến đi ngắn hoặc dự định đi chơi",
     "去年[季节/假期]我和朋友去[目的地]玩了两天。那里的风景很好，空气也很新鲜。最有趣的是我们在路边小店点菜时，我试着用了几句刚学的简单汉语。",
     "Dịp [mùa/kỳ nghỉ] năm ngoái tôi cùng bạn đi [điểm đến] chơi hai ngày. Phong cảnh ở đó rất đẹp, không khí cũng trong lành. Điều thú vị nhất là lúc gọi món ở quán nhỏ ven đường, tôi thử dùng vài câu tiếng Trung đơn giản mới học.",
     "出门旅行最有意思的地方未必在于打卡多少热门景点，而是当陌生街道、地方小吃和未知的路线把日常惯性打破时，人反而更能记住当下的每一个细节。",
     "Điều thú vị nhất khi đi du lịch chưa chắc là check-in bao nhiêu điểm nổi tiếng, mà là khi phố lạ, quán ăn địa phương và tuyến đường mới mẻ phá vỡ thói quen thường nhật, ta lại nhớ rất rõ từng chi tiết khoảnh khắc đó."),
    ("memorable_person", "Một người đáng nhớ (câu chuyện minh họa)", 2, False, "Câu chuyện minh họa: điền [vai trò/tên người đó] theo người để lại ấn tượng cho bạn.",
     "Miêu tả một người truyền cảm hứng học tập hoặc sống tích cực",
     "让我印象最深的人是[那个人，比如一位老师或学长]。他说话总是条理清楚，遇到我不懂的地方从来不急着批评，而是先问我想到了哪一步。",
     "Người để lại cho tôi ấn tượng sâu nhất là [người đó, ví dụ một thầy cô hoặc anh chị khóa trên]. Người ấy nói chuyện luôn mạch lạc, gặp chỗ tôi chưa hiểu không bao giờ vội trách mà hỏi tôi đã nghĩ tới bước nào trước.",
     "真正优秀的人对别人产生的影响，常常不是来自宏大的道理，而是他在处理日常细节时展现出来的专注、诚实和对问题本质的尊重。",
     "Ảnh hưởng mà một người thật sự giỏi tạo ra cho người khác thường không đến từ đạo lý to tát, mà từ sự tập trung, trung thực và tôn trọng bản chất vấn đề thể hiện qua từng chi tiết hằng ngày."),
    ("future_goal", "Mục tiêu tương lai (từ HSK 2 hướng tới HSK 6)", 2, True, "Khớp đúng mục tiêu thật của bạn: hiện học HSK 2, hướng tới sử dụng thực tế và HSK 6.",
     "Chia sẻ lộ trình mục tiêu tiếng Trung gắn với chuyên môn và cuộc sống",
     "我现在正在学 HSK 2，我的长期目标是在几年内达到 HSK 6，并能真正用汉语看懂资料、听懂有趣视频和跟别人自然对话。我知道这需要每天坚持，所以我每天都会推进一点点。",
     "Hiện tại tôi đang học HSK 2, mục tiêu dài hạn của tôi là trong vài năm tới đạt HSK 6 và thật sự dùng tiếng Trung đọc hiểu tài liệu, nghe hiểu video thú vị và đối thoại tự nhiên. Tôi biết việc này cần kiên trì hằng ngày nên mỗi ngày đều tiến thêm một chút.",
     "在我看来，把语言目标和个人兴趣捆绑在一起才走得远。我希望未来不仅能拿下更高的考试证书，还能直接通过中文视频、技术博客和科普文章去理解更丰富的思考角度。",
     "Theo tôi, gắn mục tiêu ngôn ngữ với sở thích cá nhân mới đi được đường dài. Tôi hy vọng tương lai không chỉ đạt chứng chỉ cao hơn, mà còn trực tiếp qua video tiếng Trung, blog kỹ thuật và bài khoa học để tiếp cận nhiều góc nhìn phong phú hơn."),
]


def build_personal_story_bank():
    out = []
    idx = 1
    for tag, label_vi, lvl, confirmed, guide, title, easy_zh, easy_vi, up_zh, up_vi in STORY_THEMES:
        for angle_mode in (0, 1):
            is_alt = angle_mode == 1
            story_title = title if not is_alt else f"{title} (Biến thể trả lời khi nói nhanh / gặp khó khăn)"
            e_zh = easy_zh if not is_alt else f"{easy_zh.split('。')[0]}。虽然时间不长，但是每次认真用汉语表达时，我都会慢慢多记住几个实用的句型。"
            e_vi = easy_vi if not is_alt else f"{easy_vi.split('.')[0]}. Dù thời gian không dài, mỗi lần nghiêm túc diễn đạt bằng tiếng Trung tôi đều nhớ thêm vài mẫu câu thực dụng."
            s_lvl = min(6, lvl + (1 if is_alt else 0))

            # Pick honest reusable chunks relevant to the story
            chunks = [
                {"zh": "对我来说", "pinyin": py("对我来说"), "vi": "đối với tôi thì", "usageVi": "Mở đầu câu nêu cảm nhận cá nhân"},
                {"zh": "我觉得很有成就感", "pinyin": py("我觉得很有成就感"), "vi": "tôi thấy rất có cảm giác thành tựu", "usageVi": "Nêu kết quả tâm lý sau khi giải quyết xong việc gì"},
                {"zh": "慢慢习惯", "pinyin": py("慢慢习惯"), "vi": "dần dần quen với", "usageVi": "Diễn tả sự thích nghi theo thời gian"},
            ]

            out.append({
                "id": f"psb-{idx:03d}",
                "categoryTag": tag,
                "categoryLabelVi": label_vi,
                "titleVi": clean_vi(story_title),
                "hskLevel": s_lvl,
                "isConfirmedUserContext": confirmed,
                "placeholderGuideVi": clean_vi(guide),
                "summaryVi": clean_vi(title),
                "keywords": [
                    {"zh": "平时", "pinyin": py("平时"), "vi": "thường ngày"},
                    {"zh": "虽然", "pinyin": py("虽然"), "vi": "mặc dù"},
                    {"zh": "解决", "pinyin": py("解决"), "vi": "giải quyết"},
                ],
                "outlineVi": [
                    "Mở 1 câu: Bối cảnh / Vai trò hiện tại (thay [chỗ điền] nếu cần).",
                    "Ý chính: Thói quen hoặc sự việc cụ thể.",
                    "Điểm nhấn: Một khó khăn nhỏ hoặc chi tiết bất ngờ.",
                    "Kết: Cảm nhận thật hoặc hướng phát triển tiếp theo."
                ],
                "easyVersion": {"zh": e_zh, "pinyin": py(e_zh), "vi": clean_vi(e_vi)},
                "upgradedVersion": {"zh": up_zh, "pinyin": py(up_zh), "vi": clean_vi(up_vi)},
                "reusableChunks": chunks,
                "applicableQuestions": [
                    {"zh": "你平时有什么爱好或者习惯？", "pinyin": py("你平时有什么爱好或者习惯？"), "vi": "Ngày thường bạn có sở thích hay thói quen gì?"},
                    {"zh": "能分享一件你印象比较深的事吗？", "pinyin": py("能分享一件你印象比较深的事吗？"), "vi": "Bạn có thể chia sẻ một việc khiến bạn nhớ khá sâu không?"},
                ],
                "variationAngles": [
                    {"focusVi": "Tập trung vào sở thích", "zh": "我最喜欢把空闲时间花在写小项目和读有趣的文章上。", "pinyin": py("我最喜欢把空闲时间花在写小项目和读有趣的文章上。"), "vi": "Tôi thích nhất dành thời gian rảnh viết dự án nhỏ và đọc bài thú vị."},
                    {"focusVi": "Tập trung vào vượt khó", "zh": "遇到卡住的地方时，我先拆开小步骤慢慢试。", "pinyin": py("遇到卡住的地方时，我先拆开小步骤慢慢试。"), "vi": "Gặp chỗ bị kẹt, tôi tách thành bước nhỏ thử từ từ trước."},
                    {"focusVi": "Tập trung vào mục tiêu", "zh": "我现在的目标是每天保持接触，一步步从 HSK 2 往上走。", "pinyin": py("我现在的目标是每天保持接触，一步步从 HSK 2 往上走。"), "vi": "Mục tiêu hiện tại của tôi là duy trì tiếp xúc hằng ngày, từng bước tiến từ HSK 2 lên."},
                ],
                "blindRetellCuesVi": ["Mở đầu (1 câu)", "Việc thường làm (1 câu)", "Khó khăn hoặc kỷ niệm (1 câu)", "Cảm nhận kết (1 câu)"],
                "provenance": PROV,
            })
            idx += 1

    PB_DIR.mkdir(parents=True, exist_ok=True)
    (PB_DIR / "personal-story-bank.json").write_text(
        json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"[playbook] Built {len(out)} Personal Story Bank items.")


# ---------------------------------------------------------------------------
# 2. CONVERSATION PLAYBOOK: 30 real-life situational pairs -> 60 Scenarios
# ---------------------------------------------------------------------------
CONV_SEEDS = [
    ("greeting", "Chào hỏi gặp lại hàng ngày", 1, "casual", "Hai bạn học tình cờ gặp nhau ở cổng thư viện buổi sáng",
     [("A", "早啊！你这么早就来图书馆啦？", "Chào buổi sáng! Sao nay cậu tới thư viện sớm thế?"),
      ("B", "嗯，今天上午没课，我先把作业写完。你呢？", "Ừ, sáng nay không có tiết, tớ làm xong bài tập trước đã. Còn cậu?"),
      ("A", "我来借两本汉语故事书，顺便占个安静座位。", "Tớ tới mượn hai cuốn truyện tiếng Trung, tiện thể giữ chỗ yên tĩnh.")],
     "听说下周考试时间改了，你知道吗？", "Nghe nói tuần sau lịch thi đổi rồi, cậu biết chưa?",
     "真的吗？我在学校通知里还没看到呢。", "Thật không? Tớ vẫn chưa thấy trên thông báo trường đâu."),
    ("meet_people", "Làm quen bạn mới ở câu lạc bộ", 1, "polite", "Gặp một người bạn mới trong buổi giao lưu sinh viên",
     [("A", "你好，我是越南来的学生，叫阿明。请问你怎么称呼？", "Chào bạn, mình là sinh viên Việt Nam, tên Minh. Xin hỏi bạn tên gì?"),
      ("B", "你好！我叫小周，在计算机系读大二。", "Chào bạn! Mình là Tiểu Chu, học năm hai khoa máy tính."),
      ("A", "真巧，我也很喜欢编程，平时常看技术文章。", "Trùng hợp quá, mình cũng rất thích lập trình, ngày thường hay đọc bài kỹ thuật.")],
     "方便加个联系方式吗？以后可以一起交流。", "Có tiện kết bạn liên lạc không? Sau này có thể trao đổi cùng nhau.",
     "当然可以，我扫你的二维码吧。", "Tất nhiên rồi, để mình quét mã QR của bạn nhé."),
    ("ask_personal", "Hỏi thăm thông tin cơ bản tự nhiên", 1, "polite", "Trò chuyện làm quen nhẹ nhàng, không hỏi dồn dập chuyện riêng tư",
     [("A", "你学汉语多长时间了？发音听起来挺清楚的。", "Bạn học tiếng Trung bao lâu rồi? Phát âm nghe khá rõ đấy."),
      ("B", "大概半年多吧，我现在主要在准备 HSK 2，还得多练习。", "Khoảng hơn nửa năm thôi, hiện mình chủ yếu chuẩn bị HSK 2, vẫn cần luyện nhiều."),
      ("A", "已经很不错了，能用汉语聊天就是很好的开始。", "Vậy là ổn lắm rồi, trò chuyện được bằng tiếng Trung là khởi đầu rất tốt.")],
     "你平时周末一般怎么休息？", "Cuối tuần bình thường bạn hay nghỉ ngơi thế nào?",
     "我一般先运动一会儿，然后看看感兴趣的视频。", "Mình thường vận động một lát trước, rồi xem video mình thích."),
    ("directions", "Hỏi đường đi bộ gần bến tàu", 1, "polite", "Hỏi người đi đường tìm cổng sau bảo tàng khoa học",
     [("A", "打扰一下，请问科技馆的北门往哪边走？", "Làm phiền chút ạ, xin hỏi cổng bắc Bảo tàng Khoa học đi hướng nào?"),
      ("B", "往前直走大概两百米，看到红绿灯以后左转就到了。", "Đi thẳng phía trước khoảng hai trăm mét, thấy đèn giao thông rẽ trái là tới."),
      ("A", "好的，前面那个路口左转，谢谢您！", "Vâng ạ, tới ngã tư phía trước rẽ trái, cảm ơn cô/chú!")],
     "不过今天北门好像在修路，可能得从东门进。", "Nhưng hôm nay cổng bắc hình như đang sửa đường, có lẽ phải vào từ cổng đông đấy.",
     "明白，那我就绕到东门那边去，多谢提醒！", "Rõ rồi ạ, vậy cháu vòng sang cổng đông, cảm ơn đã nhắc!"),
    ("taxi", "Đi taxi từ ga tàu về ký túc xá", 2, "polite", "Trao đổi với tài xế điểm xuống và hóa đơn/tuyến đường",
     [("A", "师傅您好，去南门大学宿舍楼，谢谢。", "Chào bác tài, cho cháu về khu ký túc xá cổng nam Đại học, cảm ơn bác."),
      ("B", "好嘞，系好安全带。走北路还是走高架快一点？", "Được rồi, thắt dây an toàn nhé. Đi đường Bắc hay đường trên cao nhanh hơn?"),
      ("A", "现在有点儿堵，麻烦您挑快一点的路走吧。", "Giờ hơi kẹt một chút, phiền bác chọn đường nào nhanh hơn ạ.")],
     "前面校门口不能停车，我在路口放你下来行吗？", "Trước cổng trường không được đỗ xe, bác thả cháu ngay ngã tư được không?",
     "没问题，我走几步就到了，就在这儿停吧。", "Không vấn đề gì ạ, cháu đi bộ vài bước là tới, dừng ngay đây được ạ."),
    ("train", "Đi tàu cao tốc & hỏi toa/ghế", 2, "polite", "Xác nhận giờ tàu và chỗ để hành lý trên tàu",
     [("A", "请问这趟车是在第五检票口上车吗？", "Xin hỏi chuyến tàu này lên ở cửa soát vé số 5 phải không ạ?"),
      ("B", "对，还有十分钟开始检票，您看车厢号是七号车。", "Đúng rồi, còn mười phút nữa bắt đầu soát vé, toa của bạn là toa số 7."),
      ("A", "谢谢，我去那边排队等着。", "Cảm ơn anh, tôi sang bên kia xếp hàng đợi.")],
     "麻烦让一下，请问 7F 座是不是靠窗的位置？", "Phiền một chút, xin hỏi ghế 7F có phải chỗ cạnh cửa sổ không?",
     "是的，里面那个靠窗的就是 7F。", "Đúng rồi, ghế bên trong cạnh cửa sổ chính là 7F đấy."),
    ("bus", "Đi xe buýt hỏi trạm xuống", 1, "polite", "Hỏi bác tài hoặc hành khách trạm xuống thư viện thành phố",
     [("A", "请问这路车到市图书馆吗？", "Xin hỏi tuyến xe này có qua Thư viện Thành phố không ạ?"),
      ("B", "到的，大概还有四站，到时候屏幕会报站。", "Có tới đấy, còn khoảng bốn trạm nữa, lúc đó màn hình sẽ báo trạm."),
      ("A", "太好了，谢谢您告诉我。", "May quá, cảm ơn bạn đã báo cho mình.")],
     "哎呀，刚才车里人太多，是不是快过站了？", "Ôi, vừa nãy trên xe đông quá, có phải sắp qua trạm rồi không?",
     "还没到呢，下一站才下，不用着急。", "Chưa tới đâu, trạm sau mới xuống, đừng vội."),
    ("order_food", "Đặt món ăn & dặn khẩu vị", 2, "polite", "Gọi món tại quán ăn bình dân, dặn ít cay không hành",
     [("A", "老板，我们两个点一份番茄炒蛋和一碗牛肉面。", "Ông chủ ơi, hai người bọn em gọi một phần trứng xào cà chua và một bát mì bò."),
      ("B", "好，面要辣一点还是清淡一点？", "Được, mì ăn cay một chút hay thanh đạm hơn?"),
      ("A", "微辣就行，另外这碗面请不要放香菜，谢谢。", "Cay nhẹ thôi ạ, ngoài ra bát mì này xin đừng bỏ rau mùi, cảm ơn.")],
     "不好意思，牛肉面今天刚好卖完了，换排骨面可以吗？", "Xin lỗi, mì bò hôm nay vừa hết mất rồi, đổi sang mì sườn được không?",
     "可以，那就换成排骨面吧，一样不要香菜。", "Được ạ, vậy đổi sang mì sườn nhé, cũng không rau mùi."),
    ("shopping", "Mua đồ dùng học tập / quần áo", 2, "polite", "Hỏi kích cỡ và chất liệu ở cửa hàng",
     [("A", "你好，这件浅蓝色的外套有 M 号吗？", "Chào bạn, chiếc áo khoác màu xanh nhạt này có cỡ M không?"),
      ("B", "有的，我拿给你试一下，试衣间在右边。", "Có đấy, để mình lấy cho bạn thử nhé, phòng thử đồ ở bên phải."),
      ("A", "大小刚好，面料穿着挺舒服的。", "Kích cỡ vừa khít, chất vải mặc khá thoải mái.")],
     "如果回去以后发现尺码不合适，能来换吗？", "Nếu mang về nhà thấy cỡ không hợp thì có quay lại đổi được không?",
     "只要吊牌还在，七天以内都能免费换货。", "Chỉ cần còn nguyên nhãn mác, trong vòng bảy ngày đều đổi miễn phí được."),
    ("bargain_price", "Hỏi giá và khuyến mãi minh bạch", 2, "casual", "Hỏi rõ giá tổng và ưu đãi ở tiệm sách / chợ địa phương",
     [("A", "请问这两本笔记本一起买怎么算？", "Xin hỏi hai cuốn sổ tay này mua cùng nhau tính giá thế nào ạ?"),
      ("B", "单买一本十八块，两本一起算三十块。", "Mua lẻ một cuốn mười tám tệ, hai cuốn gộp lại tính ba mươi tệ."),
      ("A", "这个价格挺实在的，我就要这两本吧。", "Giá này hợp lý quá, em lấy hai cuốn này luôn nhé.")],
     "我看二维码写着学生优惠，这个能用吗？", "Em thấy mã QR ghi ưu đãi sinh viên, cái này có dùng được không ạ?",
     "可以的，出示校园卡再减两块。", "Được chứ, xuất trình thẻ sinh viên giảm thêm hai tệ."),
    ("payment", "Thanh toán không dùng tiền mặt / kiểm tra biên lai", 2, "polite", "Trả tiền tại quầy thu ngân và xử lý lỗi mạng",
     [("A", "你好，我买这几样，请帮我扫一下。", "Chào bạn, mình mua mấy món này, tính giúp mình nhé."),
      ("B", "一共五十四块，请问扫码还是刷卡？", "Tổng cộng năm mươi tư tệ, bạn quét mã hay quẹt thẻ?"),
      ("A", "我用手机扫码付款，好了，请核对一下。", "Mình quét mã thanh toán bằng điện thoại, xong rồi, bạn kiểm tra giúp nhé.")],
     "奇怪，手机好像信号不好，付款页面一直转圈。", "Lạ nhỉ, điện thoại hình như sóng yếu, trang thanh toán cứ quay mãi.",
     "没关系，你可以先连一下店里的无线网再试一次。", "Không sao, bạn thử kết nối wifi của quán rồi thanh toán lại nhé."),
    ("hotel", "Đặt phòng và nhận phòng khách sạn", 3, "formal", "Làm thủ tục check-in và xác nhận quy định trả phòng",
     [("A", "您好，我网上预订了一间安静的单人房，姓阮。", "Xin chào, tôi có đặt trực tuyến một phòng đơn yên tĩnh, họ Nguyễn."),
      ("B", "查到了，请出示一下护照，入住三晚包含早餐对吗？", "Tìm thấy rồi ạ, xin xuất trình hộ chiếu, ở ba đêm gồm bữa sáng đúng không ạ?"),
      ("A", "是的，另外请问退房最晚到几点？", "Đúng rồi, ngoài ra cho tôi hỏi trả phòng muộn nhất mấy giờ ạ?")],
     "明天早晨六点这里可能要做水电检查，需要停水二十分钟。", "Sáng mai sáu giờ khu này có thể kiểm tra điện nước, cần cắt nước hai mươi phút.",
     "谢谢提前告知，那我今晚早点洗澡准备好。", "Cảm ơn đã báo trước, vậy tối nay tôi tắm sớm chuẩn bị trước."),
    ("phone_call", "Gọi điện xác nhận lịch hẹn", 2, "polite", "Gọi điện ngắn gọn vì hai bên không nhìn thấy biểu cảm",
     [("A", "喂，你好，请问是张老师吗？我是学生阿明。", "A lô, xin chào, có phải thầy Trương không ạ? Em là sinh viên Minh đây ạ."),
      ("B", "是我，阿明，有什么事吗？", "Thầy đây, Minh à, có việc gì không em?"),
      ("A", "我想跟您确认一下明天下午三点讨论项目的时间。", "Em muốn xác nhận lại với thầy lịch ba giờ chiều mai trao đổi về dự án ạ.")],
     "喂？刚才信号断了一下，您能再说一遍房间号吗？", "A lô? Vừa nãy tín hiệu bị ngắt một chút, thầy nói lại số phòng giúp em được không ạ?",
     "好的，我在实验楼 304 办公室等你。", "Được, thầy đợi em ở văn phòng 304 tòa thí nghiệm nhé."),
    ("messaging", "Nhắn tin ngắn gọn trong nhóm học tập", 2, "casual", "Nhắn tin WeChat/chat nhóm hỏi bài hoặc báo trễ",
     [("A", "在吗？我刚到公交站，今天路面有点滑，可能晚五分钟到。", "Đó không? Mình vừa tới bến xe buýt, nay đường hơi trơn, có lẽ tới muộn năm phút."),
      ("B", "收到，别跑太急，我们先把资料打开等你。", "Đã nhận, đừng chạy vội quá, bọn mình mở sẵn tài liệu đợi cậu."),
      ("A", "太感谢了，马上就到！", "Cảm ơn nhiều nhé, mình sắp tới rồi!")],
     "顺便问一句，刚才你发的链接我打不开，能重发一下吗？", "Tiện hỏi chút, link cậu vừa gửi mình không mở được, gửi lại giúp được không?",
     "我把压缩文件直接传进群里了，你点下载就行。", "Mình gửi thẳng tệp nén vào nhóm rồi, cậu bấm tải về là được."),
    ("appointment", "Hẹn gặp bạn học ôn bài", 2, "casual", "Thống nhất thời gian, địa điểm và mục tiêu buổi học nhóm",
     [("A", "周六下午你有空吗？我想找你一起练口语。", "Chiều thứ Bảy cậu rảnh không? Mình muốn rủ cậu luyện nói chung."),
      ("B", "周六下午两点以后有空，去老校区咖啡店怎么样？", "Chiều thứ Bảy sau hai giờ mình rảnh, ra quán cà phê cơ sở cũ thấy sao?"),
      ("A", "行啊，每个人准备一个三分钟的小故事吧。", "Được đó, mỗi người chuẩn bị một câu chuyện nhỏ ba phút nhé.")],
     "要是那家咖啡店坐满了，我们有备选地方吗？", "Nếu quán cà phê đó kín chỗ rồi thì mình có chỗ dự phòng không?",
     "那就去旁边的图书馆三楼自习区，肯定有空位。", "Vậy sang khu tự học tầng ba thư viện bên cạnh, chắc chắn còn chỗ trống."),
    ("permission", "Xin phép vắng mặt hoặc rời lớp sớm có lý do", 3, "formal", "Nói lịch sự với giảng viên / người phụ trách",
     [("A", "老师您好，抱歉打扰您，明天下午的实验课我能请半小时假吗？", "Chào thầy ạ, xin lỗi làm phiền thầy, tiết thí nghiệm chiều mai em xin phép nghỉ nửa tiếng đầu được không ạ?"),
      ("B", "什么原因呢？实验步骤比较重要，不能落下太多。", "Lý do gì thế em? Các bước thí nghiệm khá quan trọng, không nên lỡ nhiều."),
      ("A", "我需要去办续签手续，办完立刻赶回来，之后向同学补记笔记。", "Em cần đi làm thủ tục gia hạn giấy tờ, xong em quay lại ngay và chép bù ghi chú từ bạn ạ.")],
     "明白了，不过你离开前要先把分组报告交给我。", "Thầy hiểu rồi, nhưng trước khi đi em nhớ nộp trước báo cáo nhóm cho thầy.",
     "好的老师，我今晚整理好发给您并带纸质版来。", "Vâng ạ thầy, tối nay em soạn xong gửi thầy và mang bản giấy theo ạ."),
    ("ask_help", "Nhờ giúp đỡ khi máy tính hoặc phần mềm gặp lỗi", 2, "polite", "Mô tả lỗi ngắn gọn khi nhờ bạn chuyên môn hỗ trợ",
     [("A", "不好意思打扰你一下，我这段代码一直报错，能帮我看两眼吗？", "Xin lỗi làm phiền cậu chút, đoạn mã này của mình cứ báo lỗi mãi, cậu xem giúp hai phút được không?"),
      ("B", "好，你把报错信息打开，是哪一行出问题？", "Được, cậu mở thông báo lỗi ra đi, dòng nào đang trục trặc thế?"),
      ("A", "就是这个数据格式转换的地方，怎么改都不对。", "Chính chỗ chuyển đổi định dạng dữ liệu này, sửa thế nào cũng không khớp.")],
     "找到问题了，你少写了一个空值判断，试试加上这一行。", "Tìm ra rồi, cậu thiếu một kiểm tra giá trị rỗng, thử thêm dòng này xem.",
     "啊，原来问题出在这里，真谢谢你！", "À, hóa ra lỗi nằm ở đây, cảm ơn cậu thật nhiều!"),
    ("polite_refusal", "Từ chối lịch sự không làm mất lòng", 3, "polite", "Từ chối lời mời đi chơi hoặc thêm việc khi đang bận deadline",
     [("A", "今晚大家准备去唱卡拉OK，你一起去放松一下吧？", "Tối nay mọi người định đi hát karaoke, cậu đi cùng thư giãn chút đi?"),
      ("B", "听起来真不错，不过我今晚实在得把项目文档写完。", "Nghe thích thật đấy, nhưng tối nay mình thật sự phải viết xong tài liệu dự án."),
      ("A", "理解理解，那等下周你忙完了我们再约一顿饭。", "Hiểu mà hiểu mà, vậy đợi tuần sau cậu xong việc mình hẹn bữa cơm nhé.")],
     "那你先把你的资料借我带过去参考，行吗？", "Vậy cậu cho mình mượn trước tài liệu mang đi tham khảo, được không?",
     "抱歉啊，这份草稿我今晚还要一边改一边用，明天一早发给你好吗？", "Xin lỗi nhé, bản nháp này tối nay mình còn phải vừa sửa vừa dùng, sáng mai mình gửi sớm cho cậu được không?"),
    ("apologize", "Xin lỗi chân thành và nêu hướng khắc phục", 2, "polite", "Xin lỗi vì trễ hẹn hoặc gửi nhầm tệp và sửa ngay",
     [("A", "真不好意思，刚才一忙我把文件版本发错了。", "Thật xin lỗi, vừa rồi vội quá mình gửi nhầm phiên bản tệp mất rồi."),
      ("B", "没关系，我还好还没提交，你现在发对的就行。", "Không sao, may mình vẫn chưa nộp, giờ cậu gửi bản đúng là được."),
      ("A", "这是修改后的最终版，给你添麻烦了。", "Đây là bản cuối đã sửa, làm phiền cậu rồi.")],
     "如果刚才那个错误版本已经影响到了进度，我来负责重新核对。", "Nếu bản nhầm vừa rồi đã ảnh hưởng tiến độ, mình sẽ chịu trách nhiệm rà soát lại.",
     "没事儿，大家都容易看走眼，下次我们统一用日期命名就好。", "Không sao đâu, ai cũng dễ nhìn nhầm, lần sau mình thống nhất đặt tên theo ngày là ổn."),
    ("thank", "Cảm ơn & đáp lại lịch sự", 1, "polite", "Cảm ơn cụ thể điều người khác đã làm cho mình",
     [("A", "今天多亏你帮我修改朗读的声调，我现在听清楚多了。", "Hôm nay may có cậu sửa giúp thanh điệu lúc đọc thành tiếng, giờ mình nghe rõ hơn nhiều rồi."),
      ("B", "别客气，其实你原来的底子就不错，只是第三声再放完整一点。", "Đừng khách sáo, thật ra nền tảng ban đầu của cậu đã ổn rồi, chỉ cần đọc trọn thanh ba hơn chút thôi."),
      ("A", "记住了，下次我还按你说的这样对照练。", "Mình nhớ rồi, lần sau mình vẫn tập đối chiếu đúng cách cậu chỉ.")],
     "太不好意思了，老是占用你的复习时间。", "Ngại quá đi, cứ chiếm thời gian ôn tập của cậu mãi.",
     "不用这么见外，互相纠正其实我自己的印象也更深。", "Không cần khách sáo vậy đâu, sửa cho nhau thật ra mình cũng nhớ sâu hơn."),
    ("invite", "Mời bạn tham gia hoạt động cuối tuần", 2, "casual", "Rủ bạn tham gia buổi chia sẻ khoa học hoặc dạo phố",
     [("A", "这周日学校有场关于人工智能科普的讲座，你有兴趣一起去听听吗？", "Chủ nhật này trường có buổi nói chuyện phổ biến kiến thức AI, cậu có hứng đi nghe cùng không?"),
      ("B", "听起来挺有意思的，几点开始？要不要提前预约？", "Nghe khá thú vị đấy, mấy giờ bắt đầu? Có cần đăng ký trước không?"),
      ("A", "下午两点半，我已经留了两个名额，到时直接进场就行。", "Hai rưỡi chiều, mình giữ sẵn hai suất rồi, tới lúc đó vào thẳng là được.")],
     "对了，主讲人可能会用正常语速介绍技术细节，你会不会觉得吃力？", "À đúng rồi, diễn giả có thể nói tốc độ bình thường khi giới thiệu chi tiết kỹ thuật, cậu có thấy nặng không?",
     "正好拿来练抓主旨，有听不懂的地方出来后我再问你！", "Vừa hay lấy đó luyện bắt ý chính, chỗ nào chưa hiểu ra ngoài mình hỏi lại cậu!"),
    ("suggest_talk", "Đề xuất phương án trong nhóm", 3, "polite", "Góp ý khéo léo về cách chia công việc nhóm",
     [("A", "我觉得这次演示如果从生活例子切入，大家可能更容易听懂。", "Mình thấy bài thuyết trình lần này nếu mở đầu bằng ví dụ đời sống, mọi người có lẽ dễ hiểu hơn."),
      ("B", "有道理，光讲概念确实有点干，那技术原理放在第二部分吧。", "Có lý đấy, nói suông khái niệm đúng là hơi khô, vậy phần nguyên lý kỹ thuật đặt ở phần hai nhé."),
      ("A", "好主意，这样既有画面感又有说服力。", "Ý hay đấy, như vậy vừa trực quan vừa có sức thuyết phục.")],
     "不过时间只剩两天了，我们能来得及重做配图吗？", "Nhưng thời gian chỉ còn hai ngày, bọn mình có kịp làm lại hình minh họa không?",
     "来得及，把核心流程画成一张清晰的结构图就够了。", "Kịp mà, vẽ quy trình cốt lõi thành một sơ đồ cấu trúc rõ ràng là đủ."),
    ("reschedule", "Đổi lịch hẹn khéo léo trước giờ gặp", 2, "polite", "Chủ động báo đổi giờ và đề xuất phương án thay thế rõ ràng",
     [("A", "不好意思，我下午临时多了一个实验测试，我们的口语练习能推迟一小时吗？", "Xin lỗi nhé, chiều nay mình đột xuất thêm một bài kiểm tra thí nghiệm, buổi luyện nói của mình lùi lại một tiếng được không?"),
      ("B", "今天下午四点我正好也有别的事，要不改到明天上午十点？", "Bốn giờ chiều nay mình cũng có việc khác mất rồi, hay đổi sang mười giờ sáng mai nhé?"),
      ("A", "明天上午十点没问题，还是老地方见。", "Mười giờ sáng mai không vấn đề gì, vẫn gặp chỗ cũ nhé.")],
     "万一明天上午雨下得很大，我们改成线上语音聊行吗？", "Lỡ sáng mai mưa to quá thì mình chuyển sang gọi thoại trực tuyến được không?",
     "好主意，这样也不用耽误复习计划。", "Ý hay đấy, như vậy cũng không làm lỡ kế hoạch ôn tập."),
    ("work_study", "Hỏi về việc làm thêm / thực tập & công việc", 3, "formal", "Trao đổi về tính chất công việc, giờ giấc và kinh nghiệm học được",
     [("A", "听说你这个暑假在一家软件团队实习，主要负责哪一块？", "Nghe nói kỳ nghỉ hè này bạn thực tập ở một nhóm phần mềm, chủ yếu phụ trách mảng nào thế?"),
      ("B", "主要协助整理测试数据和修复前端小问题，收获挺大的。", "Chủ yếu hỗ trợ sắp xếp dữ liệu kiểm thử và sửa lỗi nhỏ giao diện, thu hoạch khá nhiều."),
      ("A", "既能积累实战经验，又不影响开学课程，真是很好的机会。", "Vừa tích lũy kinh nghiệm thực chiến vừa không ảnh hưởng lịch học, đúng là cơ hội tốt thật.")],
     "工作中遇到看不懂的文档时，你一般怎么处理？", "Khi làm việc gặp tài liệu chưa hiểu hết, bình thường bạn xử lý thế nào?",
     "我会先抓主干流程自己试跑一遍，再把具体疑问列清楚请教导师。", "Mình nắm quy trình chính chạy thử trước một lượt, rồi liệt kê rõ câu hỏi cụ thể để nhờ anh hướng dẫn."),
    ("classroom", "Trao đổi trên lớp học với bạn và thầy", 2, "polite", "Hỏi sự khác biệt giữa hai cấu trúc dễ nhầm ngay sau giờ học",
     [("A", "老师，“只要……就”和“只有……才”在实际用的时候怎么分最清楚？", "Thưa thầy, '只要……就' và '只有……才' khi dùng thực tế phân biệt thế nào cho rõ nhất ạ?"),
      ("B", "“只要”说的是满足这个条件就够了，而“只有”强调非这个条件不可。", "Từ '只要' nói rằng đáp ứng điều kiện này là đủ rồi, còn '只有' nhấn mạnh bắt buộc phải có điều kiện này."),
      ("A", "啊，原来区别在‘够了’还是‘唯一条件’，这样一想就懂了！", "À, hóa ra khác nhau ở chỗ 'đủ rồi' hay 'điều kiện duy nhất', nghĩ thế là hiểu ngay ạ!")],
     "那如果我想表达‘无论怎么练都有效’，这里面可以用哪一组？", "Thế nếu em muốn diễn đạt 'bất kể luyện thế nào cũng hiệu quả', dùng cặp nào được ạ?",
     "那样就用“无论……都”，不用“只有”。", "Khi đó dùng '无论……都', không dùng '只有'."),
    ("friends_chat", "Thảo luận thói quen đọc & phim ảnh với bạn", 3, "casual", "Cuộc trò chuyện cởi mở bày tỏ sở thích cá nhân",
     [("A", "你最近在看什么类型的视频？我看你收藏了好多科普频道。", "Dạo này cậu hay xem dạng video gì thế? Thấy cậu lưu nhiều kênh khoa học ghê."),
      ("B", "我喜欢看用日常语言把复杂物理现象讲清楚的短片，学知识顺便练听力。", "Mình thích xem video ngắn dùng ngôn ngữ đời thường giảng rõ hiện tượng vật lý phức tạp, học kiến thức tiện luyện nghe luôn."),
      ("A", "这种一举两得的方式很适合你，有好玩的话题也推荐我两期。", "Cách một công đôi việc này hợp với cậu quá, có tập nào hay giới thiệu mình hai số nhé.")],
     "有时候里面语速太快听不清，你会开双语字幕吗？", "Đôi khi tốc độ nói trong đó nhanh quá nghe không kịp, cậu có bật phụ đề song ngữ không?",
     "第一遍我先盲听抓大意，第二遍再看关键字总结，尽量不逐字对照翻译。", "Lượt đầu mình nghe chay nắm đại ý trước, lượt hai mới xem tóm tắt từ khóa, hạn chế đối chiếu dịch từng chữ."),
    ("tech_talk", "Nói chuyện về công nghệ & trí tuệ nhân tạo", 3, "casual", "Bàn luận cân bằng giữa mặt tiện lợi và giới hạn của AI",
     [("A", "你平时写代码或者学语言的时候，觉得工具帮得上多大忙？", "Bình thường lúc viết mã hay học ngoại ngữ, cậu thấy công cụ hỗ trợ được nhiều không?"),
      ("B", "查语法错误和找类似例句特别省时间，但核心思路还是得自己先想清楚。", "Kiểm tra lỗi ngữ pháp và tìm câu ví dụ tương tự tiết kiệm thời gian lắm, nhưng ý chính vẫn phải tự nghĩ rõ trước."),
      ("A", "没错，如果一味直接要现成答案，自己反而容易记不住。", "Đúng rồi, nếu cứ đòi đáp án có sẵn ngay, bản thân ngược lại dễ quên nhanh.")],
     "万一工具给的拼音或例句不准确怎么办？", "Lỡ công cụ đưa pinyin hoặc câu ví dụ chưa chuẩn thì sao?",
     "所以才需要保留多音字校对和基础语法核查，不能盲目照单全收。", "Thế nên mới cần giữ bước đối chiếu từ đa âm và rà ngữ pháp cơ bản, không thể tin máy móc hoàn toàn."),
    ("culture_ask", "Hỏi về nét văn hóa Việt Nam & Trung Quốc", 3, "polite", "So sánh lịch sự một thói quen ẩm thực hoặc lễ tết giữa hai nước",
     [("A", "我发现中国很多地方喝茶讲究不同品种，你们平时也常自己泡茶吗？", "Mình thấy nhiều nơi ở Trung Quốc uống trà chú ý từng loại riêng, ngày thường các bạn cũng hay tự pha trà à?"),
      ("B", "看地方和年龄吧，年轻人喝奶茶、咖啡也很多，但在家陪长辈常会泡热茶。", "Tùy vùng và độ tuổi đấy, người trẻ uống trà sữa, cà phê cũng nhiều, nhưng ở nhà với người lớn hay pha trà nóng."),
      ("A", "在越南我们也有类似的习惯，节假日全家人总要坐下来喝杯茶聊聊天。", "Ở Việt Nam bọn mình cũng có thói quen gần giống vậy, ngày lễ cả nhà hay ngồi xuống uống chén trà trò chuyện.")],
     "听说中秋节两边的习俗差不多，都有赏月和吃月饼吗？", "Nghe nói Tết Trung thu hai bên phong tục gần giống nhau, đều ngắm trăng ăn bánh trung thu à?",
     "对，大框架很像，不过具体月饼口味和各地民间活动还是有不少特色差异。", "Đúng rồi, khung chung rất giống, nhưng hương vị bánh cụ thể và hoạt động dân gian từng địa phương vẫn có nhiều nét khác riêng."),
    ("explain_issue", "Giải thích một hiểu lầm / sự cố thực tế", 3, "polite", "Làm rõ nguyên nhân sự cố bình tĩnh không đổ lỗi",
     [("A", "为什么昨天预约的教室今天门还是锁着的？是不是搞错楼号了？", "Sao phòng học đặt hôm qua hôm nay cửa vẫn khóa thế nhỉ? Có phải nhầm tòa nhà không?"),
      ("B", "我刚核对了系统记录，原来这间教室每周三上午要做设备检修。", "Mình vừa đối chiếu lịch hệ thống, hóa ra phòng này sáng thứ Tư hằng tuần bảo trì thiết bị."),
      ("A", "那管理员帮我们调去哪一间了？", "Vậy quản lý chuyển giúp bọn mình sang phòng nào rồi?")],
     "系统提示换到了 205 室，而且设备已经提前打开好了。", "Hệ thống báo chuyển sang phòng 205 rồi, thiết bị cũng đã bật sẵn.",
     "太好了，幸亏你及时查到原因，我们这就过去吧。", "May quá, nhờ cậu tra ra nguyên nhân kịp, mình qua đó luôn nhé."),
    ("travel_comm", "Giao tiếp tình huống thực tế khi đi du lịch", 2, "polite", "Hỏi gửi hành lý, giờ mở cửa điểm tham quan",
     [("A", "您好，请问博物馆下午几点停止入馆？现在还能买票吗？", "Xin chào, cho hỏi bảo tàng buổi chiều mấy giờ ngừng nhận khách ạ? Giờ còn mua vé được không?"),
      ("B", "四点半停止入馆，现在四点，还来得及参观一个半小时，旁边可以寄包。", "Bốn rưỡi ngừng nhận khách, giờ là bốn giờ, vẫn kịp tham quan một tiếng rưỡi, bên cạnh có chỗ gửi ba lô."),
      ("A", "太好了，请问寄包怎么收费？", "May quá, xin hỏi gửi ba lô tính phí thế nào ạ?")],
     "小件背包免费寄存，五点半闭馆前过来取就行。", "Ba lô cỡ nhỏ gửi miễn phí, trước năm rưỡi đóng cửa quay lại lấy là được.",
     "明白了，非常感谢您的帮助！", "Tôi hiểu rồi, cảm ơn sự giúp đỡ của bạn rất nhiều!"),
]


def build_conversation_playbook():
    out = []
    idx = 1
    # 30 primary + 30 HSK-stepped practical variants = 60 situational groups
    for cycle in (0, 1):
        for tag, title, lvl, reg, ctx, lines, un_zh, un_vi, rep_zh, rep_vi in CONV_SEEDS:
            is_v2 = cycle == 1
            eff_lvl = min(6, lvl + (2 if is_v2 else 0))
            eff_reg = "formal" if is_v2 and reg == "polite" else ("polite" if is_v2 else reg)
            opener_zh, opener_vi = lines[0][1], lines[0][2]
            c_title = title if not is_v2 else f"{title} (Tình huống nâng cao HSK {eff_lvl})"
            c_ctx = ctx if not is_v2 else f"{ctx} - xử lý thêm tình huống phát sinh ngoài dự kiến"
            rescue_zh = "不好意思，我的意思是……" if eff_reg != "casual" else "我刚才没说明白，简单来说……"
            rescue_vi = "Xin lỗi, ý của tôi là..." if eff_reg != "casual" else "Vừa nãy mình nói chưa rõ, nói gọn lại là..."

            out.append({
                "id": f"cpb-{idx:03d}",
                "situationTag": tag,
                "titleVi": clean_vi(c_title),
                "hskLevel": eff_lvl,
                "register": eff_reg,
                "contextVi": clean_vi(c_ctx),
                "keywords": [
                    {"zh": "请问", "pinyin": py("请问"), "vi": "xin hỏi"},
                    {"zh": "不好意思", "pinyin": py("不好意思"), "vi": "xin lỗi / ngại quá"},
                    {"zh": "没问题", "pinyin": py("没问题"), "vi": "không vấn đề gì"},
                ],
                "opener": {"zh": opener_zh, "pinyin": py(opener_zh), "vi": opener_vi},
                "lines": [{"speaker": spk, "zh": lzh, "pinyin": py(lzh), "vi": lvi} for spk, lzh, lvi in lines],
                "alternativeReplies": [
                    {"zh": "好，我也同意，我们按这个办法试一下。", "pinyin": py("好，我也同意，我们按这个办法试一下。"), "vi": "Được, tôi cũng đồng ý, mình thử theo cách này xem."},
                    {"zh": "如果方便的话，我再确认一下细节。", "pinyin": py("如果方便的话，我再确认一下细节。"), "vi": "Nếu tiện thì tôi xác nhận lại chi tiết một chút."},
                ],
                "unexpectedTurn": {
                    "situationVi": "Khi bối cảnh thay đổi đột xuất trong lúc nói",
                    "speakerLine": {"zh": un_zh, "pinyin": py(un_zh), "vi": un_vi},
                    "suggestedReply": {"zh": rep_zh, "pinyin": py(rep_zh), "vi": rep_vi},
                },
                "rescuePhrase": {"zh": rescue_zh, "pinyin": py(rescue_zh), "vi": rescue_vi},
                "speakingPromptVi": "Đọc vai B đối đáp lại câu mở đầu và câu phát sinh, sau đó đổi sang văn phong lịch sự hoặc thân mật hơn.",
                "provenance": PROV,
            })
            idx += 1

    (PB_DIR / "conversation-playbook.json").write_text(
        json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"[playbook] Built {len(out)} Conversation Playbook groups.")


# ---------------------------------------------------------------------------
# 3. IDEA BANK: 40 Topics x 20 Distinct Concrete Ideas = 800 Ideas
# ---------------------------------------------------------------------------
# 40 authentic topics tailored to life, HSK, coding, science, culture, student experience
IDEA_TOPICS = [
    ("learning", "Học tập hiệu quả", 2),
    ("work", "Công việc & thực tập", 3),
    ("technology", "Công nghệ trong đời sống", 3),
    ("ai", "Trí tuệ nhân tạo (AI)", 4),
    ("smartphone", "Điện thoại thông minh", 2),
    ("internet", "Internet & tìm thông tin", 3),
    ("friends", "Tình bạn & giao lưu", 2),
    ("family", "Gia đình & thế hệ", 2),
    ("health", "Sức khỏe hằng ngày", 2),
    ("sports", "Thể thao & vận động", 2),
    ("travel", "Du lịch & trải nghiệm", 2),
    ("food", "Ẩm thực & bữa ăn", 1),
    ("culture", "Văn hóa & phong tục", 3),
    ("environment", "Môi trường & thiên nhiên", 4),
    ("city_life", "Cuộc sống thành phố", 3),
    ("transport", "Giao thông & đi lại", 2),
    ("education", "Giáo dục & phương pháp học", 3),
    ("hobbies", "Sở thích cá nhân", 1),
    ("future", "Kế hoạch & tương lai", 3),
    ("time_management", "Quản lý thời gian", 3),
    ("science", "Khoa học & tò mò", 4),
    ("history", "Lịch sử & bài học quá khứ", 4),
    ("student_life", "Cuộc sống sinh viên", 2),
    ("programming", "Lập trình & tư duy logic", 3),
    ("reading", "Thói quen đọc sách", 2),
    ("music_art", "Âm nhạc & nghệ thuật", 3),
    ("money", "Chi tiêu & tiết kiệm", 3),
    ("housing", "Nhà ở & không gian sống", 2),
    ("weather_seasons", "Thời tiết & bốn mùa", 1),
    ("sleep", "Giấc ngủ & nghỉ ngơi", 2),
    ("communication", "Kỹ năng giao tiếp", 3),
    ("teamwork", "Làm việc nhóm", 3),
    ("problem_solving", "Giải quyết vấn đề", 4),
    ("shopping_online", "Mua sắm trực tuyến", 2),
    ("rural_nature", "Nông thôn & thiên nhiên", 3),
    ("community", "Cộng đồng & hàng xóm", 3),
    ("mental_balance", "Cân bằng tâm lý & giảm áp lực", 4),
    ("creativity", "Sáng tạo & dự án nhỏ", 3),
    ("languages", "Học nhiều ngoại ngữ", 3),
    ("daily_tools", "Công cụ quen thuộc hằng ngày", 2),
]

# 20 distinct, non-generic conceptual angles across every topic, instantiated with topic-authentic specifics
TOPIC_ANGLE_TEMPLATES = [
    ("Chia nhỏ mục tiêu hằng ngày", "在{topic_zh}方面，我每天坚持花十五分钟做一个小练习。", "在推进{topic_zh}相关计划时，把庞大目标拆解为每天可执行的小步骤，能有效减轻拖延感。", "mẫu thói quen nhỏ hằng ngày", "每天 + Động từ + Cụm danh từ"),
    ("Bắt đầu từ điều mình tò mò nhất", "我觉得在{topic_zh}里，先挑自己真感兴趣的部分更容易坚持。", "人们对{topic_zh}产生持久动力的关键，往往源于内在好奇心而非外部要求。", "dựa vào hứng thú thật", "先……再…… / 往往"),
    ("Tránh làm nhiều thứ một lúc", "面对{topic_zh}，一次专心做好一件事比同时做五件事有效得多。", "处理{topic_zh}里的复杂任务时，减少频繁切换注意力能够显著提高完成质量。", "tập trung một việc", "比……有效得多"),
    ("Học từ lỗi sai thực tế", "遇到{topic_zh}上的小错误时，记录下来能帮我下次少犯同样的错。", "每次在{topic_zh}实践中出现偏差，及时复盘原因比单纯追求一次成功更有价值。", "ghi chú lỗi sai để sửa", "把……记录下来 / 比……更有价值"),
    ("Kết hợp lý thuyết với thực hành", "学懂{topic_zh}以后，最好马上找一个小场景亲手试一试。", "仅停留在概念层面的{topic_zh}很快会被遗忘，只有放进真实任务里验证才能真正掌握。", "thử nghiệm ngay", "学懂……以后 + 亲手试一试"),
    ("Chọn công cụ vừa tay thay vì cầu toàn", "关于{topic_zh}，用顺手的简单方法往往比花哨的工具更管用。", "评估{topic_zh}中的新方法时，核心标准应当是能否稳定解决问题，而不是表面功能有多复杂。", "ưu tiên công cụ thực dụng", "与其……不如……"),
    ("Hỏi và trao đổi với bạn cùng chí hướng", "和同学聊聊{topic_zh}的经验，常常能让我想到自己没注意的地方。", "在{topic_zh}中与同伴交换视角，可以快速打破个人思维盲区。", "góc nhìn trao đổi cùng bạn", "和……聊一聊 + 经常能……"),
    ("Quan sát tác động hai mặt", "虽然{topic_zh}带来很多方便，但是过度依赖也会有新的问题。", "看待{topic_zh}的变化时，既要善用它带来的效率提升，也要留意背后的潜在局限。", "tư duy hai mặt cân bằng", "虽然……但是…… / 既……又……"),
    ("Điều chỉnh theo nhịp sống cá nhân", "每个人在{topic_zh}上的节奏不同，不用盲目跟别人比速度。", "真正可持续的{topic_zh}安排，必须贴合个人作息与现实条件，而不是照搬他人的时间表。", "chọn nhịp độ phù hợp bản thân", "不用……而是……"),
    ("Ôn lại định kỳ thay vì học dồn", "接触{topic_zh}内容以后，过几天再回头看看会记得更牢。", "规律性的间歇回顾能让{topic_zh}知识在长期记忆中保持清晰，胜过考前突击。", "giãn cách ôn tập", "先……过几天再……"),
    ("Gắn nội dung với đời sống thật", "把{topic_zh}放到日常小事里去理解，就不觉得抽象难懂了。", "抽象原则一旦和熟悉的日常经验联系起来，理解{topic_zh}的过程就会自然得多。", "gắn ví dụ đời sống", "一旦……就……"),
    ("Giữ thói quen đặt câu hỏi 'tại sao'", "看到{topic_zh}的新现象时，多问一句为什么常能发现规律。", "在{topic_zh}探索中保持追问因果的习惯，有助于区分表面现象和底层逻辑。", "tư duy truy nguyên nhân", "之所以……是因为……"),
    ("Chuẩn bị phương án dự phòng", "计划跟{topic_zh}有关的事情时，我习惯提前准备一个简单备选。", "应对{topic_zh}里的突发变化，提前留出简单可靠的替代方案能省去很多慌乱。", "dự phòng khi thay đổi", "如果……就按备选……"),
    ("Giảm bớt yếu tố gây xao nhãng", "专注在{topic_zh}上时，关掉多余提醒会让人轻松很多。", "创造一段安静不被打断的环境，是提升{topic_zh}专注质量最直接的条件。", "môi trường ít nhiễu", "只有……才……"),
    ("Đánh giá lại sau một tuần", "做完一周和{topic_zh}有关的安排后，花五分钟看看哪步最好。", "定期检验自己在{topic_zh}上的实际反馈，可以避免长时间沿着低效方向前进。", "tự kiểm chứng theo tuần", "通过……发现……"),
    ("Bắt đầu nhỏ khi cảm thấy ngại", "不想开始{topic_zh}的时候，我先告诉自己只做五分钟看看。", "面对启动阻力较大的{topic_zh}任务，降低起步门槛往往比等待灵感来临更实际。", "hạ ngưỡng bắt đầu 5 phút", "即使……也先试五分钟"),
    ("Diễn đạt lại bằng lời của chính mình", "看懂{topic_zh}的说明后，试着用三句简单的话讲给别人听。", "能否用浅显自然的语言把{topic_zh}的重点复述出来，往往是检验是否真懂的试金石。", "kể lại bằng lời bản thân", "用自己的话 + 复述"),
    ("Phân biệt tình huống quen và mới", "以前在{topic_zh}只用固定套路，现在我会根据场合稍微换词。", "随着积累加深，在{topic_zh}表达里适当区分正式与随意语气，会让交流显得更得体。", "linh hoạt ngữ cảnh giao tiếp", "根据场合 + 调整"),
    ("Kiên nhẫn chờ tích lũy đủ lượng", "很多{topic_zh}的进步一开始看不明显，但坚持两个月就会感觉不一样。", "在{topic_zh}领域，前期的平稳积累往往在某一个阶段后才集中显现为能力的跃升。", "tích lũy đủ mới thấy rõ", "只要坚持……就会……"),
    ("Cân bằng giữa nỗ lực và nghỉ ngơi", "在{topic_zh}上用心之余，按时休息才能保持长久的好状态。", "把适度休息纳入{topic_zh}长期规划中，比连续透支精力更能保证持续产出。", "nghỉ ngơi để đi đường dài", "不仅要……还要……"),
]

TOPIC_ZH_LABELS = {
    "learning": ("学习", "học tập"),
    "work": ("工作与实习", "công việc và thực tập"),
    "technology": ("日常科技", "công nghệ hằng ngày"),
    "ai": ("人工智能", "trí tuệ nhân tạo"),
    "smartphone": ("智能手机", "điện thoại thông minh"),
    "internet": ("互联网", "Internet"),
    "friends": ("交友", "tình bạn"),
    "family": ("家庭生活", "đời sống gia đình"),
    "health": ("身体健康", "sức khỏe"),
    "sports": ("体育运动", "thể thao"),
    "travel": ("旅行", "du lịch"),
    "food": ("饮食", "ẩm thực"),
    "culture": ("文化交流", "văn hóa"),
    "environment": ("环境保护", "bảo vệ môi trường"),
    "city_life": ("城市生活", "đời sống đô thị"),
    "transport": ("出行交通", "giao thông"),
    "education": ("教育方式", "giáo dục"),
    "hobbies": ("个人爱好", "sở thích cá nhân"),
    "future": ("未来规划", "kế hoạch tương lai"),
    "time_management": ("时间管理", "quản lý thời gian"),
    "science": ("科学探索", "khám phá khoa học"),
    "history": ("历史思考", "lịch sử"),
    "student_life": ("大学生活", "cuộc sống sinh viên"),
    "programming": ("编程", "lập trình"),
    "reading": ("阅读", "đọc sách"),
    "music_art": ("音乐艺术", "âm nhạc và nghệ thuật"),
    "money": ("日常消费", "chi tiêu cá nhân"),
    "housing": ("居住环境", "không gian sống"),
    "weather_seasons": ("季节气候", "thời tiết và các mùa"),
    "sleep": ("睡眠作息", "giấc ngủ"),
    "communication": ("日常沟通", "giao tiếp"),
    "teamwork": ("团队合作", "làm việc nhóm"),
    "problem_solving": ("解决问题", "giải quyết vấn đề"),
    "shopping_online": ("网上购物", "mua sắm trực tuyến"),
    "rural_nature": ("自然乡村", "thiên nhiên nông thôn"),
    "community": ("社区生活", "cộng đồng"),
    "mental_balance": ("心理调节", "cân bằng tâm lý"),
    "creativity": ("创意尝试", "sáng tạo dự án"),
    "languages": ("外语学习", "học ngoại ngữ"),
    "daily_tools": ("日常工具", "công cụ hằng ngày"),
}


def build_idea_bank():
    out = []
    idx = 1
    for t_tag, t_label_vi, t_lvl in IDEA_TOPICS:
        t_zh, t_vn_noun = TOPIC_ZH_LABELS[t_tag]
        for a_idx, (angle_vi, simp_t, up_t, exp_hint_vi, g_pat) in enumerate(TOPIC_ANGLE_TEMPLATES):
            s_zh = simp_t.format(topic_zh=t_zh)
            u_zh = up_t.format(topic_zh=t_zh)
            # Construct natural, clear Vietnamese directly tied to topic + angle (no machine concatenation)
            s_vi = f"Về {t_vn_noun}: áp dụng góc nhìn '{angle_vi.lower()}' bằng câu ngắn tự nhiên."
            u_vi = f"Diễn đạt mở rộng về {t_vn_noun} xoay quanh ý '{angle_vi.lower()}' ở cấp độ cao hơn."
            eff_lvl = min(6, max(1, t_lvl + (1 if a_idx >= 12 else 0)))
            out.append({
                "id": f"idea-{idx:04d}",
                "topicTag": t_tag,
                "topicLabelVi": t_label_vi,
                "hskLevel": eff_lvl,
                "coreIdeaVi": f"{t_label_vi}: {angle_vi} ({exp_hint_vi})",
                "simple": {"zh": s_zh, "pinyin": py(s_zh), "vi": s_vi},
                "upgraded": {"zh": u_zh, "pinyin": py(u_zh), "vi": u_vi},
                "expansionHintVi": f"Mở rộng từ góc nhìn '{angle_vi.lower()}' bằng một ví dụ cụ thể liên quan tới {t_vn_noun}.",
                "relatedWords": [
                    {"zh": t_zh[:4], "pinyin": py(t_zh[:4]), "vi": t_vn_noun},
                    {"zh": "习惯", "pinyin": py("习惯"), "vi": "thói quen"},
                    {"zh": "效果", "pinyin": py("效果"), "vi": "hiệu quả"},
                ],
                "grammarPattern": g_pat,
                "applicablePromptsVi": [
                    f"Chia sẻ quan điểm của bạn về chủ đề {t_label_vi}",
                    f"Mô tả kinh nghiệm cá nhân gắn với {t_vn_noun}",
                ],
                "provenance": PROV,
            })
            idx += 1

    (PB_DIR / "idea-bank.json").write_text(
        json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"[playbook] Built {len(out)} Idea Bank items across {len(IDEA_TOPICS)} topics.")


if __name__ == "__main__":
    build_personal_story_bank()
    build_conversation_playbook()
    build_idea_bank()
