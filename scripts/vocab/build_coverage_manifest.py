#!/usr/bin/env python3
"""
VC01 & VC02: Official HSK 3.0 (11/2025) Coverage Manifest & Baseline Audit Generator.
Cross-checks HanPath vocab, hanzi, lessons, and grammar against cached raw official sources
and records honest coverage boundaries without conflating HSK core with discovery/supplemental material.
"""

from __future__ import annotations

import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

ROOT = Path(__file__).resolve().parent.parent.parent
DATA = ROOT / "public" / "data"
RAW = ROOT / ".cache" / "raw-sources"
VC_CACHE = ROOT / ".cache" / "vc_batches"
VC_CACHE.mkdir(parents=True, exist_ok=True)
(DATA / "curriculum").mkdir(parents=True, exist_ok=True)

CJK_RE = re.compile(r"[\u4e00-\u9fff]")


def load_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def main() -> None:
    vocab: list[dict[str, Any]] = load_json(DATA / "vocab" / "hsk-all.json")
    hanzi: list[dict[str, Any]] = load_json(DATA / "hanzi" / "hsk-all.json")
    lessons: list[dict[str, Any]] = load_json(DATA / "lessons.json")
    grammar: list[dict[str, Any]] = load_json(DATA / "grammar" / "hsk1-6.json")

    raw_hsk30: list[dict[str, Any]] = load_json(RAW / "hsk-3.0-all.json")
    official_parsed: dict[str, Any] = load_json(RAW / "official_hsk30_parsed.json")

    # 1. Cross-check 5,400 vocab entries against raw official HSK 3.0 list (levels 1-6)
    official_1_6 = [x for x in raw_hsk30 if str(x.get("level")) in {"1", "2", "3", "4", "5", "6"}]
    official_by_id = {int(x["id"]): x for x in official_1_6}
    vocab_by_syl = {int(v["syllabusNumber"]): v for v in vocab if v.get("syllabusNumber") is not None}

    matched_exact = 0
    mismatches: list[dict[str, Any]] = []
    for sid, ov in official_by_id.items():
        hv = vocab_by_syl.get(sid)
        if not hv:
            mismatches.append({"syllabusNumber": sid, "issue": "missing_in_vocab"})
            continue
        ov_lv = int(ov["level"])
        if hv["hskLevel"] != ov_lv or hv["simplified"] != ov["hanzi"]:
            mismatches.append({
                "syllabusNumber": sid,
                "official": {"lv": ov_lv, "hanzi": ov["hanzi"], "pinyin": ov["pinyin"], "pos": ov["part_of_speech"]},
                "hanpath": {"lv": hv["hskLevel"], "hanzi": hv["simplified"], "pinyin": hv["pinyinDisplay"], "pos": hv["pos"]},
            })
        else:
            matched_exact += 1

    # 2. Cross-check 1,940 recognition & 700 writing Hanzi against official_hsk30_parsed.json
    rec_by_lv = {int(k): {x["char"] if isinstance(x, dict) else x for x in v} for k, v in official_parsed["recognition_hanzi"].items()}
    wr_by_lv = {int(k): {x["char"] if isinstance(x, dict) else x for x in v} for k, v in official_parsed["writing_hanzi"].items()}
    hanzi_by_char = {h["char"]: h for h in hanzi}

    hanzi_rec_mismatches = 0
    hanzi_wr_mismatches = 0
    for lv in range(1, 7):
        hp_rec = {h["char"] for h in hanzi if h["recognitionLevel"] == lv}
        hp_wr = {h["char"] for h in hanzi if h.get("writingLevel") == lv}
        if hp_rec != rec_by_lv[lv]:
            hanzi_rec_mismatches += len(hp_rec ^ rec_by_lv[lv])
        if hp_wr != wr_by_lv[lv]:
            hanzi_wr_mismatches += len(hp_wr ^ wr_by_lv[lv])

    # 3. Homograph audit (all simplified forms appearing > 1 time across HSK 1-6)
    by_simp: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for v in vocab:
        by_simp[v["simplified"]].append(v)

    homograph_groups: list[dict[str, Any]] = []
    for simp, entries in sorted(by_simp.items(), key=lambda kv: (min(e["hskLevel"] for e in kv[1]), kv[0])):
        if len(entries) > 1:
            homograph_groups.append({
                "simplified": simp,
                "count": len(entries),
                "entries": [
                    {
                        "id": e["id"],
                        "syllabusNumber": e.get("syllabusNumber"),
                        "hskLevel": e["hskLevel"],
                        "pinyinDisplay": e["pinyinDisplay"],
                        "pos": e["pos"],
                        "posVi": e.get("posVi", ""),
                        "viMeaning": e["viMeaning"],
                        "officialPinyin": official_by_id.get(e.get("syllabusNumber", -1), {}).get("pinyin", ""),
                        "officialPos": official_by_id.get(e.get("syllabusNumber", -1), {}).get("part_of_speech", ""),
                    }
                    for e in sorted(entries, key=lambda x: (x["hskLevel"], x.get("syllabusNumber") or 0))
                ],
            })

    (VC_CACHE / "homograph_audit.json").write_text(
        json.dumps(homograph_groups, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    # 4. Baseline defects audit
    vocab_ex_slots = 0
    unique_ex_zh: set[str] = set()
    missing_target_in_ex = 0
    vocab_ex_counts = Counter()
    for v in vocab:
        seen_v: set[str] = set()
        for s in v.get("senses", []):
            for ex in s.get("examples", []):
                z = (ex.get("zh") or "").strip()
                if z:
                    vocab_ex_slots += 1
                    unique_ex_zh.add(z)
                    seen_v.add(z)
                    if v["simplified"] not in z:
                        missing_target_in_ex += 1
        for k in ("basicExample", "advancedExample"):
            ex = v.get(k)
            if isinstance(ex, dict) and (ex.get("zh") or "").strip():
                z = ex["zh"].strip()
                vocab_ex_slots += 1
                unique_ex_zh.add(z)
                seen_v.add(z)
                if v["simplified"] not in z:
                    missing_target_in_ex += 1
        vocab_ex_counts[len(seen_v)] += 1

    # 5. Discovery & Playbook word coverage stats (distinct from HSK core)
    vocab_set = {v["simplified"] for v in vocab}
    discovery_chars: set[str] = set()
    for p in sorted((DATA / "discovery").glob("*.json")):
        txt = p.read_text(encoding="utf-8")
        discovery_chars.update(CJK_RE.findall(txt))
    hanzi_set = set(hanzi_by_char.keys())
    extra_discovery_chars = sorted(discovery_chars - hanzi_set)

    # 6. Legacy HSK 2.0 overlap per HSK 3.0 level
    legacy_hsk2_counts: dict[str, dict[str, int]] = {}
    for lv in range(1, 7):
        lv_items = [v for v in vocab if v["hskLevel"] == lv]
        dist = Counter(str(v.get("legacyHsk2Level") or "new_in_hsk30") for v in lv_items)
        legacy_hsk2_counts[str(lv)] = dict(sorted(dist.items()))

    # 7. Per-level coverage manifest
    level_manifests: dict[str, Any] = {}
    cum_vocab = 0
    cum_rec = 0
    cum_wr = 0
    for lv in range(1, 7):
        lv_vocab = [v for v in vocab if v["hskLevel"] == lv]
        lv_rec = [h for h in hanzi if h["recognitionLevel"] == lv]
        lv_wr = [h for h in hanzi if h.get("writingLevel") == lv]
        lv_gram = [g for g in grammar if g["hskLevel"] == lv]
        cum_vocab += len(lv_vocab)
        cum_rec += len(lv_rec)
        cum_wr += len(lv_wr)
        level_manifests[str(lv)] = {
            "hskLevel": lv,
            "officialNewVocabCount": len(lv_vocab),
            "officialCumulativeVocabCount": cum_vocab,
            "officialNewRecognitionHanziCount": len(lv_rec),
            "officialCumulativeRecognitionHanziCount": cum_rec,
            "officialNewWritingHanziCount": len(lv_wr),
            "officialCumulativeWritingHanziCount": cum_wr,
            "grammarPointsCount": len(lv_gram),
            "assignedToLessonsVocabCount": 0,
            "unassignedVocabIds": [v["id"] for v in lv_vocab],
            "legacyHsk2Distribution": legacy_hsk2_counts[str(lv)],
            "vocabIds": [v["id"] for v in lv_vocab],
        }

    manifest = {
        "schemaVersion": 1,
        "syllabusStandard": "hsk-3.0-2025-11",
        "syllabusEffectiveDate": "2026-07",
        "sourceReferences": [
            "cti-hsk-3.0-2025-11",
            "uranbekanarbaev-hsk30",
            "drkameleon-hsk",
            "unicode-unihan",
            "makemeahanzi",
            "cvdict",
        ],
        "categories": {
            "hskCore": {
                "totalVocabEntries": len(vocab),
                "officialMatchedEntries": matched_exact,
                "officialVocabMismatches": len(mismatches),
                "totalRecognitionHanzi": len(hanzi),
                "totalWritingHanzi": sum(1 for h in hanzi if h.get("writingLevel") is not None),
                "hanziRecognitionMismatches": hanzi_rec_mismatches,
                "hanziWritingMismatches": hanzi_wr_mismatches,
                "homographSimplifiedForms": len(homograph_groups),
                "homographTotalEntries": sum(g["count"] for g in homograph_groups),
            },
            "communicativeSupplement": {
                "noteVi": "Từ bổ trợ giao tiếp ngoài danh mục 5.400 mục từ HSK 1-6 được gắn nhãn riêng trong bài học và bài đọc, không tính vào chỉ số hoàn thành từ vựng HSK chính thức.",
                "currentDedicatedCount": 0,
            },
            "storyVideoDiscovery": {
                "noteVi": "Từ vựng xuất hiện trong Thư viện truyện, Watch & Speak, Discover the World, What If?, Think in Chinese và Playbook (tồn tại độc lập, có thể chứa chữ vượt cấp HSK 7-9 hoặc tên riêng).",
                "uniqueCjkCharsInDiscovery": len(discovery_chars),
                "extraCharsBeyondHsk1To6": len(extra_discovery_chars),
                "sampleExtraChars": extra_discovery_chars[:30],
            },
            "personalExpansion": {
                "noteVi": "Từ vựng cá nhân do người học tự thêm vào Sổ tay cá nhân, Custom Dictionary và My Chinese Playbook (lưu cục bộ trong IndexedDB, tách riêng khỏi chỉ số phủ giáo trình).",
            },
            "legacyHsk2Mapping": {
                "noteVi": "Đối chiếu chỉ mục HSK 2.0 (2012) qua trường legacyHsk2Level; từ chưa có trong HSK 2.0 mang giá trị null (new_in_hsk30).",
                "perLevelBreakdown": legacy_hsk2_counts,
            },
        },
        "levels": level_manifests,
        "provenance": {
            "sourceId": "cti-hsk-3.0-2025-11",
            "sourceVersion": "2025-11",
            "verificationStatus": "source_verified",
            "notes": "Đối chiếu tự động toàn bộ 5.400 mục từ và 1.940 chữ Hán với đề cương HSK 3.0 (11/2025).",
        },
    }

    (DATA / "curriculum" / "coverage-manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    audit_stats = {
        "vocabCount": len(vocab),
        "official1To6Count": len(official_1_6),
        "matchedExact": matched_exact,
        "vocabMismatches": mismatches,
        "hanziCount": len(hanzi),
        "hanziRecMismatches": hanzi_rec_mismatches,
        "hanziWrMismatches": hanzi_wr_mismatches,
        "lessonsOldCount": len(lessons),
        "grammarCount": len(grammar),
        "vocabExampleCountDist": dict(sorted(vocab_ex_counts.items())),
        "vocabExampleSlots": vocab_ex_slots,
        "vocabUniqueExampleZh": len(unique_ex_zh),
        "missingTargetWordInExamples": missing_target_in_ex,
        "emptyCollocations": sum(1 for v in vocab if not v.get("collocations")),
        "emptyCommonMistake": sum(1 for v in vocab if not v.get("commonMistake")),
        "emptyNearSynonyms": sum(1 for v in vocab if not v.get("nearSynonyms")),
        "hanziEmptyMnemonic": sum(1 for h in hanzi if not h.get("pedagogicalMnemonic")),
        "hanziEmptyConfusables": sum(1 for h in hanzi if not h.get("confusableChars")),
        "hanziIllustrationsCount": len(load_json(DATA / "visual" / "hanzi-illustrations.json")),
        "homographGroupsCount": len(homograph_groups),
        "homographEntriesCount": sum(g["count"] for g in homograph_groups),
        "extraDiscoveryCharsCount": len(extra_discovery_chars),
    }
    (VC_CACHE / "vc01_audit_stats.json").write_text(
        json.dumps(audit_stats, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(json.dumps({k: v for k, v in audit_stats.items() if k != "vocabMismatches"}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
