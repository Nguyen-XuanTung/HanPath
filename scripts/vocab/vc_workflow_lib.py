"""
Shared workflow helpers, strict JSON Schemas (aligned 1:1 with src/domain/schemas/index.ts),
resilient safe_agent with HTTP 503 pro->flash fallback, and deterministic normalizers
for VC03-VC14 HanPath authoring pipelines.
"""

from __future__ import annotations

import asyncio
import json
import re
from pathlib import Path
from typing import Any

try:
    from pypinyin import Style, pinyin as pypinyin_fn
except Exception:
    pypinyin_fn = None

RULES = """QUY TẮC NGÔN NGỮ & CHỐNG AI SLOP (BẮT BUỘC 100%):
0. KHÔNG đọc file ngoài prompt, KHÔNG chạy shell command. Gọi tool `finish` ngay lượt đầu.
1. Tiếng Việt có dấu đầy đủ, tự nhiên, sư phạm, không dịch từng chữ.
2. CẤM TUYỆT ĐỐI: em dash (— U+2014), en dash (– U+2013), emoji, ký hiệu từ điển thô ("CL:", "LT:", "dạng biến thể", "biến thể của", "tiền tố", "viết tắt của", "A|B"), thanh số trong Pinyin ("ma1"), mẫu sáo rỗng ("Nhóm âm X: ghép với bộ Y", "Tôi đang học từ X"), và nhãn `"human_reviewed"`. Đặt `verificationStatus: "automated_checked"`.
3. KHÔNG tự bịa từ nguyên lịch sử chữ Hán. Tách bạch:
   - Cấu tạo đã xác minh (`attestedAnalysis`)
   - Từ nguyên có nguồn (`etymologyNoteVi` hoặc null)
   - Mẹo liên tưởng sáng tạo (`pedagogicalMnemonic`)
   Không gọi mọi thành phần là bộ thủ.
4. Với từ vựng: đúng từ loại `pos` (đặc biệt cẩn thận từ đồng hình như 别, 会, 只, 本, 点, 喂, 两, 行, 还, 为, 着); 3 ví dụ ĐỘC LẬP (`simple`, `conversational`, `extended`) chứa đúng từ mục tiêu, KHÔNG nhân bản kiểu đổi ngôi Tôi/Bạn/Anh ấy.
5. Với bài học 10 phần: hội thoại tự nhiên (độ dài lượt khác nhau); Speaking 6-10 câu hỏi thực tế kèm câu mẫu & khung câu (không bịa thông tin cá nhân người học); Bài đọc PHẢI hoàn toàn tách biệt khỏi hội thoại, viết thành đoạn văn/câu chuyện/nhật ký/bài viết hoàn chỉnh lồng ghép tự nhiên nhiều từ mới trong bài; Listening ghi rõ `audioType: "tts"`; bài tập có đủ `answerPinyin`, `answerVi`, `promptPinyin` (nếu `promptZh` có chữ Hán), `optionsMeta` và `similarExample`.
6. Trong mọi trường `pinyin`, KHÔNG viết liền chữ cái + số kiểu `HSK1` (hãy viết `HSK 1`). Mọi chữ số trong câu tiếng Trung (ngày, giờ, số lượng) hãy viết bằng chữ Hán (ví dụ `二零二六`, `一米七八`), và viết Pinyin `ǹg/ńg` cho `嗯` (không viết `en`). Dùng dấu phẩy `,` hoặc dấu ngoặc đơn `()` thay vì gạch ngang dài."""


HANZI_ITEM_SCHEMA = {
    "type": "object",
    "required": [
        "char", "traditional", "recognitionLevel", "writingLevel", "pinyin",
        "viMeaning", "hanViet", "radical", "radicalMeaningVi", "strokeCount",
        "decomposition", "etymologyType", "semanticComponent", "phoneticComponent",
        "attestedAnalysis", "pedagogicalMnemonic", "vocabIds", "confusableChars",
        "structureType", "components", "etymologyNoteVi", "etymologyConfidence",
        "mnemonicKind", "modernSenseNoteVi", "confusableDetails", "provenance",
    ],
    "properties": {
        "char": {"type": "string"},
        "traditional": {"type": "string"},
        "recognitionLevel": {"type": "integer"},
        "writingLevel": {"type": ["integer", "null"]},
        "pinyin": {"type": "array", "items": {"type": "string"}},
        "viMeaning": {"type": "string"},
        "hanViet": {"type": ["string", "null"]},
        "radical": {"type": "string"},
        "radicalMeaningVi": {"type": "string"},
        "strokeCount": {"type": "integer"},
        "decomposition": {"type": "string"},
        "etymologyType": {"type": "string", "enum": ["pictographic", "ideographic", "pictophonetic", "unknown"]},
        "semanticComponent": {"type": ["string", "null"]},
        "phoneticComponent": {"type": ["string", "null"]},
        "attestedAnalysis": {"type": "string"},
        "pedagogicalMnemonic": {"type": "string"},
        "vocabIds": {"type": "array", "items": {"type": "string"}},
        "confusableChars": {"type": "array", "items": {"type": "string"}},
        "structureType": {
            "type": "string",
            "enum": [
                "left_right", "top_bottom", "left_mid_right", "top_mid_bottom",
                "full_enclosure", "top_left_enclosure", "bottom_left_enclosure",
                "top_enclosure", "bottom_enclosure", "left_enclosure", "overlay", "single",
            ],
        },
        "components": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["char", "role", "meaningVi"],
                "properties": {
                    "char": {"type": "string"},
                    "role": {"type": "string", "enum": ["radical", "semantic", "phonetic", "structural", "unknown"]},
                    "meaningVi": {"type": "string"},
                    "pinyin": {"type": "string"},
                    "noteVi": {"type": "string"},
                },
            },
        },
        "etymologyNoteVi": {"type": ["string", "null"]},
        "etymologyConfidence": {"type": "string", "enum": ["verified_source", "modern_structure_only", "uncertain"]},
        "mnemonicKind": {"type": "string", "enum": ["visual_story", "component_association", "phonetic_bridge", "none"]},
        "modernSenseNoteVi": {"type": "string"},
        "confusableDetails": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["char", "pinyin", "viMeaning", "diffVi"],
                "properties": {
                    "char": {"type": "string"},
                    "pinyin": {"type": "string"},
                    "viMeaning": {"type": "string"},
                    "diffVi": {"type": "string"},
                },
            },
        },
        "provenance": {
            "type": "object",
            "required": ["sourceId", "sourceVersion", "verificationStatus", "notes"],
            "properties": {
                "sourceId": {"type": "string"},
                "sourceVersion": {"type": "string"},
                "verificationStatus": {"type": "string", "enum": ["automated_checked", "source_verified"]},
                "notes": {"type": "string"},
            },
        },
    },
}

HANZI_ARRAY_SCHEMA = {"type": "array", "items": HANZI_ITEM_SCHEMA}

HANZI_REVIEW_PATCH_SCHEMA = {
    "type": "object",
    "required": ["approvedChars", "fixedEntries"],
    "properties": {
        "approvedChars": {"type": "array", "items": {"type": "string"}},
        "fixedEntries": HANZI_ARRAY_SCHEMA,
    },
}


ANNOTATED_SENTENCE_SCHEMA = {
    "type": "object",
    "required": ["zh", "pinyin", "vi"],
    "properties": {
        "zh": {"type": "string"},
        "pinyin": {"type": "string"},
        "vi": {"type": "string"},
    },
}

ANNOTATED_OPTION_SCHEMA = {
    "type": "object",
    "required": ["text", "pinyin", "vi", "whyWrongVi"],
    "properties": {
        "text": {"type": "string"},
        "pinyin": {"type": "string"},
        "vi": {"type": "string"},
        "whyWrongVi": {"type": "string"},
    },
}

