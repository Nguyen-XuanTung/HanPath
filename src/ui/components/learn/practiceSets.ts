import { db } from "@db/hanpathDb";
import type { HskLevel, VocabEntry } from "@domain/schemas";
import { listSavedSentences } from "@domain/sentences/savedSentences";
import { loadCurriculumV3Lesson, type CurriculumV3Lesson } from "@infra/data/curriculumV3";
import { loadGrammarHandbookById } from "@infra/data/grammarLoader";
import { loadLessonOverlay, loadWordSentences, type BankSentence, type LessonOverlay, type LessonOverlayLine } from "@infra/data/learnData";
import { loadVocabById, loadVocabForLevel } from "@infra/data/vocabLoader";
import { handbookSentences } from "./GrammarFocus";

export interface PracticeSet {
  id: string;
  title: string;
  subtitle?: string;
  level: HskLevel;
  sentences: BankSentence[];
  /** Word to highlight in each sentence, by sentence id. */
  terms: Record<string, string>;
  backTo?: { href: string; label: string };
}

const asLevel = (n: number): HskLevel => (n >= 1 && n <= 6 ? n : 1) as HskLevel;

/** Stable id for a line written in a lesson, from its text, so a saved line stays saved. */
export function lineId(zh: string) {
  let h = 5381;
  for (const ch of zh) h = ((h << 5) + h + (ch.codePointAt(0) ?? 0)) >>> 0;
  return "u-" + h.toString(16);
}
export function lineToSentence(l: LessonOverlayLine, lessonId: string): BankSentence {
  return { id: lineId(l.zh), zh: l.zh, py: l.py, vi: l.vi, src: "lesson", ref: lessonId, ...(l.sp ? { sp: l.sp } : {}), ...(l.gl ? { gl: l.gl } : {}) };
}

/** The easiest sentences of a word: sentences at the word's level come first in the bank already. */
async function easiest(v: VocabEntry, n: number) {
  const all = await loadWordSentences(v.id, v.hskLevel).catch(() => [] as BankSentence[]);
  const easy = all.filter((s) => !s.h);
  return (easy.length >= n ? easy : all).slice(0, n);
}

async function wordsOf(ids: string[], level: HskLevel) {
  const list = await loadVocabForLevel(level);
  const byId = new Map(list.map((v) => [v.id, v]));
  const out: VocabEntry[] = [];
  for (const id of ids) { const v = byId.get(id) ?? await loadVocabById(id, level); if (v) out.push(v); }
  return out;
}

function addUnique(set: PracticeSet, items: BankSentence[], term?: string) {
  const seen = new Set(set.sentences.map((s) => s.zh));
  for (const s of items) {
    if (seen.has(s.zh)) continue;
    seen.add(s.zh);
    set.sentences.push(s);
    if (term) set.terms[s.id] = term;
  }
}

export function lessonDialogueLines(lesson: CurriculumV3Lesson, overlay: LessonOverlay | null): BankSentence[] {
  if (overlay?.dialogues?.length) return overlay.dialogues.flatMap((d) => d.lines.map((l) => lineToSentence(l, lesson.id)));
  return (lesson.sections.find((s) => s.kind === "speaking")?.lines ?? []).filter((l) => l.pinyin && l.vi)
    .map((l) => lineToSentence({ zh: l.zh, py: l.pinyin!, vi: l.vi!, ...(l.speaker ? { sp: l.speaker } : {}) }, lesson.id));
}
export function lessonReadingLines(lesson: CurriculumV3Lesson, overlay: LessonOverlay | null): BankSentence[] {
  if (overlay?.reading) return overlay.reading.lines.map((l) => lineToSentence(l, lesson.id));
  return (lesson.sections.find((s) => s.kind === "readingListening")?.lines ?? []).filter((l) => l.pinyin && l.vi)
    .map((l) => lineToSentence({ zh: l.zh, py: l.pinyin!, vi: l.vi! }, lesson.id));
}

/** Word groups of a lesson: the overlay's titled groups when they cover the same words, else the lesson's own sessions. */
export function lessonGroups(lesson: CurriculumV3Lesson, overlay: LessonOverlay | null) {
  const own = lesson.sessions.map((s, i) => ({ id: s.id, titleVi: `Nhóm ${i + 1}`, vocabIds: s.vocabIds }));
  const og = overlay?.sessions;
  if (!og?.length) return own;
  const a = og.flatMap((s) => s.vocabIds);
  const ok = a.length === new Set(a).size && a.length === lesson.newVocabIds.length && lesson.newVocabIds.every((id) => a.includes(id));
  return ok ? og.map((s) => ({ ...s, id: `${lesson.id}-v4-${s.id}` })) : own;
}

