"""Fix wrong readings, Hán Việt and a few sense errors in the HSK 4-6 dictionary. Found by aligning every example
with its pinyin (src/domain/pinyin/sandhi.ts) and comparing each syllable with pypinyin, then checking by hand.

Every change is conditional: a pinyin fix applies only where the example's Chinese contains the given text and its
pinyin still has the old syllables; a field fix only where the field still has the old text. Running it again
changes nothing. Written in vocab/hsk4-6.json and, for the same ids, vocab/hsk-all.json (the dictionary page reads
hsk-all), keeping each file's JSON layout.

Pinyin checked against 现代汉语词典 readings (给予 jǐyǔ, 参与 cānyù, 角逐 juézhú, 晕车 yùnchē, 露面 lòumiàn, 尽量
jǐnliàng, 拐弯抹角 mòjiǎo) and plain typos the cross-check with pypinyin surfaced (虽然 suírán, 实验 shìyàn, 冲突 chōngtú).

Run: python scripts/v4/fix_upper_vocab.py [--dry] [--levels=1,2,3]   (default levels 4,5,6)
then node scripts/build-sentence-bank.ts and python scripts/v4/build_families.py (derived files).
"""
from __future__ import annotations

import json
import os
import re
import sys

DATA = os.path.join(os.path.dirname(__file__), "..", "..", "public", "data", "vocab")

# (word id or "*" for every word of the levels, Chinese text the example must contain, old syllables, new syllables).
# Syllables are matched with or without spaces, apostrophes or hyphens between them; a capital first letter is kept.
SYLLABLES = [
    ("*", "直播", "zhí bò", "zhí bō"),
    ("*", "冲突", "chōng tú", "chōng tū"),
    ("*", "突如其来", "tú rú qí lái", "tū rú qí lái"),
    ("*", "突发", "tú fā", "tū fā"),
    ("*", "依次", "yí cì", "yī cì"),
    ("*", "着急", "zhāo jí", "zháo jí"),
    ("*", "尽量", "jìn liàng", "jǐn liàng"),
    ("*", "给予", "gěi yǔ", "jǐ yǔ"),
    ("*", "拎包", "līng bāo", "līn bāo"),
    ("*", "心血管", "xīn xiě guǎn", "xīn xuè guǎn"),
    ("*", "角逐", "jiǎo zhú", "jué zhú"),
    ("*", "空格键", "kōng gé jiàn", "kòng gé jiàn"),
    ("*", "一会儿", "yī huǐr", "yí huìr"),
    ("*", "等会儿", "děng huǐr", "děng huìr"),
    ("*", "实验", "shì yàn", "shí yàn"),
    ("*", "背负", "bèi fù", "bēi fù"),
    ("*", "苏打", "sū dǎ", "sū dá"),
    ("*", "虽然", "suí rán", "suī rán"),
    ("*", "拐弯抹角", "guǎi wān mǒ jiǎo", "guǎi wān mò jiǎo"),
    ("*", "实时", "shí shī", "shí shí"),
    ("*", "参与", "cān yǔ", "cān yù"),
    ("v-3644", "迎着朝阳", "cháo yáng", "zhāo yáng"),        # morning sun, not "facing the sun"
    ("v-3928", "调配", "tiáo pèi", "diào pèi"),              # allocate (resources), not mix
    ("v-2023", "当成", "dāng chéng", "dàng chéng"),
    ("v-3105", "当作", "dāng zuò", "dàng zuò"),
    ("v-3736", "当真", "dāng zhēn", "dàng zhēn"),
    ("v-4107", "正当防卫", "zhèng dāng fáng wèi", "zhèng dàng fáng wèi"),
    ("v-2248", "总结", "zǒng jiē", "zǒng jié"),
    ("v-4210", "只有", "zhī yǒu", "zhǐ yǒu"),
    ("v-1005", "合理", "hě lǐ", "hé lǐ"),
    ("v-1235", "安静", "àn jìng", "ān jìng"),
    ("v-1863", "如果", "rú guó", "rú guǒ"),
    ("v-2075", "施工", "shí gōng", "shī gōng"),
    ("v-2494", "潮流", "chào liú", "cháo liú"),
    ("v-2507", "抹布", "mǎ bù", "mā bù"),
    ("v-2815", "包裹", "bǎo guǒ", "bāo guǒ"),
    ("v-2852", "主题曲", "zhǔ tǐ qǔ", "zhǔ tí qǔ"),
    ("v-3226", "行星", "xīng xīng", "xíng xīng"),
    ("v-3238", "影像", "yǐng xiǎng", "yǐng xiàng"),
    ("v-3420", "识别", "shì bié", "shí bié"),
    ("v-3494", "支持", "zhí chí", "zhī chí"),
    ("v-3498", "休息", "xiū xí", "xiū xi"),
    ("v-3834", "白鞋", "bái xiē", "bái xié"),
    ("v-3870", "联系", "liàn xì", "lián xì"),
    ("v-3975", "深度", "shěn dù", "shēn dù"),
    ("v-4077", "还好", "hǎi hǎo", "hái hǎo"),
    ("v-4115", "危机", "wéi jī", "wēi jī"),
    ("v-4134", "拉来", "lā lāi", "lā lái"),
    ("v-4396", "抱歉", "bǎo qiàn", "bào qiàn"),
    ("v-4422", "证据", "zhēng jù", "zhèng jù"),
    ("v-4470", "一帆风顺", "yī fán fēng shùn", "yì fān fēng shùn"),
    ("v-4537", "从容", "cōng róng", "cóng róng"),
    ("v-4571", "资源", "zì yuán", "zī yuán"),
    ("v-4628", "堆砌", "duī qī", "duī qì"),
    ("v-4668", "及时", "jì shí", "jí shí"),
    ("v-4674", "淤泥", "yū nì", "yū ní"),
    ("v-4873", "第一轮", "yī lùn", "yī lún"),
    ("v-5341", "沙棘", "shā jī", "shā jí"),
    ("v-5096", "冲劲儿", "chōng jìnr", "chòng jìnr"),
    ("v-4717", "长久", "zhǎng jiǔ", "cháng jiǔ"),
    ("v-3731", "尽管", "jǐng guǎn", "jǐn guǎn"),
    ("v-4487", "坍塌", "tā tā", "tān tā"),
    ("v-5233", "晕车", "yūn chē", "yùn chē"),
]

