#!/usr/bin/env python3
"""
VC07 Prep: Extracts deterministic seeds for:
  1. Component Families (.cache/vc_batches/component_family_seeds.json):
     - All phonetic components shared by >= 2 HSK 1-6 Hanzi
     - Major semantic radicals shared by HSK 1-6 Hanzi (curated 8-14 representative members per radical)
  2. Word Families (.cache/vc_batches/word_family_seeds.json):
     - High-yield shared-morpheme compound networks (电, 学, 车, 机, 水, 心, 手, 人, 家, 国, 生, 话, 工, ...)
     - High-value semantic field networks (Gia đình, Đồ uống, Phương tiện, Cảm xúc, Công nghệ, Nghề nghiệp, ...)
"""

from __future__ import annotations

import json
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

ROOT = Path(__file__).resolve().parent.parent.parent
DATA = ROOT / "public" / "data"
VC_CACHE = ROOT / ".cache" / "vc_batches"

MAJOR_SEMANTIC_RADICALS = [
    ("氵", "nước, chất lỏng, dòng chảy"),
    ("忄", "tâm trạng, cảm xúc, tinh thần"),
    ("心", "tâm trí, tình cảm, suy nghĩ"),
    ("日", "mặt trời, ánh sáng, thời gian"),
    ("讠", "lời nói, ngôn ngữ, giao tiếp"),
    ("目", "con mắt, thị giác, quan sát"),
    ("扌", "bàn tay, động tác cầm nắm"),
    ("木", "cây cối, gỗ, thực vật"),
    ("火", "lửa, nhiệt độ, nấu nướng"),
    ("女", "phụ nữ, gia đình, quan hệ"),
    ("口", "miệng, ăn uống, phát âm"),
    ("⻊", "bàn chân, bước đi, vận động"),
    ("饣", "ăn uống, thực phẩm, dinh dưỡng"),
    ("钅", "kim loại, tiền tệ, công cụ"),
    ("贝", "giá trị, tài chính, mua bán"),
    ("辶", "di chuyển, đường đi, tiến trình"),
    ("疒", "bệnh tật, sức khỏe, triệu chứng"),
    ("艹", "thực vật, hoa cỏ, nông nghiệp"),
    ("⺮", "tre trúc, đồ dùng, văn phòng phẩm"),
    ("衤", "quần áo, trang phục, vải vóc"),
    ("⺼", "cơ thể, bộ phận, sinh lý"),
    ("土", "đất đai, địa hình, xây dựng"),
    ("石", "đá, khoáng chất, đồ cứng"),
    ("雨", "mưa gió, thời tiết, khí hậu"),
    ("车", "xe cộ, vận chuyển"),
    ("门", "cửa ngõ, không gian, đóng mở"),
    ("犭", "động vật, tính chất thú"),
    ("纟", "sợi tơ, dệt may, liên kết"),
]

PRODUCTIVE_MORPHEMES = [
    "电", "学", "车", "机", "书", "水", "心", "手", "人", "家", "国", "生", "话", "工", "天", "地",
    "时", "间", "事", "情", "意", "思", "法", "理", "力", "动", "公", "会", "发", "实", "现", "成",
    "分", "定", "正", "主", "明", "利", "感", "经", "济", "科", "社", "文", "化", "高", "新", "老",
    "出", "进", "开", "吃", "看", "听", "说", "写", "爱", "交", "通", "商", "医", "院", "校", "馆",
    "站", "票", "钱", "路", "房", "服", "色", "花", "球", "音", "影", "视", "网", "脑", "智", "能",
    "环", "境", "保", "护", "教", "育", "研", "究", "技", "术", "产", "品", "质", "量", "标", "准",
    "制", "度", "政", "策", "管", "组", "织", "关", "系", "态", "观", "点", "问", "题", "办", "结",
    "果", "原", "因", "条", "件", "希", "望", "决", "选", "择", "备", "验", "受", "兴", "趣", "习",
    "惯", "健", "康", "运", "旅", "游", "飞", "气", "温", "风", "雨", "光", "声", "言", "语", "字",
    "词", "数", "步", "速", "程", "效", "安", "全", "危", "险", "功", "失", "败", "自", "然", "绿",
    "热", "冷", "快", "慢", "好", "坏", "多", "少", "长", "短", "强", "弱", "真", "假", "重", "轻",
    "美", "善", "平", "和", "合", "作", "共", "同", "互", "相", "独", "特", "普", "常", "规", "则",
    "目", "标", "计", "划", "方", "向", "位", "置", "场", "所", "区", "域", "城", "市", "农", "村",
    "海", "山", "火", "灯", "表", "单", "报", "告", "信", "息", "数", "据", "证", "明", "责", "任",
    "权", "益", "义", "务", "价", "值", "收", "入", "消", "费", "投", "资", "创", "造", "设", "计",
]

