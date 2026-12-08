"""
VC03 Workflow: Complete HSK 1-6 Thematic Curriculum Blueprint Designer.
Designs 258 core thematic lessons + 37 cumulative reviews & level bridges (295 units total),
semantically assigns 100% of 5,400 HSK 3.0 vocab entries, links all 571 grammar points,
sequences all 1,940 Hanzi, and builds legacy l-* -> c-* id-mapping.json.
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

ROOT = Path(WORKSPACES[0]) if WORKSPACES else Path.cwd()
DATA = ROOT / "public" / "data"
RAW = ROOT / ".cache" / "raw-sources"
BP_CACHE = ROOT / ".cache" / "vc_batches" / "blueprint"
BP_CACHE.mkdir(parents=True, exist_ok=True)
PYTHON_EXE = r"C:\Python314\python.exe" if Path(r"C:\Python314\python.exe").exists() else (shutil.which("python") or sys.executable)

LEVEL_SPECS: dict[int, dict[str, Any]] = {
    1: {
        "coreCount": 25,
        "minVocab": 10,
        "maxVocab": 14,
        "reviewEvery": [6, 12, 19, 25],
        "bridgeTitleZh": "HSK 1-2 衔接复习：日常生活全能巩固",
        "bridgeTitlePinyin": "HSK 1-2 xiánjiē fùxí: rìcháng shēnghuó quánnéng gǒnggù",
        "bridgeTitleVi": "Chuyển tiếp HSK 1 lên HSK 2: Hệ thống giao tiếp đời sống cơ bản",
        "themesHint": "Chào hỏi và phép lịch sự, Giới thiệu bản thân và quốc tịch, Gia đình và người thân, Số đếm và tiền tệ, Ngày tháng và thời gian, Đồ dùng hằng ngày, Nhà cửa và vị trí, Món ăn và đồ uống, Đi chợ và mua sắm cơ bản, Nhà hàng và gọi món, Trường học và lớp học, Giao thông và hỏi đường, Hoạt động hằng ngày, Sở thích và giải trí, Thời tiết và sức khỏe cơ bản, Cảm xúc và tính từ giao tiếp.",
    },
    2: {
        "coreCount": 15,
        "minVocab": 12,
        "maxVocab": 16,
        "reviewEvery": [5, 10, 15],
        "bridgeTitleZh": "HSK 2-3 衔接复习：生活与交流跃升",
        "bridgeTitlePinyin": "HSK 2-3 xiánjiē fùxí: shēnghuó yǔ jiāoliú yuèshēng",
        "bridgeTitleVi": "Chuyển tiếp HSK 2 lên HSK 3: Kết nối giao tiếp hàng ngày sang kể chuyện",
        "themesHint": "Thói quen sinh hoạt hằng ngày, Cuộc sống sinh viên và học tập, Đi lại và đặt vé, Mua sắm nâng cao và mặc cả, Thời tiết bốn mùa, Sức khỏe và khám bệnh, Bạn bè và giao tiếp xã hội, Hẹn gặp và mời mọc, Kế hoạch và dự định, Trải nghiệm đơn giản đã qua, Sở thích, âm nhạc và thể thao, Nhà cửa và việc vặt.",
    },
    3: {
        "coreCount": 28,
        "minVocab": 15,
        "maxVocab": 20,
        "reviewEvery": [7, 14, 21, 28],
        "bridgeTitleZh": "HSK 3-4 衔接复习：叙事与观点过渡",
        "bridgeTitlePinyin": "HSK 3-4 xiánjiē fùxí: xùshì yǔ guāndiǎn guòdù",
        "bridgeTitleVi": "Chuyển tiếp HSK 3 lên HSK 4: Từ kể việc sang bày tỏ quan điểm",
        "themesHint": "Công việc và môi trường văn phòng, Du lịch và đặt phòng khách sạn, Giao tiếp xã hội và văn hóa ứng xử, Giải quyết vấn đề và sự cố thường ngày, Công nghệ và mạng xã hội, Mục tiêu cá nhân và thói quen tốt, Kể chuyện và trải nghiệm đáng nhớ, Miêu tả ngoại hình và không gian, So sánh sự vật và lựa chọn, Môi trường sống và thiên nhiên, Gia đình và giáo dục, Ẩm thực và lối sống lành mạnh.",
    },
    4: {
        "coreCount": 48,
        "minVocab": 18,
        "maxVocab": 24,
        "reviewEvery": [8, 16, 24, 32, 40, 48],
        "bridgeTitleZh": "HSK 4-5 衔接复习：从生活表达到社会思辨",
        "bridgeTitlePinyin": "HSK 4-5 xiánjiē fùxí: cóng shēnghuó biǎodá dào shèhuì sībiàn",
        "bridgeTitleVi": "Chuyển tiếp HSK 4 lên HSK 5: Mở rộng tư duy xã hội và văn viết",
        "themesHint": "Quan điểm cá nhân và thái độ sống, Phương pháp học tập và thi cử, Nghề nghiệp và phỏng vấn, Văn hóa và phong tục tập quán, Tâm lý và quản lý cảm xúc, Quan hệ xã hội và hợp tác, Công nghệ số và đời sống hiện đại, Môi trường và tiêu dùng xanh, Những vấn đề đời sống đô thị, Kinh tế cá nhân và quản lý tài chính, Truyền thông và đọc sách, Sức khỏe tinh thần và thể chất.",
    },
    5: {
        "coreCount": 70,
        "minVocab": 20,
        "maxVocab": 26,
        "reviewEvery": [10, 20, 30, 40, 50, 60, 70],
        "bridgeTitleZh": "HSK 5-6 衔接复习：深度论述与书面语衔接",
        "bridgeTitlePinyin": "HSK 5-6 xiánjiē fùxí: shēndù lùnshù yǔ shūmiànyǔ xiánjiē",
        "bridgeTitleVi": "Chuyển tiếp HSK 5 lên HSK 6: Làm chủ lập luận và văn phong học thuật",
        "themesHint": "Kinh tế và thị trường lao động, Khoa học phổ thông và đổi mới, Giáo dục hiện đại và đào tạo, Lịch sử và di sản văn hóa, Truyền thông và dư luận xã hội, Lập luận và phản biện logic, Giải thích hiện tượng phức tạp, Đô thị hóa và quản lý cộng đồng, Luật pháp và quyền công dân, Nghệ thuật, điện ảnh và thẩm mỹ, Tài nguyên, khí hậu và phát triển bền vững, Ngôn ngữ và tư duy.",
    },
    6: {
        "coreCount": 72,
        "minVocab": 22,
        "maxVocab": 30,
        "reviewEvery": [10, 20, 30, 40, 50, 60, 72],
        "bridgeTitleZh": "HSK 6 综合巅峰复习：思想、审美与跨视角表达",
        "bridgeTitlePinyin": "HSK 6 zōnghé diānfēng fùxí: sīxiǎng, shěnměi yǔ kuà shìjiǎo biǎodá",
        "bridgeTitleVi": "Tổng kết HSK 6: Diễn đạt tinh tế, đa góc nhìn và tổng hợp thông tin",
        "themesHint": "Các khái niệm trừu tượng và bản chất sự vật, Cấu trúc xã hội và biến đổi văn minh, Triết học sống và giá trị nhân văn, Khoa học tiên phong và đạo đức công nghệ, Phân tích thông tin và tư duy phản biện, Văn học, ngôn từ tinh tế và thành ngữ, Thảo luận đa góc nhìn các vấn đề toàn cầu, Tóm tắt, tổng hợp và viết nghị luận chuyên sâu, Chính trị, quản trị và kinh tế vĩ mô, Tâm lý chiều sâu và hành vi con người.",
    },
}

SYLLABUS_SCHEMA = {
    "type": "object",
    "required": ["lessons"],
    "properties": {
        "lessons": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["id", "order", "topicDomain", "topicLabelVi", "titleZh", "titlePinyin", "titleVi", "situationVi", "objectivesVi", "keywordsHint"],
                "properties": {
                    "id": {"type": "string"},
                    "order": {"type": "integer"},
                    "topicDomain": {"type": "string"},
                    "topicLabelVi": {"type": "string"},
                    "titleZh": {"type": "string"},
                    "titlePinyin": {"type": "string"},
                    "titleVi": {"type": "string"},
                    "situationVi": {"type": "string"},
                    "objectivesVi": {"type": "array", "items": {"type": "string"}},
                    "keywordsHint": {"type": "string"},
                },
            },
        }
    },
}

CLASSIFY_SCHEMA = {
    "type": "object",
    "required": ["assignments"],
    "properties": {
        "assignments": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["vocabId", "primaryLessonId", "secondaryLessonId"],
                "properties": {
                    "vocabId": {"type": "string"},
                    "primaryLessonId": {"type": "string"},
                    "secondaryLessonId": {"type": "string"},
                },
            },
        }
    },
}

NO_SLOP_RULES = """QUY TẮC BẮT BUỘC:
- Tiếng Việt có dấu đầy đủ, tự nhiên, sư phạm.
- TUYỆT ĐỐI KHÔNG dùng em dash (—), en dash (–), emoji, ký hiệu tiếng Việt mất dấu, hoặc thanh số trong Pinyin.
- Dùng Pinyin chuẩn có dấu thanh (ví dụ: àihào), khớp hoàn toàn với titleZh.
- Không đọc file ngoài prompt, gọi tool `finish` ngay."""


def clean_str(s: str) -> str:
    return (s or "").replace("\u2014", "-").replace("\u2013", "-").strip()


def atomic_write(path: Path, obj: Any) -> None:
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(path)


vocab_all: list[dict[str, Any]] = json.loads((DATA / "vocab" / "hsk-all.json").read_text(encoding="utf-8"))
hanzi_all: list[dict[str, Any]] = json.loads((DATA / "hanzi" / "hsk-all.json").read_text(encoding="utf-8"))
grammar_all: list[dict[str, Any]] = json.loads((DATA / "grammar" / "hsk1-6.json").read_text(encoding="utf-8"))
old_lessons: list[dict[str, Any]] = json.loads((DATA / "lessons.json").read_text(encoding="utf-8"))
official_parsed: dict[str, Any] = json.loads((RAW / "official_hsk30_parsed.json").read_text(encoding="utf-8"))


async def design_level_syllabus(lv: int) -> dict[str, Any]:
    cache_p = BP_CACHE / f"syllabus_hsk{lv}.json"
    if cache_p.exists():
        return json.loads(cache_p.read_text(encoding="utf-8"))

    spec = LEVEL_SPECS[lv]
    n = spec["coreCount"]
    lv_vocab = [v for v in vocab_all if v["hskLevel"] == lv]
    sample_words = ", ".join(f"{v['simplified']}({v['pos']})" for v in lv_vocab[:60])
    topics_off = " | ".join(official_parsed["topics_lines"][str(lv)][:30])
    prompt = f"""Thiết kế lộ trình ĐÚNG {n} bài học cốt lõi theo chủ đề cho **HSK {lv}** (tổng {len(lv_vocab)} từ mới, mỗi bài trung bình {len(lv_vocab)/n:.1f} từ, giới hạn {spec['minVocab']}-{spec['maxVocab']} từ/bài).

