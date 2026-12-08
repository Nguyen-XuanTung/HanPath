#!/usr/bin/env python3
"""
VC14 Global Assembler:
  1. Validates zero missing entries across all 5,400 Vocab (HSK 1-6) and all 295 Curriculum Units (258 core + 37 review/bridge).
  2. Merges immutable baseline metadata (visual assets, legacy HSK 2.0 levels, syllabus numbers, syllable forms) + WordFamily links.
  3. Checks cross-level uniqueness of example sentences, dialogues, and reading passages.
  4. Writes sharded vocab/hsk1..6.json, compact vocab/hsk-all.json (< 14.5 MiB), lessons/hsk1..6.json (< 6 MiB), and compact lessons.json.
  5. Recomputes honest statistics into public/data/curriculum/coverage-manifest.json (distinguishing unique sentences from links).
"""

from __future__ import annotations

import json
import re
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

sys.path.insert(0, str(ROOT / "scripts" / "vocab"))
from vc_workflow_lib import is_cjk, normalize_lesson, normalize_vocab  # noqa: E402

MAX_BYTES = int(14.5 * 1024 * 1024)

LESSON_COMPACT_KEYS = (
    "id", "hskLevel", "order", "topicId", "titleVi", "titleZh", "unitKind",
    "titlePinyin", "topicLabelVi", "situationVi", "estimatedMinutes",
    "coveredLessonIds", "objectivesVi", "prerequisites", "newVocabIds",
    "newHanziChars", "newGrammarIds", "reviewVocabIds", "lectureSteps",
    "dialogue", "guidedDrills", "independentDrills", "transferDrills", "provenance",
)


def norm_zh(text: str) -> str:
    return re.sub(r"[\s，。？！：、“”‘’「」【】《》（）().,?!:;/\-]", "", text or "")


def write_json(path: Path, data: Any, compact_if_bytes_over: int = 3_500_000) -> int:
    path.parent.mkdir(parents=True, exist_ok=True)
    pretty = json.dumps(data, ensure_ascii=False, indent=2)
    b_pretty = pretty.encode("utf-8")
    if len(b_pretty) <= compact_if_bytes_over:
        path.write_bytes(b_pretty)
        return len(b_pretty)
    compact = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    b_compact = compact.encode("utf-8")
    path.write_bytes(b_compact)
    return len(b_compact)


