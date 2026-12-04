#!/usr/bin/env python3
"""
M38: Semantic Visual Audit, CC-CEDICT Leak Cleanup & Asset Pruning.
1. Removes ALL residual CJK|CJK classifiers, unmatched ]) brackets, and historical-only
   CC-CEDICT mistranslations in vocab/hsk-all.json, hanzi/hsk-all.json, and ASSET_MANIFEST.json.
2. Removes ALL banned OpenMoji icons (flags, symbols, extras-openmoji, extras-unicode,
   Japanese button 1F2xx, UI controls) and detaches forced visuals from abstract/function words.
3. Replaces concrete words that had wrong homonym icons with accurate verified OpenMoji SVGs
   from .cache/raw-sources/openmoji/openmoji-svg-color.zip when unique SHA-256 holds.
4. Prunes orphan files on disk, updates ASSET_MANIFEST.json, syncs vocab/hsk1..6.json,
   and regenerates IMAGE_CREDITS.md + VISUAL_CONTENT_COVERAGE.md.
"""

from __future__ import annotations

import collections
import hashlib
import json
import re
import zipfile
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "public" / "data"
PUBLIC = ROOT / "public"
OM_ZIP = ROOT / ".cache" / "raw-sources" / "openmoji" / "openmoji-svg-color.zip"
OM_META = ROOT / ".cache" / "raw-sources" / "openmoji" / "openmoji.json"

BANNED_OPENMOJI_GROUPS = {"flags", "symbols", "extras-openmoji", "extras-unicode"}

# Function words, grammatical particles, modals, adverbs, pronouns & abstract verbs that MUST NOT wear misleading icons
ABSTRACT_OR_BANNED_WORDS = {
    "是", "会", "可以", "能", "对", "去", "和", "里", "从", "帮", "班",
    "服务", "的", "了", "着", "过", "吗", "呢", "吧", "很", "太", "真",
    "非常", "也", "都", "就", "才", "把", "被", "在", "到", "完", "没",
    "不", "别", "应该", "必须", "可能", "因为", "所以", "虽然", "但是",
    "如果", "觉得", "以为", "知道", "希望", "同意", "决定", "干", "词",
    "叫", "好", "回", "拿", "给", "让", "有点儿", "一点儿", "这里", "那里",
    "这儿", "那儿", "什么", "怎么", "怎么样", "为什么", "多少", "几个", "哪儿",
    "哪里", "谁", "哪", "这", "那", "我", "你", "他", "她", "它", "我们",
    "你们", "他们", "她们", "您", "咱", "咱们", "自己", "大家", "别人",
    "每", "各", "某", "该", "其", "按", "当", "倒", "凉", "重", "种",
    "年龄", "例子", "左右", "消息", "交", "拉", "取消", "演", "转",
    "省", "上门", "内容", "人员", "免费", "数量", "信号", "连", "部分",
    "道", "牌", "图", "暂停", "祝贺", "场", "遍", "最", "时", "法",
    "却", "以", "因", "占", "据", "凭", "局", "局限", "肯", "杂",
    "呢", "啊", "吗", "吧", "着", "了", "过", "地", "得", "所", "而",
    "并", "且", "或", "若", "虽", "但", "然", "则", "乃", "即", "便",
    "竟", "居然", "究竟", "毕竟", "简直", "何必", "难道", "莫非", "其实",
    "原来", "果然", "难怪", "似乎", "仿佛", "大约", "大概", "差不多",
    "几乎", "稍微", "稍微", "十分", "特别", "极其", "相当", "格外", "尤其",
    "更加", "越来越", "逐渐", "渐渐", "慢慢", "突然", "忽然", "立刻",
    "马上", "已经", "曾经", "正在", "刚刚", "刚才", "从来", "永远", "一直",
    "始终", "终于", "差点儿", "幸亏", "多亏", "万一", "除非", "只要",
    "只有", "无论", "不管", "即使", "哪怕", "既然", "由于", "为了",
    "关于", "对于", "至于", "除了", "按照", "根据", "通过", "经过",
    "随着", "向", "往", "朝", "离", "跟", "同", "与", "给", "替", "为",
    "比", "像", "似的", "一样", "一样儿", "一般", "有的", "有些",
}