VOCAB_EXAMPLE_SCHEMA = {
    "type": "object",
    "required": ["id", "zh", "pinyin", "vi", "level", "register", "kind"],
    "properties": {
        "id": {"type": "string"},
        "zh": {"type": "string"},
        "pinyin": {"type": "string"},
        "vi": {"type": "string"},
        "level": {"type": "integer"},
        "register": {"type": "string", "enum": ["spoken", "neutral", "written"]},
        "kind": {"type": "string", "enum": ["simple", "conversational", "extended"]},
        "isExtendedKnowledge": {"type": "boolean"},
        "vocabNotes": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["word", "pinyin", "vi"],
                "properties": {
                    "word": {"type": "string"},
                    "pinyin": {"type": "string"},
                    "vi": {"type": "string"},
                    "wordHskLevel": {"type": "integer"},
                },
            },
        },
    },
}

VOCAB_ITEM_SCHEMA = {
    "type": "object",
    "required": [
        "id", "hskLevel", "simplified", "traditional", "pinyinDisplay", "pos", "posVi",
        "viMeaning", "hanViet", "senses", "collocations", "collocationItems",
        "nearSynonyms", "antonyms", "commonMistake", "compoundAnalysis",
        "memoryTipVi", "usageDetails", "examples", "lessonId", "provenance",
    ],
    "properties": {
        "id": {"type": "string"},
        "hskLevel": {"type": "integer"},
        "simplified": {"type": "string"},
        "traditional": {"type": "string"},
        "pinyinDisplay": {"type": "string"},
        "pos": {"type": "string"},
        "posVi": {"type": "string"},
        "viMeaning": {"type": "string"},
        "hanViet": {"type": ["string", "null"]},
        "senses": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["senseId", "pos", "viMeaning", "usageContext", "register", "collocations", "commonPhrases", "examples"],
                "properties": {
                    "senseId": {"type": "string"},
                    "pos": {"type": "string"},
                    "viMeaning": {"type": "string"},
                    "usageContext": {"type": "string"},
                    "register": {"type": "string", "enum": ["spoken", "neutral", "written"]},
                    "collocations": {"type": "array", "items": {"type": "string"}},
                    "commonPhrases": {"type": "array", "items": {"type": "string"}},
                    "examples": {"type": "array", "items": VOCAB_EXAMPLE_SCHEMA},
                },
            },
        },
        "collocations": {"type": "array", "items": {"type": "string"}},
        "collocationItems": {"type": "array", "items": ANNOTATED_SENTENCE_SCHEMA},
        "nearSynonyms": {"type": "array", "items": {"type": "string"}},
        "antonyms": {"type": "array", "items": {"type": "string"}},
        "commonMistake": {"type": "string"},
        "compoundAnalysis": {
            "type": "object",
            "required": ["kind", "summaryVi", "parts"],
            "properties": {
                "kind": {"type": "string", "enum": ["compositional", "semi_compositional", "idiomatic", "loanword", "reduplication", "single_char"]},
                "summaryVi": {"type": "string"},
                "parts": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "required": ["segment", "pinyin", "meaningVi"],
                        "properties": {
                            "segment": {"type": "string"},
                            "pinyin": {"type": "string"},
                            "meaningVi": {"type": "string"},
                            "roleVi": {"type": "string"},
                        },
                    },
                },
            },
        },
        "memoryTipVi": {"type": "string"},
        "usageDetails": {
            "type": "object",
            "required": ["measureWords", "sentencePositionVi", "nuanceVi", "spokenVsWrittenVi"],
            "properties": {
                "measureWords": {"type": "array", "items": {"type": "string"}},
                "sentencePositionVi": {"type": "string"},
                "nuanceVi": {"type": "string"},
                "spokenVsWrittenVi": {"type": "string"},
            },
        },
        "examples": {"type": "array", "items": VOCAB_EXAMPLE_SCHEMA},
        "lessonId": {"type": "string"},
        "provenance": {
            "type": "object",
            "required": ["sourceId", "sourceVersion", "verificationStatus", "notes"],
            "properties": {
                "sourceId": {"type": "string"},
                "sourceVersion": {"type": "string"},
                "verificationStatus": {"type": "string", "enum": ["automated_checked", "source_verified"]},
                "notes": {"type": "string"},
            },
        },
    },
}

VOCAB_ARRAY_SCHEMA = {"type": "array", "items": VOCAB_ITEM_SCHEMA}

VOCAB_REVIEW_PATCH_SCHEMA = {
    "type": "object",
    "required": ["approvedIds", "fixedEntries"],
    "properties": {
        "approvedIds": {"type": "array", "items": {"type": "string"}},
        "fixedEntries": VOCAB_ARRAY_SCHEMA,
    },
}


DRILL_ITEM_SCHEMA = {
    "type": "object",
    "required": [
        "id", "type", "promptVi", "promptZh", "promptPinyin",
        "answer", "answerPinyin", "answerVi",
        "fullSentenceZh", "fullSentencePinyin", "fullSentenceVi",
        "explanationVi", "similarExample", "targetIds",
    ],
    "properties": {
        "id": {"type": "string"},
        "type": {
            "type": "string",
            "enum": ["multiple_choice", "fill_blank", "word_order", "translation_vi_zh", "error_correction", "matching", "short_answer"],
        },
        "promptVi": {"type": "string"},
        "promptZh": {"type": "string"},
        "promptPinyin": {"type": "string"},
        "promptZhVi": {"type": "string"},
        "options": {"type": "array", "items": {"type": "string"}},
        "optionsMeta": {"type": "array", "items": ANNOTATED_OPTION_SCHEMA},
        "answer": {"type": "string"},
        "answerPinyin": {"type": "string"},
        "answerVi": {"type": "string"},
        "fullSentenceZh": {"type": "string"},
        "fullSentencePinyin": {"type": "string"},
        "fullSentenceVi": {"type": "string"},
        "acceptedVariants": {"type": "array", "items": {"type": "string"}},
        "explanationVi": {"type": "string"},
        "evidenceQuote": {"type": "string"},
        "similarExample": ANNOTATED_SENTENCE_SCHEMA,
        "targetIds": {"type": "array", "items": {"type": "string"}},
    },
}

READING_GENRES = [
    "dialogue", "short_story", "chat_message", "letter", "notice", "email",
    "diary", "introduction", "manual", "news_article", "argumentative_essay",
    "popular_science", "culture", "multi_chapter_story",
]

READING_Q_TYPES = [
    "detail", "main_idea", "inference", "word_in_context", "fill_blank",
    "sentence_order", "choose_title", "author_stance", "summary",
]

