"""
GA04 Pilot Workflow: Authors and independently reviews:
- 12 flagship grammar points (multi-usage, nuanced Section 7 rules, diverse examples, dialogues, self-apply frames)
- 5 flagship comparison groups (all 9 required sections + balanced drills)
- 32 pilot exercises covering all 16 Section 14 formats
Saves output to .cache/grammar_batches/pilot/ and runs scripts/validate_grammar_academy.py --pilot.
"""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(WORKSPACES[0]) if WORKSPACES else Path.cwd()
PYTHON_EXE = r"C:\Python314\python.exe" if Path(r"C:\Python314\python.exe").exists() else (shutil.which("python") or sys.executable)

CATALOG = json.loads((ROOT / "scripts" / "grammar" / "master_catalog.json").read_text(encoding="utf-8"))
CAT_BY_ID = {e["id"]: e for e in CATALOG["entries"]}
CMP_BY_ID = {c["id"]: c for c in CATALOG["comparisons"]}
PILOT_DIR = ROOT / ".cache" / "grammar_batches" / "pilot"
PILOT_DIR.mkdir(parents=True, exist_ok=True)

HANDBOOK_ARRAY_SCHEMA = {
    "type": "array",
    "items": {
        "type": "object",
        "required": [
            "id", "hskLevel", "introLevel", "extendedLevels", "legacyHsk2Level",
            "syllabusStandard", "syllabusNoteVi", "functionalGroup", "functionalGroupLabelVi",
            "hanziHeadword", "pinyin", "titleVi", "pattern", "quickUnderstandingVi",
            "usages", "formulas", "notes", "commonErrors", "comparisons",
            "comparisonIds", "dialogues", "selfApplyFrames", "quickMemoryVi",
            "prerequisites", "provenance"
        ],
        "properties": {
            "id": {"type": "string"},
            "hskLevel": {"type": "integer"},
            "introLevel": {"type": "integer"},
            "extendedLevels": {"type": "array", "items": {"type": "integer"}},
            "legacyHsk2Level": {"type": ["integer", "null"]},
            "syllabusStandard": {"type": "string"},
            "syllabusNoteVi": {"type": "string"},
            "functionalGroup": {"type": "string"},
            "functionalGroupLabelVi": {"type": "string"},
            "hanziHeadword": {"type": "string"},
            "pinyin": {"type": "string"},
            "titleVi": {"type": "string"},
            "pattern": {"type": "string"},
            "quickUnderstandingVi": {"type": "string"},
            "usages": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["id", "usageNumber", "titleVi", "meaningVi", "situationVi", "hskLevel", "formula", "conditionsVi", "specialNoteVi", "examples"],
                    "properties": {
                        "id": {"type": "string"},
                        "usageNumber": {"type": "integer"},
                        "titleVi": {"type": "string"},
                        "meaningVi": {"type": "string"},
                        "situationVi": {"type": "string"},
                        "hskLevel": {"type": "integer"},
                        "formula": {
                            "type": "object",
                            "required": ["id", "labelVi", "formulaText", "parts", "conditionNoteVi"],
                            "properties": {
                                "id": {"type": "string"},
                                "labelVi": {"type": "string"},
                                "formulaText": {"type": "string"},
                                "parts": {
                                    "type": "array",
                                    "items": {
                                        "type": "object",
                                        "required": ["text", "role"],
                                        "properties": {
                                            "text": {"type": "string"},
                                            "role": {"type": "string", "enum": ["fixed", "required", "optional"]}
                                        }
                                    }
                                },
                                "conditionNoteVi": {"type": "string"}
                            }
                        },
                        "conditionsVi": {"type": "string"},
                        "specialNoteVi": {"type": "string"},
                        "examples": {
                            "type": "array",
                            "items": {
                                "type": "object",
                                "required": ["id", "zh", "pinyin", "vi", "highlightTokens", "sentenceForm", "topicTag", "level", "register", "vocabNotes", "audioType"],
                                "properties": {
                                    "id": {"type": "string"},
                                    "zh": {"type": "string"},
                                    "pinyin": {"type": "string"},
                                    "vi": {"type": "string"},
                                    "highlightTokens": {"type": "array", "items": {"type": "string"}},
                                    "sentenceForm": {"type": "string", "enum": ["affirmative", "negative", "interrogative", "dialogue", "contrast"]},
                                    "contextVi": {"type": "string"},
                                    "topicTag": {"type": "string"},
                                    "level": {"type": "integer"},
                                    "register": {"type": "string", "enum": ["spoken", "neutral", "written"]},
                                    "vocabNotes": {
                                        "type": "array",
                                        "items": {
                                            "type": "object",
                                            "required": ["word", "pinyin", "vi"],
                                            "properties": {
                                                "word": {"type": "string"},
                                                "pinyin": {"type": "string"},
                                                "vi": {"type": "string"},
                                                "wordHskLevel": {"type": "integer"}
                                            }
                                        }
                                    },
                                    "audioType": {"type": "string", "enum": ["tts"]}
                                }
                            }
                        }
                    }
                }
            },
            "formulas": {"type": "array", "items": {"type": "object"}},
            "notes": {
                "type": "object",
                "required": ["commonCasesVi", "inappropriateCasesVi", "nuanceAndRegisterVi", "importantExceptionsVi", "vietnameseTrapsVi"],
                "properties": {
                    "commonCasesVi": {"type": "array", "items": {"type": "string"}},
                    "inappropriateCasesVi": {"type": "array", "items": {"type": "string"}},
                    "nuanceAndRegisterVi": {"type": "string"},
                    "importantExceptionsVi": {"type": "array", "items": {"type": "string"}},
                    "vietnameseTrapsVi": {"type": "array", "items": {"type": "string"}}
                }
            },
            "commonErrors": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["wrongZh", "wrongPinyin", "wrongVi", "correctZh", "correctPinyin", "correctVi", "whyWrongVi"],
                    "properties": {
                        "wrongZh": {"type": "string"},
                        "wrongPinyin": {"type": "string"},
                        "wrongVi": {"type": "string"},
                        "correctZh": {"type": "string"},
                        "correctPinyin": {"type": "string"},
                        "correctVi": {"type": "string"},
                        "whyWrongVi": {"type": "string"}
                    }
                }
            },
            "comparisons": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["targetPattern", "differenceVi", "correctExample", "wrongSentence", "wrongPinyin", "correctPinyin", "correctVi", "whyWrongVi"],
                    "properties": {
                        "targetPattern": {"type": "string"},
                        "differenceVi": {"type": "string"},
                        "correctExample": {
                            "type": "object",
                            "required": ["id", "zh", "pinyin", "vi"],
                            "properties": {
                                "id": {"type": "string"},
                                "zh": {"type": "string"},
                                "pinyin": {"type": "string"},
                                "vi": {"type": "string"}
                            }
                        },
                        "wrongSentence": {"type": "string"},
                        "wrongPinyin": {"type": "string"},
                        "correctPinyin": {"type": "string"},
                        "correctVi": {"type": "string"},
                        "whyWrongVi": {"type": "string"}
                    }
                }
            },
            "comparisonIds": {"type": "array", "items": {"type": "string"}},
            "dialogues": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["id", "titleVi", "contextVi", "hskLevel", "lines"],
                    "properties": {
                        "id": {"type": "string"},
                        "titleVi": {"type": "string"},
                        "contextVi": {"type": "string"},
                        "hskLevel": {"type": "integer"},
                        "lines": {
                            "type": "array",
                            "items": {
                                "type": "object",
                                "required": ["speaker", "zh", "pinyin", "vi", "highlightTokens"],
                                "properties": {
                                    "speaker": {"type": "string"},
                                    "zh": {"type": "string"},
                                    "pinyin": {"type": "string"},
                                    "vi": {"type": "string"},
                                    "highlightTokens": {"type": "array", "items": {"type": "string"}}
                                }
                            }
                        }
                    }
                }
            },
            "selfApplyFrames": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["id", "titleVi", "patternZh", "frameZh", "framePinyin", "frameVi", "slots"],
                    "properties": {
                        "id": {"type": "string"},
                        "titleVi": {"type": "string"},
                        "patternZh": {"type": "string"},
                        "frameZh": {"type": "string"},
                        "framePinyin": {"type": "string"},
                        "frameVi": {"type": "string"},
                        "slots": {"type": "array", "items": {"type": "object"}}
                    }
                }
            },
            "quickMemoryVi": {"type": "array", "items": {"type": "string"}},
            "prerequisites": {"type": "array", "items": {"type": "string"}},
            "provenance": {
                "type": "object",
                "required": ["sourceId", "sourceVersion", "verificationStatus", "notes"],
                "properties": {
                    "sourceId": {"type": "string"},
                    "sourceVersion": {"type": "string"},
                    "verificationStatus": {"type": "string", "enum": ["automated_checked", "source_verified"]},
                    "notes": {"type": "string"}
                }
            }
        }
    }
}

