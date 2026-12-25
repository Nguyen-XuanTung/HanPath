"""Give a short example to senses the HSK 3 book teaches that had none, and separate two senses of 还.

The sentence bank tags a sentence with a sense when the sense lists it, and the word page then offers that sense as a
filter and picks it in the lesson that teaches it. Senses added for the book (scripts/textbook2026/add_words.py) came
without examples: 长 "trông" (长得很高), 回 "trả lời", 看起来/看上去 "trông", 一会儿……一会儿……, 从……起, 上次/下次,
要 "mất (thời gian, tiền)", 叫 "bảo", 的 in 是……的 and 会……的. Three senses with one long example get a short one
(回 "lần", 张 "há (miệng)", 有些 "hơi").
还 gets the two uses a learner meets early and the data folded into "còn, thêm nữa": 比……还 (còn hơn) and 还可以 /
还好 (cũng được, tạm).

Sentences use HSK 1-2 words and the book's words up to the lesson that teaches the sense. Pinyin is written out
(一/不 already changed by tone sandhi). Example ids end in -hpN, apart from the ids the data has (-exN). An example
or sense already present (same id or same sentence) is left as it is, so running the script again changes nothing. Only vocab/hsk1-3.json: the senses in vocab/hsk-all.json are an older, shorter
list without these senses.

Authored by Claude, not reviewed by a native speaker.
Run: python scripts/v4/add_sense_examples.py, then node scripts/build-sentence-bank.ts.
"""
import json
import os
import sys

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "public", "data", "vocab")

# senseId: (headword, [(zh, pinyin, vi)])
EXAMPLES = {
    "v-968-s3": ("长", [("他长得很高。", "Tā zhǎng de hěn gāo.", "Anh ấy dáng người cao."),
                        ("你妹妹长什么样？", "Nǐ mèimei zhǎng shénme yàng?", "Em gái bạn trông thế nào?")]),
    "v-81-s2": ("回", [("这个电影我看过两回。", "Zhège diànyǐng wǒ kànguo liǎng huí.", "Bộ phim này tôi xem hai lần rồi.")]),
    "v-81-s3": ("回", [("我现在有点儿忙，一会儿给你回电话。", "Wǒ xiànzài yǒudiǎnr máng, yíhuìr gěi nǐ huí diànhuà.",
                        "Bây giờ tôi hơi bận, lát nữa tôi gọi lại cho bạn."),
                       ("我给他打了两次电话，他都没回。", "Wǒ gěi tā dǎle liǎng cì diànhuà, tā dōu méi huí.",
                        "Tôi gọi cho anh ấy hai lần, anh ấy đều không gọi lại.")]),
    "v-967-s2": ("张", [("医生让我张开嘴。", "Yīshēng ràng wǒ zhāngkāi zuǐ.", "Bác sĩ bảo tôi há miệng ra.")]),
    "v-266-s2": ("有些", [("我有些累了，想休息一下。", "Wǒ yǒuxiē lèi le, xiǎng xiūxi yíxià.", "Tôi hơi mệt rồi, muốn nghỉ một lát.")]),
    "v-418-s3": ("起来", [("这个菜看起来很好吃。", "Zhège cài kàn qǐlai hěn hǎochī.", "Món này trông ngon quá."),
                          ("他看起来有点儿累。", "Tā kàn qǐlai yǒudiǎnr lèi.", "Trông anh ấy hơi mệt.")]),
    "v-427-s2": ("上去", [("她看上去很年轻。", "Tā kàn shàngqu hěn niánqīng.", "Cô ấy trông rất trẻ.")]),
    "v-471-s3": ("一会儿", [("这几天天气一会儿冷，一会儿热。", "Zhè jǐ tiān tiānqì yíhuìr lěng, yíhuìr rè.",
                             "Mấy hôm nay trời lúc lạnh lúc nóng."),
                            ("孩子一会儿哭，一会儿笑。", "Háizi yíhuìr kū, yíhuìr xiào.", "Đứa bé lúc khóc lúc cười.")]),
    "v-801-s3": ("起", [("从明天起，我每天早上跑步。", "Cóng míngtiān qǐ, wǒ měi tiān zǎoshang pǎobù.",
                         "Từ mai trở đi, sáng nào tôi cũng chạy bộ.")]),
    "v-175-s3": ("上", [("上个月我去了北京。", "Shàng ge yuè wǒ qùle Běijīng.", "Tháng trước tôi đi Bắc Kinh."),
                        ("上次的考试很难。", "Shàng cì de kǎoshì hěn nán.", "Bài thi lần trước rất khó.")]),
    "v-226-s4": ("下", [("下次我请你吃饭。", "Xià cì wǒ qǐng nǐ chī fàn.", "Lần sau tôi mời bạn ăn cơm."),
                        ("下个星期我们考试。", "Xià ge xīngqī wǒmen kǎoshì.", "Tuần sau chúng tôi thi.")]),
    "v-252-s3": ("要", [("从这儿到机场要一个小时。", "Cóng zhèr dào jīchǎng yào yí ge xiǎoshí.", "Từ đây ra sân bay mất một tiếng."),
                        ("这件衣服要三百块。", "Zhè jiàn yīfu yào sānbǎi kuài.", "Cái áo này giá ba trăm tệ.")]),
    "v-91-s4": ("叫", [("妈妈叫我早点儿回家。", "Māma jiào wǒ zǎo diǎnr huí jiā.", "Mẹ bảo tôi về nhà sớm một chút."),
                       ("老师叫我们明天早点儿来。", "Lǎoshī jiào wǒmen míngtiān zǎo diǎnr lái.",
                        "Thầy giáo bảo chúng tôi mai đến sớm một chút.")]),
    "v-30-s3": ("的", [("我不要红的，我要白的。", "Wǒ bú yào hóng de, wǒ yào bái de.",
                        "Tôi không lấy cái màu đỏ, tôi lấy cái màu trắng.")]),
    "v-30-s4": ("的", [("你是怎么来的？", "Nǐ shì zěnme lái de?", "Bạn đến bằng gì?"),
                       ("我是坐飞机来的。", "Wǒ shì zuò fēijī lái de.", "Tôi đến bằng máy bay.")]),
    "v-30-s5": ("的", [("别着急，他会来的。", "Bié zháojí, tā huì lái de.", "Đừng sốt ruột, anh ấy sẽ đến mà.")]),
}

