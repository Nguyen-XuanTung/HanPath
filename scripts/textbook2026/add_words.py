"""Words and senses that 新HSK教程3 teaches and the HSK 1-6 data did not have.

- public/data/vocab/extra.json: entries outside the HSK 1-6 lists (服务台, 哈哈, 充电宝, and 联欢 from levels 7-9).
  IDs follow the syllabus number where there is one (联欢 is 7974 in the 2025 syllabus); the others use 11001+, past the
  11,000 numbered syllabus words, so they can never meet a syllabus word.
- Senses the lessons and their practice dialogues use: 开 "kê (thuốc)" (v-97-s4), 错 "lỗi" as a noun (v-326-s3),
  上/下 "trước"/"sau" before 次, 个星期, 个月 (v-175-s3, v-226-s4), 回 "trả lời, gọi lại" (v-81-s3), and the meanings
  of three points the book teaches: 看起来/看上去 (v-418-s3, v-427-s2), 一会儿……一会儿…… (v-471-s3) and 从……起
  (v-801-s3). In hsk1/hsk2/hsk3.json and hsk-all.json.

Idempotent: a second run changes nothing. Each file keeps its JSON layout.
Run: python scripts/textbook2026/add_words.py
"""
import json
import os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "public", "data", "vocab")
SOURCE = {"sourceId": "hanpath-textbook-2026", "sourceVersion": "2026-12", "verificationStatus": "automated_checked",
          "notes": "Soạn cho từ mới của 新HSK教程3 (2026) chưa có trong dữ liệu HSK 1-6; chưa có người bản ngữ duyệt."}


def ex(id_, zh, py, vi, kind):
    return {"id": id_, "zh": zh, "pinyin": py, "vi": vi, "level": 3, "register": "neutral", "kind": kind}


def entry(id_, n, w, py, numbered, plain, hv, pos, posvi, vi, senses, ca, tip, colloc, measure, position, nuance, mistake, examples, label):
    exs = [ex(f"{id_}-ex{k}", *e) for k, e in enumerate(examples, 1)]
    return {
        "antonyms": [], "collocationItems": [{"zh": z, "pinyin": p, "vi": v} for z, p, v in colloc],
        "collocations": [z for z, _, _ in colloc], "commonMistake": mistake, "compoundAnalysis": ca,
        "examples": exs, "hanViet": hv, "hskLevel": 3, "id": id_, "lessonId": None, "memoryTipVi": tip,
        "nearSynonyms": [], "pinyinDisplay": py, "pos": pos, "posVi": posvi, "provenance": SOURCE,
        "senses": [{"senseId": f"{id_}-s{k}", "pos": pos, "viMeaning": s, "usageContext": u, "register": "neutral",
                    "collocations": [], "commonPhrases": [], "examples": exs if k == 1 else []} for k, (s, u) in enumerate(senses, 1)],
        "simplified": w, "traditional": w, "usageDetails": {"measureWords": measure, "sentencePositionVi": position, "nuanceVi": nuance},
        "viMeaning": vi, "syllabusNumber": n, "legacyHsk2Level": None, "homographIndex": None, "levelLabel": label,
        "pinyinNumbered": numbered, "pinyinPlain": plain, "componentChars": list(w), "audioType": "tts",
        "hanVietWarning": None, "curriculumSource": "textbook_2026_extension", "commonPhrases": [],
        "basicExample": {k: v for k, v in exs[0].items() if k != "kind"},
        "advancedExample": {k: v for k, v in exs[-1].items() if k != "kind"},
    }


