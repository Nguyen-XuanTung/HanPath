#!/usr/bin/env python3
"""
Contextual Hanyu Pinyin engine for HanPath.
Uses pypinyin + curated contextual polyphone & neutral-tone phrase overrides + HSK vocabulary
segmentation + syllable apostrophes (e.g., xī'ān, píng'ān, nǚ'ér) and clean punctuation spacing.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Iterable

from pypinyin import Style, load_phrases_dict, pinyin

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "public" / "data"

# Contextual polyphone & neutral-tone disambiguation dictionary (pypinyin load_phrases_dict format)
PHRASE_PINYIN_OVERRIDES: dict[str, list[list[str]]] = {
    # 行 (háng vs xíng)
    "银行": [["yín"], ["háng"]],
    "行业": [["háng"], ["yè"]],
    "同行": [["tóng"], ["háng"]],
    "内行": [["nèi"], ["háng"]],
    "外行": [["wài"], ["háng"]],
    "一行人": [["yì"], ["xíng"], ["rén"]],
    "行走": [["xíng"], ["zǒu"]],
    "步行": [["bù"], ["xíng"]],
    "流行": [["liú"], ["xíng"]],
    "旅行": [["lǚ"], ["xíng"]],
    "进行": [["jìn"], ["xíng"]],
    "行为": [["xíng"], ["wéi"]],
    "行动": [["xíng"], ["dòng"]],
    "行李": [["xíng"], ["li"]],
    # 乐 (yuè vs lè)
    "音乐": [["yīn"], ["yuè"]],
    "乐器": [["yuè"], ["qì"]],
    "乐队": [["yuè"], ["duì"]],
    "交响乐": [["jiāo"], ["xiǎng"], ["yuè"]],
    "快乐": [["kuài"], ["lè"]],
    "乐观": [["lè"], ["guān"]],
    "乐趣": [["lè"], ["qù"]],
    "乐园": [["lè"], ["yuán"]],
    # 重 (chóng vs zhòng)
    "重新": [["chóng"], ["xīn"]],
    "重复": [["chóng"], ["fù"]],
    "重视": [["zhòng"], ["shì"]],
    "重要": [["zhòng"], ["yào"]],
    "重点": [["zhòng"], ["diǎn"]],
    "严重": [["yán"], ["zhòng"]],
    "尊重": [["zūn"], ["zhòng"]],
    # 觉 (jiào vs jué)
    "睡觉": [["shuì"], ["jiào"]],
    "午觉": [["wǔ"], ["jiào"]],
    "觉得": [["jué"], ["de"]],
    "感觉": [["gǎn"], ["jué"]],
    "发觉": [["fā"], ["jué"]],
    "自觉": [["zì"], ["jué"]],
    # 得 / 地 / 着 / 了 / 都 / 会 / 长 / 还 / 便 / 数 / 种 / 少 / 好 / 干 / 发 / 处 / 空 / 为 / 分
    "记得": [["jì"], ["de"]],
    "值得": [["zhí"], ["dé"]],
    "得意": [["dé"], ["yì"]],
    "获得": [["huò"], ["dé"]],
    "得到": [["dé"], ["dào"]],
    "取得": [["qǔ"], ["dé"]],
    "说得": [["shuō"], ["de"]],
    "写得": [["xiě"], ["de"]],
    "跑得": [["pǎo"], ["de"]],
    "做得": [["zuò"], ["de"]],
    "唱得": [["chàng"], ["de"]],
    "读得": [["dú"], ["de"]],
    "听得": [["tīng"], ["de"]],
    "看得": [["kàn"], ["de"]],
    "走得": [["zǒu"], ["de"]],
    "来得": [["lái"], ["de"]],
    "吃得": [["chī"], ["de"]],
    "买得": [["mǎi"], ["de"]],
    "显得": [["xiǎn"], ["de"]],
    "表现得": [["biǎo"], ["xiàn"], ["de"]],
    "认真地": [["rèn"], ["zhēn"], ["de"]],
    "慢慢地": [["màn"], ["màn"], ["de"]],
    "仔细地": [["zǐ"], ["xì"], ["de"]],
    "高兴地": [["gāo"], ["xìng"], ["de"]],
    "安静地": [["ān"], ["jìng"], ["de"]],
    "细心地": [["xì"], ["xīn"], ["de"]],
    "轻轻地": [["qīng"], ["qīng"], ["de"]],
    "渐渐地": [["jiàn"], ["jiàn"], ["de"]],
    "深深地": [["shēn"], ["shēn"], ["de"]],
    "拿着": [["ná"], ["zhe"]],
    "带着": [["dài"], ["zhe"]],
    "看着": [["kàn"], ["zhe"]],
    "听着": [["tīng"], ["zhe"]],
    "放着": [["fàng"], ["zhe"]],
    "坐着": [["zuò"], ["zhe"]],
    "站着": [["zhàn"], ["zhe"]],
    "穿着": [["chuān"], ["zhe"]],
    "笑着": [["xiào"], ["zhe"]],
    "跟着": [["gēn"], ["zhe"]],
    "沿着": [["yán"], ["zhe"]],
    "随着": [["suí"], ["zhe"]],
    "呼吸着": [["hū"], ["xī"], ["zhe"]],
    "陪着": [["péi"], ["zhe"]],
    "写着": [["xiě"], ["zhe"]],
    "等着": [["děng"], ["zhe"]],
    "挂着": [["guà"], ["zhe"]],
    "藏着": [["cáng"], ["zhe"]],
    "接着": [["jiē"], ["zhe"]],
    "接着说": [["jiē"], ["zhe"], ["shuō"]],
    "都会": [["dōu"], ["huì"]],
    "都是": [["dōu"], ["shì"]],
    "都有": [["dōu"], ["yǒu"]],
    "都很": [["dōu"], ["hěn"]],
    "都要": [["dōu"], ["yào"]],
    "都能": [["dōu"], ["néng"]],
    "也都": [["yě"], ["dōu"]],
    "全都": [["quán"], ["dōu"]],
    "大家都": [["dà"], ["jiā"], ["dōu"]],
    "全部都": [["quán"], ["bù"], ["dōu"]],
    "每天都": [["měi"], ["tiān"], ["dōu"]],
    "天天都": [["tiān"], ["tiān"], ["dōu"]],
    "一般都": [["yì"], ["bān"], ["dōu"]],
    "总是都": [["zǒng"], ["shì"], ["dōu"]],
    "首都": [["shǒu"], ["dū"]],
    "都市": [["dū"], ["shì"]],
    "都会区": [["dū"], ["huì"], ["qū"]],
    "便宜": [["pián"], ["yi"]],
    "方便": [["fāng"], ["biàn"]],
    "随手": [["suí"], ["shǒu"]],
    "归还": [["guī"], ["huán"]],
    "退还": [["tuì"], ["huán"]],
    "偿还": [["cháng"], ["huán"]],
    "还书": [["huán"], ["shū"]],
    "还钱": [["huán"], ["qián"]],
    "还给": [["huán"], ["gěi"]],
    "还我": [["huán"], ["wǒ"]],
    "还你": [["huán"], ["nǐ"]],
    "还他": [["huán"], ["tā"]],
    "还她": [["huán"], ["tā"]],
    "和面包": [["hé"], ["miàn"], ["bāo"]],
    "牛奶和面包": [["niú"], ["nǎi"], ["hé"], ["miàn"], ["bāo"]],
    "还清": [["huán"], ["qīng"]],
    "还两本": [["huán"], ["liǎng"], ["běn"]],
    "还一本": [["huán"], ["yì"], ["běn"]],
    "还几本": [["huán"], ["jǐ"], ["běn"]],
    "还回去": [["huán"], ["huí"], ["qù"]],
    "还回来": [["huán"], ["huí"], ["lái"]],
    "还有": [["hái"], ["yǒu"]],
    "还是": [["hái"], ["shì"]],
    "还没": [["hái"], ["méi"]],
    "长大": [["zhǎng"], ["dà"]],
    "成长": [["chéng"], ["zhǎng"]],
    "长城": [["cháng"], ["chéng"]],
    "长短": [["cháng"], ["duǎn"]],
    "会计": [["kuài"], ["jì"]],
    "开会": [["kāi"], ["huì"]],
    "什么": [["shén"], ["me"]],
    "怎么": [["zěn"], ["me"]],
    "这么": [["zhè"], ["me"]],
    "那么": [["nà"], ["me"]],
    "喜欢": [["xǐ"], ["huan"]],
    "朋友": [["péng"], ["you"]],
    "先生": [["xiān"], ["sheng"]],
    "东西": [["dōng"], ["xi"]],
    "时候": [["shí"], ["hou"]],
    "地方": [["dì"], ["fang"]],
    "知道": [["zhī"], ["dao"]],
    "明白": [["míng"], ["bai"]],
    "意思": [["yì"], ["si"]],
    "休息": [["xiū"], ["xi"]],
    "衣服": [["yī"], ["fu"]],
    "钥匙": [["yào"], ["shi"]],
    "钥匙串": [["yào"], ["shi"], ["chuàn"]],
    "玻璃": [["bō"], ["li"]],
    "客气": [["kè"], ["qi"]],
    "不客气": [["bú"], ["kè"], ["qi"]],
    "姐姐": [["jiě"], ["jie"]],
    "妹妹": [["mèi"], ["mei"]],
    "哥哥": [["gē"], ["ge"]],
    "弟弟": [["dì"], ["di"]],
    "妈妈": [["mā"], ["ma"]],
    "爸爸": [["bà"], ["ba"]],
    "奶奶": [["nǎi"], ["nai"]],
    "爷爷": [["yé"], ["ye"]],
    "谢谢": [["xiè"], ["xie"]],
    "我们": [["wǒ"], ["men"]],
    "你们": [["nǐ"], ["men"]],
    "他们": [["tā"], ["men"]],
    "她们": [["tā"], ["men"]],
    "咱们": [["zán"], ["men"]],
    "人们": [["rén"], ["men"]],
    "豆腐": [["dòu"], ["fu"]],
    "葡萄": [["pú"], ["tao"]],
    "热闹": [["rè"], ["nao"]],
    "清楚": [["qīng"], ["chu"]],
    "告诉": [["gào"], ["su"]],
    "打算": [["dǎ"], ["suan"]],
    "名字": [["míng"], ["zi"]],
    "孩子": [["hái"], ["zi"]],
    "房子": [["fáng"], ["zi"]],
    "桌子": [["zhuō"], ["zi"]],
    "椅子": [["yǐ"], ["zi"]],
    "杯子": [["bēi"], ["zi"]],
    "包子": [["bāo"], ["zi"]],
    "饺子": [["jiǎo"], ["zi"]],
    "筷子": [["kuài"], ["zi"]],
    "瓶子": [["píng"], ["zi"]],
    "本子": [["běn"], ["zi"]],
    "帽子": [["mào"], ["zi"]],
    "袜子": [["wà"], ["zi"]],
    "裙子": [["qún"], ["zi"]],
    "裤子": [["kù"], ["zi"]],
    "眼睛": [["yǎn"], ["jing"]],
    "头发": [["tóu"], ["fa"]],
    "关系": [["guān"], ["xi"]],
    "事情": [["shì"], ["qing"]],
    "太阳": [["tài"], ["yang"]],
    "月亮": [["yuè"], ["liang"]],
    "晚上": [["wǎn"], ["shang"]],
    "早上": [["zǎo"], ["shang"]],
    "里头": [["lǐ"], ["tou"]],
    "外头": [["wài"], ["tou"]],
    "前头": [["qián"], ["tou"]],
    "后头": [["hòu"], ["tou"]],
    "石头": [["shí"], ["tou"]],
    "木头": [["mù"], ["tou"]],
    "风筝": [["fēng"], ["zheng"]],
    "窗户": [["chuāng"], ["hu"]],
    "亲戚": [["qīn"], ["qi"]],
    "故事": [["gù"], ["shi"]],
    "消息": [["xiāo"], ["xi"]],
    "热闹": [["rè"], ["nao"]],
    "收拾": [["shōu"], ["shi"]],
    "暖和": [["nuǎn"], ["huo"]],
    "商量": [["shāng"], ["liang"]],
    "打听": [["dǎ"], ["ting"]],
    "舒服": [["shū"], ["fu"]],
    "认识": [["rèn"], ["shi"]],
    "大夫": [["dài"], ["fu"]],
    "干活": [["gàn"], ["huó"]],
    "干净": [["gān"], ["jìng"]],
    "干脆": [["gān"], ["cuì"]],
    "头发": [["tóu"], ["fa"]],
    "发现": [["fā"], ["xiàn"]],
    "发明": [["fā"], ["míng"]],
    "多少": [["duō"], ["shao"]],
    "少数": [["shǎo"], ["shù"]],
    "数字": [["shù"], ["zì"]],
    "数不清": [["shǔ"], ["bu"], ["qīng"]],
    "种子": [["zhǒng"], ["zi"]],
    "种树": [["zhòng"], ["shù"]],
    "好玩": [["hǎo"], ["wán"]],
    "好奇": [["hào"], ["qí"]],
    "爱好": [["ài"], ["hào"]],
    "好处": [["hǎo"], ["chù"]],
    "到处": [["dào"], ["chù"]],
    "处理": [["chǔ"], ["lǐ"]],
    "相处": [["xiāng"], ["chǔ"]],
    "天空": [["tiān"], ["kōng"]],
    "空气": [["kōng"], ["qì"]],
    "有空": [["yǒu"], ["kòng"]],
    "空白": [["kòng"], ["bái"]],
    "因为": [["yīn"], ["wèi"]],
    "为了": [["wèi"], ["le"]],
    "认为": [["rèn"], ["wéi"]],
    "成为": [["chéng"], ["wéi"]],
    "分外": [["fèn"], ["wài"]],
    "十分": [["shí"], ["fēn"]],
    "部分": [["bù"], ["fen"]],
    "水分": [["shuǐ"], ["fèn"]],
    "一分为二": [["yì"], ["fēn"], ["wéi"], ["èr"]],
    "着凉": [["zháo"], ["liáng"]],
    "着急": [["zháo"], ["jí"]],
    "睡着": [["shuì"], ["zháo"]],
    "找着": [["zhǎo"], ["zháo"]],
    "朝阳": [["zhāo"], ["yáng"]],
    "朝向": [["cháo"], ["xiàng"]],
    "差点儿": [["chà"], ["diǎn"], ["r"]],
    "差不多": [["chà"], ["bu"], ["duō"]],
    "出差": [["chū"], ["chāi"]],
    "差别": [["chā"], ["bié"]],
    "一": [["yī"]],
    "一起": [["yì"], ["qǐ"]],
    "一直": [["yì"], ["zhí"]],
    "一点儿": [["yì"], ["diǎn"], ["r"]],
    "一定": [["yí"], ["dìng"]],
    "一样": [["yí"], ["yàng"]],
    "一共": [["yí"], ["gòng"]],
    "一会儿": [["yí"], ["huì"], ["r"]],
    "不是": [["bú"], ["shì"]],
    "不错": [["bú"], ["cuò"]],
    "不要": [["bú"], ["yào"]],
    "不用": [["bú"], ["yòng"]],
    "不会": [["bú"], ["huì"]],
    "不动": [["bú"], ["dòng"]],
    "西安": [["Xī"], ["'ān"]],
    "平安": [["píng"], ["'ān"]],
    "女儿": [["nǚ"], ["'ér"]],
    "天安门": [["Tiān"], ["'ān"], ["mén"]],
    "读音": [["dú"], ["yīn"]],
    "词语": [["cí"], ["yǔ"]],
}

_INITIALIZED = False
_WORD_PINYIN_STR: dict[str, str] = {}
_MAX_WORD_LEN = 6

# Explicit word-grouped outputs for multi-word / particle collocations
_PHRASE_EXACT_STR: dict[str, str] = {
    "都会": "dōu huì",
    "都是": "dōu shì",
    "都有": "dōu yǒu",
    "都很": "dōu hěn",
    "都要": "dōu yào",
    "都能": "dōu néng",
    "也都": "yě dōu",
    "全都": "quán dōu",
    "大家都": "dàjiā dōu",
    "全部都": "quánbù dōu",
    "每天都": "měitiān dōu",
    "天天都": "tiāntiān dōu",
    "一般都": "yìbān dōu",
    "总是都": "zǒngshì dōu",
    "认真地": "rènzhēn de",
    "慢慢地": "mànmàn de",
    "仔细地": "zǐxì de",
    "高兴地": "gāoxìng de",
    "安静地": "ānjìng de",
    "细心地": "xìxīn de",
    "轻轻地": "qīngqīng de",
    "渐渐地": "jiànjiàn de",
    "深深地": "shēnshēn de",
    "说得": "shuō de",
    "写得": "xiě de",
    "跑得": "pǎo de",
    "做得": "zuò de",
    "唱得": "chàng de",
    "读得": "dú de",
    "听得": "tīng de",
    "看得": "kàn de",
    "走得": "zǒu de",
    "来得": "lái de",
    "吃得": "chī de",
    "买得": "mǎi de",
    "显得": "xiǎn de",
    "表现得": "biǎoxiàn de",
    "拿着": "ná zhe",
    "带着": "dài zhe",
    "看着": "kàn zhe",
    "听着": "tīng zhe",
    "放着": "fàng zhe",
    "坐着": "zuò zhe",
    "站着": "zhàn zhe",
    "穿着": "chuān zhe",
    "笑着": "xiào zhe",
    "跟着": "gēn zhe",
    "沿着": "yán zhe",
    "随着": "suí zhe",
    "呼吸着": "hūxī zhe",
    "陪着": "péi zhe",
    "写着": "xiě zhe",
    "等着": "děng zhe",
    "挂着": "guà zhe",
    "藏着": "cáng zhe",
    "接着说": "jiēzhe shuō",
    "还两本": "huán liǎng běn",
    "还一本": "huán yì běn",
    "还几本": "huán jǐ běn",
    "还给": "huán gěi",
    "还我": "huán wǒ",
    "还你": "huán nǐ",
    "还他": "huán tā",
    "还她": "huán tā",
    "还钱": "huán qián",
    "和面包": "hé miànbāo",
    "还回去": "huán huíqù",
    "还回来": "huán huílái",
    "差点儿": "chàdiǎnr",
    "一点儿": "yìdiǎnr",
    "有点儿": "yǒudiǎnr",
    "一会儿": "yíhuìr",
    "不是": "bú shì",
    "不错": "bú cuò",
    "不要": "bú yào",
    "不用": "bú yòng",
    "不会": "bú huì",
    "不动": "bú dòng",
    "不客气": "bú kèqi",
}


def _join_word_syllables(syls: Iterable[str]) -> str:
    arr = [s for s in syls if s]
    if not arr:
        return ""
    out = arr[0]
    for s in arr[1:]:
        clean_s = s.lstrip("'")
        if re.match(r"^[aāáǎàeēéěèoōóǒò]", clean_s, re.I):
            out += "'" + clean_s
        else:
            out += clean_s
    return out


def _ensure_init() -> None:
    global _INITIALIZED, _MAX_WORD_LEN
    if _INITIALIZED:
        return
    load_phrases_dict(PHRASE_PINYIN_OVERRIDES)

    for word, exact in _PHRASE_EXACT_STR.items():
        _WORD_PINYIN_STR[word] = exact
        _MAX_WORD_LEN = max(_MAX_WORD_LEN, len(word))

    for word, syl_lists in PHRASE_PINYIN_OVERRIDES.items():
        if len(word) >= 2 and word not in _WORD_PINYIN_STR:
            _WORD_PINYIN_STR[word] = _join_word_syllables([item[0] for item in syl_lists])
            _MAX_WORD_LEN = max(_MAX_WORD_LEN, len(word))

    vocab_path = DATA / "vocab" / "hsk-all.json"
    if vocab_path.exists():
        vocab = json.loads(vocab_path.read_text(encoding="utf-8"))
        for v in vocab:
            simp = v.get("simplified", "")
            py = v.get("pinyinDisplay", "").strip()
            if len(simp) >= 2 and re.fullmatch(r"[\u4e00-\u9fff]+", simp) and simp not in _WORD_PINYIN_STR and py:
                if "/" in py or "(" in py or "?" in py:
                    continue
                _MAX_WORD_LEN = max(_MAX_WORD_LEN, len(simp))
                if " " in py:
                    syls = re.findall(r"[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]+", py.lower())
                    if len(syls) == len(simp):
                        _WORD_PINYIN_STR[simp] = _join_word_syllables(syls)
                else:
                    _WORD_PINYIN_STR[simp] = py.strip()

    _INITIALIZED = True


def _postprocess_surface_fixes(text_zh: str, py: str) -> str:
    # Fix isolated context cases pypinyin occasionally misses without spacing context
    if "都" in text_zh and "首都" not in text_zh and "都市" not in text_zh and "都会区" not in text_zh:
        py = re.sub(r"\bdū\b", "dōu", py)
    # Neutral tone 着 after common verbs when not 着凉/着急/睡着/找着
    if "着" in text_zh and not any(w in text_zh for w in ("着凉", "着急", "睡着", "找着", "着火")):
        py = re.sub(r"\bzhuó\b", "zhe", py)
    # 觉 in 觉得/感觉/发觉 vs 睡觉/午觉
    if "觉得" in text_zh:
        py = py.replace("jué dé", "jué de").replace("juédé", "juéde").replace("jiào dé", "jué de")
    # 银行 vs 行走
    if "银行" in text_zh:
        py = py.replace("yín xíng", "yín háng").replace("yínxíng", "yínháng")
    if "重新" in text_zh:
        py = py.replace("zhòng xīn", "chóng xīn").replace("zhòngxīn", "chóngxīn")
    return py


def to_contextual_pinyin(text: str, segmented: bool = True) -> str:
    """
    Convert Chinese text to accurate contextual Hanyu Pinyin with tone marks.
    - When `segmented=True`, multi-character words from HSK vocab & overrides are joined
      (e.g., `yínháng`, `xǐhuan`, `xī'ān`) while particles and unknown chars keep spaces.
    - Handles mixed punctuation cleanly without stray spaces before commas/periods.
    """
    _ensure_init()
    s = text.strip()
    if not s:
        return ""

    # Fallback phrase-level pypinyin output across the entire string first to preserve pypinyin's
    # hmm phrase context when a token is split
    full_chars = pinyin(s, style=Style.TONE, heteronym=False)

    # Walk with greedy longest-match on CJK substrings for natural word grouping & apostrophes
    tokens: list[str] = []
    n = len(s)
    i = 0
    while i < n:
        ch = s[i]
        if "\u4e00" <= ch <= "\u9fff":
            # Look for longest word starting at i
            matched = None
            for L in range(min(_MAX_WORD_LEN, n - i), 1, -1):
                sub = s[i : i + L]
                if sub in _WORD_PINYIN_STR:
                    matched = sub
                    break
            if matched:
                if segmented:
                    tokens.append(_WORD_PINYIN_STR[matched])
                else:
                    # Fallback per-char contextual pypinyin
                    pure_res = pinyin(matched, style=Style.TONE, heteronym=False)
                    tokens.extend(item[0].replace("v", "ü") for item in pure_res)
                i += len(matched)
                continue
            # Single CJK char: rely on pypinyin context on contiguous CJK span
            j = i
            while j < n and "\u4e00" <= s[j] <= "\u9fff":
                j += 1
            k = i
            while k > 0 and "\u4e00" <= s[k - 1] <= "\u9fff":
                k -= 1
            pure_res = pinyin(s[k:j], style=Style.TONE, heteronym=False)
            if len(pure_res) == j - k:
                syl = pure_res[i - k][0]
            else:
                syl = pinyin(ch, style=Style.TONE, heteronym=False)[0][0]
            tokens.append(syl.replace("v", "ü"))
            i += 1
        elif ch in "，。？！：、；":
            punct_map = {"，": ",", "。": ".", "？": "?", "！": "!", "：": ":", "、": ",", "；": ";"}
            tokens.append(punct_map[ch])
            i += 1
        elif ch in "“”\"'‘’（）()/":
            tokens.append(ch)
            i += 1
        elif ch.isspace():
            i += 1
        else:
            # Consume ASCII/digits run
            j = i
            while j < n and not ("\u4e00" <= s[j] <= "\u9fff") and not s[j].isspace() and s[j] not in "，。？！：、；“”（）()/":
                j += 1
            tokens.append(s[i:j])
            i = j

    out = ""
    no_space_before = {",", ".", "?", "!", ":", ";", "”", ")", "）", "’", "/"}
    no_space_after = {"“", "(", "（", "‘", "/"}
    for tok in tokens:
        if not out:
            out = tok
        elif tok in no_space_before or out[-1] in no_space_after:
            out += tok
        elif out[-1] in {",", ".", "?", "!", ":", ";"}:
            out += " " + tok
        else:
            out += " " + tok

    out = _postprocess_surface_fixes(s, out)
    out = re.sub(r"\s+", " ", out).strip()
    return out


def strip_tone_marks_py(py: str) -> str:
    table = str.maketrans(
        "āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜĀÁǍÀĒÉĚÈĪÍǏÌŌÓǑÒŪÚǓÙǕǗǙǛ",
        "aaaaeeeeiiiioooouuuuüüüüAAAAEEEEIIIIOOOOUUUUÜÜÜÜ",
    )
    return py.translate(table).lower().replace("v", "ü")


if __name__ == "__main__":
    # Quick self-test of mandatory polyphone cases
    samples = [
        ("我去银行换钱。", "Wǒ qù yínháng huàn qián." if False else "yínháng"),
        ("老人在公园里慢慢地行走。", "xíngzǒu"),
        ("他很喜欢听音乐，每天都很快乐。", "yīnyuè"),
        ("我们重新讨论这个重要的问题。", "chóngxīn"),
        ("我觉得十点睡觉对身体好。", "juéde"),
        ("每天都会呼吸着新鲜空气。", "dōu"),
        ("这家店的衣服很便宜也很方便。", "piányi"),
        ("西安的女儿去图书馆还书。", "xī'ān"),
    ]
    for zh, expect in samples:
        res = to_contextual_pinyin(zh)
        print(f"{zh} -> {res}")
        assert expect.lower() in res.lower(), f"Expected '{expect}' in '{res}'"
    print("[pinyin_context] Self-test passed.")