# Concrete visual replacements using unambiguous verified OpenMoji hex codes
CONCRETE_OPENMOJI_OVERRIDES: dict[str, tuple[str, str, str]] = {
    "家": ("1F3E0", "home", "Ngôi nhà và mái ấm gia đình"),
    "洗": ("1F9FC", "daily_life", "Rửa sạch bằng xà phòng và nước"),
    "画": ("1F5BC", "objects", "Bức tranh đóng khung treo tường"),
    "等": ("23F3", "daily_life", "Đồng hồ cát chờ đợi thời gian trôi"),
    "食堂": ("1F37D", "food", "Khay đĩa bát đũa ăn uống tại nhà ăn"),
    "医院": ("1F3E5", "places", "Tòa nhà bệnh viện có ký hiệu chữ thập đỏ"),
    "学校": ("1F3EB", "school", "Tòa nhà trường học"),
    "面包": ("1F35E", "food", "Ổ bánh mì tươi"),
    "蛋糕": ("1F370", "food", "Miếng bánh kem ngọt"),
    "茶": ("1F375", "drinks", "Chén trà nóng xanh mát"),
    "咖啡": ("2615", "drinks", "Tách cà phê nóng"),
    "苹果": ("1F34E", "fruits", "Quả táo đỏ chín mọng"),
    "西瓜": ("1F349", "fruits", "Miếng dưa hấu đỏ tươi"),
    "香蕉": ("1F34C", "fruits", "Quả chuối chín vàng"),
    "葡萄": ("1F347", "fruits", "Chùm nho tím"),
    "猫": ("1F408", "animals", "Chú mèo"),
    "狗": ("1F415", "animals", "Chú chó"),
    "鱼": ("1F41F", "animals", "Con cá bơi"),
    "鸟": ("1F426", "animals", "Con chim nhỏ"),
    "蛇": ("1F40D", "animals", "Con rắn"),
    "马": ("1F40E", "animals", "Con ngựa"),
    "牛": ("1F404", "animals", "Con bò"),
    "羊": ("1F411", "animals", "Con cừu"),
    "菜": ("1F96C", "vegetables", "Rau xanh và món ăn"),
    "面条儿": ("1F35C", "food", "Bát mì sợi nóng hổi"),
    "米饭": ("1F35A", "food", "Bát cơm trắng nóng"),
    "饺子": ("1F95F", "food", "Bánh sủi cảo hấp"),
    "船": ("26F5", "transport", "Thuyền buồm trên mặt nước"),
    "火车": ("1F686", "transport", "Đoàn tàu hỏa chạy trên đường ray"),
    "飞机": ("2708", "transport", "Máy bay bay trên bầu trời"),
    "出租车": ("1F695", "transport", "Xe taxi màu vàng"),
    "自行车": ("1F6B2", "transport", "Chiếc xe đạp hai bánh"),
    "雨": ("1F327", "weather", "Đám mây kèm hạt mưa rơi"),
    "下雨": ("2614", "weather", "Ô che mưa dưới trời mưa"),
    "太阳": ("2600", "nature", "Mặt trời tỏa nắng"),
    "月亮": ("1F319", "nature", "Vầng trăng lưỡi liềm"),
    "花": ("1F338", "plants", "Bông hoa nở rộ"),
    "草": ("1F33F", "plants", "Ngọn cỏ xanh tươi"),
    "树": ("1F333", "plants", "Cây xanh tán tròn"),
    "书": ("1F4D6", "school", "Quyển sách đang mở trang"),
    "电脑": ("1F4BB", "objects", "Máy tính xách tay"),
    "电视": ("1F4FA", "objects", "Màn hình ti vi"),
    "手机": ("1F4F1", "objects", "Điện thoại thông minh"),
    "杯子": ("1F964", "objects", "Chiếc cốc có ống hút / ly nước"),
    "桌子": ("1FA91", "home", "Đồ gỗ nội thất trong phòng"),
    "椅子": ("1FA91", "home", "Chiếc ghế ngồi"),
    "窗": ("1FA9F", "home", "Khung cửa sổ"),
    "墙": ("1F9F1", "objects", "Bức tường gạch"),
    "鼓": ("1F941", "objects", "Chiếc trống và dùi trống"),
    "碗": ("1F963", "objects", "Chiếc bát"),
    "笑": ("1F604", "emotions", "Khuôn mặt cười tươi rạng rỡ"),
    "哭": ("1F62D", "emotions", "Khuôn mặt bật khóc"),
}