export async function resolvePracticeSet(id: string): Promise<PracticeSet | null> {
  const [kind, a, b] = id.split(":");
  if (kind === "word" && a) {
    const v = await loadVocabById(a);
    if (!v) return null;
    const set: PracticeSet = { id, title: `Câu dùng ${v.simplified}`, subtitle: `${v.pinyinDisplay} · ${v.viMeaning}`, level: v.hskLevel, sentences: [], terms: {}, backTo: { href: "/word/" + v.id, label: "Về trang từ" } };
    addUnique(set, await loadWordSentences(v.id, v.hskLevel), v.simplified);
    return set;
  }
  if (kind === "grammar" && a) {
    const g = await loadGrammarHandbookById(a);
    if (!g) return null;
    const set: PracticeSet = { id, title: g.titleVi, subtitle: g.pattern, level: g.hskLevel, sentences: [], terms: {}, backTo: { href: "/grammar?id=" + g.id, label: "Về ngữ pháp" } };
    addUnique(set, handbookSentences(g), g.hanziHeadword);
    addUnique(set, g.dialogues.flatMap((d) => d.lines.map((l) => ({ id: lineId(l.zh), zh: l.zh, py: l.pinyin, vi: l.vi, src: "grammar" as const, ref: g.id, sp: l.speaker }))), g.hanziHeadword);
    return set;
  }
  if ((kind === "lesson" || kind === "group") && a) {
    const lesson = await loadCurriculumV3Lesson(a);
    if (!lesson) return null;
    const overlay = await loadLessonOverlay(a).catch(() => null);
    const level = asLevel(lesson.level);
    const groups = lessonGroups(lesson, overlay);
    const back = { href: "/lessons/" + lesson.id, label: "Về bài học" };
    if (kind === "group") {
      const n = Number(b ?? "0");
      const g = groups[n];
      if (!g) return null;
      const set: PracticeSet = { id, title: `${lesson.titleVi}: ${g.titleVi}`, subtitle: "Câu của các từ trong nhóm, câu dễ trước", level, sentences: [], terms: {}, backTo: back };
      for (const v of await wordsOf(g.vocabIds, level)) addUnique(set, await easiest(v, 4), v.simplified);
      return set;
    }
    const set: PracticeSet = { id, title: lesson.titleVi, subtitle: "Hội thoại, bài đọc và câu của từ mới", level, sentences: [], terms: {}, backTo: back };
    addUnique(set, lessonDialogueLines(lesson, overlay));
    addUnique(set, lessonReadingLines(lesson, overlay));
    for (const v of await wordsOf(lesson.newVocabIds, level)) addUnique(set, await easiest(v, 2), v.simplified);
    return set;
  }
  if (kind === "saved") {
    const rows = await listSavedSentences(db);
    const only = a === "khó" || a === "hay" ? a : null;
    return {
      id, title: only === "khó" ? "Câu khó đã đánh dấu" : "Câu đã lưu", subtitle: "Mới lưu trước", level: rows[0]?.hskLevel ?? 1, terms: {},
      sentences: rows.filter((r) => !only || r.notes === only).map((r) => ({ id: r.sourceTemplateId, zh: r.zh, py: r.pinyin, vi: r.vi, src: "lesson" as const }))
    };
  }
  if (kind === "learned") {
    const cards = await db.fsrsCards.where("entityType").equals("vocab").toArray();
    const byWord = new Map<string, { level: HskLevel; due: string }>();
    for (const c of cards) { const old = byWord.get(c.entityId); if (!old || c.dueAt < old.due) byWord.set(c.entityId, { level: c.hskLevel, due: c.dueAt }); }
    const picked = [...byWord.entries()].sort((x, y) => x[1].due.localeCompare(y[1].due)).slice(0, 30);
    const set: PracticeSet = { id, title: "Câu của từ đã học", subtitle: "Từ sắp đến hạn ôn đứng trước", level: picked[0]?.[1].level ?? 1, sentences: [], terms: {} };
    for (const [wid, info] of picked) { const v = await loadVocabById(wid, info.level); if (v) addUnique(set, await easiest(v, 2), v.simplified); }
    return set;
  }
  return null;
}
