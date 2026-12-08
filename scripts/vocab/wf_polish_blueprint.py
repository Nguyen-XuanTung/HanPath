"""
VC03 Semantic Polish: Re-routes ONLY the ~210 capacity-rebalanced words that drifted
outside their primary/secondary lesson into genuinely fitting lessons within each level's
capacity bounds, then re-computes Hanzi sequence, grammar links, review/bridge units, and verifies.
"""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any

ROOT = Path(WORKSPACES[0]) if WORKSPACES else Path.cwd()
sys.path.insert(0, str(ROOT / "scripts" / "vocab"))
from vc_workflow_lib import safe_agent  # noqa: E402

DATA = ROOT / "public" / "data"
BP_CACHE = ROOT / ".cache" / "vc_batches" / "blueprint"
PYTHON_EXE = r"C:\Python314\python.exe" if Path(r"C:\Python314\python.exe").exists() else (shutil.which("python") or sys.executable)

LEVEL_MAX = {1: 14, 2: 16, 3: 20, 4: 24, 5: 26, 6: 30}
LEVEL_MIN = {1: 10, 2: 12, 3: 15, 4: 18, 5: 20, 6: 22}

REASSIGN_SCHEMA = {
    "type": "object",
    "required": ["assignments"],
    "properties": {
        "assignments": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["vocabId", "lessonIdsRanked"],
                "properties": {
                    "vocabId": {"type": "string"},
                    "lessonIdsRanked": {"type": "array", "items": {"type": "string"}},
                },
            },
        }
    },
}


def atomic_write(path: Path, obj: Any) -> None:
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(path)


bp = json.loads((DATA / "curriculum" / "blueprint.json").read_text(encoding="utf-8"))
vocab_all = json.loads((DATA / "vocab" / "hsk-all.json").read_text(encoding="utf-8"))
hanzi_all = json.loads((DATA / "hanzi" / "hsk-all.json").read_text(encoding="utf-8"))
grammar_all = json.loads((DATA / "grammar" / "hsk1-6.json").read_text(encoding="utf-8"))
old_lessons = json.loads((DATA / "lessons.json").read_text(encoding="utf-8"))
vocab_by_id = {v["id"]: v for v in vocab_all}


async def polish_level(lv: int) -> tuple[int, dict[str, list[str]]]:
    cores = [u for u in bp["units"] if u["hskLevel"] == lv and u["unitKind"] == "core"]
    cls_map: dict[str, dict[str, str]] = {}
    for fp in sorted(BP_CACHE.glob(f"cls_hsk{lv}_*.json")):
        for a in json.loads(fp.read_text(encoding="utf-8")):
            cls_map[a["vocabId"]] = a

    buckets: dict[str, list[str]] = {u["id"]: [] for u in cores}
    drifted: list[str] = []
    for u in cores:
        lid = u["id"]
        for vid in u["newVocabIds"]:
            a = cls_map.get(vid, {})
            if a.get("primaryLessonId") == lid or a.get("secondaryLessonId") == lid:
                buckets[lid].append(vid)
            else:
                drifted.append(vid)

    if not drifted:
        return lv, buckets

    # Also allow borrowing slots from under-max lessons
    max_v = LEVEL_MAX[lv]
    min_v = LEVEL_MIN[lv]
    # List lessons that have room (< max_v)
    room_lessons = [u for u in cores if len(buckets[u["id"]]) < max_v]
    lessons_summary = "\n".join(
        f"- {u['id']} (còn {max_v - len(buckets[u['id']])} chỗ trống, tối thiểu thêm {max(0, min_v - len(buckets[u['id']]))}): {u['titleVi']} | {u['situationVi']}"
        for u in room_lessons
    )
    words_block = "\n".join(
        f"- {vid}: {vocab_by_id[vid]['simplified']} ({vocab_by_id[vid]['pinyinDisplay']}, {vocab_by_id[vid]['pos']}) | {vocab_by_id[vid]['viMeaning'][:70]}"
        for vid in drifted
    )
    valid_room_ids = {u["id"] for u in room_lessons}

    prompt = f"""Xếp lại {len(drifted)} từ vựng HSK {lv} dưới đây vào ĐÚNG bài học có chủ đề phù hợp nhất trong danh sách các bài còn chỗ trống (tránh tuyệt đối nhét từ ăn uống/y tế/công nghệ vào bài triết học hoặc tổng kết).
Với MỖI từ, trả về `lessonIdsRanked` gồm 4 mã bài phù hợp nhất theo thứ tự giảm dần (chỉ chọn từ danh sách bài còn chỗ bên dưới).

CÁC BÀI CÒN CHỖ HSK {lv}:
{lessons_summary}

DANH SÁCH {len(drifted)} TỪ:
{words_block}"""

    res = await safe_agent(agent, prompt, schema=REASSIGN_SCHEMA, role=f"HSK {lv} Semantic Polish", model="flash", fallback_model="flash", log_fn=log)
    ranked_map = {a["vocabId"]: [x for x in a.get("lessonIdsRanked", []) if x in valid_room_ids] for a in res.get("assignments", [])}

    # First prioritize filling lessons < min_v with words ranked highly for them
    unplaced = list(drifted)
    # Place into best ranked lesson under min_v first, then under max_v
    still_unplaced: list[str] = []
    for vid in unplaced:
        prefs = ranked_map.get(vid, [])
        placed = False
        # First pass: if any top-2 choice is currently < min_v, put there
        for lid in prefs[:2]:
            if len(buckets[lid]) < min_v:
                buckets[lid].append(vid)
                placed = True
                break
        if not placed:
            for lid in prefs:
                if len(buckets[lid]) < max_v:
                    buckets[lid].append(vid)
                    placed = True
                    break
        if not placed:
            still_unplaced.append(vid)

    # Ensure every still_unplaced lands in smallest room lesson
    for vid in still_unplaced:
        cands = sorted([u["id"] for u in cores if len(buckets[u["id"]]) < max_v], key=lambda x: len(buckets[x]))
        if cands:
            buckets[cands[0]].append(vid)

    # Finally ensure any lesson < min_v pulls its best semantic match from > min_v
    for u in cores:
        lid = u["id"]
        while len(buckets[lid]) < min_v:
            donors = sorted([d["id"] for d in cores if len(buckets[d["id"]]) > min_v], key=lambda x: len(buckets[x]), reverse=True)
            if not donors:
                break
            chosen_d = donors[0]
            chosen_v = None
            for d in donors:
                for vid in buckets[d]:
                    if lid in ranked_map.get(vid, []) or cls_map.get(vid, {}).get("secondaryLessonId") == lid:
                        chosen_d, chosen_v = d, vid
                        break
                if chosen_v:
                    break
            if not chosen_v:
                chosen_v = buckets[chosen_d][-1]
            buckets[chosen_d].remove(chosen_v)
            buckets[lid].append(chosen_v)

    return lv, buckets