LESSON_RICH_SCHEMA = {
    "type": "object",
    "required": [
        "id", "hskLevel", "order", "topicId", "unitKind", "titleZh", "titlePinyin",
        "titleVi", "topicLabelVi", "situationVi", "estimatedMinutes", "objectivesVi",
        "prerequisites", "newVocabIds", "newHanziChars", "newGrammarIds", "reviewVocabIds",
        "lectureSteps", "grammarNotes", "practicalPhrases", "dialogue", "dialogues",
        "listeningSection", "speakingSection", "readingSection", "writingSection",
        "guidedDrills", "independentDrills", "transferDrills", "provenance",
    ],
    "properties": {
        "id": {"type": "string"},
        "hskLevel": {"type": "integer"},
        "order": {"type": "integer"},
        "topicId": {"type": "string"},
        "unitKind": {"type": "string", "enum": ["core", "cumulative_review", "level_bridge"]},
        "titleZh": {"type": "string"},
        "titlePinyin": {"type": "string"},
        "titleVi": {"type": "string"},
        "topicLabelVi": {"type": "string"},
        "situationVi": {"type": "string"},
        "estimatedMinutes": {"type": "integer"},
        "objectivesVi": {"type": "array", "items": {"type": "string"}},
        "prerequisites": {"type": "array", "items": {"type": "string"}},
        "newVocabIds": {"type": "array", "items": {"type": "string"}},
        "newHanziChars": {"type": "array", "items": {"type": "string"}},
        "newGrammarIds": {"type": "array", "items": {"type": "string"}},
        "reviewVocabIds": {"type": "array", "items": {"type": "string"}},
        "lectureSteps": {
            "type": "object",
            "required": [
                "warmUpReviewVi", "coreExplanationVi", "simpleExamples",
                "componentBreakdownVi", "commonMistakesVi", "realWorldTaskVi",
            ],
            "properties": {
                "warmUpReviewVi": {"type": "string"},
                "coreExplanationVi": {"type": "string"},
                "simpleExamples": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "required": ["id", "zh", "pinyin", "vi", "level", "register"],
                        "properties": {
                            "id": {"type": "string"},
                            "zh": {"type": "string"},
                            "pinyin": {"type": "string"},
                            "vi": {"type": "string"},
                            "level": {"type": "integer"},
                            "register": {"type": "string", "enum": ["spoken", "neutral", "written"]},
                        },
                    },
                },
                "componentBreakdownVi": {"type": "string"},
                "commonMistakesVi": {"type": "array", "items": {"type": "string"}},
                "realWorldTaskVi": {"type": "string"},
            },
        },
        "grammarNotes": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["grammarId", "bridgeNoteVi", "lessonExample"],
                "properties": {
                    "grammarId": {"type": "string"},
                    "bridgeNoteVi": {"type": "string"},
                    "lessonExample": ANNOTATED_SENTENCE_SCHEMA,
                },
            },
        },
        "practicalPhrases": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["id", "zh", "pinyin", "vi", "situationVi"],
                "properties": {
                    "id": {"type": "string"},
                    "zh": {"type": "string"},
                    "pinyin": {"type": "string"},
                    "vi": {"type": "string"},
                    "situationVi": {"type": "string"},
                },
            },
        },
        "dialogue": {
            "type": "object",
            "required": ["titleVi", "contextVi", "lines"],
            "properties": {
                "titleVi": {"type": "string"},
                "contextVi": {"type": "string"},
                "lines": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "required": ["speaker", "zh", "pinyin", "vi"],
                        "properties": {
                            "speaker": {"type": "string"},
                            "zh": {"type": "string"},
                            "pinyin": {"type": "string"},
                            "vi": {"type": "string"},
                        },
                    },
                },
            },
        },
        "dialogues": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["id", "titleVi", "contextVi", "roles", "lines", "variationsVi"],
                "properties": {
                    "id": {"type": "string"},
                    "titleVi": {"type": "string"},
                    "contextVi": {"type": "string"},
                    "roles": {"type": "array", "items": {"type": "string"}},
                    "lines": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "required": ["speaker", "zh", "pinyin", "vi"],
                            "properties": {
                                "speaker": {"type": "string"},
                                "zh": {"type": "string"},
                                "pinyin": {"type": "string"},
                                "vi": {"type": "string"},
                            },
                        },
                    },
                    "variationsVi": {"type": "array", "items": {"type": "string"}},
                },
            },
        },
        "listeningSection": {
            "type": "object",
            "required": ["audioType", "items"],
            "properties": {
                "audioType": {"type": "string", "enum": ["tts"]},
                "items": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "required": [
                            "id", "kind", "promptVi", "audioTextZh", "audioPinyin",
                            "audioVi", "options", "optionsMeta", "correctIndex", "explanationVi",
                        ],
                        "properties": {
                            "id": {"type": "string"},
                            "kind": {"type": "string", "enum": ["word", "sentence", "dialogue_check", "picture_match"]},
                            "promptVi": {"type": "string"},
                            "audioTextZh": {"type": "string"},
                            "audioPinyin": {"type": "string"},
                            "audioVi": {"type": "string"},
                            "options": {"type": "array", "items": {"type": "string"}},
                            "optionsMeta": {"type": "array", "items": ANNOTATED_OPTION_SCHEMA},
                            "correctIndex": {"type": "integer"},
                            "explanationVi": {"type": "string"},
                            "toneSandhiNoteVi": {"type": "string"},
                        },
                    },
                },
            },
        },
        "speakingSection": {
            "type": "object",
            "required": ["prompts"],
            "properties": {
                "prompts": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "required": [
                            "id", "zh", "pinyin", "vi", "isAdvanced", "keywordHints",
                            "simpleModel", "sentenceFrameZh", "sentenceFramePinyin",
                            "sentenceFrameVi", "personalizeHintVi",
                        ],
                        "properties": {
                            "id": {"type": "string"},
                            "zh": {"type": "string"},
                            "pinyin": {"type": "string"},
                            "vi": {"type": "string"},
                            "isAdvanced": {"type": "boolean"},
                            "keywordHints": {
                                "type": "array",
                                "items": {
                                    "type": "object",
                                    "required": ["zh", "pinyin", "vi"],
                                    "properties": {
                                        "zh": {"type": "string"},
                                        "pinyin": {"type": "string"},
                                        "vi": {"type": "string"},
                                    },
                                },
                            },
                            "simpleModel": ANNOTATED_SENTENCE_SCHEMA,
                            "extendedModel": ANNOTATED_SENTENCE_SCHEMA,
                            "sentenceFrameZh": {"type": "string"},
                            "sentenceFramePinyin": {"type": "string"},
                            "sentenceFrameVi": {"type": "string"},
                            "personalizeHintVi": {"type": "string"},
                        },
                    },
                },
            },
        },
        "readingSection": {
            "type": "object",
            "required": [
                "id", "genre", "titleZh", "titlePinyin", "titleVi", "charCount",
                "sentences", "keyPhrases", "supplementVocabNotes", "grammarInContext",
                "questions", "retellPromptVi",
            ],
            "properties": {
                "id": {"type": "string"},
                "genre": {"type": "string", "enum": READING_GENRES},
                "titleZh": {"type": "string"},
                "titlePinyin": {"type": "string"},
                "titleVi": {"type": "string"},
                "charCount": {"type": "integer"},
                "sentences": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "required": ["index", "zh", "pinyin", "vi", "chunks", "simpleZhGloss"],
                        "properties": {
                            "index": {"type": "integer"},
                            "zh": {"type": "string"},
                            "pinyin": {"type": "string"},
                            "vi": {"type": "string"},
                            "chunks": {"type": "array", "items": {"type": "string"}},
                            "simpleZhGloss": {"type": "string"},
                        },
                    },
                },
                "keyPhrases": {"type": "array", "items": ANNOTATED_SENTENCE_SCHEMA},
                "supplementVocabNotes": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "required": ["word", "pinyin", "vi"],
                        "properties": {
                            "word": {"type": "string"},
                            "pinyin": {"type": "string"},
                            "vi": {"type": "string"},
                            "wordHskLevel": {"type": "integer"},
                        },
                    },
                },
                "grammarInContext": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "required": ["grammarId", "pattern", "sentenceIndex", "noteVi"],
                        "properties": {
                            "grammarId": {"type": "string"},
                            "pattern": {"type": "string"},
                            "sentenceIndex": {"type": "integer"},
                            "noteVi": {"type": "string"},
                        },
                    },
                },
                "questions": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "required": [
                            "id", "questionType", "promptVi", "options", "optionsMeta",
                            "correctIndex", "evidenceSentenceIndex", "evidenceQuoteZh",
                            "evidenceQuotePinyin", "evidenceQuoteVi", "explanationVi",
                        ],
                        "properties": {
                            "id": {"type": "string"},
                            "questionType": {"type": "string", "enum": READING_Q_TYPES},
                            "promptVi": {"type": "string"},
                            "promptZh": {"type": "string"},
                            "options": {"type": "array", "items": {"type": "string"}},
                            "optionsMeta": {"type": "array", "items": ANNOTATED_OPTION_SCHEMA},
                            "correctIndex": {"type": "integer"},
                            "evidenceSentenceIndex": {"type": "integer"},
                            "evidenceQuoteZh": {"type": "string"},
                            "evidenceQuotePinyin": {"type": "string"},
                            "evidenceQuoteVi": {"type": "string"},
                            "explanationVi": {"type": "string"},
                        },
                    },
                },
                "retellPromptVi": {"type": "string"},
            },
        },
        "writingSection": {
            "type": "object",
            "required": ["tasks"],
            "properties": {
                "tasks": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "required": [
                            "id", "kind", "promptVi", "targetWords", "targetGrammarIds",
                            "minChars", "maxChars", "sampleAnswers", "acceptedPatterns",
                            "rubricHintsVi", "geminiUltraPromptVi",
                        ],
                        "properties": {
                            "id": {"type": "string"},
                            "kind": {
                                "type": "string",
                                "enum": [
                                    "make_sentence", "contrast_usage", "short_paragraph",
                                    "experience", "opinion", "summary", "argument",
                                ],
                            },
                            "promptVi": {"type": "string"},
                            "targetWords": {"type": "array", "items": {"type": "string"}},
                            "targetGrammarIds": {"type": "array", "items": {"type": "string"}},
                            "minChars": {"type": "integer"},
                            "maxChars": {"type": "integer"},
                            "sampleAnswers": {"type": "array", "items": ANNOTATED_SENTENCE_SCHEMA},
                            "acceptedPatterns": {"type": "array", "items": {"type": "string"}},
                            "rubricHintsVi": {"type": "array", "items": {"type": "string"}},
                            "geminiUltraPromptVi": {"type": "string"},
                        },
                    },
                },
            },
        },
        "guidedDrills": {"type": "array", "items": DRILL_ITEM_SCHEMA},
        "independentDrills": {"type": "array", "items": DRILL_ITEM_SCHEMA},
        "transferDrills": {"type": "array", "items": DRILL_ITEM_SCHEMA},
        "provenance": {
            "type": "object",
            "required": ["sourceId", "sourceVersion", "verificationStatus", "notes"],
            "properties": {
                "sourceId": {"type": "string"},
                "sourceVersion": {"type": "string"},
                "verificationStatus": {"type": "string", "enum": ["automated_checked", "source_verified"]},
                "notes": {"type": "string"},
            },
        },
    },
}


