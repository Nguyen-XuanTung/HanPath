"""Compile the hand-written 4.0 lesson sources (content/v4/hskN.txt) into
public/data/curriculum/v4/lessons/<lessonId>.json, then run finalize.ts.

Source format, one block per lesson (blank lines and lines starting with # ignored):

  === hp3-h1-02
  grammar: gh-1-xxx                      handbook id the lesson centres on
  note: Vietnamese grammar note
  group g1 Title in Vietnamese: v-1 v-2 v-3
  dialogue: Title | context
  小何: 你好！ | Chào bạn!
  reading: Title
  他是我的朋友。 | Anh ấy là bạn tôi.
  reflex: prompt | 中文 | Vietnamese | optional note
  frame: 我想___。 | what to change
  - 喝茶 | Tôi muốn uống trà.

Any line may end with "|| pinyin" to give the pinyin by hand (polyphones, names).
Pinyin otherwise comes from the HSK word list (multi-syllable words keep their dictionary
neutral tones), a small list of names, and pypinyin for the rest. The report printed at
the end lists lines with context-dependent characters so a person can check them,
words above the lesson level (glossed automatically) and lesson words never used.

Run: python scripts/v4/compile_overlays.py [hsk1 hsk2 ...]
"""
from __future__ import annotations

import glob
import json
import os
import re
import subprocess
import sys

from pypinyin import Style, pinyin as py_pinyin

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))
DATA = os.path.join(ROOT, "public", "data")
SRC = os.path.join(ROOT, "content", "v4")
OUT = os.path.join(DATA, "curriculum", "v4", "lessons")
REVIEW = "authored_by_claude_not_native_reviewed"


def load(p: str):
    with open(os.path.join(DATA, p), encoding="utf-8") as fh:
        return json.load(fh)


VOCAB = [v for n in range(1, 7) for v in load(f"vocab/hsk{n}.json")]
BY_ID = {v["id"]: v for v in VOCAB}
LESSONS = {l["id"]: l for n in range(1, 7) for l in load(f"curriculum/v3/hsk{n}.json")["lessons"]}
HANDBOOK = {g["id"] for n in range(1, 7) for g in load(f"grammar/handbook-hsk{n}.json")}

from senses import counted_before, gloss_vi, short_meaning  # noqa: E402  (shared with the book compilers)


# word -> pinyin for words with one reading; level = lowest HSK level of the word
READINGS: dict[str, set[str]] = {}
LEVEL: dict[str, int] = {}
MEANING: dict[str, str] = {}
BY_READING: dict[tuple[str, str], tuple[int, str]] = {}  # (word, reading) -> (level, short meaning)
ENTRY_BY_READING: dict[tuple[str, str], dict] = {}  # (word, reading) -> the entry BY_READING describes
for v in VOCAB:
    w = v["simplified"]
    r = re.sub(r"\s+", " ", v["pinyinDisplay"].replace("…", "")).strip()
    READINGS.setdefault(w, set()).add(r)
    short = short_meaning(v["viMeaning"])
    if (w, r) not in BY_READING or v["hskLevel"] < BY_READING[(w, r)][0]:
        BY_READING[(w, r)] = (v["hskLevel"], short)
        ENTRY_BY_READING[(w, r)] = v
    if w not in LEVEL or v["hskLevel"] < LEVEL[w]:
        LEVEL[w] = v["hskLevel"]
        MEANING[w] = short_meaning(v["viMeaning"])