SEMANTIC_FIELDS = [
    ("sf-family", "Gia đình & người thân", "家 / 亲属", ["爸爸", "妈妈", "哥哥", "姐姐", "弟弟", "妹妹", "爷爷", "奶奶", "家庭", "父母", "夫妻", "亲戚"]),
    ("sf-drinks", "Đồ uống & giải khát", "饮品", ["水", "茶", "咖啡", "牛奶", "果汁", "啤酒", "饮料", "红茶", "绿茶", "矿泉水"]),
    ("sf-food", "Món ăn & ẩm thực", "饮食", ["米饭", "面条", "饺子", "包子", "菜", "水果", "面包", "鸡蛋", "牛肉", "汤", "海鲜", "点心"]),
    ("sf-transport", "Phương tiện & đi lại", "交通工具", ["汽车", "火车", "飞机", "地铁", "公交车", "出租车", "自行车", "船", "高铁", "骑车"]),
    ("sf-weather", "Thời tiết & khí hậu", "天气与气候", ["天气", "晴天", "阴天", "下雨", "下雪", "刮风", "温度", "气候", "暖和", "凉快", "潮湿", "干燥"]),
    ("sf-emotions", "Cảm xúc & tâm trạng", "情绪与感受", ["高兴", "开心", "快乐", "难过", "伤心", "紧张", "担心", "害怕", "兴奋", "满意", "失望", "羡慕"]),
    ("sf-sports", "Thể thao & rèn luyện", "体育运动", ["运动", "跑步", "游泳", "打篮球", "踢足球", "打乒乓球", "爬山", "健身", "比赛", "锻炼"]),
    ("sf-professions", "Nghề nghiệp & công việc", "职业与工作", ["老师", "医生", "护士", "司机", "服务员", "经理", "记者", "工程师", "律师", "科学家", "作家", "翻译"]),
    ("sf-places", "Địa điểm công cộng", "公共场所", ["学校", "医院", "银行", "超市", "图书馆", "博物馆", "邮局", "机场", "火车站", "公园", "餐厅", "酒店"]),
    ("sf-technology", "Công nghệ & đời sống số", "科技与数字生活", ["电脑", "手机", "网络", "上网", "软件", "信息", "数据", "人工智能", "电子", "自动化", "系统", "技术"]),
    ("sf-environment", "Môi trường & thiên nhiên", "环境与自然", ["环境", "自然", "地球", "污染", "保护", "节约", "能源", "垃圾", "森林", "气候", "生态", "可持续"]),
    ("sf-study", "Học tập & nghiên cứu", "学习与研究", ["学习", "复习", "预习", "练习", "作业", "考试", "成绩", "知识", "方法", "研究", "论文", "毕业"]),
]