Danh sách mã bài bắt buộc từ `c-{lv}-01` đến `c-{lv}-{n:02d}` (order từ 1 đến {n}).
Định hướng chủ đề ưu tiên: {spec['themesHint']}
Chủ đề tham khảo trong đề cương HSK 3.0 cấp {lv}: {topics_off}
Mẫu từ vựng trong cấp {lv}: {sample_words}

Yêu cầu:
1. Sắp xếp từ dễ và thiết thực nhất trước, nâng dần độ khó. KHÔNG bao giờ tạo bài "Tổng hợp từ còn dư" hay "Từ linh tinh". Mọi bài đều có chủ đề giao tiếp rõ ràng, gắn ngữ cảnh thực tế.
2. `titleZh` phải tự nhiên (ví dụ: 我的爱好, 周末的计划), KHÔNG đặt số bài rập khuôn vào titleZh.
3. `objectivesVi`: 2 mục tiêu giao tiếp cụ thể theo dạng "Sau bài này, người học có thể...".
4. `keywordsHint`: liệt kê 8-12 từ hoặc nhóm nghĩa tiếng Việt tiêu biểu để định tuyến đúng từ vựng vào bài này.
{NO_SLOP_RULES}"""

    res = await agent(prompt, schema=SYLLABUS_SCHEMA, role=f"HSK{lv} Syllabus Architect", model="pro")
    lessons = res.get("lessons", [])
    # Normalize exact IDs and orders 1..n
    fixed: list[dict[str, Any]] = []
    for i in range(n):
        src = lessons[i] if i < len(lessons) else lessons[-1]
        fixed.append({
            "id": f"c-{lv}-{i+1:02d}",
            "hskLevel": lv,
            "order": i + 1,
            "topicDomain": clean_str(src.get("topicDomain", "Đời sống")),
            "topicLabelVi": clean_str(src.get("topicLabelVi", f"Chủ đề {i+1}")),
            "titleZh": clean_str(src.get("titleZh", "")),
            "titlePinyin": clean_str(src.get("titlePinyin", "")),
            "titleVi": clean_str(src.get("titleVi", "")),
            "situationVi": clean_str(src.get("situationVi", "")),
            "objectivesVi": [clean_str(o) for o in src.get("objectivesVi", []) if clean_str(o)][:3] or ["Vận dụng từ vựng và mẫu câu chủ đề vào giao tiếp thực tế."],
            "keywordsHint": clean_str(src.get("keywordsHint", "")),
        })
    out = {"hskLevel": lv, "lessons": fixed}
    atomic_write(cache_p, out)
    return out


async def classify_vocab_chunk(lv: int, chunk_idx: int, chunk: list[dict[str, Any]], lessons_summary: str, valid_ids: list[str]) -> list[dict[str, str]]:
    cache_p = BP_CACHE / f"cls_hsk{lv}_{chunk_idx:03d}.json"
    if cache_p.exists():
        return json.loads(cache_p.read_text(encoding="utf-8"))

    words_block = "\n".join(
        f"- {w['id']}: {w['simplified']} ({w['pinyinDisplay']}, từ loại {w['pos']}) | nghĩa hiện tại: {w['viMeaning'][:70]}"
        for w in chunk
    )
    prompt = f"""Phân loại ĐÚNG {len(chunk)} mục từ HSK {lv} dưới đây vào {len(valid_ids)} bài học theo chủ đề phù hợp nhất.