phase("VC03 Polish: Semantically re-routing 210 drifted words")
res_list = await parallel([1, 2, 3, 4, 5, 6], polish_level)
polished_by_lv = dict(res_list)

# Rebuild units preserving skeleton, updating newVocabIds, newHanziChars, newGrammarIds, reviewVocabIds, id-mapping
hanzi_set = {h["char"] for h in hanzi_all}
seen_hanzi: set[str] = set()
word_to_lesson: dict[str, str] = {}

units_by_id = {u["id"]: u for u in bp["units"]}
for lv in range(1, 7):
    cores = [u for u in bp["units"] if u["hskLevel"] == lv and u["unitKind"] == "core"]
    buckets = polished_by_lv[lv]
    for idx, u in enumerate(cores, 1):
        lid = u["id"]
        vids = buckets[lid]
        u["newVocabIds"] = vids
        for vid in vids:
            word_to_lesson[vid] = lid
        new_hz: list[str] = []
        for vid in vids:
            for ch in vocab_by_id[vid]["simplified"]:
                if ch in hanzi_set and ch not in seen_hanzi:
                    seen_hanzi.add(ch)
                    new_hz.append(ch)
        u["newHanziChars"] = new_hz
        prior_vids: list[str] = []
        for back in (1, 2, 4, 7):
            p_idx = idx - 1 - back
            if p_idx >= 0:
                prior_vids.extend(buckets[cores[p_idx]["id"]][:2])
        u["reviewVocabIds"] = list(dict.fromkeys(prior_vids))[:6]

    # Update review/bridge reviewVocabIds
    for u in bp["units"]:
        if u["hskLevel"] == lv and u["unitKind"] != "core":
            covered = u.get("coveredLessonIds", [])
            pool = [vid for c_lid in covered for vid in buckets.get(c_lid, [])]
            limit = 18 if u["unitKind"] == "cumulative_review" else 24
            u["reviewVocabIds"] = pool[::max(1, len(pool) // limit)][:limit]

id_mapping: dict[str, Any] = {}
for ol in old_lessons:
    old_vids = ol.get("newVocabIds", [])
    mapped = sorted({word_to_lesson[vid] for vid in old_vids if vid in word_to_lesson})
    id_mapping[ol["id"]] = {
        "legacyTitleVi": ol.get("titleVi", ""),
        "legacyHskLevel": ol["hskLevel"],
        "legacyVocabIds": old_vids,
        "primaryTargetLessonId": mapped[0] if mapped else f"c-{ol['hskLevel']}-01",
        "targetLessonIds": mapped,
    }

atomic_write(DATA / "curriculum" / "blueprint.json", bp)
atomic_write(DATA / "lessons" / "id-mapping.json", id_mapping)

manifest = json.loads((DATA / "curriculum" / "coverage-manifest.json").read_text(encoding="utf-8"))
for lv in range(1, 7):
    cores = [u for u in bp["units"] if u["hskLevel"] == lv and u["unitKind"] == "core"]
    v_counts = [len(u["newVocabIds"]) for u in cores]
    manifest["levels"][str(lv)]["vocabPerCoreLesson"] = {
        "min": min(v_counts),
        "avg": round(sum(v_counts) / len(v_counts), 2),
        "max": max(v_counts),
    }
atomic_write(DATA / "curriculum" / "coverage-manifest.json", manifest)

chk = subprocess.run([PYTHON_EXE, str(ROOT / "scripts" / "vocab" / "verify_blueprint.py")], capture_output=True, text=True)
print(chk.stdout)
if chk.returncode != 0:
    raise RuntimeError(f"Blueprint verification failed:\n{chk.stdout}\n{chk.stderr}")
log("VC03 POLISH COMPLETE.")