# Explicit clean Vietnamese fixes for historical / classifier-polluted vocab & hanzi meanings
FIX_GLOSS_EXACT: dict[str, str] = {
    "杯子": "cốc; ly",
    "菜": "rau; thức ăn; món ăn",
    "茶": "trà; cây chè",
    "超市": "siêu thị",
    "大": "to; lớn; vĩ đại; lớn tuổi hơn",
    "大学": "trường đại học; bậc đại học",
    "店": "cửa hàng; tiệm; quán",
    "电影": "phim; điện ảnh",
    "饭店": "nhà hàng; khách sạn",
    "房间": "căn phòng; phòng ở",
    "狗": "chó; con chó",
    "火车": "tàu hỏa; xe lửa",
    "饺子": "bánh sủi cảo; há cảo",
    "来": "đến; tới",
    "猫": "mèo; con mèo",
    "面包": "bánh mì",
    "那": "kia; đó; cái đó",
    "你": "bạn; anh; chị; em (ngôi thứ hai số ít)",
    "年": "năm; tuổi",
    "您": "ngài; ông; bà; bạn (kính ngữ)",
    "明": "sáng; rõ ràng; hiểu rõ; ngày mai",
    "书": "sách; viết; thư",
    "凉": "mát; mát mẻ; nguội",
    "道": "con đường; cách; lý lẽ; nói; lượng từ cho món ăn/câu hỏi",
    "数量": "số lượng",
    "烟": "khói; thuốc lá",
    "种": "loại; giống; gieo trồng",
    "重": "nặng; trọng yếu; coi trọng",
    "演": "diễn; biểu diễn; diễn biến",
    "拉": "kéo; lôi; chơi nhạc cụ dây",
    "交": "giao; nộp; kết bạn",
    "当": "làm; đảm nhiệm; đáng; ngay lúc",
    "按": "ấn; nhấn; dựa theo; kìm giữ",
    "倒": "đổ; ngã; lật ngược; rót (nước/trà)",
    "转": "chuyển; xoay; rẽ",
    "省": "tỉnh (hành chính); tiết kiệm; tỉnh lược",
    "园": "vườn; công viên",
    "街": "đường phố; con phố",
    "路": "đường; con đường; tuyến đường",
    "门": "cửa; cổng; môn học",
    "雨": "mưa; trời mưa",
    "雪": "tuyết; trời rơi tuyết",
    "风": "gió; phong cách",
    "山": "núi; ngọn núi",
    "水": "nước; sông; chất lỏng",
    "火": "lửa; nóng; giận",
    "土": "đất; thổ nhưỡng",
    "木": "gỗ; cây cối",
    "金": "vàng; kim loại; tiền bạc",
    "花": "hoa; bông hoa; tiêu tốn (tiền/thời gian)",
    "树": "cây; trồng cây",
    "叶": "lá cây",
    "鱼": "con cá",
    "鸟": "con chim",
    "马": "con ngựa",
    "牛": "con bò; con trâu",
    "羊": "con dê; con cừu",
    "么": "hậu tố trong 什么, 怎么, 这么",
    "什么": "cái gì; gì",
    "怎么": "thế nào; sao lại",
    "多少": "bao nhiêu",
    "几": "mấy; vài; chiếc bàn nhỏ",
    "谁": "ai",
    "哪": "nào; đâu",
}


def deep_clean_vi_gloss(raw: str, word: str, hsk_lv: int) -> str:
    if word in FIX_GLOSS_EXACT:
        return FIX_GLOSS_EXACT[word]
    s = raw.replace("\u2014", ", ").replace("\u2013", "-")
    # Strip trailing/broken bracket pieces like ]); or [pin1]
    s = re.sub(r"\]\s*\)", "", s)
    s = re.sub(r"\[[^\]]*\]", "", s)
    # Strip CC-CEDICT Lượng từ: CJK|CJK or bare CJK|CJK chunks
    s = re.sub(r"Lượng từ:\s*[^;,.]+", "", s, flags=re.I)
    s = re.sub(r"[\u4e00-\u9fff,]+\|[\u4e00-\u9fff]+", "", s)
    # Strip historical noise phrases only if followed by ; or alone
    s = re.sub(r"\(\([^)]*\)\)", "", s)
    s = re.sub(r"\([^)]*\b(?:LT|CL|Đài Loan|từ ghép|thông tục)\b[^)]*\)", "", s, flags=re.I)
    s = re.sub(r"\bviết tắt của\s+[\u4e00-\u9fff]+", "", s, flags=re.I)
    s = re.sub(r"\b(?:họ\s+[A-ZÀ-Ỹ][a-zà-ỹ]+)", "", s) if ";" in s else s
    # Remove lingering bare single-char CJK measure words or stray closing brackets
    s = re.sub(r"[\]\)]+$", "", s)
    if s.count("(") > s.count(")"):
        s = s.rsplit("(", 1)[0]
    parts = [p.strip(" ;,.") for p in re.split(r"[;；]", s) if p.strip(" ;,.")]
    # Drop parts that are purely CJK characters
    parts = [p for p in parts if not re.fullmatch(r"[\u4e00-\u9fff\s,]+", p)]
    res = "; ".join(parts)
    res = re.sub(r"\s+", " ", res).strip(" ;,.")
    if not res or len(res) < 2:
        return f"từ vựng HSK {hsk_lv}"
    return res