# Names and words used in the stories that the HSK list lacks or reads ambiguously.
EXTRA = {
    "小何": "Xiǎo Hé", "小王": "Xiǎo Wáng", "小李": "Xiǎo Lǐ", "小林": "Xiǎo Lín", "小安": "Xiǎo Ān",
    "小张": "Xiǎo Zhāng", "小刘": "Xiǎo Liú", "小陈": "Xiǎo Chén", "小月": "Xiǎo Yuè", "小明": "Xiǎo Míng",
"小美": "Xiǎo Měi", "小文": "Xiǎo Wén", "小高": "Xiǎo Gāo", "小马": "Xiǎo Mǎ",
    "小周": "Xiǎo Zhōu", "小杨": "Xiǎo Yáng", "小吴": "Xiǎo Wú", "小赵": "Xiǎo Zhào", "小黄": "Xiǎo Huáng",
    "大卫": "Dàwèi", "玛丽": "Mǎlì", "安娜": "Ānnà", "阿明": "Ā Míng", "阿兰": "Ā Lán",
    "王老师": "Wáng lǎoshī", "李老师": "Lǐ lǎoshī", "张老师": "Zhāng lǎoshī", "陈老师": "Chén lǎoshī",
    "刘老师": "Liú lǎoshī", "林老师": "Lín lǎoshī", "周老师": "Zhōu lǎoshī", "高老师": "Gāo lǎoshī",
    "王经理": "Wáng jīnglǐ", "李经理": "Lǐ jīnglǐ", "张经理": "Zhāng jīnglǐ", "陈经理": "Chén jīnglǐ",
    "王医生": "Wáng yīshēng", "李医生": "Lǐ yīshēng", "张医生": "Zhāng yīshēng",
    "王阿姨": "Wáng āyí", "李阿姨": "Lǐ āyí", "张阿姨": "Zhāng āyí", "刘阿姨": "Liú āyí",
    "张奶奶": "Zhāng nǎinai", "王奶奶": "Wáng nǎinai", "李奶奶": "Lǐ nǎinai", "张爷爷": "Zhāng yéye", "王爷爷": "Wáng yéye", "李爷爷": "Lǐ yéye",
    "王先生": "Wáng xiānsheng", "李先生": "Lǐ xiānsheng", "张先生": "Zhāng xiānsheng",
    "王小姐": "Wáng xiǎojiě", "李小姐": "Lǐ xiǎojiě", "李明": "Lǐ Míng", "王芳": "Wáng Fāng",
    "张伟": "Zhāng Wěi", "刘洋": "Liú Yáng", "陈静": "Chén Jìng", "林华": "Lín Huá", "王平": "Wáng Píng",
    "老王": "Lǎo Wáng", "老李": "Lǎo Lǐ", "老张": "Lǎo Zhāng", "老陈": "Lǎo Chén", "老刘": "Lǎo Liú",
    "北京": "Běijīng", "上海": "Shànghǎi", "广州": "Guǎngzhōu", "深圳": "Shēnzhèn", "杭州": "Hángzhōu",
    "西安": "Xī'ān", "成都": "Chéngdū", "南京": "Nánjīng", "昆明": "Kūnmíng", "云南": "Yúnnán",
    "越南": "Yuènán", "河内": "Hénèi", "胡志明市": "Hú Zhìmíng Shì", "岘港": "Xiàngǎng",
    "中国": "Zhōngguó", "美国": "Měiguó", "英国": "Yīngguó", "日本": "Rìběn", "韩国": "Hánguó",
    "法国": "Fǎguó", "德国": "Déguó", "泰国": "Tàiguó", "长城": "Chángchéng", "黄山": "Huáng Shān",
    "西湖": "Xī Hú", "长江": "Cháng Jiāng", "春节": "Chūn Jié", "中秋节": "Zhōngqiū Jié",
    "汉语": "Hànyǔ", "中文": "Zhōngwén", "英语": "Yīngyǔ", "越南语": "Yuènányǔ", "普通话": "pǔtōnghuà",
    "微信": "Wēixìn", "妈妈": "māma", "爸爸": "bàba", "哥哥": "gēge", "姐姐": "jiějie", "弟弟": "dìdi",
    "妹妹": "mèimei", "奶奶": "nǎinai", "爷爷": "yéye", "谢谢": "xièxie", "朋友": "péngyou",
    "东西": "dōngxi", "时候": "shíhou", "喜欢": "xǐhuan", "认识": "rènshi", "觉得": "juéde",
    "先生": "xiānsheng", "衣服": "yīfu", "漂亮": "piàoliang", "休息": "xiūxi", "知道": "zhīdào",
    "地方": "dìfang", "意思": "yìsi", "事情": "shìqing", "名字": "míngzi", "已经": "yǐjīng",
    "一下": "yíxià", "一点儿": "yìdiǎnr", "一起": "yìqǐ", "一样": "yíyàng", "一定": "yídìng",
    "一共": "yígòng", "一直": "yìzhí", "一会儿": "yíhuìr", "一边": "yìbiān", "一般": "yìbān",
    "不客气": "bú kèqi", "没关系": "méi guānxi", "对不起": "duìbuqǐ", "不用": "búyòng",
    "怎么样": "zěnmeyàng", "为什么": "wèi shénme", "什么": "shénme", "这么": "zhème", "那么": "nàme",
    "我们": "wǒmen", "你们": "nǐmen", "他们": "tāmen", "她们": "tāmen", "咱们": "zánmen",
    "明白": "míngbai", "清楚": "qīngchu", "舒服": "shūfu", "麻烦": "máfan", "客气": "kèqi",
    "关系": "guānxi", "便宜": "piányi", "聪明": "cōngming", "暖和": "nuǎnhuo", "热闹": "rènao",
    "告诉": "gàosu", "打算": "dǎsuan", "商量": "shāngliang", "收拾": "shōushi", "学生": "xuésheng",
    "医生": "yīshēng", "大夫": "dàifu", "护士": "hùshi", "师傅": "shīfu", "丈夫": "zhàngfu",
    "太太": "tàitai", "孩子": "háizi", "儿子": "érzi", "桌子": "zhuōzi", "椅子": "yǐzi", "杯子": "bēizi",
    "包子": "bāozi", "饺子": "jiǎozi", "裤子": "kùzi", "鞋子": "xiézi", "帽子": "màozi", "房子": "fángzi",
    "早上": "zǎoshang", "晚上": "wǎnshang", "上午": "shàngwǔ", "下午": "xiàwǔ", "中午": "zhōngwǔ",
    "眼睛": "yǎnjing", "耳朵": "ěrduo", "头发": "tóufa", "脑子": "nǎozi", "嘴巴": "zuǐba",
    "看见": "kànjiàn", "听见": "tīngjiàn", "回来": "huílai", "回去": "huíqu", "出来": "chūlai",
    "出去": "chūqu", "进来": "jìnlai", "进去": "jìnqu", "起来": "qǐlai", "下来": "xiàlai", "上来": "shànglai",
    "过来": "guòlai", "过去": "guòqu", "怎么": "zěnme", "多少": "duōshao", "还是": "háishi",
    "地上": "dìshang", "里面": "lǐmiàn", "外面": "wàimiàn", "后面": "hòumiàn", "前面": "qiánmiàn",
    "银行": "yínháng", "行李": "xíngli", "长大": "zhǎngdà", "校长": "xiàozhǎng", "睡觉": "shuìjiào",
    "觉得": "juéde", "还有": "hái yǒu", "得到": "dédào", "记得": "jìde", "值得": "zhíde", "觉": "jiào",
    "了解": "liǎojiě", "为了": "wèile", "因为": "yīnwèi", "认为": "rènwéi", "成为": "chéngwéi",
    "作为": "zuòwéi", "以为": "yǐwéi", "行人": "xíngrén", "不行": "bù xíng", "可以": "kěyǐ",
    "差不多": "chàbuduō", "了不起": "liǎobuqǐ", "来不及": "láibují", "看不起": "kànbuqǐ",
    "一模一样": "yìmú-yíyàng", "老是": "lǎoshi", "小朋友": "xiǎopéngyou", "女儿": "nǚ'ér", "服务员": "fúwùyuán", "店员": "diànyuán",
    "售货员": "shòuhuòyuán", "路人": "lùrén", "老板": "lǎobǎn", "同事": "tóngshì",
    "英文": "Yīngwén", "你好": "nǐ hǎo", "您好": "nín hǎo", "打电话": "dǎ diànhuà",
    "上边": "shàngbian", "下边": "xiàbian", "前边": "qiánbian", "后边": "hòubian", "里边": "lǐbian",
    "左边": "zuǒbian", "右边": "yòubian", "旁边": "pángbiān", "东边": "dōngbian", "西边": "xībian",
    "南边": "nánbian", "北边": "běibian", "上面": "shàngmiàn", "下面": "xiàmiàn",
    # Reduplicated verbs take a neutral second syllable; 长 "long" after a degree word.
    "看看": "kànkan", "试试": "shìshi", "想想": "xiǎngxiang", "走走": "zǒuzou", "问问": "wènwen",
    "听听": "tīngting", "说说": "shuōshuo", "等等": "děngdeng", "尝尝": "chángchang", "找找": "zhǎozhao",
    "多长": "duō cháng", "很长": "hěn cháng", "长一点儿": "cháng yìdiǎnr", "那条长": "nà tiáo cháng", "太长": "tài cháng", "这么长": "zhème cháng", "那么长": "nàme cháng",
    "房东": "fángdōng", "慢慢地": "mànmàn de", "好好": "hǎohǎo",
    "村子": "cūnzi", "篮球队": "lánqiú duì", "足球队": "zúqiú duì", "好多了": "hǎo duō le", "哇": "wā",
    "星期一": "xīngqīyī", "星期二": "xīngqī'èr", "星期三": "xīngqīsān", "星期四": "xīngqīsì",
    "星期五": "xīngqīwǔ", "星期六": "xīngqīliù", "河边": "hébiān", "海边": "hǎibiān", "路边": "lùbiān",
    "楼下": "lóuxià", "楼上": "lóushàng", "班长": "bānzhǎng", "睡不着": "shuì bu zháo",
    "咖啡馆": "kāfēiguǎn", "阴天": "yīntiān", "晴天": "qíngtiān", "牛肉": "niúròu", "羊肉": "yángròu",
    "肉菜": "ròucài", "你好好": "nǐ hǎohǎo", "外国人": "wàiguórén", "爬不上去": "pá bu shàngqu",
    "我得": "wǒ děi", "你得": "nǐ děi", "他得": "tā děi", "她得": "tā děi", "我们得": "wǒmen děi",
    "咱们得": "zánmen děi", "你们得": "nǐmen děi", "园子": "yuánzi", "脏": "zāng", "睡着了": "shuì zháo le",
    "慢慢": "mànmàn", "您得": "nín děi", "刮倒": "guā dǎo",
    "一点一点": "yìdiǎn yìdiǎn", "一步一步": "yí bù yí bù", "一步一步地": "yí bù yí bù de", "都": "dōu",
    "生词": "shēngcí", "标点": "biāodiǎn", "放过": "fàngguò", "得了": "dé le", "说的话": "shuō de huà",
    "学生证": "xuéshēngzhèng", "家最近": "jiā zuì jìn",
    "复印件": "fùyìnjiàn", "网店": "wǎngdiàn", "以防": "yǐfáng", "以防万一": "yǐfáng wànyī", "翻译不了": "fānyì bu liǎo", "结果": "jiéguǒ", "打乱": "dǎluàn",
    "场": "chǎng", "又得": "yòu děi", "球赛": "qiúsài", "好地": "hǎo de", "传": "chuán", "聊天": "liáotiān",
    "聊聊": "liáoliao", "香味": "xiāngwèi", "弹": "tán", "说不出": "shuō bu chū", "落": "luò", "数一数": "shǔ yi shǔ", "垃圾桶": "lājītǒng",
    "背背": "bèibei", "单词": "dāncí", "伸伸": "shēnshen", "书桌": "shūzhuō", "真心": "zhēnxīn",
    "轻轻地": "qīngqīng de", "轻轻": "qīngqīng", "百分之": "bǎifēnzhī", "宁可": "nìngkě", "报销": "bàoxiāo", "相似": "xiāngsì", "相似的": "xiāngsì de", "要不要": "yào bu yào", "教": "jiāo", "电子": "diànzǐ", "纸质": "zhǐzhì", "小军": "Xiǎojūn", "幸好": "xìnghǎo", "要不然": "yàobùrán", "分担": "fēndān", "风沙": "fēngshā", "沙地": "shādì", "绿地": "lǜdì", "塑料袋": "sùliàodài", "周六": "zhōuliù", "不了": "bu liǎo", "还得说": "hái děi shuō", "还得看": "hái děi kàn", "样本": "yàngběn", "偏差": "piānchā", "随机": "suíjī", "藻类": "zǎolèi", "排水口": "páishuǐkǒu", "远处": "yuǎnchù", "消防车": "xiāofángchē", "游乐场": "yóulèchǎng", "长椅": "chángyǐ", "周五": "zhōuwǔ", "空运": "kōngyùn", "时间长了": "shíjiān cháng le", "不用长": "búyòng cháng", "导语": "dǎoyǔ", "看点": "kàndiǎn", "现成": "xiànchéng", "缝": "féng", "试行": "shìxíng", "元宵节": "Yuánxiāojié", "经费": "jīngfèi", "时间长": "shíjiān cháng", "泥土": "nítǔ", "转述": "zhuǎnshù", "转述的话": "zhuǎnshù de huà", "核实": "héshí", "分辨": "fēnbiàn", "还得继续": "hái děi jìxù", "过桥": "guò qiáo", "当面向": "dāngmiàn xiàng", "失信": "shīxìn", "室友": "shìyǒu", "朝向": "cháoxiàng", "礼堂": "lǐtáng", "社长": "shèzhǎng", "大都": "dàdōu", "大都市": "dà dūshì", "算法": "suànfǎ", "餐券": "cānquàn", "裁缝": "cáifeng", "正文": "zhèngwén", "洗发水": "xǐfàshuǐ", "单价": "dānjià", "剩下": "shèngxià", "剩下的": "shèngxià de", "上去": "shàngqu", "下去": "xiàqu",
}
EXTRA.pop("觉", None)  # a lone 觉 is ambiguous; 睡觉 and 觉得 are listed above
DICT: dict[str, str] = {}
for w, rs in READINGS.items():
    if len(rs) == 1 and len(w) > 1:
        DICT[w] = next(iter(rs))