# New senses: (word id, headword, sense). Appended after the senses already there.
SENSES = [
    ("v-67", "还", {"senseId": "v-67-s3", "pos": "副", "viMeaning": "còn (hơn), trong so sánh 比……还",
                   "usageContext": "A 比 B 还 + tính từ: B đã vậy rồi, A còn hơn nữa (弟弟比哥哥还高).",
                   "register": "neutral", "collocations": ["比……还"], "commonPhrases": [],
                   "examples": [("弟弟比哥哥还高。", "Dìdi bǐ gēge hái gāo.", "Em trai còn cao hơn cả anh trai.")]}),
    ("v-67", "还", {"senseId": "v-67-s4", "pos": "副", "viMeaning": "cũng được, tạm (还可以, 还好, 还行)",
                   "usageContext": "Trước tính từ khen để nói mức vừa phải, không chê: 还可以 (cũng được), 还不错 (khá ổn).",
                   "register": "spoken", "collocations": ["还可以", "还好", "还不错"], "commonPhrases": [],
                   "examples": [("这家饭馆的菜还可以。", "Zhè jiā fànguǎn de cài hái kěyǐ.", "Món ăn của quán này cũng được.")]}),
]


def layout(raw: str, d):
    for dump in (lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":")),
                 lambda x: json.dumps(x, ensure_ascii=False, indent=2)):
        if dump(d) == raw:
            return dump
    return None


def example(sense_id: str, k: int, zh: str, py: str, vi: str, level: int, register: str) -> dict:
    return {"id": f"{sense_id}-hp{k}", "zh": zh, "pinyin": py, "vi": vi, "level": level, "register": register}


def main() -> int:
    done = set()
    for name in ["hsk1.json", "hsk2.json", "hsk3.json"]:
        path = os.path.join(DATA, name)
        with open(path, encoding="utf-8") as f:
            raw = f.read()
        words = json.loads(raw)
        dump = layout(raw, words)
        if dump is None:
            print(f"{name}: unknown JSON layout, not touched")
            return 1
        changed = 0
        for v in words:
            level = v.get("hskLevel") or 1
            for wid, word, sense in SENSES:
                if v["id"] != wid:
                    continue
                if v["simplified"] != word:
                    print(f"{name}: {wid} is {v['simplified']}, not {word}")
                    return 1
                if all(s.get("senseId") != sense["senseId"] for s in v.get("senses") or []):
                    new = dict(sense)
                    new["examples"] = [example(sense["senseId"], k, *e, level, sense["register"])
                                       for k, e in enumerate(sense["examples"], 1)]
                    v["senses"].append(new)
                    changed += 1
                done.add(sense["senseId"])
            for s in v.get("senses") or []:
                spec = EXAMPLES.get(s.get("senseId"))
                if not spec:
                    continue
                word, rows = spec
                if v["simplified"] != word:
                    print(f"{name}: {s['senseId']} belongs to {v['simplified']}, not {word}")
                    return 1
                have_ids = {x.get("id") for x in s.get("examples") or []}
                have_zh = {x.get("zh") for x in s.get("examples") or []}
                for k, (zh, py, vi) in enumerate(rows, 1):
                    ex_id = f"{s['senseId']}-hp{k}"
                    if ex_id in have_ids or zh in have_zh:
                        continue
                    s.setdefault("examples", []).append(example(s["senseId"], k, zh, py, vi, level, s.get("register") or "neutral"))
                    changed += 1
                done.add(s["senseId"])
        if changed:
            with open(path, "w", encoding="utf-8", newline="") as f:
                f.write(dump(words))
        print(f"{name}: {changed} examples or senses added")
    missing = sorted((set(EXAMPLES) | {s["senseId"] for _, _, s in SENSES}) - done)
    if missing:
        print("not found:", ", ".join(missing))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