LESSON_PART_A_SCHEMA = {
    "type": "object",
    "required": [
        "topicId", "objectivesVi", "lectureSteps", "grammarNotes",
        "practicalPhrases", "dialogues", "listeningSection", "speakingSection",
    ],
    "properties": {
        k: LESSON_RICH_SCHEMA["properties"][k]
        for k in (
            "topicId", "objectivesVi", "lectureSteps", "grammarNotes",
            "practicalPhrases", "dialogues", "listeningSection", "speakingSection",
        )
    },
}

LESSON_PART_B_SCHEMA = {
    "type": "object",
    "required": [
        "readingSection", "writingSection", "guidedDrills", "independentDrills", "transferDrills",
    ],
    "properties": {
        k: LESSON_RICH_SCHEMA["properties"][k]
        for k in (
            "readingSection", "writingSection", "guidedDrills", "independentDrills", "transferDrills",
        )
    },
}


def atomic_write(path: Path, data: Any, indent: int | None = 2) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    if indent is None:
        tmp.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    else:
        tmp.write_text(json.dumps(data, ensure_ascii=False, indent=indent), encoding="utf-8")
    tmp.replace(path)


def clean_text(s: Any) -> str:
    if s is None:
        return ""
    out = str(s)
    out = out.replace("\u2014", ", ").replace("\u2013", "-")
    out = re.sub(r"\s{2,}", " ", out)
    return out.strip()


def clean_pinyin_str(s: Any) -> str:
    out = clean_text(s)
    # Prevent validate_pedagogical_annotations false positives if HSK1..6 appears in a pinyin string
    out = re.sub(r"\bHSK([1-6])\b", r"HSK \1", out)
    return out


def fallback_pinyin_for_zh(zh: str) -> str:
    if not zh or pypinyin_fn is None:
        return ""
    parts = [p[0] for p in pypinyin_fn(zh, style=Style.TONE, heteronym=False)]
    return clean_pinyin_str(" ".join(parts))


def is_cjk(ch: str) -> bool:
    return 0x4E00 <= ord(ch) <= 0x9FFF


async def safe_agent(
    agent_fn: Any,
    prompt: str,
    schema: dict[str, Any],
    role: str,
    model: str = "flash",
    fallback_model: str = "flash",
    retries: int = 4,
    timeout_sec: int = 240,
    log_fn: Any = None,
) -> Any:
    """
    Resilient wrapper around run_workflow's `agent(...)` with hard per-call timeout,
    backoff retries, and automatic pro -> flash fallback on transient errors.
    """
    current_model = model
    last_err: Exception | None = None
    for attempt in range(1, retries + 1):
        try:
            return await asyncio.wait_for(
                agent_fn(prompt, schema=schema, role=role, model=current_model),
                timeout=timeout_sec,
            )
        except Exception as err:
            last_err = err
            err_s = f"{type(err).__name__}: {err}".lower()
            is_transient = isinstance(err, asyncio.TimeoutError) or any(
                k in err_s
                for k in ("503", "unavailable", "capacity", "resource_exhausted", "429", "timeout", "deadline", "overloaded", "malformed", "discarded")
            )
            if current_model != fallback_model:
                if log_fn:
                    log_fn(f"[safe_agent] {role}: {current_model} failed ({str(err)[:120]}), switching -> {fallback_model}")
                current_model = fallback_model
            elif not is_transient and attempt >= 2:
                break
            await asyncio.sleep(min(12, 2 * attempt))
    raise RuntimeError(f"safe_agent exhausted retries for {role}: {last_err}")


def normalize_hanzi(item: dict[str, Any], seed: dict[str, Any]) -> dict[str, Any]:
    out = dict(item)
    ch = seed["char"]
    out["char"] = ch
    out["traditional"] = clean_text(seed.get("traditional")) or ch
    out["recognitionLevel"] = seed["recognitionLevel"]
    out["writingLevel"] = seed["writingLevel"]
    out["strokeCount"] = seed["strokeCount"]
    out["radical"] = seed["radical"]
    out["radicalMeaningVi"] = clean_text(seed.get("radicalMeaningVi"))
    out["vocabIds"] = list(seed.get("vocabIds", []))
    out["decomposition"] = clean_text(seed.get("decomposition") or out.get("decomposition") or ch)
    out["structureType"] = out.get("structureType") or seed.get("structureType") or "single"
    out["pinyin"] = [clean_pinyin_str(p) for p in (out.get("pinyin") or seed.get("pinyin") or []) if clean_pinyin_str(p)] or [fallback_pinyin_for_zh(ch)]
    out["viMeaning"] = clean_text(out.get("viMeaning")) or clean_text(seed.get("viMeaning")) or ch
    out["hanViet"] = out.get("hanViet") if out.get("hanViet") is not None else seed.get("hanViet")
    out["attestedAnalysis"] = clean_text(out.get("attestedAnalysis"))
    out["pedagogicalMnemonic"] = clean_text(out.get("pedagogicalMnemonic"))
    if out.get("mnemonicKind") not in ("visual_story", "component_association", "phonetic_bridge", "none"):
        out["mnemonicKind"] = "component_association" if out["pedagogicalMnemonic"] else "none"
    if out["mnemonicKind"] != "none" and not out["pedagogicalMnemonic"]:
        out["mnemonicKind"] = "none"
    if out.get("etymologyConfidence") not in ("verified_source", "modern_structure_only", "uncertain"):
        out["etymologyConfidence"] = "modern_structure_only"
    if out.get("etymologyNoteVi") is not None:
        cleaned_etym = clean_text(out["etymologyNoteVi"])
        out["etymologyNoteVi"] = cleaned_etym or None
    out["modernSenseNoteVi"] = clean_text(out.get("modernSenseNoteVi"))

    raw_comps = out.get("components") or []
    clean_comps = []
    for c in raw_comps:
        if isinstance(c, dict) and clean_text(c.get("char")):
            clean_comps.append({
                "char": clean_text(c["char"]),
                "role": c.get("role") if c.get("role") in ("radical", "semantic", "phonetic", "structural", "unknown") else "structural",
                "meaningVi": clean_text(c.get("meaningVi")) or clean_text(c["char"]),
                **({"pinyin": clean_pinyin_str(c["pinyin"])} if clean_pinyin_str(c.get("pinyin")) else {}),
                **({"noteVi": clean_text(c["noteVi"])} if clean_text(c.get("noteVi")) else {}),
            })
    if not clean_comps:
        clean_comps = [{"char": out["radical"], "role": "radical", "meaningVi": out["radicalMeaningVi"] or out["viMeaning"]}]
    out["components"] = clean_comps

    raw_conf = out.get("confusableDetails") or []
    clean_conf = []
    for cd in raw_conf:
        if isinstance(cd, dict):
            c_ch = clean_text(cd.get("char"))
            c_py = clean_pinyin_str(cd.get("pinyin"))
            c_vi = clean_text(cd.get("viMeaning"))
            c_diff = clean_text(cd.get("diffVi"))
            if len(c_ch) == 1 and c_ch != ch and c_py and c_vi and c_diff:
                clean_conf.append({"char": c_ch, "pinyin": c_py, "viMeaning": c_vi, "diffVi": c_diff})
    out["confusableDetails"] = clean_conf[:3]
    out["confusableChars"] = [cd["char"] for cd in out["confusableDetails"]]

    if seed.get("illustrationPath"):
        out["illustrationPath"] = seed["illustrationPath"]
        out["illustrationKind"] = seed.get("illustrationKind", "svg")
    out["provenance"] = {
        "sourceId": "hanpath-hanzi-curated",
        "sourceVersion": "2026-12",
        "verificationStatus": "automated_checked",
        "notes": "Phân tích cấu tạo đối chiếu IDS/Unihan/Makemeahanzi và mẹo liên tưởng sư phạm; kiểm định tự động.",
    }
    return out