DICT.update(EXTRA)
for _sn, _sp in (("王", "Wáng"), ("李", "Lǐ"), ("张", "Zhāng"), ("刘", "Liú"), ("陈", "Chén"), ("林", "Lín"),
                 ("周", "Zhōu"), ("马", "Mǎ"), ("高", "Gāo"), ("黄", "Huáng"), ("杨", "Yáng"), ("赵", "Zhào"), ("阮", "Ruǎn")):
    DICT["姓" + _sn] = "xìng " + _sp
# Dictionary words that the greedy match finds across a word boundary in our sentences.
for w in ("多元", "说明天", "上学期", "最好", "天下"):  # 最近/最好 read as 最 + adjective in our lines
    DICT.pop(w, None)
MAXLEN = max(len(w) for w in DICT)

# Characters whose reading depends on context: lines containing them alone are reported.
POLY = set("还行长得地着只种少教场觉便为重差发干空背处分量数应相调乐假角系转传朝降薄血曾尽省弹将称参冲倒恶仔当")
HAN = re.compile(r"[\u3400-\u9fff]")
PUNCT = {"，": ",", "。": ".", "！": "!", "？": "?", "：": ":", "；": ";", "、": ",", "（": "(", "）": ")", "…": "…", "—": "—", "·": "·"}