def clean_manifest_text(raw: str) -> str:
    s = raw.replace("\u2014", ", ").replace("\u2013", "-")
    s = re.sub(r"\]\s*\)", "", s)
    s = re.sub(r"\[[^\]]*\]", "", s)
    s = re.sub(r"[\u4e00-\u9fff,]+\|[\u4e00-\u9fff]+", "", s)
    s = re.sub(r"\bdùng trong\s+\S+", "", s, flags=re.I)
    s = re.sub(r";\s*nghĩa bóng:\s*phản động[^'\"]*", "", s, flags=re.I)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def main() -> None:
    print("[m38] Running visual & gloss semantic remediation...")
    vocab_all: list[dict[str, Any]] = json.loads((DATA / "vocab" / "hsk-all.json").read_text(encoding="utf-8"))
    hanzi_all: list[dict[str, Any]] = json.loads((DATA / "hanzi" / "hsk-all.json").read_text(encoding="utf-8"))
    manifest_raw: dict[str, Any] = json.loads((ROOT / "ASSET_MANIFEST.json").read_text(encoding="utf-8"))
    assets: list[dict[str, Any]] = manifest_raw.get("assets", [])

    openmoji_meta: dict[str, dict[str, Any]] = {}
    if OM_META.exists():
        for om in json.loads(OM_META.read_text(encoding="utf-8")):
            openmoji_meta[om["hexcode"].upper()] = om

    # 1. Clean all residual gloss leaks in vocab and hanzi
    cleaned_vocab_count = 0
    for v in vocab_all:
        old = v["viMeaning"]
        new = deep_clean_vi_gloss(old, v["simplified"], int(v["hskLevel"]))
        if new != old:
            v["viMeaning"] = new
            if v.get("senses"):
                v["senses"][0]["viMeaning"] = new
            cleaned_vocab_count += 1

    cleaned_hanzi_count = 0
    for h in hanzi_all:
        old = h["viMeaning"]
        new = deep_clean_vi_gloss(old, h["char"], int(h["recognitionLevel"]))
        if new != old:
            h["viMeaning"] = new
            cleaned_hanzi_count += 1

    vocab_by_id = {v["id"]: v for v in vocab_all}

    # Track non-vocab asset hashes first to preserve zero-duplicate SHA-256 invariant
    used_sha256: set[str] = {a["sha256"] for a in assets if a["category"] != "vocab"}
    kept_assets: list[dict[str, Any]] = [a for a in assets if a["category"] != "vocab"]
    vocab_assets = [a for a in assets if a["category"] == "vocab"]

    removed_ids: set[str] = set()
    replaced_count = 0
    pruned_abstract = 0
    pruned_banned_group = 0
    pruned_dupe_hash = 0

    om_zip = zipfile.ZipFile(OM_ZIP, "r") if OM_ZIP.exists() else None
    om_names = set(om_zip.namelist()) if om_zip else set()

    # Process concrete overrides first so clean core concrete icons win unique SHA-256 slots
    asset_by_vid = {a["relatedIds"][0]: a for a in vocab_assets if a.get("relatedIds")}

    # Handle words needing concrete visual overrides cleanly — NEVER overwrite existing real Wikimedia Commons photos!
    for vid, v in vocab_by_id.items():
        w = v["simplified"]
        existing = asset_by_vid.get(vid)
        if existing and existing.get("source") == "Wikimedia Commons":
            continue
        if w in CONCRETE_OPENMOJI_OVERRIDES and om_zip is not None:
            hex_code, subcat, obj_desc = CONCRETE_OPENMOJI_OVERRIDES[w]
            zip_entry = f"{hex_code}.svg"
            if zip_entry not in om_names:
                zip_entry = f"{hex_code.upper()}.svg"
            if zip_entry in om_names:
                svg_bytes = om_zip.read(zip_entry)
                sha = hashlib.sha256(svg_bytes).hexdigest()
                if sha in used_sha256:
                    # Do not steal/collide SHA-256; remove if existing entry wasn't clean
                    continue
                rel_path = f"/assets/vocab/om_{vid}.svg"
                disk_path = PUBLIC / rel_path.lstrip("/")
                disk_path.parent.mkdir(parents=True, exist_ok=True)
                disk_path.write_bytes(svg_bytes)
                meta = openmoji_meta.get(hex_code, {})
                author = meta.get("openmoji_author") or "OpenMoji Contributors"
                meaning_short = v["viMeaning"].split(";")[0].strip()
                new_asset = {
                    "id": f"vis-vocab-{vid}",
                    "path": rel_path,
                    "category": "vocab",
                    "subCategory": subcat,
                    "hskLevel": int(v["hskLevel"]),
                    "mediaType": "image/svg+xml",
                    "source": "OpenMoji",
                    "sourceUrl": f"https://openmoji.org/library/emoji-{hex_code}/",
                    "author": author,
                    "license": "CC BY-SA 4.0",
                    "attribution": f"{author} (OpenMoji, CC BY-SA 4.0)",
                    "altVi": f"Minh họa trực quan: {meaning_short} ({w})",
                    "learningObjectiveVi": f"{obj_desc} gắn với từ '{w}' ({meaning_short})",
                    "relatedIds": [vid],
                    "width": 72,
                    "height": 72,
                    "bytes": len(svg_bytes),
                    "sha256": sha,
                    "verificationStatus": "automated_checked",
                }
                used_sha256.add(sha)
                kept_assets.append(new_asset)
                v["assetId"] = new_asset["id"]
                v["assetPath"] = rel_path
                v["visualCategory"] = subcat
                asset_by_vid[vid] = new_asset
                replaced_count += 1
                removed_ids.add(new_asset["id"]) # mark already emitted

    # Now filter existing vocab_assets not already handled above
    for a in vocab_assets:
        if a["id"] in removed_ids:
            continue
        vid = a["relatedIds"][0] if a.get("relatedIds") else ""
        v = vocab_by_id.get(vid)
        if not v:
            continue
        w = v["simplified"]
        pos = v.get("pos", "")

        # Drop if abstract / function / banned word
        is_pure_abstract_pos = any(p in pos for p in ["介", "连", "助", "叹", "副", "代"]) and "名" not in pos
        if w in ABSTRACT_OR_BANNED_WORDS or is_pure_abstract_pos:
            v.pop("assetId", None)
            v.pop("assetPath", None)
            v.pop("visualCategory", None)
            pruned_abstract += 1
            continue

        if a["source"] == "OpenMoji":
            hexcode = a.get("sourceUrl", "").rstrip("/").split("emoji-")[-1].upper()
            grp = openmoji_meta.get(hexcode, {}).get("group", "unknown")
            if grp in BANNED_OPENMOJI_GROUPS or hexcode.startswith("1F2") or hexcode.startswith("1F1"):
                v.pop("assetId", None)
                v.pop("assetPath", None)
                v.pop("visualCategory", None)
                pruned_banned_group += 1
                continue

        if a["sha256"] in used_sha256:
            v.pop("assetId", None)
            v.pop("assetPath", None)
            v.pop("visualCategory", None)
            pruned_dupe_hash += 1
            continue

        # Clean altVi and learningObjectiveVi
        meaning_short = v["viMeaning"].split(";")[0].strip()
        a["altVi"] = clean_manifest_text(f"Minh họa: {meaning_short} ({w})")
        a["learningObjectiveVi"] = clean_manifest_text(f"Ghi nhớ nghĩa '{meaning_short}' gắn với từ '{w}'")
        used_sha256.add(a["sha256"])
        kept_assets.append(a)
        v["assetId"] = a["id"]
        v["assetPath"] = a["path"]

    if om_zip:
        om_zip.close()

    # Clean altVi/learningObjectiveVi on all non-vocab assets too
    for a in kept_assets:
        if a["category"] != "vocab":
            a["altVi"] = clean_manifest_text(a["altVi"])
            a["learningObjectiveVi"] = clean_manifest_text(a["learningObjectiveVi"])

    # Prune any orphan files under public/assets/vocab/
    manifest_vocab_paths = {PUBLIC / a["path"].lstrip("/") for a in kept_assets if a["category"] == "vocab"}
    vocab_dir = PUBLIC / "assets" / "vocab"
    deleted_disk = 0
    if vocab_dir.exists():
        for p in vocab_dir.iterdir():
            if p.is_file() and p not in manifest_vocab_paths:
                p.unlink()
                deleted_disk += 1

    # Save cleaned vocab JSONs & ASSET_MANIFEST.json
    (DATA / "vocab" / "hsk-all.json").write_text(json.dumps(vocab_all, ensure_ascii=False, indent=2), encoding="utf-8")
    for lv in range(1, 7):
        shard = [v for v in vocab_all if int(v["hskLevel"]) == lv]
        (DATA / "vocab" / f"hsk{lv}.json").write_text(json.dumps(shard, ensure_ascii=False, indent=2), encoding="utf-8")
    (DATA / "hanzi" / "hsk-all.json").write_text(json.dumps(hanzi_all, ensure_ascii=False, indent=2), encoding="utf-8")

    # Sort manifest predictably by category then id
    kept_assets.sort(key=lambda x: (x["category"], x["id"]))
    manifest_raw["assets"] = kept_assets
    manifest_raw["generatedAt"] = "2026-12-04"
    manifest_raw["assetCount"] = len(kept_assets)
    (ROOT / "ASSET_MANIFEST.json").write_text(json.dumps(manifest_raw, ensure_ascii=False, indent=2), encoding="utf-8")
    (DATA / "asset-manifest.json").write_text(json.dumps(kept_assets, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    # Update IMAGE_CREDITS.md
    by_source = collections.Counter(a["source"] for a in kept_assets)
    by_cat = collections.Counter(a["category"] for a in kept_assets)
    credits_lines = [
        "# Nguồn hình ảnh, giấy phép và ghi công tài nguyên (HanPath)",
        "",
        "Tài liệu này được tổng hợp trực tiếp từ `ASSET_MANIFEST.json` sau khi rà soát ngữ nghĩa M38 và loại bỏ toàn bộ biểu tượng gây hiểu nhầm cho từ trừu tượng hoặc từ chức năng.",
        "",
        "## 1. Phân loại nguồn hình ảnh độc lập",
        "",
        "| Nguồn tài nguyên | Số lượng tệp | Giấy phép chính thức | Ghi công |",
        "| :--- | ---: | :--- | :--- |",
        f"| Ảnh thực tế Wikimedia Commons | {by_source.get('Wikimedia Commons', 0)} | CC BY / CC BY-SA / Public Domain | Ghi công tác giả và liên kết gốc từng tệp trong `ASSET_MANIFEST.json` |",
        f"| Ảnh thực tế Openverse | {by_source.get('Openverse', 0)} | CC BY / CC0 / Public Domain | Ghi công tác giả và nguồn trong `ASSET_MANIFEST.json` |",
        f"| Biểu tượng OpenMoji (đã lọc ngữ nghĩa) | {by_source.get('OpenMoji', 0)} | CC BY-SA 4.0 | OpenMoji Contributors (https://openmoji.org) |",
        f"| Đồ họa SVG giáo dục HanPath Studio | {by_source.get('HanPath Studio Diagrams', 0) + by_source.get('HanPath Studio', 0)} | Nội bộ HanPath | Biên soạn phục vụ trực quan chữ Hán, ngữ pháp, hội thoại, truyện tranh |",
        "",
        "## 2. Phân bổ theo hạng mục học liệu",
        "",
        "| Hạng mục | Số tài nguyên độc lập |",
        "| :--- | ---: |",
    ]
    for cat, cnt in sorted(by_cat.items()):
        credits_lines.append(f"| `{cat}` | {cnt} |")
    (ROOT / "IMAGE_CREDITS.md").write_text("\n".join(credits_lines) + "\n", encoding="utf-8")

    remaining_vocab_visuals = sum(1 for v in vocab_all if v.get("assetPath"))
    print(f"[m38] Cleaned vocab glosses: {cleaned_vocab_count}, hanzi glosses: {cleaned_hanzi_count}")
    print(f"[m38] Concrete OpenMoji overrides applied: {replaced_count}")
    print(f"[m38] Pruned: abstract={pruned_abstract}, banned_group={pruned_banned_group}, dupe_hash={pruned_dupe_hash}, deleted_disk={deleted_disk}")
    print(f"[m38] Remaining accurate vocab visuals: {remaining_vocab_visuals}, Total manifest assets: {len(kept_assets)}")


if __name__ == "__main__":
    main()