def main() -> None:
    seeds: list[dict[str, Any]] = json.loads((VC_CACHE / "hanzi_seeds.json").read_text(encoding="utf-8"))
    vocab: list[dict[str, Any]] = json.loads((DATA / "vocab" / "hsk-all.json").read_text(encoding="utf-8"))

    seed_by_ch = {h["char"]: h for h in seeds}
    vocab_by_id = {v["id"]: v for v in vocab}
    vocab_by_simp: dict[str, dict[str, Any]] = {}
    for v in vocab:
        vocab_by_simp.setdefault(v["simplified"], v)

    # Helper to find sample word containing a character
    words_by_char: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for v in vocab:
        for ch in dict.fromkeys(v["simplified"]):
            words_by_char[ch].append(v)

    def pick_sample_word(ch: str) -> dict[str, str]:
        cands = sorted(words_by_char.get(ch, []), key=lambda x: (x["hskLevel"], len(x["simplified"])))
        # Prefer 2-char compound word if available
        two = [x for x in cands if len(x["simplified"]) >= 2]
        chosen = two[0] if two else (cands[0] if cands else None)
        if not chosen:
            h = seed_by_ch[ch]
            return {"zh": ch, "pinyin": h["pinyin"][0], "vi": h["viMeaning"]}
        return {"zh": chosen["simplified"], "pinyin": chosen["pinyinDisplay"], "vi": chosen["viMeaning"]}

    # 1. Phonetic Component Families
    by_phon: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for h in seeds:
        ph = h.get("phoneticComponent")
        if ph:
            by_phon[ph].append(h)

    comp_families: list[dict[str, Any]] = []
    for ph, members in sorted(by_phon.items(), key=lambda kv: (-len(kv[1]), min(m["recognitionLevel"] for m in kv[1]), kv[0])):
        if len(members) < 2:
            continue
        members_sorted = sorted(members, key=lambda x: (x["recognitionLevel"], x["char"]))[:12]
        base_py = seed_by_ch[ph]["pinyin"][0] if ph in seed_by_ch else members_sorted[0]["pinyin"][0]
        comp_families.append({
            "id": f"cf-phon-{ord(ph):04x}",
            "component": ph,
            "familyKind": "phonetic",
            "basePinyin": base_py,
            "coreMeaningVi": seed_by_ch[ph]["viMeaning"] if ph in seed_by_ch else f"Thành phần gợi âm {ph}",
            "members": [
                {
                    "char": m["char"],
                    "pinyin": m["pinyin"][0],
                    "viMeaning": m["viMeaning"],
                    "hskLevel": m["recognitionLevel"],
                    "otherComponent": m.get("semanticComponent") or m["radical"],
                    "otherComponentRoleVi": m.get("radicalMeaningVi", ""),
                    "sampleWord": pick_sample_word(m["char"]),
                }
                for m in members_sorted
            ],
        })

    # 2. Semantic Radical Families
    by_rad: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for h in seeds:
        by_rad[h["radical"]].append(h)

    for rad, desc_vi in MAJOR_SEMANTIC_RADICALS:
        members = sorted(by_rad.get(rad, []), key=lambda x: (x["recognitionLevel"], x["strokeCount"], x["char"]))[:12]
        if len(members) < 3:
            continue
        comp_families.append({
            "id": f"cf-sem-{ord(rad):04x}",
            "component": rad,
            "familyKind": "semantic",
            "basePinyin": "",
            "coreMeaningVi": desc_vi,
            "members": [
                {
                    "char": m["char"],
                    "pinyin": m["pinyin"][0],
                    "viMeaning": m["viMeaning"],
                    "hskLevel": m["recognitionLevel"],
                    "otherComponent": m.get("phoneticComponent") or "",
                    "otherComponentRoleVi": "thành phần kết hợp",
                    "sampleWord": pick_sample_word(m["char"]),
                }
                for m in members
            ],
        })

    # 3. Word Families (shared morphemes + semantic fields)
    word_families: list[dict[str, Any]] = []
    seen_wf_ids: set[str] = set()
    for anchor in PRODUCTIVE_MORPHEMES:
        wf_id = f"wf-morph-{ord(anchor):04x}"
        if wf_id in seen_wf_ids:
            continue
        seen_wf_ids.add(wf_id)
        matches = [v for v in vocab if anchor in v["simplified"] and len(v["simplified"]) >= 2]
        # Balance across HSK levels 1..6 (up to 14 members)
        matches.sort(key=lambda v: (v["hskLevel"], len(v["simplified"]), v["id"]))
        picked: list[dict[str, Any]] = []
        seen_simp: set[str] = set()
        for lv in range(1, 7):
            lv_m = [v for v in matches if v["hskLevel"] == lv and v["simplified"] not in seen_simp]
            for v in lv_m[:3]:
                picked.append(v)
                seen_simp.add(v["simplified"])
        if len(picked) < 3:
            continue
        picked = picked[:14]
        h_anchor = seed_by_ch.get(anchor)
        word_families.append({
            "id": wf_id,
            "anchor": anchor,
            "anchorPinyin": h_anchor["pinyin"][0] if h_anchor else (vocab_by_simp.get(anchor, {}).get("pinyinDisplay", "")),
            "anchorMeaningVi": h_anchor["viMeaning"] if h_anchor else (vocab_by_simp.get(anchor, {}).get("viMeaning", anchor)),
            "familyType": "shared_morpheme",
            "members": [
                {
                    "vocabId": v["id"],
                    "simplified": v["simplified"],
                    "pinyin": v["pinyinDisplay"],
                    "viMeaning": v["viMeaning"],
                    "hskLevel": v["hskLevel"],
                }
                for v in picked
            ],
        })

    for fid, label_vi, anchor_zh, word_list in SEMANTIC_FIELDS:
        members: list[dict[str, Any]] = []
        for w in word_list:
            v = vocab_by_simp.get(w)
            if v:
                members.append({
                    "vocabId": v["id"],
                    "simplified": v["simplified"],
                    "pinyin": v["pinyinDisplay"],
                    "viMeaning": v["viMeaning"],
                    "hskLevel": v["hskLevel"],
                })
        if len(members) >= 4:
            word_families.append({
                "id": fid,
                "anchor": anchor_zh,
                "anchorPinyin": "",
                "anchorMeaningVi": label_vi,
                "familyType": "semantic_field",
                "members": members,
            })

    (VC_CACHE / "component_family_seeds.json").write_text(json.dumps(comp_families, ensure_ascii=False, indent=2), encoding="utf-8")
    (VC_CACHE / "word_family_seeds.json").write_text(json.dumps(word_families, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Generated {len(comp_families)} component family seeds and {len(word_families)} word family seeds.")


if __name__ == "__main__":
    main()