COMPARISONS_ARRAY_SCHEMA = {
    "type": "array",
    "items": {
        "type": "object",
        "required": [
            "id", "hskLevel", "functionalGroup", "isPriorityGroup", "items", "titleVi",
            "relatedGrammarIds", "similarityVi", "differencesVi", "usageConditionsVi",
            "wordOrderComparisonVi", "nuanceAndRegisterVi", "contrastPairs",
            "interchangeableCasesVi", "nonInterchangeableCasesVi", "exceptionsNoteVi",
            "drills", "provenance"
        ],
        "properties": {
            "id": {"type": "string"},
            "hskLevel": {"type": "integer"},
            "functionalGroup": {"type": "string"},
            "isPriorityGroup": {"type": "boolean"},
            "items": {"type": "array", "items": {"type": "string"}},
            "titleVi": {"type": "string"},
            "relatedGrammarIds": {"type": "array", "items": {"type": "string"}},
            "similarityVi": {"type": "string"},
            "differencesVi": {"type": "string"},
            "usageConditionsVi": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["item", "conditionVi"],
                    "properties": {"item": {"type": "string"}, "conditionVi": {"type": "string"}}
                }
            },
            "wordOrderComparisonVi": {"type": "string"},
            "nuanceAndRegisterVi": {"type": "string"},
            "contrastPairs": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["contextVi", "sentences", "noteVi"],
                    "properties": {
                        "contextVi": {"type": "string"},
                        "sentences": {
                            "type": "array",
                            "items": {
                                "type": "object",
                                "required": ["zh", "pinyin", "vi"],
                                "properties": {"zh": {"type": "string"}, "pinyin": {"type": "string"}, "vi": {"type": "string"}}
                            }
                        },
                        "noteVi": {"type": "string"}
                    }
                }
            },
            "interchangeableCasesVi": {"type": "string"},
            "nonInterchangeableCasesVi": {"type": "string"},
            "exceptionsNoteVi": {"type": "string"},
            "drills": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": [
                        "id", "promptVi", "sentenceWithBlank", "sentencePinyin", "sentenceVi",
                        "options", "optionsMeta", "correctIndex", "answer", "answerPinyin", "answerVi",
                        "fullSentenceZh", "fullSentencePinyin", "fullSentenceVi",
                        "ruleToRememberVi", "explanationVi", "similarExample"
                    ],
                    "properties": {
                        "id": {"type": "string"},
                        "promptVi": {"type": "string"},
                        "sentenceWithBlank": {"type": "string"},
                        "sentencePinyin": {"type": "string"},
                        "sentenceVi": {"type": "string"},
                        "options": {"type": "array", "items": {"type": "string"}},
                        "optionsMeta": {"type": "array", "items": {"type": "object"}},
                        "correctIndex": {"type": "integer"},
                        "answer": {"type": "string"},
                        "answerPinyin": {"type": "string"},
                        "answerVi": {"type": "string"},
                        "fullSentenceZh": {"type": "string"},
                        "fullSentencePinyin": {"type": "string"},
                        "fullSentenceVi": {"type": "string"},
                        "ruleToRememberVi": {"type": "string"},
                        "explanationVi": {"type": "string"},
                        "similarExample": {"type": "object"}
                    }
                }
            },
            "provenance": {"type": "object"}
        }
    }
}