def normalize_vocab(item: dict[str, Any], meta: dict[str, Any]) -> dict[str, Any]:
    out = dict(item)
    vid = meta["id"] if "id" in meta else out["id"]
    out["id"] = vid
    out["hskLevel"] = meta["hskLevel"]
    out["simplified"] = meta["simplified"]
    out["traditional"] = meta.get("traditional") or meta["simplified"]
    out["pinyinDisplay"] = clean_pinyin_str(meta.get("pinyinDisplay") or out.get("pinyinDisplay") or "")
    out["pos"] = meta.get("pos") if meta.get("pos") is not None else out.get("pos", "")
    out["posVi"] = meta.get("posVi") or out.get("posVi") or "Từ ngữ"
    if "hanViet" in meta and out.get("hanViet") is None:
        out["hanViet"] = meta["hanViet"]
    for mf in ("syllabusNumber", "legacyHsk2Level", "homographIndex", "levelLabel",
               "pinyinNumbered", "pinyinPlain", "componentChars", "audioType",
               "assetId", "assetPath", "visualCategory", "hanVietWarning"):
        if mf in meta:
            out[mf] = meta[mf]
    out["curriculumSource"] = "hsk_core"
    out["viMeaning"] = clean_text(out.get("viMeaning"))
    out["commonMistake"] = clean_text(out.get("commonMistake"))
    out["memoryTipVi"] = clean_text(out.get("memoryTipVi"))
    out["nearSynonyms"] = [clean_text(x) for x in out.get("nearSynonyms", []) if clean_text(x)]
    out["antonyms"] = [clean_text(x) for x in out.get("antonyms", []) if clean_text(x)]
    out["commonPhrases"] = [clean_text(x) for x in (out.get("commonPhrases") or meta.get("commonPhrases") or []) if clean_text(x)]

    cols = [clean_text(c) for c in out.get("collocations", []) if clean_text(c)]
    citems = []
    for ci in out.get("collocationItems", []):
        if isinstance(ci, dict) and clean_text(ci.get("zh")) and clean_text(ci.get("vi")):
            py = clean_pinyin_str(ci.get("pinyin")) or fallback_pinyin_for_zh(clean_text(ci["zh"]))
            citems.append({"zh": clean_text(ci["zh"]), "pinyin": py, "vi": clean_text(ci["vi"])})
    if not cols and citems:
        cols = [ci["zh"] for ci in citems]
    out["collocations"] = cols
    out["collocationItems"] = citems

    ca = out.get("compoundAnalysis") or {}
    if isinstance(ca, dict):
        kind = ca.get("kind")
        if kind not in ("compositional", "semi_compositional", "idiomatic", "loanword", "reduplication", "single_char"):
            kind = "single_char" if len(out["simplified"]) == 1 else "compositional"
        parts = []
        for p in ca.get("parts", []):
            if isinstance(p, dict) and clean_text(p.get("segment")):
                parts.append({
                    "segment": clean_text(p["segment"]),
                    "pinyin": clean_pinyin_str(p.get("pinyin")) or fallback_pinyin_for_zh(clean_text(p["segment"])),
                    "meaningVi": clean_text(p.get("meaningVi")) or clean_text(p["segment"]),
                    **({"roleVi": clean_text(p["roleVi"])} if clean_text(p.get("roleVi")) else {}),
                })
        out["compoundAnalysis"] = {
            "kind": kind,
            "summaryVi": clean_text(ca.get("summaryVi")) or out["viMeaning"],
            "parts": parts,
        }

    ud = out.get("usageDetails") or {}
    out["usageDetails"] = {
        "measureWords": [clean_text(m) for m in ud.get("measureWords", []) if clean_text(m)],
        "sentencePositionVi": clean_text(ud.get("sentencePositionVi")),
        "nuanceVi": clean_text(ud.get("nuanceVi")),
        "spokenVsWrittenVi": clean_text(ud.get("spokenVsWrittenVi")),
    }

    clean_exs = []
    for idx, ex in enumerate(out.get("examples", [])):
        if not isinstance(ex, dict) or not clean_text(ex.get("zh")):
            continue
        ez = clean_text(ex["zh"])
        ep = clean_pinyin_str(ex.get("pinyin")) or fallback_pinyin_for_zh(ez)
        ev = clean_text(ex.get("vi"))
        reg = ex.get("register") if ex.get("register") in ("spoken", "neutral", "written") else "neutral"
        kd = ex.get("kind") if ex.get("kind") in ("simple", "conversational", "extended") else ("simple" if idx == 0 else ("conversational" if idx == 1 else "extended"))
        item_ex: dict[str, Any] = {
            "id": ex.get("id") or f"{vid}-ex{idx + 1}",
            "zh": ez,
            "pinyin": ep,
            "vi": ev,
            "level": int(ex.get("level") or meta["hskLevel"]),
            "register": reg,
            "kind": kd,
        }
        if ex.get("isExtendedKnowledge") is True:
            item_ex["isExtendedKnowledge"] = True
        vnotes = []
        for vn in ex.get("vocabNotes", []):
            if isinstance(vn, dict) and clean_text(vn.get("word")) and clean_text(vn.get("vi")):
                note_obj: dict[str, Any] = {
                    "word": clean_text(vn["word"]),
                    "pinyin": clean_pinyin_str(vn.get("pinyin")) or fallback_pinyin_for_zh(clean_text(vn["word"])),
                    "vi": clean_text(vn["vi"]),
                }
                if isinstance(vn.get("wordHskLevel"), int) and 1 <= vn["wordHskLevel"] <= 6:
                    note_obj["wordHskLevel"] = vn["wordHskLevel"]
                vnotes.append(note_obj)
        if vnotes:
            item_ex["vocabNotes"] = vnotes
        clean_exs.append(item_ex)

    out["examples"] = clean_exs
    if clean_exs:
        base_ex0 = {k: clean_exs[0][k] for k in ("id", "zh", "pinyin", "vi", "level", "register")}
        base_ex_last = {k: clean_exs[-1][k] for k in ("id", "zh", "pinyin", "vi", "level", "register")}
        out["basicExample"] = base_ex0
        out["advancedExample"] = base_ex_last

    senses = out.get("senses") or []
    clean_senses = []
    for si, s in enumerate(senses):
        if not isinstance(s, dict) or not clean_text(s.get("viMeaning")):
            continue
        cs_ex = clean_exs if si == 0 else []
        for sx in (s.get("examples") or []) if si > 0 else []:
            if isinstance(sx, dict) and clean_text(sx.get("zh")):
                cs_ex.append({
                    "id": sx.get("id") or f"{vid}-s{si+1}-ex",
                    "zh": clean_text(sx["zh"]),
                    "pinyin": clean_pinyin_str(sx.get("pinyin")) or fallback_pinyin_for_zh(clean_text(sx["zh"])),
                    "vi": clean_text(sx.get("vi")),
                    "level": meta["hskLevel"],
                    "register": sx.get("register") if sx.get("register") in ("spoken", "neutral", "written") else "neutral",
                })
        clean_senses.append({
            "senseId": s.get("senseId") or f"{vid}-s{si+1}",
            "pos": clean_text(s.get("pos")) or out["pos"] or "通用",
            "viMeaning": clean_text(s["viMeaning"]),
            "usageContext": clean_text(s.get("usageContext")) or f"HSK {meta['hskLevel']}",
            "register": s.get("register") if s.get("register") in ("spoken", "neutral", "written") else "neutral",
            "collocations": [clean_text(c) for c in (s.get("collocations") or cols) if clean_text(c)],
            "commonPhrases": [clean_text(c) for c in (s.get("commonPhrases") or []) if clean_text(c)],
            "examples": cs_ex,
        })
    if not clean_senses:
        clean_senses = [{
            "senseId": f"{vid}-s1",
            "pos": out["pos"] or "通用",
            "viMeaning": out["viMeaning"],
            "usageContext": f"HSK {meta['hskLevel']}",
            "register": "neutral",
            "collocations": cols,
            "commonPhrases": [],
            "examples": clean_exs,
        }]
    out["senses"] = clean_senses
    out["provenance"] = {
        "sourceId": "cti-hsk-3.0-2025-11",
        "sourceVersion": "2026-12",
        "verificationStatus": "automated_checked",
        "notes": "Nghĩa theo đúng từ loại HSK 3.0 (CTI 11/2025), phân tích ghép chữ và 3 ví dụ độc lập; kiểm định tự động.",
    }
    return out