# (word id or "*", Chinese text the example must contain, old pinyin text, new pinyin text): plain replacements for
# pinyin that has a syllable too many or too few.
TEXT = [
    ("v-1936", "正确答案", "zhèngquè de dá'àn", "zhèngquè dá'àn"),
    ("v-1558", "注意一点儿", "zhùyì diǎnr", "zhùyì yìdiǎnr"),
    ("v-2837", "常规时间", "chángguīsài shíjiān", "chángguī shíjiān"),
    ("v-2913", "要不是", "Yàoshì bù shì", "Yàobúshì"),
    ("v-3325", "边沿的那片空地", "biānyán de kòngdì", "biānyán de nà piàn kòngdì"),
    ("v-4057", "阻碍", "zǔài", "zǔ'ài"),
    ("*", "独一无二", "dúyīwúèr", "dúyīwú'èr"),
    ("v-1634", "客气点的", "kèqi diǎnr de", "kèqi diǎn de"),
]

# Hán Việt: (word, old, new). The reading of each character as in the rest of the dictionary
# (奖 tưởng, 签 thiêm, 台 đài, 赛 tái, 订 đính); 预订 "dự định" would read as Vietnamese "plan".
HANVIET = {
    "v-1317": ("获奖", "hoạch thưởng", "hoạch tưởng"),
    "v-1576": ("签证", "tiêm chứng", "thiêm chứng"),
    "v-1885": ("油", "dầu", "du"),
    "v-2204": ("促进", "thúc tiến", "xúc tiến"),
    "v-2264": ("等候", "đẳng hầu", "đẳng hậu"),
    "v-2343": ("仿佛", "phảng phật", "phảng phất"),
    "v-3101": ("台灯", "thai đăng", "đài đăng"),
    "v-3423": ("预订", "dự định", "dự đính"),
    "v-3612": ("摆脱", "bài thoát", "bãi thoát"),
    "v-3703": ("彩虹", "thải hồng", "thái hồng"),
    "v-3780": ("抽奖", "trừu thưởng", "trừu tưởng"),
    "v-3834": ("搭配", "đắp phối", "đáp phối"),
    "v-4049": ("跟踪", "căn tông", "cân tung"),
    "v-4279": ("较为", "giáo vi", "giảo vi"),
    "v-4304": ("金属", "kim chúc", "kim thuộc"),
    "v-4620": ("启动", "khởi động", "khải động"),
    "v-4624": ("起源", "khởi nguồn", "khởi nguyên"),
    "v-4725": ("赛事", "tài sự", "tái sự"),
    "v-4865": ("探讨", "tham thảo", "thám thảo"),
    "v-4945": ("拖延", "đà dang", "tha diên"),
    "v-5296": ("支撑", "chi xênh", "chi xanh"),
    "v-1029": ("毕业", "tốt nghiệp", "tất nghiệp"),     # 毕 tất; Vietnamese "tốt nghiệp" is 卒业
}