EXTRA = [
    entry("v-11001", None, "服务台", "fúwùtái", "fu2wu4tai2", "fuwutai", "phục vụ đài", "名", "Danh từ",
          "quầy phục vụ, quầy lễ tân, quầy thông tin",
          [("quầy phục vụ, quầy lễ tân, quầy thông tin", "Quầy ở khách sạn, sân bay, nhà ga, siêu thị, nơi khách đến hỏi hoặc nhờ giúp.")],
          {"kind": "compositional", "summaryVi": "服务 (phục vụ) + 台 (quầy, bục): quầy nơi nhân viên phục vụ khách.",
           "parts": [{"segment": "服务", "pinyin": "fúwù", "meaningVi": "phục vụ"}, {"segment": "台", "pinyin": "tái", "meaningVi": "quầy, bục"}]},
          "台 là cái bục, cái quầy. Quầy nơi người ta 服务 (phục vụ) khách là 服务台.",
          [("去服务台问问", "qù fúwùtái wènwen", "ra quầy phục vụ hỏi thử"), ("在服务台", "zài fúwùtái", "ở quầy lễ tân"),
           ("服务台的人", "fúwùtái de rén", "người ở quầy phục vụ")],
          ["个 (gè)"], "Thường làm tân ngữ sau 去, 到, 在 (去服务台), hoặc đứng trước 的 (服务台的人).",
          "Ở khách sạn, 服务台 là quầy lễ tân; ở sân bay, nhà ga là quầy thông tin.", None,
          [("服务台在哪儿？", "Fúwùtái zài nǎr?", "Quầy phục vụ ở đâu?", "simple"),
           ("我们去服务台问问吧。", "Wǒmen qù fúwùtái wènwen ba.", "Chúng mình ra quầy phục vụ hỏi thử đi.", "conversational"),
           ("我的行李丢了，服务台的人说会帮我找。", "Wǒ de xíngli diū le, fúwùtái de rén shuō huì bāng wǒ zhǎo.", "Hành lý của tôi bị mất, người ở quầy phục vụ nói sẽ giúp tôi tìm.", "extended")],
          "Ngoài đề cương HSK"),
    entry("v-11002", None, "哈哈", "hāhā", "ha1ha1", "haha", None, "叹", "Thán từ, từ tượng thanh",
          "ha ha (tiếng cười)",
          [("ha ha (tiếng cười)", "Mô phỏng tiếng cười to, vui vẻ; đứng đầu câu hoặc trước 大笑.")],
          {"kind": "reduplication", "summaryVi": "Từ tượng thanh mô phỏng tiếng cười: chữ 哈 lặp lại hai lần.", "parts": [{"segment": "哈", "pinyin": "hā", "meaningVi": "tiếng cười"}]},
          None,
          [("哈哈大笑", "hāhā dà xiào", "cười ha hả")],
          [], "Đứng đầu câu, ngăn với phần sau bằng dấu phẩy (哈哈，……), hoặc trước 大笑.", "Dùng trong khẩu ngữ và tin nhắn.", None,
          [("哈哈，你说得对！", "Hāhā, nǐ shuō de duì!", "Ha ha, bạn nói đúng đấy!", "simple"),
           ("哈哈，这张照片太有意思了。", "Hāhā, zhè zhāng zhàopiàn tài yǒu yìsi le.", "Ha ha, tấm ảnh này thú vị quá.", "conversational"),
           ("他看了我们小时候的照片，哈哈大笑。", "Tā kàn le wǒmen xiǎo shíhou de zhàopiàn, hāhā dà xiào.", "Anh ấy xem ảnh hồi nhỏ của chúng tôi, cười ha hả.", "extended")],
          "Ngoài đề cương HSK"),
    entry("v-11003", None, "充电宝", "chōngdiànbǎo", "chong1dian4bao3", "chongdianbao", "sung điện bảo", "名", "Danh từ",
          "sạc dự phòng",
          [("sạc dự phòng", "Cục pin mang theo để sạc điện thoại khi ra ngoài.")],
          {"kind": "compositional", "summaryVi": "充电 (sạc điện) + 宝 (vật quý; ở đây gọi một đồ dùng tiện lợi): đồ dùng để sạc điện.",
           "parts": [{"segment": "充电", "pinyin": "chōngdiàn", "meaningVi": "sạc điện"}, {"segment": "宝", "pinyin": "bǎo", "meaningVi": "vật quý"}]},
          "宝 là \"báu vật\": khi điện thoại hết pin, cục 充电宝 đúng là báu vật.",
          [("带充电宝", "dài chōngdiànbǎo", "mang sạc dự phòng"), ("借充电宝", "jiè chōngdiànbǎo", "mượn sạc dự phòng"),
           ("用充电宝充电", "yòng chōngdiànbǎo chōngdiàn", "sạc bằng sạc dự phòng")],
          ["个 (gè)"], "Làm tân ngữ của 带, 借, 用, 买.", "Từ khẩu ngữ mới, rất thông dụng.", None,
          [("你带充电宝了吗？", "Nǐ dài chōngdiànbǎo le ma?", "Bạn có mang sạc dự phòng không?", "simple"),
           ("我的手机没电了，可以借你的充电宝吗？", "Wǒ de shǒujī méi diàn le, kěyǐ jiè nǐ de chōngdiànbǎo ma?", "Điện thoại mình hết pin rồi, cho mình mượn sạc dự phòng được không?", "conversational"),
           ("坐飞机的时候，充电宝不能放在要托运的箱子里。", "Zuò fēijī de shíhou, chōngdiànbǎo bù néng fàng zài yào tuōyùn de xiāngzi lǐ.", "Khi đi máy bay, sạc dự phòng không được để trong vali ký gửi.", "extended")],
          "Ngoài đề cương HSK"),
    entry("v-7974", 7974, "联欢", "liánhuān", "lian2huan1", "lianhuan", "liên hoan", "动", "Động từ",
          "liên hoan, cùng nhau vui chơi (mừng lễ, mừng dịp vui)",
          [("liên hoan, cùng nhau vui chơi (mừng lễ, mừng dịp vui)", "Nhiều người tụ họp, biểu diễn, chơi trò chơi mừng một dịp: năm mới, Tết, cuối học kỳ.")],
          {"kind": "compositional", "summaryVi": "联 (liên: nối, cùng nhau) + 欢 (hoan: vui): cùng nhau vui.",
           "parts": [{"segment": "联", "pinyin": "lián", "meaningVi": "cùng nhau, liên kết"}, {"segment": "欢", "pinyin": "huān", "meaningVi": "vui"}]},
          None,
          [("联欢会", "liánhuānhuì", "buổi liên hoan"), ("春节联欢晚会", "Chūnjié liánhuān wǎnhuì", "chương trình mừng Xuân (đêm giao thừa)"),
           ("一起联欢", "yìqǐ liánhuān", "cùng nhau liên hoan")],
          [], "Thường đi sau 一起, hoặc đứng trước 会/晚会 thành danh từ (联欢会, 联欢晚会).",
          "\"Liên hoan\" trong tiếng Việt thường là ăn uống; 联欢 nghiêng về biểu diễn, ca hát, chơi trò chơi cùng nhau.", None,
          [("新年的时候，我们班一起联欢。", "Xīnnián de shíhou, wǒmen bān yìqǐ liánhuān.", "Dịp năm mới, lớp chúng tôi liên hoan cùng nhau.", "simple"),
           ("学校下个星期有一个联欢会。", "Xuéxiào xià ge xīngqī yǒu yí ge liánhuānhuì.", "Tuần sau trường có một buổi liên hoan.", "conversational"),
           ("春节的晚上，很多中国人一边包饺子，一边看联欢晚会。", "Chūnjié de wǎnshang, hěn duō Zhōngguórén yìbiān bāo jiǎozi, yìbiān kàn liánhuān wǎnhuì.", "Tối giao thừa, nhiều người Trung Quốc vừa gói sủi cảo vừa xem chương trình mừng Xuân.", "extended")],
          "HSK 7-9"),
]

