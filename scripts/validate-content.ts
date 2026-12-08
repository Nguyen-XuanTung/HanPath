import fs from "node:fs";
import path from "node:path";
import {
  ConfusableGroupSchema,
  ComponentFamilySchema,
  GrammarComparisonGroupSchema,
  GrammarExerciseSchema,
  GrammarHandbookDetailSchema,
  GrammarPointSchema,
  GrammarWordUsageEntrySchema,
  HanziEntrySchema,
  LessonRichSchema,
  LessonSchema,
  ListeningTaskSchema,
  ReadingPassageSchema,
  SpeakingTaskSchema,
  TopicEntrySchema,
  TranslationItemSchema,
  VocabEntrySchema,
  WordFamilySchema,
  WritingTaskSchema,
  ExamPoolQuestionSchema,
  IllustratedHanziSchema,
  VisualGrammarSchema,
  IllustratedConversationSchema,
  PictureSpeakingSchema,
  PictureWritingSchema,
  CultureExplorerItemSchema
} from "../src/domain/schemas/index.ts";
import { z } from "zod";

const DATA_DIR = path.join(process.cwd(), "public", "data");

interface CheckTarget {
  file: string;
  schema: z.ZodTypeAny;
  required: boolean;
}

const TARGETS: CheckTarget[] = [
  { file: "vocab/hsk-all.json", schema: z.array(VocabEntrySchema), required: false },
  { file: "vocab/hsk1.json", schema: z.array(VocabEntrySchema), required: false },
  { file: "vocab/hsk2.json", schema: z.array(VocabEntrySchema), required: false },
  { file: "vocab/hsk3.json", schema: z.array(VocabEntrySchema), required: false },
  { file: "vocab/hsk4.json", schema: z.array(VocabEntrySchema), required: false },
  { file: "vocab/hsk5.json", schema: z.array(VocabEntrySchema), required: false },
  { file: "vocab/hsk6.json", schema: z.array(VocabEntrySchema), required: false },
  { file: "vocab/word-families.json", schema: z.array(WordFamilySchema), required: false },
  { file: "hanzi/hsk-all.json", schema: z.array(HanziEntrySchema), required: false },
  { file: "hanzi/component-families.json", schema: z.array(ComponentFamilySchema), required: false },
  { file: "lessons/hsk1.json", schema: z.array(LessonRichSchema), required: false },
  { file: "lessons/hsk2.json", schema: z.array(LessonRichSchema), required: false },
  { file: "lessons/hsk3.json", schema: z.array(LessonRichSchema), required: false },
  { file: "lessons/hsk4.json", schema: z.array(LessonRichSchema), required: false },
  { file: "lessons/hsk5.json", schema: z.array(LessonRichSchema), required: false },
  { file: "lessons/hsk6.json", schema: z.array(LessonRichSchema), required: false },
  { file: "grammar/hsk1-6.json", schema: z.array(GrammarPointSchema), required: false },
  { file: "grammar/handbook-hsk1.json", schema: z.array(GrammarHandbookDetailSchema), required: false },
  { file: "grammar/handbook-hsk2.json", schema: z.array(GrammarHandbookDetailSchema), required: false },
  { file: "grammar/handbook-hsk3.json", schema: z.array(GrammarHandbookDetailSchema), required: false },
  { file: "grammar/handbook-hsk4.json", schema: z.array(GrammarHandbookDetailSchema), required: false },
  { file: "grammar/handbook-hsk5.json", schema: z.array(GrammarHandbookDetailSchema), required: false },
  { file: "grammar/handbook-hsk6.json", schema: z.array(GrammarHandbookDetailSchema), required: false },
  { file: "grammar/exercises-hsk1.json", schema: z.array(GrammarExerciseSchema), required: false },
  { file: "grammar/exercises-hsk2.json", schema: z.array(GrammarExerciseSchema), required: false },
  { file: "grammar/exercises-hsk3.json", schema: z.array(GrammarExerciseSchema), required: false },
  { file: "grammar/exercises-hsk4.json", schema: z.array(GrammarExerciseSchema), required: false },
  { file: "grammar/exercises-hsk5.json", schema: z.array(GrammarExerciseSchema), required: false },
  { file: "grammar/exercises-hsk6.json", schema: z.array(GrammarExerciseSchema), required: false },
  { file: "grammar/comparisons.json", schema: z.array(GrammarComparisonGroupSchema), required: false },
  { file: "grammar/word-usage-index.json", schema: z.array(GrammarWordUsageEntrySchema), required: false },
  { file: "confusables.json", schema: z.array(ConfusableGroupSchema), required: false },
  { file: "lessons.json", schema: z.array(LessonSchema), required: false },
  { file: "readings.json", schema: z.array(ReadingPassageSchema), required: false },
  { file: "writings.json", schema: z.array(WritingTaskSchema), required: false },
  { file: "translations.json", schema: z.array(TranslationItemSchema), required: false },
  { file: "speakings.json", schema: z.array(SpeakingTaskSchema), required: false },
  { file: "listenings.json", schema: z.array(ListeningTaskSchema), required: false },
  { file: "topics.json", schema: z.array(TopicEntrySchema), required: false },
  { file: "exam-pool.json", schema: z.array(ExamPoolQuestionSchema), required: false },
  { file: "exam-unseen-assessment.json", schema: z.array(ExamPoolQuestionSchema), required: false },
  { file: "visual/hanzi-illustrations.json", schema: z.array(IllustratedHanziSchema), required: false },
  { file: "visual/grammar-diagrams.json", schema: z.array(VisualGrammarSchema), required: false },
  { file: "visual/conversations.json", schema: z.array(IllustratedConversationSchema), required: false },
  { file: "visual/picture-speaking.json", schema: z.array(PictureSpeakingSchema), required: false },
  { file: "visual/picture-writing.json", schema: z.array(PictureWritingSchema), required: false },
  { file: "visual/culture.json", schema: z.array(CultureExplorerItemSchema), required: false }
];

function main() {
  if (!fs.existsSync(DATA_DIR)) {
    console.log("[validate-content] Thư mục public/data chưa có tệp dữ liệu nào (sẽ kiểm tra sau M03).");
    return;
  }

  let validatedFiles = 0;
  let errors = 0;

  for (const target of TARGETS) {
    const fullPath = path.join(DATA_DIR, target.file);
    if (!fs.existsSync(fullPath)) {
      if (target.required) {
        console.error(`[validate-content] Thiếu tệp bắt buộc: ${target.file}`);
        errors++;
      }
      continue;
    }

    const raw = JSON.parse(fs.readFileSync(fullPath, "utf8")) as unknown;
    const parsed = target.schema.safeParse(raw);
    if (!parsed.success) {
      console.error(`[validate-content] Lỗi schema trong ${target.file}:`, parsed.error.issues.slice(0, 5));
      errors++;
    } else {
      const arr = parsed.data as Array<{ id?: string; char?: string }>;
      const seen = new Set<string>();
      let dupes = 0;
      for (const item of arr) {
        const key = item.id ?? item.char ?? "";
        if (key && seen.has(key)) dupes++;
        if (key) seen.add(key);
      }
      if (dupes > 0) {
        console.error(`[validate-content] Phát hiện ${dupes} ID trùng lặp trong ${target.file}`);
        errors++;
      } else {
        console.log(`[validate-content] ${target.file}: ${arr.length} mục hợp lệ.`);
      }
      validatedFiles++;
    }
  }

  if (errors > 0) {
    process.exit(1);
  }
  console.log(`[validate-content] Hoàn tất kiểm định ${validatedFiles} tệp dữ liệu.`);
}

main();