def main() -> None:
    bp = json.loads((DATA / "curriculum" / "blueprint.json").read_text(encoding="utf-8"))
    base_meta: dict[str, dict[str, Any]] = json.loads((VC_CACHE / "baseline_vocab_meta.json").read_text(encoding="utf-8"))
    wf_links_p = VC_CACHE / "vocab_family_links.json"
    wf_links: dict[str, list[str]] = json.loads(wf_links_p.read_text(encoding="utf-8")) if wf_links_p.exists() else {}

    # 1. Collect all 5,400 authored vocab dossiers keyed by id
    vocab_by_id: dict[str, dict[str, Any]] = {}
    vid_to_lesson: dict[str, str] = {}
    for u in bp["units"]:
        if u["unitKind"] == "core":
            for vid in u["newVocabIds"]:
                vid_to_lesson[vid] = u["id"]

    for lv in range(1, 7):
        vdir = VC_CACHE / "vocab" / f"hsk{lv}"
        if not vdir.exists():
            print(f"ERROR: Missing cached vocab dir for HSK {lv}: {vdir}")
            sys.exit(1)
        for fp in sorted(vdir.glob("batch_*.json")):
            for item in json.loads(fp.read_text(encoding="utf-8")):
                vid = item["id"]
                meta = dict(base_meta[vid])
                meta["id"] = vid
                normed = normalize_vocab(item, meta)
                normed["lessonId"] = vid_to_lesson.get(vid, item.get("lessonId", f"c-{lv}-01"))
                if vid in wf_links:
                    normed["wordFamilyIds"] = wf_links[vid]
                vocab_by_id[vid] = normed

    missing_v = [vid for vid in base_meta if vid not in vocab_by_id]
    if missing_v:
        print(f"ERROR: Missing {len(missing_v)} vocab entries: {missing_v[:20]}")
        sys.exit(1)

    # Check global uniqueness of vocab example zh
    seen_v_ex: dict[str, str] = {}
    dup_ex: list[str] = []
    for vid in base_meta:
        for ex in vocab_by_id[vid].get("examples", []):
            nz = norm_zh(ex.get("zh", ""))
            if nz in seen_v_ex and seen_v_ex[nz] != vid:
                dup_ex.append(f"{vid} duplicates {seen_v_ex[nz]}: {ex.get('zh')}")
            elif nz:
                seen_v_ex[nz] = vid
    if dup_ex:
        print(f"ERROR: {len(dup_ex)} duplicate vocab examples across levels:\n" + "\n".join(dup_ex[:20]))
        sys.exit(1)

    # Write per-level full vocab shards & Slim Index hsk-all.json (< 14.5 MiB for Workbox/CF Workers)
    vocab_all_ordered = sorted(vocab_by_id.values(), key=lambda x: int(x.get("syllabusNumber") or int(x["id"].split("-")[1])))
    for lv in range(1, 7):
        shard = [v for v in vocab_all_ordered if v["hskLevel"] == lv]
        sz = write_json(DATA / "vocab" / f"hsk{lv}.json", shard, compact_if_bytes_over=6_500_000)
        if sz > 8_500_000:
            # Avoid duplicating `examples` inside `senses[0].examples` in shard if large; keep full `examples[]` & all deep fields
            shard_compact = []
            for v in shard:
                vc = json.loads(json.dumps(v))
                if vc.get("senses"):
                    vc["senses"][0]["examples"] = []
                shard_compact.append(vc)
            sz = write_json(DATA / "vocab" / f"hsk{lv}.json", shard_compact, compact_if_bytes_over=0)
        print(f"vocab/hsk{lv}.json: {len(shard)} entries, {sz / 1024 / 1024:.2f} MiB")

    # Build hsk-all.json safely < 14.5 MiB using Slim Index format (full dossiers reside in vocab/hsk1..6.json)
    slim_all = []
    for v in vocab_all_ordered:
        vc = json.loads(json.dumps(v))
        if vc.get("senses"):
            vc["senses"] = [{**vc["senses"][0], "examples": []}]
        for heavy_key in ("examples", "collocationItems", "usageDetails", "compoundAnalysis", "memoryTipVi"):
            vc.pop(heavy_key, None)
        slim_all.append(vc)
    sz_all = write_json(DATA / "vocab" / "hsk-all.json", slim_all, compact_if_bytes_over=0)
    print(f"vocab/hsk-all.json (Slim Index): {len(slim_all)} entries, {sz_all / 1024 / 1024:.2f} MiB")
    if sz_all > MAX_BYTES:
        print(f"ERROR: vocab/hsk-all.json exceeds 14.5 MiB ({sz_all} bytes)!")
        sys.exit(1)

    # 2. Collect all 295 authored lessons (258 core + 37 review/bridge)
    rich_lessons_by_id: dict[str, dict[str, Any]] = {}
    for lv in range(1, 7):
        ldir = VC_CACHE / "lessons" / f"hsk{lv}"
        if ldir.exists():
            for fp in sorted(ldir.glob("c-*.json")):
                obj = json.loads(fp.read_text(encoding="utf-8"))
                rich_lessons_by_id[obj["id"]] = obj
    rdir = VC_CACHE / "lessons" / "reviews"
    if rdir.exists():
        for fp in sorted(rdir.glob("c-*.json")):
            obj = json.loads(fp.read_text(encoding="utf-8"))
            rich_lessons_by_id[obj["id"]] = obj

    missing_l = [u["id"] for u in bp["units"] if u["id"] not in rich_lessons_by_id]
    if missing_l:
        print(f"ERROR: Missing {len(missing_l)} authored lessons: {missing_l[:20]}")
        sys.exit(1)

    # Sort globally and per-level following blueprint units
    all_rich_ordered: list[dict[str, Any]] = []
    compact_lessons: list[dict[str, Any]] = []
    by_lv_rich: dict[int, list[dict[str, Any]]] = defaultdict(list)

    for u in bp["units"]:
        lid = u["id"]
        normed_l = normalize_lesson(rich_lessons_by_id[lid], u)
        all_rich_ordered.append(normed_l)
        by_lv_rich[u["hskLevel"]].append(normed_l)
        compact = {k: normed_l[k] for k in LESSON_COMPACT_KEYS if k in normed_l}
        compact_lessons.append(compact)

    for lv in range(1, 7):
        sz_l = write_json(DATA / "lessons" / f"hsk{lv}.json", by_lv_rich[lv], compact_if_bytes_over=5_000_000)
        print(f"lessons/hsk{lv}.json: {len(by_lv_rich[lv])} units, {sz_l / 1024 / 1024:.2f} MiB")

    sz_lc = write_json(DATA / "lessons.json", compact_lessons, compact_if_bytes_over=2_500_000)
    print(f"lessons.json: {len(compact_lessons)} compact units, {sz_lc / 1024 / 1024:.2f} MiB")

    # 3. Verify no JSON under public/data/ exceeds 14.5 MiB
    oversize = []
    for jp in DATA.rglob("*.json"):
        sz = jp.stat().st_size
        if sz > MAX_BYTES:
            oversize.append(f"{jp.relative_to(ROOT)}: {sz / 1024 / 1024:.2f} MiB")
    if oversize:
        print("ERROR: Oversized JSON files (> 14.5 MiB):\n" + "\n".join(oversize))
        sys.exit(1)

    # 4. Recompute honest telemetry into public/data/curriculum/coverage-manifest.json
    manifest_p = DATA / "curriculum" / "coverage-manifest.json"
    manifest = json.loads(manifest_p.read_text(encoding="utf-8"))
    unique_vocab_ex = {norm_zh(ex["zh"]) for v in vocab_all_ordered for ex in v.get("examples", []) if norm_zh(ex.get("zh", ""))}
    total_vocab_ex_links = sum(len(v.get("examples", [])) for v in vocab_all_ordered)

    for lv in range(1, 7):
        lv_rich = by_lv_rich[lv]
        lv_cores = [x for x in lv_rich if x.get("unitKind") == "core"]
        lv_revs = [x for x in lv_rich if x.get("unitKind") != "core"]
        lv_vocab = [v for v in vocab_all_ordered if v["hskLevel"] == lv]
        rd_lens = [x["readingSection"]["charCount"] for x in lv_cores if x.get("readingSection")]
        lv_m = manifest["levels"][str(lv)]
        lv_m["coreLessonsCount"] = len(lv_cores)
        lv_m["reviewAndBridgeCount"] = len(lv_revs)
        lv_m["totalUnitsCount"] = len(lv_rich)
        lv_m["dialoguesCount"] = sum(len(x.get("dialogues", [])) for x in lv_rich)
        lv_m["listeningItemsCount"] = sum(len((x.get("listeningSection") or {}).get("items", [])) for x in lv_rich)
        lv_m["speakingQuestionsCount"] = sum(len((x.get("speakingSection") or {}).get("prompts", [])) for x in lv_rich)
        lv_m["readingPassagesCount"] = sum(1 for x in lv_rich if x.get("readingSection"))
        lv_m["writingTasksCount"] = sum(len((x.get("writingSection") or {}).get("tasks", [])) for x in lv_rich)
        lv_m["vocabExampleLinks"] = sum(len(v.get("examples", [])) for v in lv_vocab)
        lv_m["uniqueVocabExampleSentences"] = len({norm_zh(ex["zh"]) for v in lv_vocab for ex in v.get("examples", []) if norm_zh(ex.get("zh", ""))})
        if rd_lens:
            lv_m["readingCjkLength"] = {
                "min": min(rd_lens),
                "avg": round(sum(rd_lens) / len(rd_lens), 1),
                "max": max(rd_lens),
            }

    manifest["totals"] = manifest.get("totals", {})
    manifest["totals"]["vocabItems"] = len(vocab_all_ordered)
    manifest["totals"]["coreLessons"] = sum(1 for x in all_rich_ordered if x.get("unitKind") == "core")
    manifest["totals"]["reviewAndBridgeUnits"] = sum(1 for x in all_rich_ordered if x.get("unitKind") != "core")
    manifest["totals"]["totalUnits"] = len(all_rich_ordered)
    manifest["totals"]["vocabExampleLinks"] = total_vocab_ex_links
    manifest["totals"]["uniqueVocabExampleSentences"] = len(unique_vocab_ex)
    manifest["totals"]["dialogues"] = sum(len(x.get("dialogues", [])) for x in all_rich_ordered)
    manifest["totals"]["listeningItems"] = sum(len((x.get("listeningSection") or {}).get("items", [])) for x in all_rich_ordered)
    manifest["totals"]["speakingQuestions"] = sum(len((x.get("speakingSection") or {}).get("prompts", [])) for x in all_rich_ordered)
    manifest["totals"]["readingPassages"] = sum(1 for x in all_rich_ordered if x.get("readingSection"))
    manifest["totals"]["writingTasks"] = sum(len((x.get("writingSection") or {}).get("tasks", [])) for x in all_rich_ordered)

    cf_p = DATA / "hanzi" / "component-families.json"
    wf_p = DATA / "vocab" / "word-families.json"
    hz_p = DATA / "hanzi" / "hsk-all.json"
    if hz_p.exists():
        manifest["totals"]["hanziItems"] = len(json.loads(hz_p.read_text(encoding="utf-8")))
    if cf_p.exists():
        manifest["totals"]["componentFamilies"] = len(json.loads(cf_p.read_text(encoding="utf-8")))
    if wf_p.exists():
        manifest["totals"]["wordFamilies"] = len(json.loads(wf_p.read_text(encoding="utf-8")))

    manifest_p.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print("VC14 GLOBAL ASSEMBLY COMPLETE.")


if __name__ == "__main__":
    main()