CHÚ Ý TỪ ĐỒNG HÌNH: Nếu một chữ xuất hiện ở nhiều từ loại (như 别 phó từ = đừng vs 别 động từ = chia tay/cài; 会 danh từ = cuộc họp vs 动 = biết/sẽ; 只 lượng từ vs phó từ; 本 lượng từ quyển vs bản thân), hãy căn cứ vào trường `từ loại` và cấp độ để xếp vào bài đúng ngữ cảnh dùng từ đó!

DANH SÁCH BÀI HỌC HSK {lv}:
{lessons_summary}

DANH SÁCH {len(chunk)} MỤC TỪ CẦN PHÂN LOẠI (PHẢI TRẢ ĐỦ {len(chunk)} `vocabId`, KHÔNG BỎ SÓT ID NÀO):
{words_block}

Mỗi phần tử gồm `vocabId`, `primaryLessonId` (một trong các mã `c-{lv}-01`..), `secondaryLessonId` (bài phù hợp thứ nhì, khác `primaryLessonId`).
{NO_SLOP_RULES}"""

    res = await agent(prompt, schema=CLASSIFY_SCHEMA, role=f"HSK{lv} Vocab Classifier #{chunk_idx}", model="flash")
    assigns = res.get("assignments", [])
    valid_set = set(valid_ids)
    by_vid: dict[str, dict[str, str]] = {}
    for a in assigns:
        vid = a.get("vocabId", "")
        if not vid:
            continue
        p_id = a.get("primaryLessonId", "")
        s_id = a.get("secondaryLessonId", "")
        if p_id not in valid_set:
            p_id = valid_ids[0]
        if s_id not in valid_set or s_id == p_id:
            s_id = valid_ids[(valid_ids.index(p_id) + 1) % len(valid_ids)]
        by_vid[vid] = {"vocabId": vid, "primaryLessonId": p_id, "secondaryLessonId": s_id}

    expected_ids = [w["id"] for w in chunk]
    missing = [w for w in chunk if w["id"] not in by_vid]
    if missing:
        miss_block = "\n".join(f"- {w['id']}: {w['simplified']} ({w['pinyinDisplay']}, {w['pos']}) | {w['viMeaning'][:60]}" for w in missing)
        res2 = await agent(
            f"""Phân loại nốt {len(missing)} mục từ còn thiếu vào bài học HSK {lv} phù hợp:\n{lessons_summary}\n\nTừ còn thiếu:\n{miss_block}\n{NO_SLOP_RULES}""",
            schema=CLASSIFY_SCHEMA,
            role=f"HSK{lv} Classifier Topup #{chunk_idx}",
            model="flash",
        )
        for a in res2.get("assignments", []):
            vid = a.get("vocabId", "")
            p_id = a.get("primaryLessonId", "")
            s_id = a.get("secondaryLessonId", "")
            if vid and p_id in valid_set:
                if s_id not in valid_set or s_id == p_id:
                    s_id = valid_ids[(valid_ids.index(p_id) + 1) % len(valid_ids)]
                by_vid[vid] = {"vocabId": vid, "primaryLessonId": p_id, "secondaryLessonId": s_id}

    cleaned = [by_vid[vid] for vid in expected_ids if vid in by_vid]
    atomic_write(cache_p, cleaned)
    return cleaned


def rebalance_level(lv: int, lessons: list[dict[str, Any]], lv_vocab: list[dict[str, Any]], assigns: dict[str, dict[str, str]]) -> dict[str, list[str]]:
    spec = LEVEL_SPECS[lv]
    min_v, max_v = spec["minVocab"], spec["maxVocab"]
    lid_order = [l["id"] for l in lessons]
    buckets: dict[str, list[str]] = {lid: [] for lid in lid_order}

    # Initial assignment
    for v in lv_vocab:
        vid = v["id"]
        a = assigns.get(vid)
        target = a["primaryLessonId"] if a and a["primaryLessonId"] in buckets else lid_order[0]
        buckets[target].append(vid)

    # First pass: move surplus items to their secondaryLessonId if secondary has room
    for lid in lid_order:
        while len(buckets[lid]) > max_v:
            moved = False
            for vid in reversed(buckets[lid]):
                sec = assigns.get(vid, {}).get("secondaryLessonId")
                if sec and sec in buckets and len(buckets[sec]) < max_v:
                    buckets[lid].remove(vid)
                    buckets[sec].append(vid)
                    moved = True
                    break
            if not moved:
                break

    # Second pass: fill underfilled lessons (< min_v) from overfilled or above-average lessons using secondary matches first
    for lid in lid_order:
        while len(buckets[lid]) < min_v:
            # Prefer a donor > max_v, else > min_v
            donors_over = [d for d in lid_order if len(buckets[d]) > max_v]
            donors_pool = donors_over if donors_over else sorted([d for d in lid_order if len(buckets[d]) > min_v], key=lambda x: len(buckets[x]), reverse=True)
            if not donors_pool:
                break
            # Try finding any vocab in a donor whose secondary is lid
            chosen_donor = None
            chosen_vid = None
            for d in donors_pool:
                for vid in buckets[d]:
                    if assigns.get(vid, {}).get("secondaryLessonId") == lid:
                        chosen_donor, chosen_vid = d, vid
                        break
                if chosen_vid:
                    break
            if not chosen_vid:
                chosen_donor = donors_pool[0]
                chosen_vid = buckets[chosen_donor][-1]
            buckets[chosen_donor].remove(chosen_vid)
            buckets[lid].append(chosen_vid)

    # Third pass: trim any remaining > max_v into any lesson < max_v (preferring underfilled/small buckets)
    for lid in lid_order:
        while len(buckets[lid]) > max_v:
            receivers = sorted([r for r in lid_order if len(buckets[r]) < max_v], key=lambda x: len(buckets[x]))
            if not receivers:
                break
            vid = buckets[lid].pop()
            buckets[receivers[0]].append(vid)

    return buckets


def assign_grammar_to_lessons(lv: int, lessons: list[dict[str, Any]], buckets: dict[str, list[str]], vocab_by_id: dict[str, dict[str, Any]]) -> dict[str, list[str]]:
    lv_grams = [g for g in grammar_all if g["hskLevel"] == lv]
    # Sort so flagship gram- come early, syl-g- follow cleanly
    lv_grams.sort(key=lambda g: (0 if g["id"].startswith("gram-") else 1, g["id"]))
    lid_order = [l["id"] for l in lessons]
    g_map: dict[str, list[str]] = {lid: [] for lid in lid_order}

    lesson_words_text: dict[str, str] = {}
    for l in lessons:
        lid = l["id"]
        words = " ".join(vocab_by_id[vid]["simplified"] for vid in buckets[lid])
        lesson_words_text[lid] = f"{words} {l['titleZh']} {l['titleVi']} {l['topicDomain']} {l['keywordsHint']}"

    for idx, g in enumerate(lv_grams):
        head = g.get("hanziHeadword", "")
        kws = g.get("keywords", []) + [head]
        best_lid = lid_order[idx % len(lid_order)]
        best_score = -1.0
        for l_idx, lid in enumerate(lid_order):
            txt = lesson_words_text[lid]
            score = 0.0
            for kw in kws:
                if kw and len(kw) <= 6 and kw in txt:
                    score += 3.0
            # Light penalty for overloaded grammar buckets to keep spread even
            score -= len(g_map[lid]) * 1.1
            if score > best_score:
                best_score = score
                best_lid = lid
        g_map[best_lid].append(g["id"])
    return g_map


phase("VC03 Stage A: Design thematic lesson skeletons for HSK 1-6")
syllabi = await parallel([1, 2, 3, 4, 5, 6], design_level_syllabus)
by_lv_syllabus = {s["hskLevel"]: s["lessons"] for s in syllabi}

phase("VC03 Stage B: Semantically classify all 5,400 words across HSK 1-6 lessons")
cls_tasks: list[tuple[int, int, list[dict[str, Any]], str, list[str]]] = []
for lv in range(1, 7):
    ls = by_lv_syllabus[lv]
    summary = "\n".join(f"{l['id']} ({l['titleVi']}): {l['situationVi']} [từ gợi ý: {l['keywordsHint']}]" for l in ls)
    valid_ids = [l["id"] for l in ls]
    lv_vocab = [v for v in vocab_all if v["hskLevel"] == lv]
    for ci, start in enumerate(range(0, len(lv_vocab), 115), 1):
        cls_tasks.append((lv, ci, lv_vocab[start:start + 115], summary, valid_ids))

log(f"Dispatching {len(cls_tasks)} semantic classification batches in waves of 16")
all_assigns_by_lv: dict[int, dict[str, dict[str, str]]] = {lv: {} for lv in range(1, 7)}
for w in range(0, len(cls_tasks), 16):
    wave = cls_tasks[w:w + 16]
    results = await parallel(wave, lambda t: classify_vocab_chunk(t[0], t[1], t[2], t[3], t[4]))
    for t, res_list in zip(wave, results):
        lv = t[0]
        for a in res_list:
            if a.get("vocabId"):
                all_assigns_by_lv[lv][a["vocabId"]] = a

phase("VC03 Stage C: Rebalance, link 571 grammar points, sequence 1,940 Hanzi, build review/bridge units")
vocab_by_id = {v["id"]: v for v in vocab_all}
hanzi_set = {h["char"] for h in hanzi_all}
seen_hanzi: set[str] = set()
all_units: list[dict[str, Any]] = []
word_to_lesson: dict[str, str] = {}
prev_level_bridge_id: str | None = None

for lv in range(1, 7):
    spec = LEVEL_SPECS[lv]
    lessons = by_lv_syllabus[lv]
    lv_vocab = [v for v in vocab_all if v["hskLevel"] == lv]
    buckets = rebalance_level(lv, lessons, lv_vocab, all_assigns_by_lv[lv])
    gram_map = assign_grammar_to_lessons(lv, lessons, buckets, vocab_by_id)

    review_points = spec["reviewEvery"]
    rev_counter = 0
    cluster_start = 0
    global_order = 0
    level_core_ids: list[str] = []
    last_unit_id: str | None = prev_level_bridge_id

    for idx, l in enumerate(lessons, 1):
        lid = l["id"]
        vids = buckets[lid]
        for vid in vids:
            word_to_lesson[vid] = lid
        level_core_ids.append(lid)

        # Deterministic first-appearance Hanzi chars in this lesson
        new_hz: list[str] = []
        for vid in vids:
            for ch in vocab_by_id[vid]["simplified"]:
                if ch in hanzi_set and ch not in seen_hanzi:
                    seen_hanzi.add(ch)
                    new_hz.append(ch)

        # Spaced review vocab from prior lessons in this level or previous level
        prior_vids: list[str] = []
        for back in (1, 2, 4, 7):
            p_idx = idx - 1 - back
            if p_idx >= 0:
                p_lid = lessons[p_idx]["id"]
                prior_vids.extend(buckets[p_lid][:2])
        review_vids = list(dict.fromkeys(prior_vids))[:6]

        global_order += 1
        prereqs = [last_unit_id] if last_unit_id else []
        unit = {
            "id": lid,
            "hskLevel": lv,
            "unitKind": "core",
            "order": global_order,
            "coreOrder": idx,
            "topicDomain": l["topicDomain"],
            "topicLabelVi": l["topicLabelVi"],
            "titleZh": l["titleZh"],
            "titlePinyin": l["titlePinyin"],
            "titleVi": l["titleVi"],
            "situationVi": l["situationVi"],
            "objectivesVi": l["objectivesVi"],
            "prerequisites": prereqs,
            "newVocabIds": vids,
            "reviewVocabIds": review_vids,
            "newHanziChars": new_hz,
            "newGrammarIds": gram_map[lid],
            "estimatedMinutes": 20 + lv * 3,
        }
        all_units.append(unit)
        last_unit_id = lid

        if idx in review_points:
            rev_counter += 1
            covered = [lessons[j]["id"] for j in range(cluster_start, idx)]
            rev_id = f"c-{lv}-rev-{rev_counter:02d}"
            cluster_vids = [vid for c_lid in covered for vid in buckets[c_lid]]
            sampled_rev = cluster_vids[::max(1, len(cluster_vids) // 16)][:18]
            global_order += 1
            rev_unit = {
                "id": rev_id,
                "hskLevel": lv,
                "unitKind": "cumulative_review",
                "order": global_order,
                "topicDomain": "Ôn tập tích lũy",
                "topicLabelVi": f"Ôn tập cụm bài {cluster_start + 1}-{idx}",
                "titleZh": f"阶段复习 {rev_counter}：巩固第{cluster_start + 1}至{idx}课",
                "titlePinyin": f"Jiēduàn fùxí {rev_counter}: gǒnggù dì {cluster_start + 1} zhì {idx} kè",
                "titleVi": f"Ôn tập tích lũy HSK {lv} - Cụm {rev_counter} (Bài {cluster_start + 1} đến {idx})",
                "situationVi": f"Tổng hợp từ vựng, chữ Hán dễ nhầm và điểm ngữ pháp đã học từ bài {cluster_start + 1} đến bài {idx}.",
                "objectivesVi": [
                    f"Nhớ lại và sử dụng linh hoạt từ vựng trọng tâm của cụm bài {cluster_start + 1}-{idx}.",
                    "Phân biệt các cặp chữ Hán, từ gần nghĩa và cấu trúc ngữ pháp dễ nhầm trong ngữ cảnh thực tế.",
                ],
                "prerequisites": [last_unit_id],
                "coveredLessonIds": covered,
                "newVocabIds": [],
                "reviewVocabIds": sampled_rev,
                "newHanziChars": [],
                "newGrammarIds": [gid for c_lid in covered for gid in gram_map[c_lid]][:6],
                "estimatedMinutes": 20,
            }
            all_units.append(rev_unit)
            last_unit_id = rev_id
            cluster_start = idx

    # Level bridge / capstone unit
    bridge_id = f"c-{lv}-capstone" if lv == 6 else f"c-{lv}-bridge"
    lv_all_vids = [v["id"] for v in lv_vocab]
    sampled_bridge = lv_all_vids[::max(1, len(lv_all_vids) // 24)][:24]
    global_order += 1
    bridge_unit = {
        "id": bridge_id,
        "hskLevel": lv,
        "unitKind": "level_bridge",
        "order": global_order,
        "topicDomain": "Chuyển tiếp cấp độ" if lv < 6 else "Tổng kết toàn khóa",
        "topicLabelVi": f"Chuyển tiếp HSK {lv} -> {lv + 1}" if lv < 6 else "Tổng kết HSK 6",
        "titleZh": spec["bridgeTitleZh"],
        "titlePinyin": spec["bridgeTitlePinyin"],
        "titleVi": spec["bridgeTitleVi"],
        "situationVi": f"Hệ thống hóa năng lực nghe, nói, đọc, viết toàn bộ cấp HSK {lv} trước khi bước vào cấp độ tiếp theo." if lv < 6 else "Tổng hợp toàn diện năng lực ngôn ngữ HSK 1 đến HSK 6 qua bài đọc và lập luận chuyên sâu.",
        "objectivesVi": [
            f"Kết nối các chủ đề cốt lõi đã học xuyên suốt HSK {lv}.",
            "Tự kiểm tra điểm yếu theo FSRS để chuẩn bị vững chắc cho chặng tiếp theo.",
        ],
        "prerequisites": [last_unit_id],
        "coveredLessonIds": level_core_ids,
        "newVocabIds": [],
        "reviewVocabIds": sampled_bridge,
        "newHanziChars": [],
        "newGrammarIds": [g["id"] for g in grammar_all if g["hskLevel"] == lv][:8],
        "estimatedMinutes": 25,
    }
    all_units.append(bridge_unit)
    prev_level_bridge_id = bridge_id

# Legacy lesson l-* -> redesigned c-* mapping
id_mapping: dict[str, Any] = {}
for ol in old_lessons:
    old_vids = ol.get("newVocabIds", [])
    mapped_new_ids = sorted({word_to_lesson[vid] for vid in old_vids if vid in word_to_lesson})
    id_mapping[ol["id"]] = {
        "legacyTitleVi": ol.get("titleVi", ""),
        "legacyHskLevel": ol["hskLevel"],
        "legacyVocabIds": old_vids,
        "primaryTargetLessonId": mapped_new_ids[0] if mapped_new_ids else f"c-{ol['hskLevel']}-01",
        "targetLessonIds": mapped_new_ids,
    }

(DATA / "lessons").mkdir(parents=True, exist_ok=True)
(DATA / "curriculum").mkdir(parents=True, exist_ok=True)
atomic_write(DATA / "curriculum" / "blueprint.json", {
    "schemaVersion": 1,
    "totalUnits": len(all_units),
    "coreLessonsCount": sum(1 for u in all_units if u["unitKind"] == "core"),
    "reviewAndBridgeCount": sum(1 for u in all_units if u["unitKind"] != "core"),
    "units": all_units,
})
atomic_write(DATA / "lessons" / "id-mapping.json", id_mapping)

# Update coverage-manifest.json with blueprint assignment summary
manifest_p = DATA / "curriculum" / "coverage-manifest.json"
if manifest_p.exists():
    manifest = json.loads(manifest_p.read_text(encoding="utf-8"))
    for lv in range(1, 7):
        lv_core = [u for u in all_units if u["hskLevel"] == lv and u["unitKind"] == "core"]
        assigned_vids = [vid for u in lv_core for vid in u["newVocabIds"]]
        v_counts = [len(u["newVocabIds"]) for u in lv_core]
        manifest["levels"][str(lv)]["assignedToLessonsVocabCount"] = len(set(assigned_vids))
        manifest["levels"][str(lv)]["unassignedVocabIds"] = []
        manifest["levels"][str(lv)]["coreLessonsCount"] = len(lv_core)
        manifest["levels"][str(lv)]["reviewAndBridgeUnitsCount"] = sum(1 for u in all_units if u["hskLevel"] == lv and u["unitKind"] != "core")
        manifest["levels"][str(lv)]["vocabPerCoreLesson"] = {
            "min": min(v_counts),
            "avg": round(sum(v_counts) / len(v_counts), 2),
            "max": max(v_counts),
        }
    atomic_write(manifest_p, manifest)

# Run deterministic verifier
chk = subprocess.run([PYTHON_EXE, str(ROOT / "scripts" / "vocab" / "verify_blueprint.py")], capture_output=True, text=True)
print(chk.stdout)
if chk.returncode != 0:
    print(chk.stderr)
    raise RuntimeError(f"Blueprint verification failed:\n{chk.stdout}\n{chk.stderr}")
log("VC03 COMPLETE: 295-unit blueprint and legacy id-mapping verified 100%.")