def tone_of(s: str) -> int:
    for ch in s:
        for t, group in enumerate(("āēīōūǖĀĒĪŌŪǕ", "áéíóúǘÁÉÍÓÚǗ", "ǎěǐǒǔǚǍĚǏǑǓǙ", "àèìòùǜÀÈÌÒÙǛ"), start=1):
            if ch in group:
                return t
    return 5


def _best(run: str) -> list[str]:
    """Cheapest split of a run of Han characters. Each token costs 1, a lone character a
    little more, and rarer (higher HSK level) words slightly more, so 晚上 + 去 beats
    晚 + 上去 and 有 + 时间 beats 有时 + 间. A measure 个 after a number or 这/那/几 is never
    the start of a longer word (两个人 = 两 + 个 + 人)."""
    n = len(run)
    best = [0.0] + [float("inf")] * n
    back = [0] * (n + 1)
    for j in range(1, n + 1):
        for i in range(max(0, j - MAXLEN), j):
            w = run[i:j]
            if len(w) > 1 and w not in DICT:
                continue
            if len(w) > 1 and w[0] == "个" and i > 0 and run[i - 1] in "零一二三四五六七八九十百千万多两几这那每哪":
                continue
            # 一点/一下… right after a numeral belong to the number (十一点 = 11 o'clock).
            if len(w) > 1 and w[0] in "一二" and i > 0 and run[i - 1] in "零十百千万":
                continue
            cost = (1.0 if len(w) > 1 else 1.2) + 0.15 * LEVEL.get(w, 1)
            if best[i] + cost < best[j]:
                best[j], back[j] = best[i] + cost, i
    out, j = [], n
    while j > 0:
        out.insert(0, run[back[j]:j])
        j = back[j]
    return out