# Field text: (word, dotted path, old text, new text). A path step "*" walks every item of a list.
FIELDS = [
    # Tips that repeated the wrong Hán Việt.
    ("v-2343", "memoryTipVi",
     "Âm Hán Việt \"phảng phật\" nghe gần giống nghĩa tiếng Việt \"phảng phất như, dường như\", chỉ cần nhớ đọc chuẩn là fǎngfú.",
     "Âm Hán Việt \"phảng phất\" trùng với từ tiếng Việt \"phảng phất\" (thoáng như, dường như); chỉ cần nhớ 佛 ở đây đọc fú: fǎngfú."),
    ("v-4304", "memoryTipVi", "Lưu ý tránh nhầm âm Hán Việt \"kim chúc\" với \"thuộc tính\" (属性).",
     "Âm Hán Việt là \"kim thuộc\", tiếng Việt quen nói \"kim loại\"."),
    ("v-4725", "memoryTipVi", "\"Tài\" (赛) là thi đấu", "\"Tái\" (赛, như 比赛) là thi đấu"),
    ("v-3834", "memoryTipVi", "Đặt món này \"đắp\" lên cạnh món kia để \"phối\" cho hợp mắt, đó chính là 搭配 (phối đồ, hợp rơ).",
     "搭 (đáp: ghép thêm) món này cạnh món kia rồi 配 (phối) cho hợp mắt, đó chính là 搭配 (phối đồ, kết hợp)."),
    # 腰: the tip garbled the history of 要 (说文解字: 要，身中也, the original character for the waist).
    ("v-3335", "memoryTipVi",
     "Chữ 腰 đọc Hán Việt là \"yêu\" (như trong \"yêu cầu\" ban đầu là vùng giữa, \"thắt đáy lưng ong\", \"yêu đới\" là thắt lưng). Thấy bộ 月 (cơ thể) ghép với 要 (quan trọng) là nhớ ngay phần eo lưng nâng đỡ trọng tâm cơ thể.",
     "Chữ 腰 đọc Hán Việt là \"yêu\". Bên trái là bộ 月 (dạng gọn của 肉, chỉ cơ thể), bên phải là 要 gợi âm yāo. Theo 说文解字, 要 vốn là chữ chỉ eo; khi 要 được mượn sang nghĩa \"cần, muốn\", người ta thêm 月 để viết riêng chữ 腰. Mẹo nhớ: eo là chỗ quan trọng (要) của cơ thể (月)."),
    # 晕 yūn: the "carsick" sense is read yùn (晕车 yùnchē, as in the entry 晕车 itself).
    ("v-5233", "viMeaning", "chóng mặt, choáng váng (tính từ); ngất xỉu, say tàu xe (động từ)",
     "chóng mặt, choáng váng (tính từ); ngất xỉu (động từ); say tàu xe đọc là yùn (晕车 yùnchē)"),
    ("v-5233", "senses.*.viMeaning", "ngất xỉu; choáng ngất; say (tàu, xe)",
     "ngất xỉu; choáng ngất; say tàu xe (nghĩa này đọc yùn: 晕车 yùnchē)"),
    # 露 lù: 露面 is lòumiàn (it is already an example of 露 lòu, v-4461). The example of lù becomes 露天 lùtiān.
    ("v-4463", "viMeaning", "lộ ra; để lộ; lộ diện; ở nơi không che chắn", "lộ ra; để lộ; ở nơi không che chắn (ngoài trời)"),
    ("v-4463", "senses.*.viMeaning", "lộ ra; để lộ; lộ diện; không che chắn", "lộ ra; để lộ; không che chắn (ngoài trời)"),
    ("v-4463", "senses.*.collocations.*", "露面", "露天"),
    ("v-4463", "collocations.*", "露面", "露天"),
    ("v-4463", "collocationItems.*.zh", "露面", "露天"),
    ("v-4463", "collocationItems.*.pinyin", "lùmiàn", "lùtiān"),
    ("v-4463", "collocationItems.*.vi", "lộ diện, xuất hiện trước mặt mọi người", "ngoài trời, lộ thiên (露天电影: chiếu phim ngoài trời)"),
    ("v-4463", "examples.*.zh", "这位关键证人一直没有公开露面。", "夏天的晚上，公园里有露天电影，很多人带着孩子去看。"),
    ("v-4463", "examples.*.pinyin", "Zhè wèi guānjiàn zhèngrén yìzhí méiyǒu gōngkāi lùmiàn.",
     "Xiàtiān de wǎnshang, gōngyuán lǐ yǒu lùtiān diànyǐng, hěn duō rén dài zhe háizi qù kàn."),
    ("v-4463", "examples.*.vi", "Nhân chứng then chốt này vẫn chưa từng công khai lộ diện.",
     "Tối mùa hè, công viên có chiếu phim ngoài trời, nhiều người dắt con đi xem."),
    ("v-4463", "basicExample.zh", "这位关键证人一直没有公开露面。", "夏天的晚上，公园里有露天电影，很多人带着孩子去看。"),
    ("v-4463", "basicExample.pinyin", "Zhè wèi guānjiàn zhèngrén yìzhí méiyǒu gōngkāi lùmiàn.",
     "Xiàtiān de wǎnshang, gōngyuán lǐ yǒu lùtiān diànyǐng, hěn duō rén dài zhe háizi qù kàn."),
    ("v-4463", "basicExample.vi", "Nhân chứng then chốt này vẫn chưa từng công khai lộ diện.",
     "Tối mùa hè, công viên có chiếu phim ngoài trời, nhiều người dắt con đi xem."),
    ("v-4463", "memoryTipVi",
     "Nhớ âm Hán Việt \"lộ\" trong \"lộ diện\" (露面), \"lộ thiên\" (露天), \"bất lộ thanh sắc\" (不露声色): tất cả cách nói trang trọng này đều giữ nguyên âm đọc \"lù\".",
     "Nhớ âm Hán Việt \"lộ\" trong \"lộ thiên\" (露天), \"bất lộ thanh sắc\" (不露声色): các cách nói trang trọng này đọc \"lù\". Riêng 露面 (lộ diện) đọc lòumiàn."),
    ("v-4463", "commonMistake", "(\"露面\", \"露宿\", \"不露声色\", \"显露\")", "(\"露天\", \"露宿\", \"不露声色\", \"显露\")"),
    ("v-4463", "commonMistake", "(\"露馅\", \"露一手\", \"露马脚\")", "(\"露馅\", \"露一手\", \"露马脚\", \"露面\")"),
    ("v-4463", "usageDetails.sentencePositionVi",
     "Xuất hiện trong kết cấu động tân có thể tách hoặc không tách (\"露了两次面\"), hoặc làm vị ngữ trong cụm thành ngữ bốn chữ (\"不露声色\", \"初露端倪\").",
     "Chủ yếu xuất hiện trong từ ghép (\"露天\", \"露宿\") hoặc trong thành ngữ bốn chữ (\"不露声色\", \"初露端倪\")."),
    ("v-4463", "usageDetails.nuanceVi", "như \"露面\" (lộ diện), \"露宿\"", "như \"露天\" (ngoài trời), \"露宿\""),
    # 毕业: the Hán Việt reading is tất nghiệp; the Vietnamese word tốt nghiệp is written 卒业.
    ("v-1029", "memoryTipVi",
     "Chữ 毕 là kết thúc, 业 là học nghiệp; kết thúc việc học một bậc trường lớp chính là 毕业 (tốt nghiệp).",
     "Chữ 毕 (tất) là kết thúc, 业 (nghiệp) là việc học; học xong một bậc là 毕业. Âm Hán Việt là \"tất nghiệp\"; từ \"tốt nghiệp\" của tiếng Việt ứng với chữ khác (卒业), nên đừng tìm chữ 卒 trong 毕业."),
    # Numbered pinyin split at the wrong syllable (yang2e2 for yán gé).
    ("v-1845", "pinyinNumbered", "yang2e2", "yan2ge2"),
    ("v-2772", "pinyinNumbered", "ming3an3", "min3gan3"),
    ("v-3559", "pinyinNumbered", "zhuang3ao4", "zhuan3gao4"),
    ("v-4019", "pinyinNumbered", "gang1a4", "gan1ga4"),
    ("v-4260", "pinyinNumbered", "jiang4e2", "jian4ge2"),
    ("v-4518", "pinyinNumbered", "ming2e1", "min2ge1"),
    # 过 (HSK 2, run with --levels=2): time "passes" (时间过得真快) had only "đón, trải qua".
    ("v-347", "viMeaning", "trải qua (thời gian, cuộc sống)", "trải qua, trôi qua (thời gian, cuộc sống)"),
    ("v-347", "senses.*.viMeaning", "trải qua (thời gian, cuộc sống)", "trải qua, trôi qua (thời gian, cuộc sống)"),
]