EXERCISES_ARRAY_SCHEMA = {
    "type": "array",
    "items": {
        "type": "object",
        "required": [
            "id", "grammarId", "hskLevel", "functionalGroup", "exerciseType", "audioFirst",
            "promptVi", "answer", "acceptedVariants", "requiredTokens",
            "fullSentenceZh", "fullSentencePinyin", "fullSentenceVi",
            "ruleToRememberVi", "explanationVi", "similarExample", "provenance"
        ],
        "properties": {
            "id": {"type": "string"},
            "grammarId": {"type": "string"},
            "usageId": {"type": "string"},
            "hskLevel": {"type": "integer"},
            "functionalGroup": {"type": "string"},
            "exerciseType": {
                "type": "string",
                "enum": [
                    "choose_structure", "fill_blank", "word_order", "find_error",
                    "fix_sentence", "choose_situation", "read_choose_image", "compare_expressions",
                    "affirm_to_neg", "rewrite_sentence", "complete_dialogue", "make_sentence_image",
                    "make_sentence_situation", "translate_context", "listen_identify_structure", "mini_story_prompt"
                ]
            },
            "audioFirst": {"type": "boolean"},
            "promptVi": {"type": "string"},
            "promptZh": {"type": "string"},
            "promptPinyin": {"type": "string"},
            "promptZhVi": {"type": "string"},
            "stimulusZh": {"type": "string"},
            "stimulusPinyin": {"type": "string"},
            "stimulusVi": {"type": "string"},
            "options": {"type": "array", "items": {"type": "string"}},
            "optionsMeta": {"type": "array", "items": {"type": "object"}},
            "wordTiles": {"type": "array", "items": {"type": "string"}},
            "correctIndex": {"type": "integer"},
            "answer": {"type": ["string", "array"]},
            "answerPinyin": {"type": "string"},
            "answerVi": {"type": "string"},
            "acceptedVariants": {"type": "array", "items": {"type": "string"}},
            "requiredTokens": {"type": "array", "items": {"type": "string"}},
            "fullSentenceZh": {"type": "string"},
            "fullSentencePinyin": {"type": "string"},
            "fullSentenceVi": {"type": "string"},
            "ruleToRememberVi": {"type": "string"},
            "explanationVi": {"type": "string"},
            "contextValidityNoteVi": {"type": "string"},
            "similarExample": {
                "type": "object",
                "required": ["zh", "pinyin", "vi"],
                "properties": {"zh": {"type": "string"}, "pinyin": {"type": "string"}, "vi": {"type": "string"}}
            },
            "provenance": {"type": "object"}
        }
    }
}