def segment(text: str):
    """Dictionary segmentation (see _best); yields (token, pinyin or None)."""
    out, run = [], ""
    def flush():
        nonlocal run
        if run:
            out.extend((w, DICT[w] if len(w) > 1 else "") for w in _best(run))
            run = ""
    for ch in text:
        if HAN.match(ch):
            run += ch
        else:
            flush()
            out.append((ch, None))
    flush()
    return out


SURNAMES = set("王李张刘陈杨黄赵吴周徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾萧田董袁潘蒋蔡余杜叶程苏魏吕丁任沈姚卢姜崔钟谭陆汪范金石廖贾夏韦付方白邹孟熊秦邱江尹薛闫段雷侯龙史陶黎贺顾毛郝龚邵万钱严覃武戴莫孔向汤")
TITLES = {"先生", "女士", "老师", "经理", "医生", "阿姨", "小姐", "叔叔", "同学", "教授", "师傅", "大夫", "太太", "总", "大爷", "奶奶", "爷爷", "主任", "律师", "记者", "校长", "老板"}
NUM = set("零一二三四五六七八九十百千万两第")
NUM_JOIN = set("零一二三四五六七八九十百")


def char_reading(tokens, k: int) -> str:
    """Pinyin for a single-character token, using its neighbours."""
    w = tokens[k][0]
    prev = tokens[k - 1][0] if k > 0 else ""
    nxt = tokens[k + 1][0] if k + 1 < len(tokens) else ""
    if w in EXTRA:
        return EXTRA[w]
    if w in "的吗呢吧啊呀嘛":
        return {"的": "de", "吗": "ma", "呢": "ne", "吧": "ba", "啊": "a", "呀": "ya", "嘛": "ma"}[w]
    if w == "了":
        return "le"
    before = tokens[k - 2][0] if k > 1 else ""
    if w == "着" and prev and prev[-1] in "不得" and before and HAN.match(before[-1]):
        return "zháo"  # 用不着, 睡不着, 找得着: the result zháo
    if w == "着" and prev and HAN.match(prev[-1]):
        return "zhe"
    if w == "过" and prev and HAN.match(prev[-1]) and nxt not in ("来", "去", "得") and prev[-1] not in "不没太又再也都还就才刚先已":
        return "guo"
    if w == "地" and len(prev) >= 2 and nxt and HAN.match(nxt[0]):
        return "de"
    if w == "得" and prev and HAN.match(prev[-1]):
        return "de"
    if w == "只" and prev and (prev[-1] in NUM or prev[-1] in "这那几每哪"):
        return "zhī"
    if w == "个" and prev and (prev[-1] in NUM or prev[-1] in "这那几每哪"):
        return "ge"
    if w == "不" and prev and nxt and prev == nxt:
        return "bu"
    if w == "一" and prev and nxt and prev == nxt:
        return "yi"
    if w == "一":
        return "yī"  # citation tone; finalize.ts applies the spoken 一 tone
    if w == "不":
        return "bù"
    if w == "们":
        return "men"
    if w == "谁":
        return "shéi"
    if w == "个":
        return "ge"
    # pypinyin with the neighbouring Han tokens only (punctuation would shift positions)
    lo = k
    while lo > 0 and k - lo < 2 and tokens[lo - 1][1] is not None:
        lo -= 1
    hi = k
    while hi + 1 < len(tokens) and hi - k < 2 and tokens[hi + 1][1] is not None:
        hi += 1
    ctx = "".join(t[0] for t in tokens[lo:hi + 1])
    pos = sum(len(t[0]) for t in tokens[lo:k])
    got = py_pinyin(ctx, style=Style.TONE, heteronym=False)
    if len(got) != len(ctx):
        return py_pinyin(w, style=Style.TONE)[0][0]
    return got[pos][0]


