import type { HskLevel } from "@domain/schemas";

export interface ExamSectionSpec {
  id: string;
  skill: "listening" | "reading" | "writing";
  titleVi: string;
  parts: Array<{
    partNumber: number;
    descriptionVi: string;
    questionCount: number;
    questionType: string;
  }>;
  questionCount: number;
  durationMinutes: number;
  maxScore: number;
}

export interface ExamLevelSpec {
  level: HskLevel;
  cumulativeVocab: number;
  newVocab: number;
  cumulativeRecognitionChars: number;
  newRecognitionChars: number;
  cumulativeWritingChars: number;
  newWritingChars: number;
  totalQuestions: number;
  totalMinutes: number;
  maxScore: number;
  passReferenceScore: number;
  pairedHskk: "none" | "beginner" | "intermediate" | "advanced";
  sections: ExamSectionSpec[];
  computerVsPaperNotesVi: string;
}

export interface ExamSyllabusSpec {
  version: string;
  title: string;
  publishedDate: string;
  effectiveDate: string;
  rolloutDate: string;
  sourceUrl: string;
  levels: Record<HskLevel, ExamLevelSpec>;
  hskkTiers: Record<
    "beginner" | "intermediate" | "advanced",
    {
      titleVi: string;
      totalMinutes: number;
      maxScore: number;
      passScore: number;
      parts: Array<{ partNumber: number; titleVi: string; itemCount: number }>;
    }
  >;
}