RULES_TEXT = """QUY TẮC BẮT BUỘC (TUÂN THỦ 100%):
0. TUYỆT ĐỐI KHÔNG đọc file ngoài prompt, KHÔNG chạy shell command hay Python script — hãy biên soạn/kiểm định trực tiếp từ dữ liệu trong prompt và gọi tool finish ngay trong lượt đầu tiên!
1. Tiếng Việt có dấu đầy đủ, tự nhiên, dễ hiểu cho người học HSK 2 hướng tới HSK 6. Không dùng văn phong dịch từng chữ, không mở đầu sáo rỗng.
2. NGHIÊM CẤM tuyệt đối: em dash (— U+2014), en dash (– U+2013), emoji, cụm "tiền tố", "CL:", "LT:", "dạng biến thể", thanh số trong pinyin hiển thị (không viết ma1, zong3), chữ Hán đặt kẹp dấu gạch đứng A|B. Dùng dấu gạch ngang ASCII "-" hoặc dấu phẩy nếu cần ngắt ý.
3. NGHIÊM CẤM nhân bản ví dụ bằng cách đổi chủ ngữ (tuyệt đối không viết hai câu giống khung chỉ khác 我/你/他/小明/小李!). Mỗi ví dụ phải có bối cảnh, động từ, tân ngữ, chủ đề khác hẳn nhau (đời sống, học tập, đại học, bạn bè, gia đình, lập trình, công nghệ, công việc, đi lại, ăn uống, mua sắm, sở thích, đọc sách, du lịch...).
4. Pinyin phải có dấu thanh chuẩn theo ngữ cảnh đa âm (银行 yínháng, 音乐 yīnyuè, 快乐 kuàilè, 觉得 juéde, 差不多 chàbuduō, 一点儿 yìdiǎnr, 认真地 rènzhēn de, 说得 shuō de, 每天都 měitiān dōu, 归还 guīhuán, 还有 hái yǒu, 着凉 zháoliáng, 看着 kàn zhe, 不得不 bùdébù, 得去 děi qù). Ghi chú biến điệu của 一/不 một cách nhất quán.
5. Không tạo quy tắc tuyệt đối thiếu căn cứ:
   - 已经 KHÔNG bắt buộc luôn có 了; còn diễn đạt trạng thái đã đạt được tới một mốc thời gian.
   - 都 còn diễn đạt phạm vi bao quát và nhấn mạnh; phân biệt rõ 都不 vs 不都.
   - 一直 phụ thuộc khung thời gian được nhắc tới, không mặc định là vĩnh viễn từ xưa tới nay.
   - 差不多 có 3 cách dùng: tương đương nhau (không mặc định là "khá tốt"), ước lượng số lượng/thời gian, gần hoàn thành.
   - 死了 là bổ ngữ mức độ khẩu ngữ cường điệu, tránh văn viết trang trọng.
   - 不 và 没: giải thích 昨天我没去 diễn tả sự việc thực tế đã không xảy ra, nhưng KHÔNG nói 不 tuyệt đối không xuất hiện trong quá khứ (vì có trường hợp ý chí từ chối / thói quen cũ).
6. Không bao giờ đặt verificationStatus là "human_reviewed". Dùng "automated_checked" cho phần biên soạn/kiểm định tự động này (ghi chú rõ "Biên soạn và đối chiếu đa tác tử AI cho HanPath" trong provenance.notes).
7. Mọi highlightTokens đều phải nằm nguyên văn trong câu zh tương ứng.
8. Với selfApplyFrames, slots nếu có phải có shape: [{"slotKey": "...", "labelVi": "...", "slotType": "subject|verb_phrase|object|time|place|measure_noun|adjective|reason|result|condition|topic", "suggestions": [{"zh": "...", "pinyin": "...", "vi": "...", "hskLevel": 2, "compatibleTags": []}]}] (hoặc [] nếu không cần).
"""