def to_pinyin(zh: str) -> str:
    tokens = segment(zh)
    # 一/不 tone change is applied afterwards by finalize.ts (normalizeYiBu), the project rule.
    words: list[tuple[str, str]] = []  # (token, pinyin)
    for k, (w, p) in enumerate(tokens):
        if p is None:
            words.append((w, ""))
        elif p:
            words.append((w, p))
        elif w in NUM_JOIN and words and words[-1][0] and all(c in NUM_JOIN for c in words[-1][0]) and words[-1][1]:
            prev_w, prev_p = words.pop()  # 十八 shíbā, 十二 shí'èr, 二十五 èrshíwǔ
            r = char_reading(tokens, k)
            words.append((prev_w + w, prev_p + ("'" if r[0] in "aoeāáǎàōóǒòēéěè" else "") + r))
        elif w in ("们", "儿") and words and words[-1][1] and HAN.match(words[-1][0][-1]):
            prev_w, prev_p = words.pop()  # 朋友们 péngyoumen, 这儿 zhèr
            words.append((prev_w + w, prev_p + ("men" if w == "们" else "r")))
        else:
            words.append((w, char_reading(tokens, k)))
    # Surname before a title is a name: 王女士 Wáng nǚshì, 李叔叔 Lǐ shūshu.
    for k in range(len(words) - 1):
        w, p = words[k]
        if len(w) == 1 and w in SURNAMES and words[k + 1][0] in TITLES and p:
            words[k] = (w, p[0].upper() + p[1:])
    out, cap = "", True
    for w, word in words:
        if not HAN.match(w[0]):
            ch = PUNCT.get(w, w)
            if ch in ",.!?:;)":
                out = out.rstrip() + ch + " "
            elif ch in "“‘(":
                if out.rstrip().endswith(":"):
                    cap = True
                out += ch
            elif ch in "”’":
                out = out.rstrip() + ch + " "
            elif ch.strip():
                out += ch
            else:
                out += " "
            if ch in ".!?":
                cap = True
            continue
        if cap and word:
            word = word[0].upper() + word[1:]
            cap = False
        out += word + " "
    out = re.sub(r"\s+", " ", out).strip().replace("’", "'")
    out = re.sub(r"“\s+", "“", out)
    out = re.sub(r"\s+”", "”", out)
    return out


def reading_in_line(w: str, py: str):
    """The HSK reading of w that the line's pinyin actually uses; None if it cannot be told."""
    rs = READINGS[w]
    if len(rs) == 1:
        return next(iter(rs))
    low = py.lower()
    tokens = set(re.findall(r"[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü']+", low))
    flat = re.sub(r"[^a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]", "", low)
    hits = [r for r in rs if (r.lower() in tokens if " " not in r and len(w) == 1 else r.lower().replace(" ", "").replace("'", "") in flat)]
    return hits[0] if len(hits) == 1 else None


def meaning_here(w: str, r: str, zh: str, start: int, vi: str | None) -> str:
    """The short meaning of (w, r) as this line uses it: the sense homographs.txt picks from the translation."""
    e = ENTRY_BY_READING.get((w, r))
    return gloss_vi(e, vi, counted_before(zh, start)) if e and vi else BY_READING[(w, r)][1]


def above_level(zh: str, level: int, py: str, vi: str | None = None):
    seen, gl, at = set(), [], 0
    for w, _ in segment(zh):
        start, at = at, at + len(w)
        if w in seen or w not in LEVEL:
            continue
        r = reading_in_line(w, py)
        if r is None:
            continue
        lv, meaning = BY_READING[(w, r)]
        meaning = meaning_here(w, r, zh, start, vi)
        if lv > level:
            seen.add(w)
            gl.append([w, DICT.get(w, r) if len(READINGS[w]) == 1 else r, meaning, lv])
    return gl