def _normalize_drill_list(raw_drills: list[Any], lid: str, prefix: str) -> list[dict[str, Any]]:
    valid_types = ("multiple_choice", "fill_blank", "word_order", "translation_vi_zh", "error_correction", "matching", "short_answer")
    out = []
    for idx, d in enumerate(raw_drills or [], 1):
        if not isinstance(d, dict):
            continue
        dt = d.get("type") if d.get("type") in valid_types else "multiple_choice"
        ans = d.get("answer")
        ans_str = clean_text(ans[0] if isinstance(ans, list) and ans else ans)
        p_zh = clean_text(d.get("promptZh"))
        p_py = clean_pinyin_str(d.get("promptPinyin"))
        if p_zh and any(is_cjk(c) for c in p_zh) and not p_py:
            p_py = fallback_pinyin_for_zh(p_zh)
        a_py = clean_pinyin_str(d.get("answerPinyin")) or (fallback_pinyin_for_zh(ans_str) if any(is_cjk(c) for c in ans_str) else clean_text(d.get("answerVi") or ans_str))
        a_vi = clean_text(d.get("answerVi")) or clean_text(d.get("explanationVi")) or ans_str
        f_zh = clean_text(d.get("fullSentenceZh")) or p_zh or ans_str
        f_py = clean_pinyin_str(d.get("fullSentencePinyin")) or (fallback_pinyin_for_zh(f_zh) if any(is_cjk(c) for c in f_zh) else a_py)
        f_vi = clean_text(d.get("fullSentenceVi")) or a_vi
        sim = d.get("similarExample") if isinstance(d.get("similarExample"), dict) else {}
        s_zh = clean_text(sim.get("zh")) or f_zh
        s_py = clean_pinyin_str(sim.get("pinyin")) or (fallback_pinyin_for_zh(s_zh) if any(is_cjk(c) for c in s_zh) else f_py)
        s_vi = clean_text(sim.get("vi")) or f_vi

        opts = [clean_text(o) for o in (d.get("options") or []) if clean_text(o)]
        ometa = []
        for om in d.get("optionsMeta", []):
            if isinstance(om, dict) and clean_text(om.get("text")):
                ometa.append({
                    "text": clean_text(om["text"]),
                    "pinyin": clean_pinyin_str(om.get("pinyin")),
                    "vi": clean_text(om.get("vi")),
                    "whyWrongVi": clean_text(om.get("whyWrongVi")),
                })
        item: dict[str, Any] = {
            "id": d.get("id") or f"{lid}-{prefix}{idx}",
            "type": dt,
            "promptVi": clean_text(d.get("promptVi")),
            "answer": d.get("answer") if isinstance(d.get("answer"), list) else ans_str,
            "answerPinyin": a_py,
            "answerVi": a_vi,
            "fullSentenceZh": f_zh,
            "fullSentencePinyin": f_py,
            "fullSentenceVi": f_vi,
            "acceptedVariants": [clean_text(x) for x in d.get("acceptedVariants", []) if clean_text(x)],
            "explanationVi": clean_text(d.get("explanationVi")),
            "similarExample": {"zh": s_zh, "pinyin": s_py, "vi": s_vi},
            "targetIds": [clean_text(t) for t in d.get("targetIds", []) if clean_text(t)],
        }
        if p_zh:
            item["promptZh"] = p_zh
        if p_py:
            item["promptPinyin"] = p_py
        if clean_text(d.get("promptZhVi")):
            item["promptZhVi"] = clean_text(d["promptZhVi"])
        if opts:
            item["options"] = opts
        if ometa:
            item["optionsMeta"] = ometa
        if clean_text(d.get("evidenceQuote")):
            item["evidenceQuote"] = clean_text(d["evidenceQuote"])
        out.append(item)
    return out