REVIEW_PATCH_SCHEMA = {
    "type": "object",
    "required": ["approvedIds", "fixedEntries"],
    "properties": {
        "approvedIds": {"type": "array", "items": {"type": "string"}},
        "fixedEntries": HANDBOOK_ARRAY_SCHEMA,
    },
}

PILOT_GROUPS = [
    ["gh-3-zongshi", "gh-3-yizhi"],
    ["gh-2-yijing", "gh-3-chabuduo"],
    ["gh-1-du", "gh-1-hai"],
    ["gh-2-jiu", "gh-3-cai"],
    ["gh-1-particle-le", "gh-4-sile"],
    ["gram-1-negation-bu-mei", "gh-1-zhengzai-zheng-zai"],
]

async def author_and_review_handbook_group(idx: int, ids: list[str]):
    out_p = PILOT_DIR / f"handbooks_batch_{idx+1}.json"
    if out_p.exists():
        return len(json.loads(out_p.read_text(encoding="utf-8")))
    metas = [CAT_BY_ID[i] for i in ids]
    meta_json = json.dumps(metas, ensure_ascii=False, indent=2)
    prompt = f"""Biên soạn đầy đủ {len(ids)} bài Cẩm nang ngữ pháp chuẩn MigiiHSK-grade (nhưng nguyên bản 100%, rõ ràng và có chiều sâu hơn) cho các mục sau:
{meta_json}

Yêu cầu chi tiết cho MỖI mục:
- Đủ 10 phần: Tên & Pinyin & metadata chuẩn HSK 3.0/2.0 -> quickUnderstandingVi (1-3 câu tiếng Việt trả lời trực tiếp dùng để làm gì, khi nào dùng) -> usages (2-5 cách dùng riêng biệt có căn cứ, mỗi cách dùng có 5-6 ví dụ đa dạng chủ đề + khẳng định/phủ định/nghi vấn/hội thoại!) -> formulas (phân biệt rõ parts fixed / required / optional) -> notes (commonCasesVi, inappropriateCasesVi, nuanceAndRegisterVi, importantExceptionsVi, vietnameseTrapsVi) -> commonErrors (2-3 lỗi người Việt hay mắc có đủ wrongPinyin/wrongVi/correctPinyin/correctVi) -> comparisons (1-2 cấu trúc gần nghĩa) -> dialogues (1 hội thoại 3-4 lượt tự nhiên có highlightTokens) -> selfApplyFrames (1-2 khung lắp ghép câu có slots gợi ý chuẩn xác) -> quickMemoryVi (2-4 gạch đầu dòng súc tích).
- Với vocabNotes trong ví dụ: tự ước lượng wordHskLevel cho từ rõ ràng vượt cấp, KHÔNG tra cứu file.
- Đặt sourceId: "hanpath-grammar-curated", sourceVersion: "2026-12", verificationStatus: "automated_checked".

{RULES_TEXT}"""
    draft = await agent(prompt, schema=HANDBOOK_ARRAY_SCHEMA, role=f"Grammar Author Pilot #{idx+1}")
    tmp_p = PILOT_DIR / f"_draft_batch_{idx+1}.json"
    tmp_p.write_text(json.dumps(draft, ensure_ascii=False), encoding="utf-8")
    chk = subprocess.run([PYTHON_EXE, str(ROOT / "scripts" / "validate_grammar_academy.py"), "--file", str(tmp_p)], capture_output=True, text=True)
    tmp_p.unlink(missing_ok=True)
    err_hint = f"\nCẢNH BÁO TỰ ĐỘNG PHÁT HIỆN (BẮT BUỘC SỬA NẾU CÓ):\n{chk.stdout}\n{chk.stderr}" if chk.returncode != 0 else "\nKiểm tra sơ bộ Pinyin/Slop: 0 lỗi."
    review_prompt = f"""Bạn là Independent Chinese Grammar & Vietnamese Pedagogical Reviewer.
Hãy kiểm tra độc lập bản thảo JSON sau (KHÔNG đọc file, KHÔNG chạy shell command — chấm trực tiếp và gọi finish ngay):
1. Kiểm tra từng câu tiếng Trung có tự nhiên, đúng ngữ pháp, đúng trật tự từ, đúng lượng từ, đúng bổ ngữ và chứa đúng điểm ngữ pháp đang dạy không.
2. Kiểm tra từng Pinyin khớp từng âm tiết chữ Hán, đúng chữ đa âm và thanh nhẹ, tuyệt đối không có thanh số (như ma1, zong3).
3. Kiểm tra nghĩa tiếng Việt chính xác, tự nhiên, không dịch máy móc, không chứa cụm "tiền tố", em dash (—), en dash (–) hay emoji.
4. Kiểm tra không có hai ví dụ trùng khung chỉ đổi chủ ngữ; kiểm tra highlightTokens đều xuất hiện trong câu zh; kiểm tra không có quy tắc tuyệt đối sai thực tế (như bắt buộc 已经 luôn phải có 了 hay 不 tuyệt đối không đi với quá khứ).
5. Với bài nào ĐẠT chuẩn 100% và không có lỗi, đưa id vào "approvedIds". CHỈ đưa vào "fixedEntries" bản đầy đủ đã sửa của những bài CẦN CHỈNH SỬA (nếu cả 2 bài đạt chuẩn, fixedEntries để mảng rỗng []).
{err_hint}

Bản thảo cần kiểm định:
{json.dumps(draft, ensure_ascii=False)}"""
    patch = await agent(review_prompt, schema=REVIEW_PATCH_SCHEMA, role=f"Independent Reviewer Pilot #{idx+1}")
    by_id = {x["id"]: x for x in draft}
    for fx in patch.get("fixedEntries", []):
        if fx.get("id"):
            by_id[fx["id"]] = fx
    reviewed = [by_id[i] for i in ids if i in by_id] or draft
    out_p.write_text(json.dumps(reviewed, ensure_ascii=False, indent=2), encoding="utf-8")
    return len(reviewed)