SENSES = {
    "v-97": {"senseId": "v-97-s4", "pos": "动", "viMeaning": "kê (thuốc); viết, xuất (giấy tờ, hóa đơn)",
             "usageContext": "Bác sĩ kê thuốc (开药), người bán xuất hóa đơn (开发票).", "register": "neutral",
             "collocations": ["开药", "开发票"], "commonPhrases": ["医生给我开了药"],
             "examples": [{"id": "ex-v97-s4-1", "zh": "医生给我开了一些药。", "pinyin": "Yīshēng gěi wǒ kāi le yìxiē yào.",
                           "vi": "Bác sĩ kê cho tôi một ít thuốc.", "level": 3, "register": "neutral"}]},
    "v-326": {"senseId": "v-326-s3", "pos": "名", "viMeaning": "lỗi, cái sai (của ai)",
              "usageContext": "Dùng như danh từ sau 的: 是我的错 (là lỗi của tôi).", "register": "spoken",
              "collocations": ["我的错", "谁的错"], "commonPhrases": ["这不是你的错"],
              "examples": [{"id": "ex-326-s3-1", "zh": "这不是你的错。", "pinyin": "Zhè bú shì nǐ de cuò.",
                            "vi": "Đây không phải lỗi của bạn.", "level": 3, "register": "spoken"}]},
    "v-175": {"senseId": "v-175-s3", "pos": "名", "viMeaning": "trước (lần, tuần, tháng, học kỳ vừa qua)",
              "usageContext": "Đứng trước 次, 个星期, 个月, 学期: 上次 (lần trước), 上个月 (tháng trước).",
              "register": "neutral", "collocations": ["上次", "上个星期", "上个月", "上学期"], "commonPhrases": [],
              "examples": []},
    "v-226": {"senseId": "v-226-s4", "pos": "名", "viMeaning": "sau, tới (lần, tuần, tháng kế tiếp)",
              "usageContext": "Đứng trước 次, 个星期, 个月: 下次 (lần sau), 下个月 (tháng sau).",
              "register": "neutral", "collocations": ["下次", "下个星期", "下个月"], "commonPhrases": [], "examples": []},
    "v-81": {"senseId": "v-81-s3", "pos": "动", "viMeaning": "trả lời (tin nhắn, thư); gọi lại (điện thoại)",
             "usageContext": "Đáp lại người đã liên lạc: 回邮件 (trả lời email), 回电话 (gọi lại).",
             "register": "spoken", "collocations": ["回邮件", "回电话", "回信"], "commonPhrases": [], "examples": []},
    "v-418": {"senseId": "v-418-s3", "pos": "动", "viMeaning": "trông, xem ra (看起来: nhận xét qua vẻ ngoài)",
              "usageContext": "Sau 看, 听 để nói ấn tượng: 看起来很好吃 (trông ngon), 听起来不错 (nghe hay đấy).",
              "register": "neutral", "collocations": ["看起来", "听起来"], "commonPhrases": [], "examples": []},
    "v-427": {"senseId": "v-427-s2", "pos": "动", "viMeaning": "trông, xem ra (看上去: nhận xét qua vẻ ngoài)",
              "usageContext": "Sau 看 để nói ấn tượng về người, vật: 她看上去很年轻 (cô ấy trông rất trẻ).",
              "register": "neutral", "collocations": ["看上去"], "commonPhrases": [], "examples": []},
    "v-471": {"senseId": "v-471-s3", "pos": "副", "viMeaning": "lúc thì… lúc thì… (一会儿A，一会儿B)",
              "usageContext": "Hai việc thay nhau diễn ra: 一会儿跑，一会儿跳 (lúc thì chạy, lúc thì nhảy).",
              "register": "neutral", "collocations": ["一会儿……一会儿……"], "commonPhrases": [], "examples": []},
    "v-801": {"senseId": "v-801-s3", "pos": "动", "viMeaning": "trở đi, bắt đầu từ (从……起)",
              "usageContext": "Sau mốc thời gian trong 从……起: 从明天起 (từ mai trở đi).",
              "register": "neutral", "collocations": ["从……起", "从今天起"], "commonPhrases": [], "examples": []},
}
# An earlier run also appended the new sense to viMeaning; the summary stays as it was (the visual cards and
# glosses use it), and the taught sense is shown from senses[] on the lesson's word page. Removed if present.
MEANING_ADDED_BEFORE = {"v-97": "; kê (thuốc)", "v-326": "; lỗi (danh từ)"}


