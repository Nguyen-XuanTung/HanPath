#!/usr/bin/env python3
"""
M05: Generate core curated Confusable Words & Structures dataset (public/data/confusables.json)
covering essential HSK 1-6 Vietnamese learner traps. (Expanded to 500+ in M21).
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "data" / "confusables.json"


def mk_group(
    gid: str,
    level: int,
    kind: str,
    items: list[str],
    title: str,
    sim: str,
    diff: str,
    contexts: list[tuple[str, str]],
    right_sents: list[tuple[str, str, str]],
    wrong_sents: list[tuple[str, str, str]],
    interchange: str,
    non_interchange: str,
    exceptions: str,
    drill: tuple[str, str, list[str], str, str],
) -> dict:
    return {
        "id": gid,
        "hskLevel": level,
        "kind": kind,
        "items": items,
        "title": title,
        "similarityVi": sim,
        "differencesVi": diff,
        "usageContextsVi": [{"item": it, "context": ctx} for it, ctx in contexts],
        "correctSentences": [
            {"id": f"{gid}-ok-{i+1}", "zh": z, "pinyin": p, "vi": v}
            for i, (z, p, v) in enumerate(right_sents)
        ],
        "wrongSentences": [
            {"wrongZh": w, "correctedZh": c, "explanationVi": e}
            for w, c, e in wrong_sents
        ],
        "interchangeableCasesVi": interchange,
        "nonInterchangeableCasesVi": non_interchange,
        "exceptionsNoteVi": exceptions,
        "drills": [
            {
                "id": f"{gid}-d1",
                "promptVi": drill[0],
                "sentenceWithBlank": drill[1],
                "options": drill[2],
                "answer": drill[3],
                "explanationVi": drill[4],
            }
        ],
        "provenance": {
            "sourceId": "hanpath-curated",
            "sourceVersion": "1.0",
            "verificationStatus": "automated_checked",
            "notes": "Biên soạn đối chiếu Việt Trung cho người học Việt Nam."
        },
    }


GROUPS = [
    mk_group(
        "conf-renshi-zhidao", 1, "vocabulary", ["认识", "知道"],
        "Phân biệt 认识 và 知道",
        "Đều dịch sang tiếng Việt là 'biết'.",
        "认识 nhấn mạnh việc quen biết con người, nhận diện mặt chữ hoặc từng tiếp xúc qua; 知道 nhấn mạnh việc nắm được thông tin, sự thật hay câu trả lời.",
        [("认识", "Quen biết người, nhận ra mặt chữ Hán hoặc biết một nơi chốn qua tiếp xúc."), ("知道", "Biết một tin tức, số điện thoại, thời gian hoặc lý do.")],
        [("我认识王老师。", "Wǒ rènshi Wáng lǎoshī.", "Tôi quen thầy Vương."), ("我知道明天几点上课。", "Wǒ zhīdào míngtiān jǐ diǎn shàngkè.", "Tôi biết ngày mai mấy giờ vào học.")],
        [("我知道王老师，我们常常一起吃饭。", "我认识王老师，我们常常一起吃饭。", "Khi nói quen biết và từng giao tiếp với người nào đó, dùng 认识.")],
        "Trong câu 'Tôi có biết anh ấy (nghe tên hoặc biết mặt sơ)', có thể nghe cả hai tùy ý định là 'biết thông tin về anh ta' hay 'quen biết anh ta'.",
        "Không dùng 认识 cho thông tin trừu tượng như giờ giấc, mật khẩu, kết quả; không dùng 知道 để nói lần đầu làm quen với ai (很高兴认识你).",
        "Khi nói 'nhận thức được tầm quan trọng của việc gì' ở trình độ cao hơn, 认识 còn làm danh từ hoặc đi với 到 (认识到).",
        ("Chọn từ phù hợp để làm quen với bạn mới:", "你好，很高兴____你！", ["认识", "知道"], "认识", "Khi làm quen với người khác luôn dùng 认识.")
    ),
    mk_group(
        "conf-xiang-yao", 1, "vocabulary", ["想", "要"],
        "Phân biệt 想 và 要",
        "Đều có thể diễn đạt mong muốn làm gì hoặc cần gì.",
        "想 nghiêng về ý định trong đầu, mong muốn nhẹ nhàng, lịch sự; 要 thể hiện quyết tâm rõ rệt, nhu cầu cấp bách hoặc yêu cầu trực tiếp.",
        [("想", "Muốn nhẹ nhàng, dự định, nhớ nhung ai đó hoặc suy nghĩ."), ("要", "Muốn dứt khoát, gọi món/mua đồ hoặc diễn đạt việc sắp sửa làm / cần phải làm.")],
        [("我想去中国旅游。", "Wǒ xiǎng qù Zhōngguó lǚyóu.", "Tôi muốn đi du lịch Trung Quốc."), ("我要一杯热茶，谢谢。", "Wǒ yào yì bēi rè chá, xièxie.", "Cho tôi một ly trà nóng, cảm ơn.")],
        [("他很想他的妈妈 -> không dùng 我要妈妈 nếu ý là nhớ mẹ.", "他很想他的妈妈。", "Khi mang nghĩa 'nhớ' ai đó, chỉ dùng 想.")],
        "Khi nói 'tôi muốn uống nước' với bạn bè, dùng 我想喝水 hay 我要喝水 đều tự nhiên, nhưng 我想喝水 nghe mềm mại hơn.",
        "Phủ định ý muốn dùng 不想 (không muốn); 不要 thường mang nghĩa khuyên ngăn hoặc ra lệnh ('đừng làm gì').",
        "Trong văn nói, 想要 kết hợp cả hai để tăng tính diễn cảm khi nói về mong muốn sở hữu vật gì.",
        ("Tại quán ăn, em nói với nhân viên phục vụ một cách dứt khoát:", "你好，我____一碗牛肉面。", ["要", "想"], "要", "Khi gọi món hoặc mua hàng trực tiếp thường dùng 要.")
    ),
    mk_group(
        "conf-hui-neng-keyi", 1, "vocabulary", ["会", "能", "可以"],
        "Phân biệt 会, 能 và 可以",
        "Cả ba đều có thể dịch là 'biết / có thể'.",
        "会 là kỹ năng do học mà biết; 能 là khả năng thể chất hoặc điều kiện khách quan cho phép; 可以 là sự cho phép hoặc đề xuất phương án khả thi.",
        [("会", "Biết làm nhờ học tập hoặc rèn luyện (nói tiếng Trung, bơi, lái xe)."), ("能", "Đủ sức khỏe, thời gian, điều kiện để làm; hoặc khả năng xảy ra."), ("可以", "Được phép làm (xin phép) hoặc dùng được, tạm ổn.")],
        [("我会说一点儿汉语。", "Wǒ huì shuō yìdiǎnr Hànyǔ.", "Tôi biết nói một chút tiếng Trung."), ("我今天能来上课。", "Wǒ jīntiān néng lái shàngkè.", "Hôm nay tôi có thể đến lớp học."), ("请问，这里可以拍照吗？", "Qǐngwèn, zhèlǐ kěyǐ pāizhào ma?", "Xin hỏi, ở đây có được chụp ảnh không?")],
        [("我今天会来，因为不忙了。", "我今天能来，因为不忙了。", "Có thời gian đến tham dự không phải kỹ năng học được nên dùng 能.")],
        "Trong câu hỏi xin phép hoặc nhờ vả, 能 và 可以 đôi khi thay cho nhau được (你能帮我吗 / 你可以帮我吗).",
        "Không dùng 可以 để nói về kỹ năng học được như bơi lội, nói ngoại ngữ. Phủ định của xin phép thường dùng 不可以 hoặc 不能, không dùng 不会.",
        "会 còn dùng để dự đoán khả năng xảy ra trong tương lai: 明天会下雨 (Ngày mai trời sẽ/có thể mưa).",
        ("Diễn đạt kỹ năng học mà có được:", "我妹妹____写汉字，还会说中文。", ["会", "可以"], "会", "Kỹ năng viết chữ Hán học được dùng 会.")
    ),
    mk_group(
        "conf-haishi-huozhe", 2, "vocabulary", ["还是", "或者"],
        "Phân biệt 还是 và 或者",
        "Đều dịch là 'hoặc / hay là'.",
        "还是 dùng trong câu hỏi lựa chọn (và một số câu gián tiếp mang ý phân vân); 或者 dùng trong câu trần thuật nêu các khả năng lựa chọn.",
        [("还是", "Hay là (dùng trong câu hỏi A hay B, hoặc câu có động từ biết/phân vân ở trước)."), ("或者", "Hoặc là (dùng trong câu kể bình thường).")],
        [("你喝茶还是喝咖啡？", "Nǐ hē chá háishi hē kāfēi?", "Bạn uống trà hay uống cà phê?"), ("周末我常在家看书或者听音乐。", "Zhōumò wǒ cháng zài jiā kànshū huòzhě tīng yīnyuè.", "Cuối tuần tôi thường ở nhà đọc sách hoặc nghe nhạc.")],
        [("你明天去或者后天去？", "你明天去还是后天去？", "Câu hỏi lựa chọn trực tiếp bắt buộc dùng 还是.")],
        "Không có trường hợp câu hỏi lựa chọn trực tiếp dùng 或者.",
        "Trong câu trần thuật có 'dù...hay là...' cũng dùng 还是 (不管晴天还是雨天), còn câu kể lựa chọn thông thường dùng 或者.",
        "Lưu ý trong câu gián tiếp: 我不知道他今天来还是明天来 (Tôi không biết hôm nay hay ngày mai anh ấy đến) vẫn dùng 还是 vì vế sau mang nội dung câu hỏi gián tiếp.",
        ("Hoàn thành câu hỏi lựa chọn:", "我们坐地铁去____打车去？", ["还是", "或者"], "还是", "Câu hỏi lựa chọn dùng 还是.")
    ),
    mk_group(
        "conf-zai-you", 2, "vocabulary", ["再", "又"],
        "Phân biệt 再 và 又",
        "Đều có nghĩa 'lại, lần nữa'.",
        "再 dùng cho hành động chưa xảy ra (tương lai, dự định hoặc thói quen lặp lại theo điều kiện); 又 dùng cho hành động đã lặp lại rồi (đã xảy ra) hoặc nêu thêm tình huống song song.",
        [("再", "Lại (lần tới, sau này sẽ làm lại, hoặc dùng trong lời mời 'mời làm thêm/lần nữa')."), ("又", "Lại (đã xảy ra lặp lại rồi, thường có 了 ở cuối câu; hoặc 'vừa... vừa...').")],
        [("请再说一遍。", "Qǐng zài shuō yí biàn.", "Xin hãy nói lại một lần nữa."), ("昨天刚下雨，今天又下雨了。", "Zuótiān gāng xiàyǔ, jīntiān yòu xiàyǔ le.", "Hôm qua vừa mưa, hôm nay lại mưa rồi.")],
        [("他昨天再迟到了。", "他昨天又迟到了。", "Việc hôm qua đã xảy ra lặp lại phải dùng 又.")],
        "Hiếm khi thay thế được cho nhau vì mốc thời gian (chưa xảy ra đối lập với đã xảy ra) gần như phân biệt rõ.",
        "Không dùng 又 để rủ ai làm gì ở tương lai; không dùng 再 cho sự việc đã xảy ra ở quá khứ cụ thể.",
        "Ngoại lệ hay gặp: trong câu kể thói quen có quy luật (ngày nào ăn xong lại đọc sách), có thể thấy 再 chỉ trình tự 'rồi sau đó'.",
        ("Sự việc vừa xảy ra lặp lại trong ngày hôm nay:", "真奇怪，我的手机____找不到啦！", ["又", "再"], "又", "Sự việc đã lặp lại ngay lúc nói dùng 又.")
    ),
    mk_group(
        "conf-er-liang", 1, "vocabulary", ["二", "两"],
        "Phân biệt 二 và 两",
        "Đều mang giá trị số 2.",
        "二 dùng khi đếm số, số thứ tự, số điện thoại, số thập phân, phân số, hàng đơn vị/chục; 两 dùng trước lượng từ và khi đếm số lượng vật thể, giờ (两点).",
        [("二", "Số đếm 1-2-3, số thứ tự 第二, tháng hai 二月, thứ ba 星期二, hàng chục 二十."), ("两", "Đi trực tiếp trước lượng từ (两个人, 两本书) và giờ giấc (两点).")],
        [("现在两点半。", "Xiànzài liǎng diǎn bàn.", "Bây giờ là hai giờ rưỡi."), ("我住在二楼。", "Wǒ zhù zài èr lóu.", "Tôi ở tầng hai.")],
        [("我买了二本书。", "我买了两本书。", "Trước lượng từ 本 dùng 两.")],
        "Trước đơn vị 百, 千, 万: hàng trăm có thể nói 二百 hoặc 两百; từ 千, 万 trở lên thường nói 两千, 两万.",
        "Không bao giờ nói 两月 cho tháng 2 (phải nói 二月, còn 两个月 là hai tháng); không nói 星期两.",
        "Trong cặp số ước lượng luôn nói 一两天 (một hai ngày), 两三个 (hai ba cái), không dùng 二.",
        ("Chọn từ đúng trước lượng từ:", "桌子上放着____杯咖啡。", ["两", "二"], "两", "Đứng trước lượng từ 杯 dùng 两.")
    ),
    mk_group(
        "conf-youdianr-yidianr", 2, "vocabulary", ["有点儿", "一点儿"],
        "Phân biệt 有点儿 và 一点儿",
        "Đều có chữ 点儿 chỉ mức độ nhỏ, một chút.",
        "有点儿 đứng trước tính từ/động từ tâm lý để chê hoặc nêu điều chưa như ý ('hơi...'); 一点儿 đứng sau tính từ để so sánh ('hơn một chút') hoặc đứng trước danh từ ('một ít').",
        [("有点儿", "有点儿 + Tính từ: hơi..., có chút... (thường hơi không hài lòng)."), ("一点儿", "Tính từ + 一点儿 (hơn một chút); Động từ + 一点儿 + Danh từ (một ít gì đó).")],
        [("今天的菜有点儿咸。", "Jīntiān de cài yǒudiǎnr xián.", "Món ăn hôm nay hơi mặn."), ("请给我一点儿水。", "Qǐng gěi wǒ yìdiǎnr shuǐ.", "Làm ơn cho tôi một chút nước.")],
        [("这件衣服一点儿贵。", "这件衣服有点儿贵。", "Đứng trước tính từ nhận xét 'hơi đắt' dùng 有点儿.")],
        "Không thay thế trực tiếp được vị trí ngữ pháp của nhau.",
        "Không đặt 一点儿 trước tính từ để khen hay chê; không đặt 有点儿 đứng sau tính từ trong câu mệnh lệnh hoặc so sánh.",
        "Trong câu phủ định 一点儿也/都不... (một chút cũng không), chỉ dùng 一点儿.",
        ("Đứng trước tính từ diễn đạt cảm giác hơi mệt:", "我今天____累，想早点儿休息。", ["有点儿", "一点儿"], "有点儿", "Trước tính từ 累 dùng 有点儿.")
    ),
    mk_group(
        "conf-gang-gangcai", 3, "vocabulary", ["刚", "刚才"],
        "Phân biệt 刚 và 刚才",
        "Đều chỉ sự việc vừa mới xảy ra không lâu.",
        "刚 là phó từ chỉ thời gian (đứng sau chủ ngữ, trước động từ); 刚才 là danh từ chỉ thời gian (có thể đứng trước chủ ngữ, sau chủ ngữ hoặc làm định ngữ).",
        [("刚", "Chủ ngữ + 刚 + Động từ (+ khoảng thời gian nếu muốn nói 'mới chỉ được bao lâu')."), ("刚才", "刚才 + Chủ ngữ + Động từ hoặc Chủ ngữ + 刚才 + Động từ (chỉ vài phút trước lúc nói).")],
        [("我刚到中国两天。", "Wǒ gāng dào Zhōngguó liǎng tiān.", "Tôi mới đến Trung Quốc được hai ngày."), ("刚才谁给你打电话了？", "Gāngcái shéi gěi nǐ dǎ diànhuà le?", "Lúc nãy ai gọi điện cho bạn thế?")],
        [("刚我看见他了。", "刚才我看见他了。", "Phó từ 刚 không thể đứng trước chủ ngữ 我.")],
        "Khi đặt giữa chủ ngữ và động từ cho việc xảy ra vài phút trước, cả hai có thể dùng (他刚走 / 他刚才走).",
        "Chỉ 刚才 đứng được đầu câu trước chủ ngữ và chỉ 刚才 đi được sau giới từ hoặc làm định ngữ (刚才的问题). Chỉ 刚 đi với khoảng thời gian dài tương đối như 刚毕业三年.",
        "Phủ định sau 刚才 dùng 没 (他刚才没来), còn sau 刚 hiếm khi đặt trực tiếp 不/没 ngay liền kề.",
        ("Chọn từ đặt đầu câu trước chủ ngữ:", "____外面有人找你。", ["刚才", "刚"], "刚才", "Chỉ danh từ thời gian 刚才 đứng được trước chủ ngữ.")
    ),
    mk_group(
        "conf-liaojie-lijie", 3, "vocabulary", ["了解", "理解"],
        "Phân biệt 了解 và 理解",
        "Đều có nghĩa 'hiểu'.",
        "了解 là nắm rõ thông tin, hoàn cảnh, tình hình, tính cách của người/sự việc; 理解 là thấu hiểu sâu sắc về lý lẽ, ý nghĩa, nội tâm hoặc đồng cảm.",
        [("了解", "Nắm rõ tình hình, tìm hiểu thông tin (Tôi rất hiểu tình hình công ty này)."), ("理解", "Hiểu thấu đạo lý, hiểu được cảm xúc hay quan điểm của người khác.")],
        [("我对越南文化很了解。", "Wǒ duì Yuènán wénhuà hěn liǎojiě.", "Tôi rất am hiểu về văn hóa Việt Nam."), ("谢谢你能理解我的心情。", "Xièxie nǐ néng lǐjiě wǒ de xīnqíng.", "Cảm ơn bạn đã thấu hiểu tâm trạng của tôi.")],
        [("我不太了解这道数学题的意思。", "我不太理解这道数学题的意思。", "Khi nói 'hiểu ý nghĩa / lý giải một câu hỏi hay văn bản', dùng 理解.")],
        "Khi nói 'hiểu một người' (tính cách hoặc hoàn cảnh/cảm xúc), đôi khi dùng cả hai với sắc thái hơi khác: 了解 là hiểu rõ thông tin/tính cách, 理解 là thông cảm/thấu hiểu.",
        "Không dùng 理解 để nói 'tôi muốn tìm hiểu thêm về công việc này' (我想了解一下这份工作).",
        "Trong đọc hiểu: 阅读理解 (Đọc hiểu) luôn dùng 理解.",
        ("Chọn từ phù hợp cho 'tìm hiểu tình hình':", "先____一下情况再做决定吧。", ["了解", "理解"], "了解", "Nắm bắt thông tin thực tế dùng 了解.")
    ),
    mk_group(
        "conf-faxian-faming", 4, "vocabulary", ["发现", "发明"],
        "Phân biệt 发现 và 发明",
        "Đều chỉ việc tìm ra cái mới.",
        "发现 là phát hiện ra thứ vốn đã tồn tại sẵn trong tự nhiên hoặc thực tế; 发明 là phát minh, sáng chế ra thứ trước đây chưa từng có.",
        [("发现", "Phát hiện lỗi sai, phát hiện địa điểm mới, nhận ra sự thay đổi."), ("发明", "Phát minh ra máy móc, công nghệ, sản phẩm mới.")],
        [("我发现这个词写错了。", "Wǒ fāxiàn zhège cí xiě cuò le.", "Tôi phát hiện chữ này viết sai rồi."), ("古代中国人发明了造纸术。", "Gǔdài Zhōngguórén fāmíng le zàozhǐshù.", "Người Trung Quốc cổ đại đã phát minh ra kỹ thuật làm giấy.")],
        [("科学家发明了一颗新的行星。", "科学家发现了一颗新的行星。", "Hành tinh vốn đã tồn tại trong vũ trụ nên dùng 发现.")],
        "Không thể thay thế nhau vì khác hẳn bản chất 'tìm thấy cái có sẵn' và 'tạo ra cái chưa có'.",
        "Lỗi bài viết, bí mật, hiện tượng tự nhiên luôn đi với 发现; thiết bị, phương pháp mới do con người tạo ra đi với 发明.",
        "Có thể kết hợp với tân ngữ mệnh đề: 我发现他今天很高兴 (Tôi nhận thấy hôm nay anh ấy rất vui).",
        ("Chọn từ phù hợp cho 'phát hiện ra vấn đề':", "在检查作业时，老师____了好几个错误。", ["发现", "发明"], "发现", "Nhìn ra lỗi sai sẵn có dùng 发现.")
    ),
    mk_group(
        "conf-jixu-jianchi", 4, "vocabulary", ["继续", "坚持"],
        "Phân biệt 继续 và 坚持",
        "Đều liên quan đến việc làm tiếp không dừng.",
        "继续 nhấn mạnh việc nối tiếp hành động sau khi tạm ngưng hoặc làm tiếp phần còn dang dở; 坚持 nhấn mạnh ý chí bền bỉ, không bỏ cuộc trước khó khăn.",
        [("继续", "Tiếp tục làm việc đang làm hoặc nối lại sau giờ nghỉ."), ("坚持", "Kiên trì giữ vững thói quen, nguyên tắc hoặc cố gắng dù gặp trở ngại.")],
        [("休息十分钟后，我们继续上课。", "Xiūxi shí fēnzhōng hòu, wǒmen jìxù shàngkè.", "Sau khi nghỉ 10 phút, chúng ta tiếp tục vào học."), ("学汉语最重要的是每天坚持练习。", "Xué Hànyǔ zuì zhòngyào de shì měitiān jiānchí liànxí.", "Điều quan trọng nhất khi học tiếng Trung là kiên trì luyện tập mỗi ngày.")],
        [("休息以后我们坚持开会。", "休息以后我们继续开会。", "Nối tiếp cuộc họp sau khi nghỉ giải lao dùng 继续.")],
        "Trong câu 'tiếp tục cố gắng học tập', có thể chọn 继续努力 hoặc 坚持努力 tùy muốn nhấn vào 'làm tiếp' hay 'bền bỉ không nản'.",
        "坚持 có thể mang nghĩa 'giữ vững lập trường/quan điểm' (坚持自己的意见), còn 继续 không mang nghĩa này.",
        "Sau 继续 có thể là động từ hoặc danh từ sự việc (继续工作); 坚持 cũng nhận động từ (坚持锻炼) hoặc danh từ lập trường.",
        ("Nối tiếp công việc sau giờ ăn trưa:", "吃完午饭，我还要____写报告。", ["继续", "坚持"], "继续", "Làm tiếp công việc đang dở dùng 继续.")
    ),
    mk_group(
        "conf-heshi-shihe", 3, "vocabulary", ["合适", "适合"],
        "Phân biệt 合适 và 适合",
        "Đều nghĩa là 'thích hợp, phù hợp'.",
        "合适 là tính từ, KHÔNG mang tân ngữ trực tiếp phía sau; 适合 là động từ, thường có tân ngữ đứng ngay sau nó.",
        [("合适", "Đứng cuối câu làm vị ngữ hoặc làm định ngữ (这双鞋很合适 / 合适的时间)."), ("适合", "适合 + Đối tượng/Ngữ cảnh (这双鞋很适合你 / 适合工作).")],
        [("这件衬衫的大小很合适。", "Zhè jiàn chènshān de dàxiǎo hěn héshì.", "Kích cỡ chiếc áo sơ mi này rất vừa."), ("这个工作很适合我。", "Zhège gōngzuò hěn shìhé wǒ.", "Công việc này rất hợp với tôi.")],
        [("这件衣服很合适你。", "这件衣服很适合你。", "合适 là tính từ nên không gắn trực tiếp tân ngữ 你 ở phía sau.")],
        "Nếu bỏ tân ngữ phía sau, đôi khi chuyển thành 对我来说很合适 (cũng tương đương 很适合我).",
        "Không bao giờ viết 合适 + Danh từ người/vật làm tân ngữ; cũng không hỏi 合适吗 khi muốn có tân ngữ theo sau.",
        "适合 có thể đi với phó từ mức độ (很适合, 非常适合) giống tính từ nhưng vẫn giữ chức năng mang tân ngữ.",
        ("Chọn từ đứng trước tân ngữ 'tôi':", "我觉得北京的天气很____我。", ["适合", "合适"], "适合", "Có tân ngữ 我 ngay phía sau phải dùng động từ 适合.")
    ),
    mk_group(
        "conf-tongguo-jingguo", 4, "vocabulary", ["通过", "经过"],
        "Phân biệt 通过 và 经过",
        "Đều có thể dịch là 'thông qua, trải qua, đi qua'.",
        "通过 nhấn mạnh dùng phương tiện/cách thức nào đó để đạt kết quả, hoặc thi đỗ/thông qua đề án; 经过 nhấn mạnh quá trình trải qua thời gian, địa điểm hoặc sự việc.",
        [("通过", "Thông qua phương pháp/kênh trung gian (通过网络), thi đỗ (通过考试), đi xuyên qua."), ("经过", "Đi ngang qua một nơi (经过银行), trải qua quá trình (经过努力), danh từ 'quá trình/diễn biến'.")],
        [("我通过朋友认识了这位老师。", "Wǒ tōngguò péngyou rènshi le zhè wèi lǎoshī.", "Tôi quen biết thầy giáo này qua một người bạn."), ("每天上班我都要经过那个公园。", "Měitiān shàngbān wǒ dōu yào jīngguò nàge gōngyuán.", "Mỗi ngày đi làm tôi đều đi ngang qua công viên đó.")],
        [("经过网购买东西很方便。", "通过网购买东西很方便。", "Dùng phương tiện, kênh cách thức để làm gì ưu tiên dùng 通过.")],
        "Trong cụm 'sau một thời gian nỗ lực' (经过/通过一段时间的努力), cả hai đều dùng được.",
        "Chỉ 通过 dùng cho 'thi đậu kỳ thi / phê duyệt dự án' (通过HSK四级); chỉ 经过 làm danh từ nghĩa là 'đầu đuôi sự việc' (事情的经过).",
        "Nếu nói đi ngang qua cửa hàng bên ngoài mà không vào, dùng 经过.",
        ("Khi nói về việc thi đạt kỳ thi:", "他努力学习半年，终于____了HSK四级考试。", ["通过", "经过"], "通过", "Thi đạt, vượt qua kỳ thi dùng 通过.")
    ),
    mk_group(
        "conf-benlai-yuanlai", 4, "vocabulary", ["本来", "原来"],
        "Phân biệt 本来 và 原来",
        "Đều dịch là 'vốn dĩ, ban đầu'.",
        "本来 nhấn mạnh điều vốn như thế theo dự kiến hoặc bản chất nhưng thực tế lại đổi khác; 原来 ngoài nghĩa 'trước đây' còn có nghĩa đặc biệt 'hóa ra là' khi vừa vỡ lẽ ra sự thật.",
        [("本来", "Dự định ban đầu hoặc bản chất vốn có (本来我打算去，可是下雨了)."), ("原来", "Trước đây từng là (原来住在这里) hoặc 'hóa ra là vậy' (原来如此).")],
        [("我本来想早点儿睡，结果忙到十二点。", "Wǒ běnlái xiǎng zǎodiǎnr shuì, jiéguǒ máng dào shí'èr diǎn.", "Tôi vốn định ngủ sớm, kết quả bận đến 12 giờ."), ("哦，原来你就是小王的姐姐！", "Ò, yuánlái nǐ jiùshì Xiǎo Wáng de jiějie!", "Ồ, hóa ra chị chính là chị gái của Tiểu Vương!")],
        [("本来是你拿错了我的伞！", "原来是你拿错了我的伞！", "Khi mới nhận ra sự thật (hóa ra là), chỉ dùng 原来.")],
        "Khi kể về một kế hoạch cũ nay đã đổi (我本来/原来打算去北京), cả hai thường dùng thay nhau được.",
        "原来 làm định ngữ nghĩa 'cũ, ban đầu' (原来的计划 = kế hoạch ban đầu), còn 本来 ít khi đứng trước 的 theo cách này.",
        "Cụm 本来就... thường dùng để nhấn mạnh tính đương nhiên (这件事本来就很难 = Việc này vốn dĩ đã khó rồi).",
        ("Diễn đạt sự ngạc nhiên khi vừa vỡ lẽ:", "____今天放假，难怪学校里没有人。", ["原来", "本来"], "原来", "Nghĩa 'hóa ra là' chỉ dùng 原来.")
    ),
    mk_group(
        "conf-chadianr-chabuduo", 4, "vocabulary", ["差点儿", "差不多"],
        "Phân biệt 差点儿 và 差不多",
        "Đều chứa yếu tố 差 (chênh lệch, thiếu) nên người học dễ nhầm hình thức.",
        "差点儿 nghĩa là 'suýt nữa thì' (việc chưa thực sự xảy ra, hoặc suýt lỡ); 差不多 nghĩa là 'gần như, xấp xỉ, tương đương nhau'.",
        [("差点儿", "差点儿 + Động từ (+ 了): suýt nữa thì làm sao."), ("差不多", "Gần giống nhau, xấp xỉ khoảng chừng (价格差不多 / 差不多十点).")],
        [("今天早上我差点儿迟到了。", "Jīntiān zǎoshang wǒ chàdiǎnr chídào le.", "Sáng nay tôi suýt nữa thì đi muộn."), ("这两本书的价格差不多。", "Zhè liǎng běn shū de jiàgé chàbuduō.", "Giá của hai quyển sách này xấp xỉ nhau.")],
        [("我和他的汉语水平差点儿。", "我和他的汉语水平差不多。", "So sánh ngang bằng gần giống nhau dùng 差不多.")],
        "Không thay thế nhau vì 差点儿 nói về sự việc suýt xảy ra, còn 差不多 nói về mức độ gần tương đương.",
        "Lưu ý quy tắc thực tế với 差点儿: với việc xấu (迟到, 摔倒), 差点儿迟到 và 差点儿没迟到 trong khẩu ngữ đều có thể mang nghĩa 'suýt muộn (nhưng may chưa muộn)'; còn với việc tốt mong muốn (考上 = đỗ), 差点儿没考上 là 'suýt nữa thì trượt' (tức là đã đỗ).",
        "Không đặt 差点儿 làm định ngữ trực tiếp như tính từ.",
        ("Chọn từ đúng nghĩa 'xấp xỉ, gần bằng':", "从我家到公司坐车____要半个小时。", ["差不多", "差点儿"], "差不多", "Ước lượng thời gian khoảng chừng dùng 差不多.")
    ),
    mk_group(
        "conf-jingchang-wangwang", 4, "vocabulary", ["经常", "往往"],
        "Phân biệt 经常 và 往往",
        "Đều chỉ tần suất 'thường xuyên, hay'.",
        "经常 dùng cho thói quen, tần suất lặp lại thuần túy (kể cả tương lai hoặc câu hỏi/phủ định); 往往 dùng để đúc kết quy luật xảy ra kèm điều kiện hay hoàn cảnh cụ thể (chỉ dùng ở hiện tại/quá khứ).",
        [("经常", "Thường xuyên (tính khách quan cao, dùng được trong câu phủ định 不经常 và tương lai 以后经常)."), ("往往", "Thường hay (nêu quy luật rút ra từ kinh nghiệm: cứ hễ A thì thường B).")],
        [("我经常去图书馆看书。", "Wǒ jīngcháng qù tǔshūguǎn kànshū.", "Tôi thường xuyên đến thư viện đọc sách."), ("夏天这里下午往往会下阵雨。", "Xiàtiān zhèlǐ xiàwǔ wǎngwǎng huì xià zhènyǔ.", "Mùa hè ở đây buổi chiều thường có mưa rào.")],
        [("他以后往往来这里学习。", "他以后经常来这里学习。", "Không dùng 往往 cho dự định tương lai hoặc lời khuyên.")],
        "Trong câu nhận xét thói quen quá khứ/hiện tại có bối cảnh cụ thể, 经常 cũng có thể thay cho 往往 nhưng sắc thái rút ra quy luật yếu hơn.",
        "Không dùng 往往 trong câu phủ định (không nói 不往往) và không dùng để khuyên ai đó (你应该经常练习, không dùng 往往).",
        "经常 có thể làm định ngữ (经常性的工作), 往往 thì không.",
        ("Phó từ dùng được trong câu khuyên nhủ tương lai:", "希望你以后____来越南玩。", ["经常", "往往"], "经常", "Không dùng 往往 cho mong muốn tương lai.")
    ),
    mk_group(
        "conf-bangmang-bangzhu", 2, "vocabulary", ["帮忙", "帮助"],
        "Phân biệt 帮忙 và 帮助",
        "Đều có nghĩa 'giúp đỡ'.",
        "帮忙 là động từ ly hợp (tự nó mang ý 'giúp việc bận'), KHÔNG đặt tân ngữ người ngay sau 帮忙; 帮助 là động từ bình thường, đặt tân ngữ người ngay phía sau được.",
        [("帮忙", "Dùng đứng một mình hoặc tách thành 帮 + Người + 忙 / 帮个忙."), ("帮助", "帮助 + Người (+ làm gì) hoặc làm danh từ 'sự giúp đỡ'.")],
        [("你能帮我一个忙吗？", "Nǐ néng bāng wǒ yí ge máng ma?", "Bạn có thể giúp tôi một việc không?"), ("老师经常帮助我们学习汉语。", "Lǎoshī jīngcháng bāngzhù wǒmen xuéxí Hànyǔ.", "Thầy cô thường giúp chúng tôi học tiếng Trung.")],
        [("谢谢你帮忙我。", "谢谢你帮助我。", "Hoặc sửa thành 谢谢你帮我的忙. Không nói 帮忙我.")],
        "Có thể đổi qua lại bằng cách sửa cấu trúc: 谢谢你的帮助 = 谢谢你帮忙.",
        "Không viết 帮忙 + Tân ngữ người ở sau.",
        "Đây là mẫu động từ ly hợp điển hình cần nhớ sớm từ HSK 2-3 (tương tự 见面, 睡觉).",
        ("Chọn cấu trúc đúng khi có tân ngữ 'tôi' ngay phía sau:", "遇到困难的时候，朋友们总是____我。", ["帮助", "帮忙"], "帮助", "帮助 mang trực tiếp tân ngữ 我 phía sau.")
    ),
    mk_group(
        "conf-yijing-cengjing", 3, "vocabulary", ["已经", "曾经"],
        "Phân biệt 已经 và 曾经",
        "Đều nói về việc diễn ra trước hiện tại.",
        "已经 nhấn mạnh kết quả hoặc trạng thái đã đạt được tính tới thời điểm đang xét ('đã... rồi'); 曾经 nhấn mạnh trải nghiệm từng xảy ra trong quá khứ (hiện tại thường không còn nữa hoặc kể lại kinh nghiệm).",
        [("已经", "Đã xong, đã đến mức nào đó (thường đi với 了)."), ("曾经", "Đã từng (thường đi với 过).")],
        [("现在已经十一点了，快睡吧。", "Xiànzài yǐjīng shíyī diǎn le, kuài shuì ba.", "Bây giờ đã 11 giờ rồi, ngủ mau đi."), ("我曾经在北京生活过三年。", "Wǒ céngjīng zài Běijīng shēnghuó guo sān nián.", "Tôi từng sống ở Bắc Kinh ba năm.")],
        [("我曾经十一点了。", "现在已经十一点了。", "Không dùng 曾经 để báo thời điểm hiện tại hay tuổi tác đã đạt tới.")],
        "Với hành động quá khứ hoàn tất kiểu 'Tôi đã từng đọc quyển sách này', nếu dùng 过 thì 已经 và 曾经 có thể xuất hiện nhưng trọng tâm khác: 已经看过 nhấn mạnh 'xem xong rồi', 曾经看过 nhấn mạnh 'từng có trải nghiệm ấy'.",
        "Không dùng 曾经 cho sự việc vẫn đang tiếp tục kéo dài như 已经下雨三个小时了 (đã mưa được 3 tiếng rồi).",
        "Phủ định kinh nghiệm dùng 没(有)...过, không nói 不曾经.",
        ("Diễn tả trải nghiệm quá khứ từng có:", "他____学过两年日语，现在改学汉语了。", ["曾经", "已经"], "曾经", "Kể lại trải nghiệm từng xảy ra trong quá khứ dùng 曾经...过.")
    ),
    mk_group(
        "conf-juede-renwei", 3, "vocabulary", ["觉得", "认为"],
        "Phân biệt 觉得 và 认为",
        "Đều có thể dịch là 'thấy, cho rằng, nghĩ là'.",
        "觉得 nghiêng về cảm giác chủ quan, nhận xét tự nhiên hằng ngày (nóng, ngon, vui); 认为 nghiêng về đánh giá lý trí, quan điểm nghiêm túc hoặc phân tích vấn đề.",
        [("觉得", "Cảm thấy về mặt cảm giác, tâm trạng hoặc ý kiến nhẹ nhàng trong khẩu ngữ."), ("认为", "Cho rằng, nhận định (thường trong thảo luận, bài nghị luận, phỏng vấn).")],
        [("我觉得今天的风有点儿冷。", "Wǒ juéde jīntiān de fēng yǒudiǎnr lěng.", "Tôi thấy gió hôm nay hơi lạnh."), ("专家认为，保护环境需要每个人的参与。", "Zhuānjiā rènwéi, bǎohù huánjìng xūyào měi ge rén de cānyù.", "Chuyên gia cho rằng bảo vệ môi trường cần sự tham gia của mỗi người.")],
        [("我认为头很疼。", "我觉得头很疼。", "Cảm giác đau đầu là cảm nhận cơ thể, dùng 觉得.")],
        "Khi nêu ý kiến nhẹ nhàng như 'Tôi thấy kế hoạch này tốt', dùng 我觉得 hay 我认为 đều hợp lý, nhưng 认为 trang trọng hơn.",
        "Không dùng 认为 cho cảm giác thể chất (lạnh, đói, buồn ngủ, thấy ngon).",
        "Không dùng 觉得 trong báo cáo khoa học hoặc lập luận trang trọng ở HSK 5-6 khi muốn nêu luận điểm chính thức.",
        ("Diễn tả cảm nhận cơ thể hoặc vị giác:", "这碗牛肉面我____非常香。", ["觉得", "认为"], "觉得", "Cảm nhận vị ngon dùng 觉得.")
    ),
    mk_group(
        "conf-suiran-jinguan", 4, "structure", ["虽然……但是……", "尽管……但是……"],
        "Phân biệt 虽然……但是…… và 尽管……但是……",
        "Cả hai đều là cấu trúc nhượng bộ 'tuy/mặc dù... nhưng...'.",
        "虽然 trung tính và dùng rộng rãi nhất trong cả nói lẫn viết; 尽管 nhấn mạnh mức độ nhượng bộ cao hơn ('dẫu cho có như vậy đi nữa'), sắc thái văn viết hoặc lập luận rõ hơn.",
        [("虽然……但是……", "Tuy... nhưng... thông dụng ở mọi tình huống từ HSK 2 trở lên."), ("尽管……但是……", "Dẫu cho... nhưng vẫn... (nhấn mạnh sự đối lập hoặc mức độ khó khăn cao hơn).")],
        [("虽然下雨了，但是我还是去跑步。", "Suīrán xiàyǔ le, dànshì wǒ háishi qù pǎobù.", "Tuy trời mưa nhưng tôi vẫn đi chạy bộ."), ("尽管困难很多，他依然没有放弃。", "Jǐnguǎn kùnnan hěn duō, tā yīrán méiyǒu fàngqì.", "Dẫu khó khăn rất nhiều, anh ấy vẫn không bỏ cuộc.")],
        [("虽然你去不去，我都支持你。", "不管你去不去，我都支持你。", "Khi vế trước là hai khả năng lựa chọn (có đi hay không), phải dùng 不管/无论, không dùng 虽然 hay 尽管.")],
        "Trong phần lớn câu nhượng bộ có sự thật đã rõ, 虽然 và 尽管 thay cho nhau được nếu điều chỉnh ngữ khí.",
        "Cần nhớ 尽管 khi đứng một mình làm động từ/phó từ còn có nghĩa 'cứ tự nhiên, đừng ngại' (有什么问题尽管问 = Có câu hỏi gì cứ tự nhiên hỏi).",
        "Không gộp chung với 不管 khi chưa xác định tình huống có thật.",
        ("Chọn liên từ nhượng bộ hợp lý cho câu có sự thật đối lập:", "____工作很忙，他还是每天陪孩子读书。", ["虽然", "不管"], "虽然", "Sự việc 'bận rộn' là thực tế cụ thể nên dùng 虽然 (hoặc 尽管), không dùng 不管.")
    ),
]


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(GROUPS, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[M05] Wrote {len(GROUPS)} curated confusable groups to {OUT}")


if __name__ == "__main__":
    main()