async def author_and_review_comparisons():
    out_cmp = PILOT_DIR / "comparisons_pilot.json"
    if out_cmp.exists():
        return len(json.loads(out_cmp.read_text(encoding="utf-8")))
    cmp_ids = ["cmp-001", "cmp-002", "cmp-003", "cmp-006", "cmp-008"]
    metas = [CMP_BY_ID[c] for c in cmp_ids]
    prompt = f"""Biên soạn 5 bài Phân biệt ngữ pháp dễ nhầm (Grammar Comparison) cho các nhóm ưu tiên sau:
{json.dumps(metas, ensure_ascii=False, indent=2)}

Mỗi nhóm bắt buộc đủ 9 phần:
1. similarityVi (điểm giống nhau)
2. differencesVi (điểm khác nhau cốt lõi)
3. usageConditionsVi (điều kiện sử dụng từng cấu trúc)
4. wordOrderComparisonVi (so sánh trật tự từ)
5. nuanceAndRegisterVi (sắc thái & văn nói/viết)
6. contrastPairs (tối thiểu 3 cặp ngữ cảnh đối chiếu rõ sự khác biệt)
7. interchangeableCasesVi (trường hợp có thể thay thế cho nhau)
8. nonInterchangeableCasesVi (trường hợp không thể thay thế)
9. exceptionsNoteVi (ngoại lệ hoặc vùng giao thoa tự nhiên, không ép phân biệt giả tạo)
Kèm 4 bài luyện phân biệt (drills) cho mỗi nhóm: các câu có đủ sentencePinyin, sentenceVi, optionsMeta (mỗi phương án nhiễu có whyWrongVi), correctIndex phân bổ đều giữa 0, 1, 2 (tuyệt đối không dồn hết vào 0!), fullSentenceZh/Pinyin/Vi, ruleToRememberVi, similarExample.
sourceId: "hanpath-grammar-curated", sourceVersion: "2026-12", verificationStatus: "automated_checked".

{RULES_TEXT}"""
    draft = await agent(prompt, schema=COMPARISONS_ARRAY_SCHEMA, role="Comparison Author Pilot")
    reviewed = await agent(
        f"""Kiểm định độc lập 5 bài so sánh ngữ pháp sau. Đảm bảo không cố bịa sự khác biệt tuyệt đối ở những chỗ có thể thay thế được, kiểm tra Pinyin chuẩn đa âm, phân bổ đều correctIndex, không em/en dash, không emoji, không cụm "tiền tố":
{json.dumps(draft, ensure_ascii=False)}""",
        schema=COMPARISONS_ARRAY_SCHEMA,
        role="Comparison Reviewer Pilot",
    )
    (PILOT_DIR / "comparisons_pilot.json").write_text(json.dumps(reviewed, ensure_ascii=False, indent=2), encoding="utf-8")
    return len(reviewed)