def parse(path: str):
    blocks, cur = [], None
    with open(path, encoding="utf-8") as fh:
        for n, raw in enumerate(fh, 1):
            line = raw.rstrip("\n").strip()
            if not line or line.startswith("#"):
                continue
            if line.startswith("=== "):
                cur = {"id": line[4:].strip(), "lines": []}
                blocks.append(cur)
                continue
            if cur is None:
                raise SystemExit(f"{path}:{n}: text before the first === block")
            cur["lines"].append((n, line))
    return blocks


def split_py(s: str):
    if "||" in s:
        a, b = s.split("||", 1)
        return a.strip(), b.strip()
    return s.strip(), None


POS_LABEL = {"名": "Danh từ", "动": "Động từ", "形": "Tính từ"}


def auto_groups(ids: list[str], start: int) -> list[dict]:
    """Groups of at most 8 words by part of speech, in the lesson's own order (used for HSK 4-6)."""
    buckets: dict[str, list[str]] = {}
    for i in ids:
        pos = (BY_ID[i].get("pos") or "")[:1]
        buckets.setdefault(POS_LABEL.get(pos, "Từ khác"), []).append(i)
    small = [k for k, v in buckets.items() if k != "Từ khác" and len(v) < 3]
    for k in small:
        buckets.setdefault("Từ khác", []).extend(buckets.pop(k))
    out = []
    for label in ("Danh từ", "Động từ", "Tính từ", "Từ khác"):
        words = buckets.get(label, [])
        if not words:
            continue
        n = -(-len(words) // 8)
        size = -(-len(words) // n)
        for k in range(n):
            chunk = words[k * size:(k + 1) * size]
            if not chunk:
                continue
            head = "、".join(BY_ID[i]["simplified"] for i in chunk[:3])
            out.append({"id": f"g{start + len(out) + 1}", "titleVi": f"{label} · {head}", "vocabIds": chunk})
    return out


def compile_block(b, path):
    lid = b["id"]
    lesson = LESSONS.get(lid)
    if not lesson:
        raise SystemExit(f"unknown lesson {lid}")
    level = lesson["level"]
    o = {"id": lid, "reviewStatus": REVIEW,
         "provenance": {"author": "HanPath 4.0", "basis": f"Từ và mục ngữ pháp của bài {lid}; câu viết mới, từ trên cấp có chú thích", "nativeReview": False},
         "sessions": [], "dialogues": [], "reflexes": [], "frames": []}
    report = {"poly": [], "above": set(), "errors": []}
    mode, target = None, None

    def make_line(zh: str, vi: str, sp: str | None = None, given: str | None = None):
        py = given or to_pinyin(zh)
        line = {"sp": sp, "zh": zh, "py": py, "vi": vi} if sp else {"zh": zh, "py": py, "vi": vi}
        gl = above_level(zh, level, py, vi)
        if gl:
            line["gl"] = gl
            report["above"].update(g[0] for g in gl)
        if not given and any(c in POLY for c in zh):
            singles = [w for w, p in segment(zh) if p == "" and w in POLY]
            if singles:
                report["poly"].append(f"{zh} => {py}  [{''.join(singles)}]")
        return line

    for n, line in b["lines"]:
        where = f"{os.path.basename(path)}:{n}"
        if line.startswith("grammar:"):
            o["focusGrammarId"] = line.split(":", 1)[1].strip()
            if o["focusGrammarId"] not in HANDBOOK:
                report["errors"].append(f"{where} grammar id not in handbook: {o['focusGrammarId']}")
        elif line.startswith("note:"):
            o["grammarNoteVi"] = line.split(":", 1)[1].strip()
        elif line.strip() == "group auto":
            o["_auto"] = True
        elif line.startswith("group "):
            head, ids = line[6:].split(":", 1)
            gid, title = head.split(" ", 1)
            o["sessions"].append({"id": gid, "titleVi": title.strip(), "vocabIds": ids.split()})
        elif line.startswith("dialogue:"):
            title, _, ctx = line.split(":", 1)[1].partition("|")
            target = {"titleVi": title.strip(), "contextVi": ctx.strip(), "lines": []}
            if not ctx.strip():
                target.pop("contextVi")
            o["dialogues"].append(target)
            mode = "dialogue"
        elif line.startswith("reading:"):
            o["reading"] = {"titleVi": line.split(":", 1)[1].strip(), "lines": []}
            target, mode = o["reading"], "reading"
        elif line.startswith("reflex:"):
            body, given = split_py(line.split(":", 1)[1])
            parts = [p.strip() for p in body.split("|")]
            if len(parts) < 3:
                report["errors"].append(f"{where} reflex needs prompt | zh | vi")
                continue
            r = make_line(parts[1], parts[2], None, given)
            r = {"promptVi": parts[0], **r}
            if len(parts) > 3 and parts[3]:
                r["noteVi"] = parts[3]
            o["reflexes"].append(r)
            mode = None
        elif line.startswith("frame:"):
            fz, _, fv = line.split(":", 1)[1].partition("|")
            target = {"frameZh": fz.strip(), "frameVi": fv.strip(), "slots": []}
            if target["frameZh"].count("___") != 1:
                report["errors"].append(f"frame needs exactly one ___: {target['frameZh']}")
            o["frames"].append(target)
            mode = "frame"
        elif line.startswith("- ") and mode == "frame":
            body, given = split_py(line[2:])
            slot, _, vi = body.partition("|")
            full = target["frameZh"].replace("___", slot.strip())
            ln = make_line(full, vi.strip(), None, given)
            target["slots"].append({"zh": slot.strip(), "py": ln["py"], "vi": ln["vi"], **({"gl": ln["gl"]} if "gl" in ln else {})})
        elif mode == "dialogue":
            body, given = split_py(line)
            m = re.match(r"^([^:：|]{1,12})[:：]\s*(.+?)\s*\|\s*(.+)$", body)
            if not m:
                report["errors"].append(f"{where} dialogue line needs 'Speaker: 中文 | Việt'")
                continue
            target["lines"].append(make_line(m.group(2), m.group(3), m.group(1).strip(), given))
        elif mode == "reading":
            body, given = split_py(line)
            zh, _, vi = body.partition("|")
            if not vi.strip():
                report["errors"].append(f"{where} reading line needs '中文 | Việt'")
                continue
            target["lines"].append(make_line(zh.strip(), vi.strip(), None, given))
        else:
            report["errors"].append(f"{where} unexpected line: {line[:40]}")
    want = lesson["newVocabIds"]
    if o.pop("_auto", False):
        taken = {i for s in o["sessions"] for i in s["vocabIds"]}
        o["sessions"].extend(auto_groups([i for i in want if i not in taken], len(o["sessions"])))
    # groups must cover the lesson words exactly once
    ids = [i for s in o["sessions"] for i in s["vocabIds"]]
    if sorted(ids) != sorted(want):
        missing = [i for i in want if i not in ids]
        extra = [i for i in ids if i not in want]
        dup = sorted({i for i in ids if ids.count(i) > 1})
        report["errors"].append(f"{lid} groups: missing {missing} extra {extra} duplicate {dup}")
    for s in o["sessions"]:
        if len(s["vocabIds"]) > 9:
            report["errors"].append(f"{lid} group {s['id']} has {len(s['vocabIds'])} words")
    text = " ".join(l["zh"] for d in o["dialogues"] for l in d["lines"]) + " " + " ".join(l["zh"] for l in o.get("reading", {}).get("lines", []))
    unused = [BY_ID[i]["simplified"] for i in want if BY_ID[i]["simplified"] not in text]
    if not o["frames"]:
        o.pop("frames")
    return o, report, unused, len(want)


def main(levels):
    os.makedirs(OUT, exist_ok=True)
    files = [os.path.join(SRC, f"{l}.txt") for l in levels] if levels else sorted(glob.glob(os.path.join(SRC, "hsk[1-6].txt")))  # not hsk2-2010-levels-1-2.txt, a word list
    written, failed = [], False
    for path in files:
        for b in parse(path):
            o, rep, unused, total = compile_block(b, path)
            print(f"--- {o['id']}: {len(o['sessions'])} groups, {sum(len(d['lines']) for d in o['dialogues'])} dialogue lines, "
                  f"{len(o.get('reading', {}).get('lines', []))} reading lines, {len(o['reflexes'])} reflexes; "
                  f"lesson words used {total - len(unused)}/{total}")
            for e in rep["errors"]:
                print("  ERROR", e)
                failed = True
            for p in rep["poly"]:
                print("  check", p)
            if rep["above"]:
                print("  above level:", " ".join(sorted(rep["above"])))
            if unused:
                print("  unused:", " ".join(unused))
            with open(os.path.join(OUT, o["id"] + ".json"), "w", encoding="utf-8", newline="\n") as fh:
                json.dump(o, fh, ensure_ascii=False, indent=1)
                fh.write("\n")
            written.append(o["id"])
    index_path = os.path.join(DATA, "curriculum", "v4", "index.json")
    with open(index_path, encoding="utf-8") as fh:
        index = json.load(fh)
    order = [l for n in range(1, 7) for l in (x["id"] for x in load(f"curriculum/v3/hsk{n}.json")["lessons"])]
    have = {os.path.basename(p)[:-5] for p in glob.glob(os.path.join(OUT, "*.json"))}
    index["lessons"] = [l for l in order if l in have]
    with open(index_path, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(index, fh, ensure_ascii=False, indent=1)
        fh.write("\n")
    r = subprocess.run(["node", os.path.join(HERE, "finalize.ts"), *written], cwd=ROOT)
    if failed or r.returncode:
        sys.exit(1)


if __name__ == "__main__":
    main(sys.argv[1:])