export const HSK_3_0_SPEC: ExamSyllabusSpec = {
  version: "hsk-3.0-2025-11",
  title: "Đề cương kỳ thi HSK mới (bản công bố 11/2025)",
  publishedDate: "2025-11",
  effectiveDate: "2026-07",
  rolloutDate: "2026-12-13",
  sourceUrl: "https://www.chinesetest.cn/HSK",
  levels: {
    1: {
      level: 1,
      cumulativeVocab: 300,
      newVocab: 300,
      cumulativeRecognitionChars: 246,
      newRecognitionChars: 246,
      cumulativeWritingChars: 0,
      newWritingChars: 0,
      totalQuestions: 40,
      totalMinutes: 40,
      maxScore: 200,
      passReferenceScore: 120,
      pairedHskk: "none",
      computerVsPaperNotesVi:
        "HSK 1 không có phần thi viết tay. Cả hình thức thi trên máy và thi trên giấy đều gồm 20 câu nghe và 20 câu đọc.",
      sections: [
        {
          id: "hsk1-listening",
          skill: "listening",
          titleVi: "Nghe hiểu",
          questionCount: 20,
          durationMinutes: 12,
          maxScore: 100,
          parts: [
            {
              partNumber: 1,
              descriptionVi: "Nghe từ hoặc cụm từ, phán đoán đúng sai với tranh",
              questionCount: 5,
              questionType: "true_false"
            },
            {
              partNumber: 2,
              descriptionVi: "Nghe câu đơn, chọn tranh phù hợp",
              questionCount: 5,
              questionType: "image_choice"
            },
            {
              partNumber: 3,
              descriptionVi: "Nghe hội thoại ngắn, chọn tranh",
              questionCount: 5,
              questionType: "image_choice"
            },
            {
              partNumber: 4,
              descriptionVi: "Nghe hội thoại và chọn đáp án đúng",
              questionCount: 5,
              questionType: "mcq"
            }
          ]
        },
        {
          id: "hsk1-reading",
          skill: "reading",
          titleVi: "Đọc hiểu",
          questionCount: 20,
          durationMinutes: 20,
          maxScore: 100,
          parts: [
            {
              partNumber: 1,
              descriptionVi: "Đọc từ và nối với tranh tương ứng",
              questionCount: 5,
              questionType: "matching"
            },
            {
              partNumber: 2,
              descriptionVi: "Đọc câu, phán đoán đúng sai với tranh",
              questionCount: 5,
              questionType: "true_false"
            },
            {
              partNumber: 3,
              descriptionVi: "Ghép câu hỏi và câu trả lời phù hợp",
              questionCount: 5,
              questionType: "matching"
            },
            {
              partNumber: 4,
              descriptionVi: "Điền từ thích hợp vào chỗ trống",
              questionCount: 5,
              questionType: "fill_blank"
            }
          ]
        }
      ]
    },
    2: {
      level: 2,
      cumulativeVocab: 500,
      newVocab: 200,
      cumulativeRecognitionChars: 371,
      newRecognitionChars: 125,
      cumulativeWritingChars: 100,
      newWritingChars: 100,
      totalQuestions: 60,
      totalMinutes: 60,
      maxScore: 300,
      passReferenceScore: 180,
      pairedHskk: "none",
      computerVsPaperNotesVi:
        "Đề cương HSK 3.0 bổ sung phần Viết (10 câu) và 100 chữ viết tay ở cấp độ 2. Khi thi giấy cần viết chữ Hán đúng nét; khi thi máy sử dụng bộ gõ Pinyin.",
      sections: [
        {
          id: "hsk2-listening",
          skill: "listening",
          titleVi: "Nghe hiểu",
          questionCount: 25,
          durationMinutes: 17,
          maxScore: 100,
          parts: [
            {
              partNumber: 1,
              descriptionVi: "Nghe câu và phán đoán đúng sai với tranh",
              questionCount: 5,
              questionType: "true_false"
            },
            {
              partNumber: 2,
              descriptionVi: "Nghe hội thoại ngắn chọn tranh",
              questionCount: 10,
              questionType: "image_choice"
            },
            {
              partNumber: 3,
              descriptionVi: "Nghe hội thoại và trả lời câu hỏi",
              questionCount: 10,
              questionType: "mcq"
            }
          ]
        },
        {
          id: "hsk2-reading",
          skill: "reading",
          titleVi: "Đọc hiểu",
          questionCount: 25,
          durationMinutes: 25,
          maxScore: 100,
          parts: [
            {
              partNumber: 1,
              descriptionVi: "Đọc câu và ghép tranh",
              questionCount: 5,
              questionType: "matching"
            },
            {
              partNumber: 2,
              descriptionVi: "Điền từ thích hợp vào câu",
              questionCount: 5,
              questionType: "fill_blank"
            },
            {
              partNumber: 3,
              descriptionVi: "Đọc cặp câu hỏi đáp ngắn và phán đoán",
              questionCount: 10,
              questionType: "mcq"
            },
            {
              partNumber: 4,
              descriptionVi: "Ghép câu hỏi đáp theo ngữ cảnh hợp lý",
              questionCount: 5,
              questionType: "matching"
            }
          ]
        },
        {
          id: "hsk2-writing",
          skill: "writing",
          titleVi: "Viết",
          questionCount: 10,
          durationMinutes: 10,
          maxScore: 100,
          parts: [
            {
              partNumber: 1,
              descriptionVi: "Sắp xếp từ thành câu hoàn chỉnh",
              questionCount: 5,
              questionType: "word_order"
            },
            {
              partNumber: 2,
              descriptionVi: "Điền chữ Hán theo pinyin và ngữ cảnh",
              questionCount: 5,
              questionType: "hanzi_fill"
            }
          ]
        }
      ]
    },
    3: {
      level: 3,
      cumulativeVocab: 1000,
      newVocab: 500,
      cumulativeRecognitionChars: 655,
      newRecognitionChars: 284,
      cumulativeWritingChars: 250,
      newWritingChars: 150,
      totalQuestions: 70,
      totalMinutes: 83,
      maxScore: 300,
      passReferenceScore: 180,
      pairedHskk: "beginner",
      computerVsPaperNotesVi:
        "Từ HSK 3 cần đăng ký kèm bài thi nói HSKK Sơ cấp. Phần Viết yêu cầu nắm vững 250 chữ viết tay tích lũy.",
      sections: [
        {
          id: "hsk3-listening",
          skill: "listening",
          titleVi: "Nghe hiểu",
          questionCount: 30,
          durationMinutes: 23,
          maxScore: 100,
          parts: [
            {
              partNumber: 1,
              descriptionVi: "Nghe hội thoại ngắn chọn tranh",
              questionCount: 10,
              questionType: "image_choice"
            },
            {
              partNumber: 2,
              descriptionVi: "Nghe câu và phán đoán đúng sai",
              questionCount: 10,
              questionType: "true_false"
            },
            {
              partNumber: 3,
              descriptionVi: "Nghe hội thoại chọn đáp án",
              questionCount: 10,
              questionType: "mcq"
            }
          ]
        },
        {
          id: "hsk3-reading",
          skill: "reading",
          titleVi: "Đọc hiểu",
          questionCount: 30,
          durationMinutes: 30,
          maxScore: 100,
          parts: [
            {
              partNumber: 1,
              descriptionVi: "Ghép câu hỏi đáp theo tình huống",
              questionCount: 10,
              questionType: "matching"
            },
            {
              partNumber: 2,
              descriptionVi: "Điền từ vào đoạn văn ngắn",
              questionCount: 10,
              questionType: "fill_blank"
            },
            {
              partNumber: 3,
              descriptionVi: "Đọc đoạn ngắn trả lời câu hỏi",
              questionCount: 10,
              questionType: "mcq"
            }
          ]
        },
        {
          id: "hsk3-writing",
          skill: "writing",
          titleVi: "Viết",
          questionCount: 10,
          durationMinutes: 20,
          maxScore: 100,
          parts: [
            {
              partNumber: 1,
              descriptionVi: "Sắp xếp từ thành câu hoàn chỉnh",
              questionCount: 5,
              questionType: "word_order"
            },
            {
              partNumber: 2,
              descriptionVi: "Điền chữ Hán hoàn thành câu",
              questionCount: 5,
              questionType: "hanzi_fill"
            }
          ]
        }
      ]
    },
    4: {
      level: 4,
      cumulativeVocab: 2000,
      newVocab: 1000,
      cumulativeRecognitionChars: 1096,
      newRecognitionChars: 441,
      cumulativeWritingChars: 400,
      newWritingChars: 150,
      totalQuestions: 70,
      totalMinutes: 85,
      maxScore: 300,
      passReferenceScore: 180,
      pairedHskk: "intermediate",
      computerVsPaperNotesVi:
        "HSK 4 ghép kèm HSKK Trung cấp. Có câu hỏi viết đoạn văn ngắn hoặc mô tả tình huống kết hợp sắp xếp câu.",
      sections: [
        {
          id: "hsk4-listening",
          skill: "listening",
          titleVi: "Nghe hiểu",
          questionCount: 32,
          durationMinutes: 20,
          maxScore: 100,
          parts: [
            {
              partNumber: 1,
              descriptionVi: "Nghe hội thoại ngắn chọn đáp án",
              questionCount: 14,
              questionType: "mcq"
            },
            {
              partNumber: 2,
              descriptionVi: "Nghe hội thoại dài và đoạn văn",
              questionCount: 18,
              questionType: "mcq"
            }
          ]
        },
        {
          id: "hsk4-reading",
          skill: "reading",
          titleVi: "Đọc hiểu",
          questionCount: 32,
          durationMinutes: 30,
          maxScore: 100,
          parts: [
            {
              partNumber: 1,
              descriptionVi: "Điền từ vào câu và đoạn ngắn",
              questionCount: 10,
              questionType: "fill_blank"
            },
            {
              partNumber: 2,
              descriptionVi: "Sắp xếp thứ tự câu hợp lý",
              questionCount: 15,
              questionType: "sentence_order"
            },
            {
              partNumber: 3,
              descriptionVi: "Đọc hiểu đoạn văn và suy luận",
              questionCount: 7,
              questionType: "mcq"
            }
          ]
        },
        {
          id: "hsk4-writing",
          skill: "writing",
          titleVi: "Viết",
          questionCount: 6,
          durationMinutes: 25,
          maxScore: 100,
          parts: [
            {
              partNumber: 1,
              descriptionVi: "Sắp xếp thành phần câu hoàn chỉnh",
              questionCount: 5,
              questionType: "word_order"
            },
            {
              partNumber: 2,
              descriptionVi: "Viết đoạn văn ngắn theo từ gợi ý hoặc tình huống",
              questionCount: 1,
              questionType: "essay"
            }
          ]
        }
      ]
    },
    5: {
      level: 5,
      cumulativeVocab: 3600,
      newVocab: 1600,
      cumulativeRecognitionChars: 1527,
      newRecognitionChars: 431,
      cumulativeWritingChars: 550,
      newWritingChars: 150,
      totalQuestions: 72,
      totalMinutes: 110,
      maxScore: 300,
      passReferenceScore: 180,
      pairedHskk: "advanced",
      computerVsPaperNotesVi:
        "HSK 5 ghép kèm HSKK Cao cấp. Phần Đọc tăng tỷ trọng đoạn văn dài và văn phong trang trọng.",
      sections: [
        {
          id: "hsk5-listening",
          skill: "listening",
          titleVi: "Nghe hiểu",
          questionCount: 35,
          durationMinutes: 25,
          maxScore: 100,
          parts: [
            {
              partNumber: 1,
              descriptionVi: "Nghe hội thoại thực tế chọn đáp án",
              questionCount: 19,
              questionType: "mcq"
            },
            {
              partNumber: 2,
              descriptionVi: "Nghe đoạn văn và bài nói ngắn",
              questionCount: 16,
              questionType: "mcq"
            }
          ]
        },
        {
          id: "hsk5-reading",
          skill: "reading",
          titleVi: "Đọc hiểu",
          questionCount: 35,
          durationMinutes: 35,
          maxScore: 100,
          parts: [
            {
              partNumber: 1,
              descriptionVi: "Điền từ thích hợp trong văn bản dài",
              questionCount: 10,
              questionType: "fill_blank"
            },
            {
              partNumber: 2,
              descriptionVi: "Tìm câu đồng nghĩa hoặc tóm tắt ý chính",
              questionCount: 10,
              questionType: "mcq"
            },
            {
              partNumber: 3,
              descriptionVi: "Đọc hiểu bài đọc dài",
              questionCount: 15,
              questionType: "mcq"
            }
          ]
        },
        {
          id: "hsk5-writing",
          skill: "writing",
          titleVi: "Viết",
          questionCount: 2,
          durationMinutes: 40,
          maxScore: 100,
          parts: [
            {
              partNumber: 1,
              descriptionVi: "Viết bài ngắn kết hợp từ gợi ý",
              questionCount: 1,
              questionType: "essay"
            },
            {
              partNumber: 2,
              descriptionVi: "Viết bài ngắn theo chủ đề hoặc tranh",
              questionCount: 1,
              questionType: "essay"
            }
          ]
        }
      ]
    },
    6: {
      level: 6,
      cumulativeVocab: 5400,
      newVocab: 1800,
      cumulativeRecognitionChars: 1940,
      newRecognitionChars: 413,
      cumulativeWritingChars: 700,
      newWritingChars: 150,
      totalQuestions: 82,
      totalMinutes: 125,
      maxScore: 300,
      passReferenceScore: 180,
      pairedHskk: "advanced",
      computerVsPaperNotesVi:
        "HSK 6 ghép kèm HSKK Cao cấp. Phần Viết yêu cầu tóm tắt bài đọc dài (không sao chép nguyên văn) và viết bài nghị luận.",
      sections: [
        {
          id: "hsk6-listening",
          skill: "listening",
          titleVi: "Nghe hiểu",
          questionCount: 40,
          durationMinutes: 30,
          maxScore: 100,
          parts: [
            {
              partNumber: 1,
              descriptionVi: "Nghe đoạn trần thuật chọn câu trùng khớp",
              questionCount: 8,
              questionType: "mcq"
            },
            {
              partNumber: 2,
              descriptionVi: "Nghe phỏng vấn và thảo luận chuyên sâu",
              questionCount: 20,
              questionType: "mcq"
            },
            {
              partNumber: 3,
              descriptionVi: "Nghe bài đọc dài trả lời câu hỏi",
              questionCount: 12,
              questionType: "mcq"
            }
          ]
        },
        {
          id: "hsk6-reading",
          skill: "reading",
          titleVi: "Đọc hiểu",
          questionCount: 40,
          durationMinutes: 40,
          maxScore: 100,
          parts: [
            {
              partNumber: 1,
              descriptionVi: "Tìm câu sai ngữ pháp hoặc diễn đạt",
              questionCount: 10,
              questionType: "error_find"
            },
            {
              partNumber: 2,
              descriptionVi: "Điền từ chính xác vào ngữ cảnh văn viết",
              questionCount: 10,
              questionType: "fill_blank"
            },
            {
              partNumber: 3,
              descriptionVi: "Đọc bài báo và văn bản văn hóa, khoa học",
              questionCount: 20,
              questionType: "mcq"
            }
          ]
        },
        {
          id: "hsk6-writing",
          skill: "writing",
          titleVi: "Viết",
          questionCount: 2,
          durationMinutes: 45,
          maxScore: 100,
          parts: [
            {
              partNumber: 1,
              descriptionVi: "Đọc bài dài và viết tóm tắt lại",
              questionCount: 1,
              questionType: "summary_essay"
            },
            {
              partNumber: 2,
              descriptionVi: "Viết bài luận trình bày quan điểm",
              questionCount: 1,
              questionType: "argument_essay"
            }
          ]
        }
      ]
    }
  },
  hskkTiers: {
    beginner: {
      titleVi: "HSKK Sơ cấp (đi kèm HSK 3)",
      totalMinutes: 17,
      maxScore: 100,
      passScore: 60,
      parts: [
        { partNumber: 1, titleVi: "Nghe và nhắc lại", itemCount: 15 },
        { partNumber: 2, titleVi: "Nghe câu hỏi và trả lời ngắn", itemCount: 10 },
        { partNumber: 3, titleVi: "Trả lời câu hỏi theo chủ đề", itemCount: 2 }
      ]
    },
    intermediate: {
      titleVi: "HSKK Trung cấp (đi kèm HSK 4)",
      totalMinutes: 21,
      maxScore: 100,
      passScore: 60,
      parts: [
        { partNumber: 1, titleVi: "Nghe và nhắc lại", itemCount: 10 },
        { partNumber: 2, titleVi: "Mô tả tranh", itemCount: 2 },
        { partNumber: 3, titleVi: "Trả lời câu hỏi mở rộng", itemCount: 2 }
      ]
    },
    advanced: {
      titleVi: "HSKK Cao cấp (đi kèm HSK 5 và 6)",
      totalMinutes: 24,
      maxScore: 100,
      passScore: 60,
      parts: [
        { partNumber: 1, titleVi: "Nghe và thuật lại nội dung", itemCount: 3 },
        { partNumber: 2, titleVi: "Đọc thành tiếng đoạn văn", itemCount: 1 },
        { partNumber: 3, titleVi: "Trình bày quan điểm theo đề bài", itemCount: 2 }
      ]
    }
  }
};

export const HSK_2_0_REFERENCE = {
  version: "hsk-2.0-2012",
  cumulativeVocab: { 1: 150, 2: 300, 3: 600, 4: 1200, 5: 2500, 6: 5000 } as Record<HskLevel, number>
};