async def author_and_review_pilot_exercises():
    out_ex = PILOT_DIR / "exercises_pilot.json"
    if out_ex.exists():
        return len(json.loads(out_ex.read_text(encoding="utf-8")))
    all_16_types = [
        ("choose_structure", "gh-2-yijing"), ("fill_blank", "gh-3-zongshi"),
        ("word_order", "gh-3-yizhi"), ("find_error", "gram-1-negation-bu-mei"),
        ("fix_sentence", "gh-2-jiu"), ("choose_situation", "gh-3-chabuduo"),
        ("read_choose_image", "gh-1-zhengzai-zheng-zai"), ("compare_expressions", "gh-3-cai"),
        ("affirm_to_neg", "gh-1-du"), ("rewrite_sentence", "gh-1-particle-le"),
        ("complete_dialogue", "gh-1-hai"), ("make_sentence_image", "gh-2-yijing"),
        ("make_sentence_situation", "gh-3-zongshi"), ("translate_context", "gh-3-chabuduo"),
        ("listen_identify_structure", "gh-4-sile"), ("mini_story_prompt", "gh-3-yizhi"),
    ]
    async def run_half(part_idx: int, pairs: list[tuple[str, str]], start_num: int):
        prompt = f"""Biên soạn {len(pairs)*2} bài luyện tập ngữ pháp độc lập (2 bài cho mỗi dạng, mỗi bài có nội dung hoàn toàn khác nhau, id "gex-pilot-{start_num:02d}" đến "gex-pilot-{start_num+len(pairs)*2-1:02d}"):
{json.dumps(pairs, ensure_ascii=False)}

Yêu cầu từng dạng:
- Với dạng trắc nghiệm (choose_structure, fill_blank, find_error, choose_situation, read_choose_image, compare_expressions, complete_dialogue, listen_identify_structure): có 3-4 options, optionsMeta (whyWrongVi cho phương án nhiễu), correctIndex phân bổ đều khắp 0, 1, 2, 3! Với listen_identify_structure đặt audioFirst: true.
- Với word_order: cung cấp wordTiles (mảng các từ xáo trộn thứ tự) và answer là câu hoàn chỉnh đúng.
- Với fix_sentence, affirm_to_neg, rewrite_sentence, translate_context: answer là câu chuẩn, acceptedVariants là các biến thể hợp lệ khác.
- Với make_sentence_image, make_sentence_situation, mini_story_prompt: requiredTokens chứa ít nhất 1 từ khóa cấu trúc cần dùng, answer là câu mẫu tham khảo.
- Tất cả đều có fullSentenceZh, fullSentencePinyin, fullSentenceVi, ruleToRememberVi, explanationVi chi tiết, similarExample (zh, pinyin, vi).
sourceId: "hanpath-grammar-curated", sourceVersion: "2026-12", verificationStatus: "automated_checked".

{RULES_TEXT}"""
        draft = await agent(prompt, schema=EXERCISES_ARRAY_SCHEMA, role=f"Exercise Author Pilot #{part_idx}")
        reviewed = await agent(
            f"""Kiểm định độc lập {len(draft)} bài luyện tập sau (KHÔNG đọc file, KHÔNG chạy command — kiểm tra rồi gọi finish ngay):
1. Kiểm tra đáp án, optionsMeta, correctIndex khớp nhau 100% và phân bổ đều.
2. Kiểm tra toàn bộ Pinyin đa âm, nghĩa Việt, ruleToRememberVi, acceptedVariants, không slop / em-dash / en-dash / emoji / "tiền tố".
{json.dumps(draft, ensure_ascii=False)}""",
            schema=EXERCISES_ARRAY_SCHEMA,
            role=f"Exercise Reviewer Pilot #{part_idx}",
        )
        return reviewed
    p1, p2 = await parallel([0, 1], lambda k: run_half(k + 1, all_16_types[:8] if k == 0 else all_16_types[8:], 1 if k == 0 else 17))
    reviewed = [*p1, *p2]
    out_ex.write_text(json.dumps(reviewed, ensure_ascii=False, indent=2), encoding="utf-8")
    return len(reviewed)


phase("Author & Review Pilot Grammar Points")
hb_counts = await parallel(
    list(enumerate(PILOT_GROUPS)),
    lambda item: author_and_review_handbook_group(item[0], item[1]),
)
log("Pilot handbook batch counts:", hb_counts)

phase("Author & Review Pilot Comparisons and Exercises")
cmp_count, ex_count = await parallel(
    [0, 1],
    lambda k: author_and_review_comparisons() if k == 0 else author_and_review_pilot_exercises(),
)
log(f"Pilot comparisons={cmp_count}, exercises={ex_count}")

phase("Validate Pilot Quality Gate")
res = subprocess.run(
    [PYTHON_EXE, str(ROOT / "scripts" / "validate_grammar_academy.py"), "--pilot"],
    capture_output=True,
    text=True,
)
print(res.stdout)
print(res.stderr)
if res.returncode != 0:
    raise RuntimeError(f"Pilot validation failed with code {res.returncode}")
