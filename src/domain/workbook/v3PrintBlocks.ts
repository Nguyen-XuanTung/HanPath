import type { CurriculumV3Lesson } from "@infra/data/curriculumV3";
import type { GrammarPoint, HanziEntry, VocabEntry } from "@domain/schemas";

export type V3PrintMode = "lesson_full" | "lesson_quick" | "lesson_workbook_front_back" | "level_handbook";
export type PrintBlock = { kind: "heading" | "text" | "page"; text: string };

export function buildV3PrintBlocks(
  mode: V3PrintMode, lessons: readonly CurriculumV3Lesson[],
  vocab: readonly VocabEntry[], grammar: readonly GrammarPoint[], hanzi: readonly HanziEntry[]
): PrintBlock[] {
  if (!lessons.length) throw new Error("Chưa tải được bài học để in.");
  if (mode !== "level_handbook" && lessons.length !== 1) throw new Error("Hãy chọn một bài để in.");
  const blocks: PrintBlock[] = [];
  const words = new Map(vocab.map(v => [v.id, v]));
  const patterns = new Map(grammar.map(g => [g.id, g]));
  const chars = new Map(hanzi.map(h => [h.char, h]));
  const answers: string[] = [];
  const heading = (text: string) => blocks.push({kind: "heading", text});
  const para = (text: string) => blocks.push({kind: "text", text});
  for (const lesson of lessons) {
    heading(`Bài ${lesson.ordinal}. ${lesson.titleVi} · ${lesson.titleZh}`);
    para(lesson.goalVi);
    if (mode !== "lesson_workbook_front_back") {
      heading("Từ và cụm từ");
      for (const id of lesson.newVocabIds) {
        const v = words.get(id);
        if (!v) throw new Error(`Thiếu hồ sơ từ ${id}. Hãy tải lại cấp học trước khi in.`);
        para(`${v.simplified} · ${v.pinyinDisplay} · ${v.viMeaning}`);
        if (mode === "lesson_full" && v.basicExample) {
          const e = v.basicExample;
          para([e.zh, e.pinyin, e.vi].filter(Boolean).join(" · "));
        }
      }
      if (mode === "lesson_quick") continue;
      if (mode === "lesson_full") {
        heading("Chữ Hán");
        for (const char of lesson.hanziIds) {
          const h = chars.get(char);
          para(h ? `${h.char} · ${h.pinyin.join(", ")} · ${h.viMeaning}` : char);
        }
      }
      for (const section of lesson.sections.filter(s => ["grammar", "speaking", "readingListening"].includes(s.kind))) {
        heading(section.titleVi);
        if (section.kind === "grammar") {
          for (const id of lesson.grammarIds) {
            const g = patterns.get(id);
            if (g) para([g.pattern, g.simpleMeaningVi].filter(Boolean).join(" · "));
          }
        }
        for (const line of section.lines) {
          para([line.speaker ? `${line.speaker}: ${line.zh}` : line.zh, line.pinyin, line.vi].filter(Boolean).join(" · "));
        }
      }
    }
    const exercises = lesson.sections.find(s => s.kind === "practice")?.exercises ?? [];
    if (exercises.length) {
      heading("Tự luyện");
      exercises.forEach((item, i) => {
        para(`${i + 1}. ${item.prompt}`);
        para("________________________________________________________");
        answers.push(`Bài ${lesson.ordinal}, câu ${i + 1}: ${item.answer}`);
        if (item.explanationVi) answers.push(item.explanationVi);
      });
    }
  }
  if (answers.length) {
    blocks.push({kind: "page", text: ""});
    heading("Đáp án và giải thích");
    answers.forEach(para);
  }
  return blocks;
}