def layout(raw: str, d):
    for dump in (lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":")),
                 lambda x: json.dumps(x, ensure_ascii=False, indent=2)):
        if dump(d) == raw:
            return dump
    return None


VERBOSE = "--verbose" in sys.argv
LETTER = "A-Za-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüÜĀÁǍÀĒÉĚÈĪÍǏÌŌÓǑÒŪÚǓÙ"


def syllable_regex(old: str) -> re.Pattern:
    toks = old.split()
    first = f"(?:{re.escape(toks[0])}|{re.escape(toks[0][0].upper() + toks[0][1:])})"
    body = first + "".join(r"([\s'’\-]?)" + re.escape(t) for t in toks[1:])
    return re.compile(rf"(?<![{LETTER}]){body}(?![{LETTER}])")


def fix_pinyin(o: dict, wid: str, counts: dict, report: list) -> None:
    zh, py = o.get("zh"), o.get("pinyin")
    if not isinstance(zh, str) or not isinstance(py, str):
        return
    new = py
    for scope, frag, old, rep in SYLLABLES:
        if scope not in ("*", wid) or frag not in zh:
            continue
        rx = syllable_regex(old)
        hits = len(rx.findall(new))
        if not hits:
            continue
        if hits > zh.count(frag):
            report.append(f"{wid}: {old} found {hits}x but {frag} only {zh.count(frag)}x in {zh}")
            continue
        toks = rep.split()

        def sub(m: re.Match) -> str:
            words = list(toks)
            if m.group(0)[0].isupper():
                words[0] = words[0][0].upper() + words[0][1:]
            out = words[0]
            for i, w in enumerate(words[1:], start=1):
                out += m.group(i) + w
            return out

        new = rx.sub(sub, new)
    for scope, frag, old, rep in TEXT:
        if scope in ("*", wid) and frag in zh and old in new:
            new = new.replace(old, rep)
    if new != py:
        o["pinyin"] = new
        counts["pinyin"] += 1
        if VERBOSE:
            print(f"  {wid}: {py}\n     -> {new}")


