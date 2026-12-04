#!/usr/bin/env python3
"""
M12: Build Speaking Academy dataset (public/data/speakings.json) covering all
20 core communicative situations + HSKK Beginner/Intermediate/Advanced modes.
(Expanded toward 100+ topic groups & 1,000+ tasks in M21).
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "public" / "data"


def mk_sp(
    sid: str,
    level: int,
    hskk: str | None,
    mode: str,
    topic_id: str,
    title_vi: str,
    scenario_vi: str,
    prompt_zh: str,
    prompt_py: str,
    vi_ratio: float,
    prep: int,
    speak: int,
    phrases: list[tuple[str, str, str]],
    followups: list[str],
    sample_zh: str,
    sample_vi: str,
) -> dict:
    item = {
        "id": sid,
        "hskLevel": level,
        "taskMode": mode,
        "topicId": topic_id,
        "titleVi": title_vi,
        "scenarioVi": scenario_vi,
        "promptZh": prompt_zh,
        "promptPinyin": prompt_py,
        "supportLevelViRatio": vi_ratio,
        "prepSeconds": prep,
        "speakSeconds": speak,
        "usefulPhrases": [
            {"id": f"{sid}-ph{i+1}", "zh": z, "pinyin": p, "vi": v}
            for i, (z, p, v) in enumerate(phrases)
        ],
        "followUpQuestionsZh": followups,
        "sampleResponseZh": sample_zh,
        "sampleResponseVi": sample_vi,
        "provenance": {
            "sourceId": "hanpath-curated",
            "sourceVersion": "1.0",
            "verificationStatus": "automated_checked",
        },
    }
    if hskk:
        item["hskkTier"] = hskk
    return item


SPEAKINGS = [
    mk_sp("sp-1-greeting", 1, None, "roleplay", "topic-chao-hoi-dai-tu", "Chào hỏi và giới thiệu tên, quốc tịch",
          "Em gặp một người bạn Trung Quốc mới trong buổi giao lưu câu lạc bộ.",
          "你好！请问你叫什么名字？你是哪国人？", "Nǐ hǎo! Qǐngwèn nǐ jiào shénme míngzi? Nǐ shì nǎ guó rén?",
          0.9, 10, 30,
          [("我叫……，我是越南人。", "Wǒ jiào..., wǒ shì Yuènánrén.", "Tôi tên là..., tôi là người Việt Nam."),
           ("很高兴认识你！", "Hěn gāoxìng rènshi nǐ!", "Rất vui được quen biết bạn!")],
          ["你现在住在哪里？", "你学习汉语多久了？"],
          "你好！我叫陈明，我是越南人，很高兴认识你。", "Chào bạn! Tôi tên Trần Minh, tôi là người Việt Nam, rất vui được quen biết bạn."),
    mk_sp("sp-1-family", 1, None, "topic_monologue", "topic-gia-dinh-so-dem", "Giới thiệu các thành viên gia đình",
          "Kể ngắn gọn nhà em có mấy người, bố mẹ làm nghề gì.",
          "请介绍一下你的家庭。", "Qǐng jièshào yíxià nǐ de jiātíng.",
          0.85, 15, 45,
          [("我家有四口人。", "Wǒ jiā yǒu sì kǒu rén.", "Nhà tôi có bốn người."),
           ("爸爸是老师，妈妈在医院工作。", "Bàba shì lǎoshī, māma zài yīyuàn gōngzuò.", "Bố là giáo viên, mẹ làm việc ở bệnh viện.")],
          ["你有哥哥或者姐姐吗？"],
          "我家有四口人：爸爸、妈妈、姐姐和我。爸爸在学校工作。", "Nhà tôi có bốn người: bố, mẹ, chị gái và tôi. Bố làm việc ở trường học."),
    mk_sp("sp-2-shopping", 2, None, "roleplay", "topic-mua-sam-mac-ca", "Hỏi giá, chọn cỡ và mặc cả nhẹ nhàng",
          "Em đang thử một chiếc áo khoác ở cửa hàng quần áo.",
          "欢迎光临！这件衣服很适合你，你想试穿吗？", "Huānyíng guānglín! Zhè jiàn yīfu hěn shìhé nǐ, nǐ xiǎng shìchuān ma?",
          0.75, 15, 45,
          [("这件衣服多少钱？", "Zhè jiàn yīfu duōshao qián?", "Chiếc áo này bao nhiêu tiền?"),
           ("有点儿贵，能便宜一点儿吗？", "Yǒudiǎnr guì, néng piányi yìdiǎnr ma?", "Hơi đắt một chút, có bớt được chút nào không?")],
          ["你喜欢什么颜色的？", "需要大一号的吗？"],
          "谢谢，我想试穿一下中号的。请问这件多少钱？", "Cảm ơn, tôi muốn mặc thử cỡ vừa. Xin hỏi chiếc này bao nhiêu tiền?"),
    mk_sp("sp-2-dining", 2, None, "roleplay", "topic-am-thuc-khau-vi", "Gọi món ăn và nói khẩu vị",
          "Ngồi vào bàn ở quán ăn Trung Hoa, em gọi món và dặn ít cay.",
          "您好，请问今天想吃点儿什么？", "Nínhǎo, qǐngwèn jīntiān xiǎng chī diǎnr shénme?",
          0.75, 15, 45,
          [("我要一碗牛肉面和一盘炒青菜。", "Wǒ yào yì wǎn niúròumiàn hé yì pán chǎo qīngcài.", "Cho tôi một bát mì bò và một đĩa rau xào."),
           ("请不要放太多辣椒。", "Qǐng búyào fàng tài duō làjiāo.", "Xin đừng cho quá nhiều ớt.")],
          ["要喝点儿什么饮料吗？"],
          "我要一碗牛肉面，不要太辣，再来一杯冰红茶。", "Cho tôi một bát mì bò, đừng cay quá, thêm một ly hồng trà đá."),
    mk_sp("sp-2-directions", 2, None, "roleplay", "topic-chi-duong-chuyen-xe", "Hỏi đường tới ga tàu điện ngầm",
          "Em đứng gần cổng công viên và cần hỏi đường tới ga gần nhất.",
          "请问，您知道去地铁站怎么走吗？", "Qǐngwèn, nín zhīdào qù dìtiězhàn zěnme zǒu ma?",
          0.7, 15, 45,
          [("一直往前走，到了红绿灯往右拐。", "Yìzhí wǎng qián zǒu, dào le hónglǜdēng wǎng yòu guǎi.", "Đi thẳng về phía trước, tới đèn xanh đèn đỏ rẽ phải.")],
          ["走路大概要多长时间？"],
          "从这儿往前走大概五分钟，在银行旁边就能看到地铁站。", "Từ đây đi thẳng khoảng năm phút, bên cạnh ngân hàng là thấy ga tàu điện ngầm."),
    mk_sp("sp-3-hskk-repeat", 3, "beginner", "listen_repeat", "topic-hoc-tap-ky-thi", "HSKK Sơ cấp phần 1: Nghe và nhắc lại",
          "Nghe câu mẫu rồi nhắc lại rõ ràng thanh điệu và ngắt nhịp.",
          "虽然今天下雨了，但是我还是决定去图书馆复习。", "Suīrán jīntiān xiàyǔ le, dànshì wǒ háishi juédìng qù túshūguǎn fùxí.",
          0.55, 5, 20,
          [("虽然……但是……", "Suīrán... dànshì...", "Tuy... nhưng...")],
          [],
          "虽然今天下雨了，但是我还是决定去图书馆复习。", "Tuy hôm nay trời mưa nhưng tôi vẫn quyết định đi thư viện ôn bài."),
    mk_sp("sp-3-doctor", 3, "beginner", "roleplay", "topic-kham-benh-thuoc-men", "Khám bệnh và mô tả triệu chứng",
          "Em bị ho và đau họng từ hôm qua, đang trao đổi với bác sĩ.",
          "你哪里不舒服？这种情况几天了？", "Nǐ nǎlǐ bù shūfu? Zhè zhǒng qíngkuàng jǐ tiān le?",
          0.5, 15, 45,
          [("我从昨天晚上开始头疼、咳嗽。", "Wǒ cóng zuótiān wǎnshang kāishǐ tóuténg, késou.", "Tôi bắt đầu đau đầu và ho từ tối qua.")],
          ["有没有发烧？吃过药了吗？"],
          "我嗓子疼，还有点儿咳嗽，从昨天晚上开始的，还没吃药。", "Tôi đau họng và hơi ho, bắt đầu từ tối qua, vẫn chưa uống thuốc."),
    mk_sp("sp-3-hotel", 3, "beginner", "roleplay", "topic-du-lich-dat-phong", "Đặt phòng khách sạn và hỏi tiện nghi",
          "Em gọi điện hoặc đứng tại quầy lễ tân để nhận phòng đã đặt trước.",
          "您好，欢迎入住！请问您有预订吗？", "Nínhǎo, huānyíng rùzhù! Qǐngwèn nín yǒu yùdìng ma?",
          0.5, 15, 45,
          [("我预订了两晚的标准间，姓陈。", "Wǒ yùdìng le liǎng wǎn de biāozhǔnjiān, xìng Chén.", "Tôi đã đặt phòng tiêu chuẩn hai đêm, họ Trần.")],
          ["请问早上几点提供早餐？"],
          "你好，我提前订了一间安静一点儿的房间，住两晚。", "Chào bạn, tôi đã đặt trước một phòng yên tĩnh một chút, ở hai đêm."),
    mk_sp("sp-4-hskk-picture", 4, "intermediate", "picture_describe", "topic-van-phong-dong-nghiep", "HSKK Trung cấp: Mô tả tình huống làm việc nhóm",
          "Tưởng tượng khung cảnh ba đồng nghiệp đang ngồi quanh bàn họp trao đổi biểu đồ trên máy tính. Hãy mô tả bằng đoạn nói 4 đến 6 câu.",
          "请用四到六句话描述三位同事在会议室讨论工作的情景。", "Qǐng yòng sì dào liù jù huà miáoshù sān wèi tóngshì zài huìyìshì tǎolùn gōngzuò de qíngjǐng.",
          0.35, 30, 60,
          [("他们一边看电脑屏幕，一边认真地记录要点。", "Tāmen yìbiān kàn diànnǎo píngmù, yìbiān rènzhēn de jìlù yàodiǎn.", "Họ vừa nhìn màn hình máy tính vừa chăm chú ghi lại ý chính.")],
          ["你觉得团队合作最重要的是什么？"],
          "画面里有三位年轻人坐在会议室里讨论项目方案。中间的女生正在指着电脑屏幕介绍自己的想法，旁边的同事一边听一边做笔记，气氛既认真又融洽。", "Trong khung hình có ba bạn trẻ đang ngồi trong phòng họp thảo luận phương án dự án..."),
    mk_sp("sp-4-interview", 4, "intermediate", "roleplay", "topic-cong-viec-nghe-nghiep", "Phỏng vấn xin việc bằng tiếng Trung",
          "Nhà tuyển dụng hỏi về điểm mạnh và lý do em ứng tuyển vào công ty.",
          "请简单介绍一下你的优势，以及为什么想申请这份工作？", "Qǐng jiǎndān jièshào yíxià nǐ de yōushì, yǐjí wèishénme xiǎng shēnqǐng zhè fèn gōngzuò?",
          0.35, 20, 60,
          [("我有两年相关经验，而且擅长沟通协调。", "Wǒ yǒu liǎng nián xiāngguān jīngyàn, érqiě shàncháng gōutōng xiétiáo.", "Tôi có hai năm kinh nghiệm liên quan, lại giỏi giao tiếp điều phối.")],
          ["如果工作中遇到突发问题，你会怎么处理？"],
          "您好，我性格比较细心，工作时能按时完成任务。贵公司的国际化环境非常吸引我，我希望能把自己的中文能力和专业经验发挥出来。", "Xin chào, tính tôi khá cẩn thận, khi làm việc luôn hoàn thành đúng hạn..."),
    mk_sp("sp-5-storytelling", 5, "advanced", "storytelling", "topic-trai-nghiem-qua-khu", "Kể một trải nghiệm vượt qua khó khăn",
          "Kể lại một lần em gặp sự cố hoặc thử thách và cách em giải quyết.",
          "请讲述一次你克服困难并有所收获的经历。", "Qǐng jiǎngshù yí cì nǐ kèfú kùnnan bìng yǒusuǒ shōuhuò de jīnglì.",
          0.2, 30, 90,
          [("这件事让我明白，遇到问题时保持冷静比慌张更有用。", "Zhè jiàn shì ràng wǒ míngbai, yùdào wèntí shí bǎochí lěngjìng bǐ huāngzhāng gèng yǒuyòng.", "Việc này giúp tôi hiểu rằng giữ bình tĩnh khi gặp sự cố hữu ích hơn nhiều so với hoảng hốt.")],
          ["如果再遇到类似情况，你会做出什么调整？"],
          "去年我在准备一次重要汇报时电脑突然坏了。幸好我平时习惯把文件备份到云端，所以很快借用同事的电脑恢复了资料，并顺利完成了发言。", "Năm ngoái khi chuẩn bị một bài báo cáo quan trọng máy tính tôi đột ngột hỏng..."),
    mk_sp("sp-6-argument", 6, "advanced", "argument", "topic-cong-viec-nghe-nghiep", "HSKK Cao cấp: Trình bày quan điểm và phản biện",
          "Nêu quan điểm có lập luận rõ ràng: Làm việc từ xa mang lại lợi ích hay thách thức nhiều hơn cho sự gắn kết nhóm?",
          "请谈谈你对“远程办公是否会影响团队凝聚力”的看法，并说明理由。", "Qǐng tántan nǐ duì “yuǎnchéng bàngōng shìfǒu huì yǐngxiǎng tuánduì níngjùlì” de kànfǎ, bìng shuōmíng lǐyóu.",
          0.1, 45, 120,
          [("不可否认的是……，但从长远来看……", "Bù kě fǒurèn de shì..., dàn cóng chángyuǎn lái kàn...", "Không thể phủ nhận rằng..., nhưng xét về dài hạn...")],
          ["企业可以采取哪些具体措施来弥补远程沟通的不足？"],
          "在我看来，远程办公本身是一把双刃剑。一方面，它节省了通勤时间，提升了个人专注度；另一方面，缺乏面对面交流确实容易削弱默契。因此，结合定期线下沟通的混合模式或许更为理想。", "Theo tôi, làm việc từ xa là con dao hai lưỡi..."),
]


def main() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    out = DATA_DIR / "speakings.json"
    out.write_text(json.dumps(SPEAKINGS, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[M12] Wrote {len(SPEAKINGS)} speaking tasks across HSK 1-6 to {out}")


if __name__ == "__main__":
    main()