def layout(raw, d):
    for ind in (2, None, 1, 4):
        dump = (lambda x, i=ind: json.dumps(x, ensure_ascii=False, indent=i)) if ind else \
               (lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":")))
        if dump(d) == raw.rstrip("\n"):
            return dump, raw.endswith("\n")
    raise SystemExit("unknown JSON layout")


def patch(name):
    path = os.path.join(ROOT, name)
    raw = open(path, encoding="utf-8").read()
    data = json.loads(raw)
    dump, nl = layout(raw, data)
    changed = 0
    for v in data:
        s = SENSES.get(v["id"])
        if s and all(x["senseId"] != s["senseId"] for x in v["senses"]):
            v["senses"].append(s)
            changed += 1
        suffix = MEANING_ADDED_BEFORE.get(v["id"])
        if suffix and v["viMeaning"].endswith(suffix):
            v["viMeaning"] = v["viMeaning"][: -len(suffix)]
            changed += 1
    if changed:
        with open(path, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(dump(data) + ("\n" if nl else ""))
    return changed


extra_path = os.path.join(ROOT, "extra.json")
body = json.dumps(EXTRA, ensure_ascii=False, indent=2) + "\n"
old = open(extra_path, encoding="utf-8").read() if os.path.exists(extra_path) else ""
if old != body:
    with open(extra_path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(body)
print("extra.json", "written" if old != body else "unchanged", len(EXTRA), "entries")
for f in ("hsk1.json", "hsk2.json", "hsk3.json", "hsk-all.json"):
    print(f, "senses added:", patch(f))