def walk_examples(x, wid, counts, report):
    if isinstance(x, dict):
        fix_pinyin(x, wid, counts, report)
        for v in x.values():
            walk_examples(v, wid, counts, report)
    elif isinstance(x, list):
        for v in x:
            walk_examples(v, wid, counts, report)


def set_path(obj, path: list[str], old: str, new: str) -> int:
    if not path:
        return 0
    key, rest = path[0], path[1:]
    if key == "*":
        if not isinstance(obj, list):
            return 0
        n = 0
        for i, item in enumerate(obj):
            if rest:
                n += set_path(item, rest, old, new)
            elif isinstance(item, str) and item == old:
                obj[i] = new
                n += 1
        return n
    if not isinstance(obj, dict) or key not in obj:
        return 0
    if rest:
        return set_path(obj[key], rest, old, new)
    val = obj[key]
    if isinstance(val, str) and old in val and (old == val or new not in val or old not in new):
        obj[key] = val.replace(old, new)
        return 1
    return 0


def main() -> int:
    dry = "--dry" in sys.argv
    lv_arg = next((a for a in sys.argv if a.startswith("--levels=")), "--levels=4,5,6")
    levels = [int(x) for x in lv_arg.split("=")[1].split(",")]
    ids: set[str] = set()
    report: list[str] = []
    seen_fields = set()
    for name in [f"hsk{n}.json" for n in levels] + ["hsk-all.json"]:
        path = os.path.join(DATA, name)
        with open(path, encoding="utf-8") as f:
            raw = f.read()
        words = json.loads(raw)
        dump = layout(raw, words)
        if dump is None:
            print(f"{name}: unknown JSON layout, not touched")
            return 1
        counts = {"pinyin": 0, "hanViet": 0, "fields": 0}
        for w in words:
            wid = w.get("id")
            if name != "hsk-all.json":
                ids.add(wid)
            elif wid not in ids:
                continue
            walk_examples(w, wid, counts, report)
            hv = HANVIET.get(wid)
            if hv:
                if w["simplified"] != hv[0]:
                    print(f"{name}: {wid} is {w['simplified']}, expected {hv[0]}")
                    return 1
                if w.get("hanViet") == hv[1]:
                    w["hanViet"] = hv[2]
                    counts["hanViet"] += 1
            for i, (fid, fpath, old, new) in enumerate(FIELDS):
                if fid != wid:
                    continue
                n = set_path(w, fpath.split("."), old, new)
                if n:
                    seen_fields.add(i)
                counts["fields"] += n
        changed = dump(words) != raw
        if changed and not dry:
            with open(path, "w", encoding="utf-8", newline="") as f:
                f.write(dump(words))
        print(f"{name}: {counts}{' (dry run)' if dry and changed else ''}")
    for r in report:
        print("skipped:", r)
    unused = [f"{f[0]} {f[1]}" for i, f in enumerate(FIELDS) if i not in seen_fields]
    if unused and "--levels=" not in " ".join(sys.argv):
        print("field fixes not applied this run (already done, or text not found):", "; ".join(unused))
    return 0


if __name__ == "__main__":
    sys.exit(main())