def normalize_lesson(item: dict[str, Any], bp_unit: dict[str, Any]) -> dict[str, Any]:
    out = dict(item)
    lid = bp_unit["id"]
    out["id"] = lid
    out["hskLevel"] = bp_unit["hskLevel"]
    out["order"] = bp_unit["order"]
    out["unitKind"] = bp_unit["unitKind"]
    out["topicId"] = clean_text(out.get("topicId")) or bp_unit.get("topicDomain") or f"topic-hsk-{bp_unit['hskLevel']}"
    out["titleZh"] = clean_text(bp_unit.get("titleZh") or out.get("titleZh"))
    out["titlePinyin"] = clean_pinyin_str(bp_unit.get("titlePinyin") or out.get("titlePinyin"))
    out["titleVi"] = clean_text(bp_unit.get("titleVi") or out.get("titleVi"))
    out["topicLabelVi"] = clean_text(bp_unit.get("topicLabelVi") or out.get("topicLabelVi"))
    out["situationVi"] = clean_text(bp_unit.get("situationVi") or out.get("situationVi"))
    out["estimatedMinutes"] = int(bp_unit.get("estimatedMinutes") or out.get("estimatedMinutes") or 20)
    out["objectivesVi"] = [clean_text(x) for x in (out.get("objectivesVi") or bp_unit.get("objectivesVi") or []) if clean_text(x)] or ["Vận dụng kiến thức trọng tâm trong giao tiếp thực tế."]
    out["prerequisites"] = list(bp_unit.get("prerequisites", []))
    out["newVocabIds"] = list(bp_unit.get("newVocabIds", []))
    out["newHanziChars"] = list(bp_unit.get("newHanziChars", []))
    out["newGrammarIds"] = list(bp_unit.get("newGrammarIds", []))
    out["reviewVocabIds"] = list(bp_unit.get("reviewVocabIds", []))
    if bp_unit.get("coveredLessonIds"):
        out["coveredLessonIds"] = list(bp_unit["coveredLessonIds"])

    # Clean lectureSteps
    ls = dict(out.get("lectureSteps") or {})
    ls["warmUpReviewVi"] = clean_text(ls.get("warmUpReviewVi"))
    ls["coreExplanationVi"] = clean_text(ls.get("coreExplanationVi"))
    ls["componentBreakdownVi"] = clean_text(ls.get("componentBreakdownVi"))
    ls["realWorldTaskVi"] = clean_text(ls.get("realWorldTaskVi"))
    ls["commonMistakesVi"] = [clean_text(x) for x in ls.get("commonMistakesVi", []) if clean_text(x)]
    clean_simple_ex = []
    for ei, ex in enumerate(ls.get("simpleExamples", []), 1):
        if isinstance(ex, dict) and clean_text(ex.get("zh")):
            ez = clean_text(ex["zh"])
            clean_simple_ex.append({
                "id": ex.get("id") or f"{lid}-lex{ei}",
                "zh": ez,
                "pinyin": clean_pinyin_str(ex.get("pinyin")) or fallback_pinyin_for_zh(ez),
                "vi": clean_text(ex.get("vi")),
                "level": bp_unit["hskLevel"],
                "register": ex.get("register") if ex.get("register") in ("spoken", "neutral", "written") else "neutral",
            })
    ls["simpleExamples"] = clean_simple_ex
    out["lectureSteps"] = ls

    # Dialogues -> also mirror exact legacy `dialogue` object
    dlgs = []
    for di, d in enumerate(out.get("dialogues", []), 1):
        if not isinstance(d, dict):
            continue
        lines = []
        speakers = []
        for ln in d.get("lines", []):
            if isinstance(ln, dict) and clean_text(ln.get("zh")):
                spk = clean_text(ln.get("speaker")) or "Người A"
                if spk not in speakers:
                    speakers.append(spk)
                ez = clean_text(ln["zh"])
                lines.append({
                    "speaker": spk,
                    "zh": ez,
                    "pinyin": clean_pinyin_str(ln.get("pinyin")) or fallback_pinyin_for_zh(ez),
                    "vi": clean_text(ln.get("vi")),
                })
        roles = [clean_text(r) for r in (d.get("roles") or speakers) if clean_text(r)]
        if len(roles) < 2:
            roles = [roles[0] if roles else "Người A", "Người B"]
        dlgs.append({
            "id": d.get("id") or f"{lid}-dlg{di}",
            "titleVi": clean_text(d.get("titleVi")) or out["titleVi"],
            "contextVi": clean_text(d.get("contextVi")) or out["situationVi"],
            "roles": roles,
            "lines": lines,
            "variationsVi": [clean_text(v) for v in d.get("variationsVi", []) if clean_text(v)],
        })
    out["dialogues"] = dlgs
    if dlgs:
        out["dialogue"] = {
            "titleVi": dlgs[0]["titleVi"],
            "contextVi": dlgs[0]["contextVi"],
            "lines": dlgs[0]["lines"],
        }

    # Listening section
    lst = dict(out.get("listeningSection") or {})
    lst["audioType"] = "tts"
    clean_lst_items = []
    for li, it in enumerate(lst.get("items", []), 1):
        if not isinstance(it, dict) or not clean_text(it.get("audioTextZh")):
            continue
        az = clean_text(it["audioTextZh"])
        ap = clean_pinyin_str(it.get("audioPinyin")) or fallback_pinyin_for_zh(az)
        opts = [clean_text(o) for o in it.get("options", []) if clean_text(o)]
        cidx = int(it.get("correctIndex") or 0)
        if opts and not (0 <= cidx < len(opts)):
            cidx = 0
        it_obj: dict[str, Any] = {
            "id": it.get("id") or f"{lid}-lst{li}",
            "kind": it.get("kind") if it.get("kind") in ("word", "sentence", "dialogue_check", "picture_match") else "sentence",
            "promptVi": clean_text(it.get("promptVi")),
            "audioTextZh": az,
            "audioPinyin": ap,
            "audioVi": clean_text(it.get("audioVi")),
            "options": opts,
            "optionsMeta": [
                {
                    "text": clean_text(om.get("text")),
                    "pinyin": clean_pinyin_str(om.get("pinyin")),
                    "vi": clean_text(om.get("vi")),
                    "whyWrongVi": clean_text(om.get("whyWrongVi")),
                }
                for om in it.get("optionsMeta", []) if isinstance(om, dict) and clean_text(om.get("text"))
            ],
            "correctIndex": cidx,
            "explanationVi": clean_text(it.get("explanationVi")),
        }
        if clean_text(it.get("toneSandhiNoteVi")):
            it_obj["toneSandhiNoteVi"] = clean_text(it["toneSandhiNoteVi"])
        clean_lst_items.append(it_obj)
    lst["items"] = clean_lst_items
    out["listeningSection"] = lst

    # Speaking section
    spk = dict(out.get("speakingSection") or {})
    clean_spk = []
    for si, sp in enumerate(spk.get("prompts", []), 1):
        if not isinstance(sp, dict) or not clean_text(sp.get("zh")):
            continue
        sz = clean_text(sp["zh"])
        sm = sp.get("simpleModel") or {}
        sm_z = clean_text(sm.get("zh"))
        item_sp: dict[str, Any] = {
            "id": sp.get("id") or f"{lid}-spk{si}",
            "zh": sz,
            "pinyin": clean_pinyin_str(sp.get("pinyin")) or fallback_pinyin_for_zh(sz),
            "vi": clean_text(sp.get("vi")),
            "isAdvanced": bool(sp.get("isAdvanced", False)),
            "keywordHints": [
                {
                    "zh": clean_text(k.get("zh")),
                    "pinyin": clean_pinyin_str(k.get("pinyin")) or fallback_pinyin_for_zh(clean_text(k.get("zh"))),
                    "vi": clean_text(k.get("vi")),
                }
                for k in sp.get("keywordHints", []) if isinstance(k, dict) and clean_text(k.get("zh"))
            ],
            "simpleModel": {
                "zh": sm_z,
                "pinyin": clean_pinyin_str(sm.get("pinyin")) or fallback_pinyin_for_zh(sm_z),
                "vi": clean_text(sm.get("vi")),
            },
            "sentenceFrameZh": clean_text(sp.get("sentenceFrameZh")) or sm_z,
            "sentenceFramePinyin": clean_pinyin_str(sp.get("sentenceFramePinyin")) or clean_pinyin_str(sm.get("pinyin")),
            "sentenceFrameVi": clean_text(sp.get("sentenceFrameVi")) or clean_text(sm.get("vi")),
            "personalizeHintVi": clean_text(sp.get("personalizeHintVi")),
        }
        em = sp.get("extendedModel")
        if isinstance(em, dict) and clean_text(em.get("zh")):
            em_z = clean_text(em["zh"])
            item_sp["extendedModel"] = {
                "zh": em_z,
                "pinyin": clean_pinyin_str(em.get("pinyin")) or fallback_pinyin_for_zh(em_z),
                "vi": clean_text(em.get("vi")),
            }
        clean_spk.append(item_sp)
    out["speakingSection"] = {"prompts": clean_spk}

    # Reading section -> exact charCount
    rd = dict(out.get("readingSection") or {})
    rd["id"] = rd.get("id") or f"{lid}-read"
    rd["genre"] = rd.get("genre") if rd.get("genre") in READING_GENRES else "short_story"
    rd["titleZh"] = clean_text(rd.get("titleZh")) or out["titleZh"]
    rd["titlePinyin"] = clean_pinyin_str(rd.get("titlePinyin")) or fallback_pinyin_for_zh(rd["titleZh"])
    rd["titleVi"] = clean_text(rd.get("titleVi")) or out["titleVi"]
    clean_sents = []
    full_rd_zh = ""
    for si, s in enumerate(rd.get("sentences", [])):
        if not isinstance(s, dict) or not clean_text(s.get("zh")):
            continue
        rz = clean_text(s["zh"])
        full_rd_zh += rz
        chunks = [clean_text(c) for c in (s.get("chunks") or [rz]) if clean_text(c)]
        s_obj: dict[str, Any] = {
            "index": si,
            "zh": rz,
            "pinyin": clean_pinyin_str(s.get("pinyin")) or fallback_pinyin_for_zh(rz),
            "vi": clean_text(s.get("vi")),
            "chunks": chunks,
        }
        if clean_text(s.get("simpleZhGloss")):
            s_obj["simpleZhGloss"] = clean_text(s["simpleZhGloss"])
        clean_sents.append(s_obj)
    rd["sentences"] = clean_sents
    rd["charCount"] = max(1, sum(1 for c in full_rd_zh if is_cjk(c)))
    rd["keyPhrases"] = [
        {
            "zh": clean_text(kp.get("zh")),
            "pinyin": clean_pinyin_str(kp.get("pinyin")) or fallback_pinyin_for_zh(clean_text(kp.get("zh"))),
            "vi": clean_text(kp.get("vi")),
        }
        for kp in rd.get("keyPhrases", []) if isinstance(kp, dict) and clean_text(kp.get("zh"))
    ]
    clean_sup = []
    for sn in rd.get("supplementVocabNotes", []):
        if isinstance(sn, dict) and clean_text(sn.get("word")) and clean_text(sn.get("vi")):
            sn_obj: dict[str, Any] = {
                "word": clean_text(sn["word"]),
                "pinyin": clean_pinyin_str(sn.get("pinyin")) or fallback_pinyin_for_zh(clean_text(sn["word"])),
                "vi": clean_text(sn["vi"]),
            }
            if isinstance(sn.get("wordHskLevel"), int) and 1 <= sn["wordHskLevel"] <= 6:
                sn_obj["wordHskLevel"] = sn["wordHskLevel"]
            clean_sup.append(sn_obj)
    rd["supplementVocabNotes"] = clean_sup
    rd["grammarInContext"] = [
        {
            "grammarId": clean_text(gc.get("grammarId")) or (out["newGrammarIds"][0] if out["newGrammarIds"] else "gram-1-word-order"),
            "pattern": clean_text(gc.get("pattern")),
            "sentenceIndex": max(0, min(len(clean_sents) - 1, int(gc.get("sentenceIndex") or 0))) if clean_sents else 0,
            "noteVi": clean_text(gc.get("noteVi")),
        }
        for gc in rd.get("grammarInContext", []) if isinstance(gc, dict) and clean_text(gc.get("pattern"))
    ]
    clean_rqs = []
    for qi, q in enumerate(rd.get("questions", []), 1):
        if not isinstance(q, dict):
            continue
        opts = [clean_text(o) for o in q.get("options", []) if clean_text(o)]
        cidx = int(q.get("correctIndex") or 0)
        if opts and not (0 <= cidx < len(opts)):
            cidx = 0
        eidx = max(0, min(len(clean_sents) - 1, int(q.get("evidenceSentenceIndex") or 0))) if clean_sents else 0
        eq_zh = clean_text(q.get("evidenceQuoteZh")) or (clean_sents[eidx]["zh"] if clean_sents else rd["titleZh"])
        rq_obj: dict[str, Any] = {
            "id": q.get("id") or f"{lid}-rq{qi}",
            "questionType": q.get("questionType") if q.get("questionType") in READING_Q_TYPES else "detail",
            "promptVi": clean_text(q.get("promptVi")),
            "options": opts,
            "optionsMeta": [
                {
                    "text": clean_text(om.get("text")),
                    "pinyin": clean_pinyin_str(om.get("pinyin")),
                    "vi": clean_text(om.get("vi")),
                    "whyWrongVi": clean_text(om.get("whyWrongVi")),
                }
                for om in q.get("optionsMeta", []) if isinstance(om, dict) and clean_text(om.get("text"))
            ],
            "correctIndex": cidx,
            "evidenceSentenceIndex": eidx,
            "evidenceQuoteZh": eq_zh,
            "evidenceQuotePinyin": clean_pinyin_str(q.get("evidenceQuotePinyin")) or fallback_pinyin_for_zh(eq_zh),
            "evidenceQuoteVi": clean_text(q.get("evidenceQuoteVi")) or (clean_sents[eidx]["vi"] if clean_sents else rd["titleVi"]),
            "explanationVi": clean_text(q.get("explanationVi")),
        }
        if clean_text(q.get("promptZh")):
            rq_obj["promptZh"] = clean_text(q["promptZh"])
        clean_rqs.append(rq_obj)
    rd["questions"] = clean_rqs
    rd["retellPromptVi"] = clean_text(rd.get("retellPromptVi")) or "Tóm tắt nội dung chính bài đọc bằng 2-3 câu."
    out["readingSection"] = rd

    # Writing section
    wr = dict(out.get("writingSection") or {})
    clean_tasks = []
    valid_wkinds = ("make_sentence", "contrast_usage", "short_paragraph", "experience", "opinion", "summary", "argument")
    for ti, tk in enumerate(wr.get("tasks", []), 1):
        if not isinstance(tk, dict):
            continue
        sas = []
        for sa in tk.get("sampleAnswers", []):
            if isinstance(sa, dict) and clean_text(sa.get("zh")):
                saz = clean_text(sa["zh"])
                sas.append({
                    "zh": saz,
                    "pinyin": clean_pinyin_str(sa.get("pinyin")) or fallback_pinyin_for_zh(saz),
                    "vi": clean_text(sa.get("vi")),
                })
        clean_tasks.append({
            "id": tk.get("id") or f"{lid}-wr{ti}",
            "kind": tk.get("kind") if tk.get("kind") in valid_wkinds else "make_sentence",
            "promptVi": clean_text(tk.get("promptVi")),
            "targetWords": [clean_text(w) for w in tk.get("targetWords", []) if clean_text(w)],
            "targetGrammarIds": [clean_text(g) for g in tk.get("targetGrammarIds", []) if clean_text(g)],
            "minChars": max(3, int(tk.get("minChars") or 6)),
            "maxChars": max(20, int(tk.get("maxChars") or 180)),
            "sampleAnswers": sas,
            "acceptedPatterns": [clean_text(p) for p in tk.get("acceptedPatterns", []) if clean_text(p)],
            "rubricHintsVi": [clean_text(h) for h in tk.get("rubricHintsVi", []) if clean_text(h)],
            "geminiUltraPromptVi": clean_text(tk.get("geminiUltraPromptVi")),
        })
    out["writingSection"] = {"tasks": clean_tasks}

    # Grammar notes & practical phrases
    out["grammarNotes"] = [
        {
            "grammarId": clean_text(gn.get("grammarId")),
            "bridgeNoteVi": clean_text(gn.get("bridgeNoteVi")),
            "lessonExample": {
                "zh": clean_text(gn["lessonExample"]["zh"]),
                "pinyin": clean_pinyin_str(gn["lessonExample"].get("pinyin")) or fallback_pinyin_for_zh(clean_text(gn["lessonExample"]["zh"])),
                "vi": clean_text(gn["lessonExample"].get("vi")),
            },
        }
        for gn in out.get("grammarNotes", [])
        if isinstance(gn, dict) and clean_text(gn.get("grammarId")) and isinstance(gn.get("lessonExample"), dict) and clean_text(gn["lessonExample"].get("zh"))
    ]
    out["practicalPhrases"] = [
        {
            "id": pp.get("id") or f"{lid}-pp{pi}",
            "zh": clean_text(pp.get("zh")),
            "pinyin": clean_pinyin_str(pp.get("pinyin")) or fallback_pinyin_for_zh(clean_text(pp.get("zh"))),
            "vi": clean_text(pp.get("vi")),
            "situationVi": clean_text(pp.get("situationVi")),
        }
        for pi, pp in enumerate(out.get("practicalPhrases", []), 1)
        if isinstance(pp, dict) and clean_text(pp.get("zh"))
    ]

    # Drills (preserving full pinyin/vi annotations)
    out["guidedDrills"] = _normalize_drill_list(out.get("guidedDrills", []), lid, "gd")
    out["independentDrills"] = _normalize_drill_list(out.get("independentDrills", []), lid, "id")
    out["transferDrills"] = _normalize_drill_list(out.get("transferDrills", []), lid, "tr")

    out["provenance"] = {
        "sourceId": "hanpath-curriculum-hsk3.0-2026",
        "sourceVersion": "2026-12",
        "verificationStatus": "automated_checked",
        "notes": "Chương trình biên soạn theo chủ đề HSK 3.0 (CTI 11/2025), 10 phần bài học tích hợp và kiểm định tự động.",
    }
    return out
