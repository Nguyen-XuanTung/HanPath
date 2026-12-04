import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import type {
  ConfusableGroup,
  ExamPoolQuestion,
  GrammarPoint,
  HanziEntry,
  HskLevel,
  Lesson,
  ListeningTask,
  ReadingPassage,
  SpeakingTask,
  TranslationItem,
  VisualAsset,
  VocabEntry,
  WritingTask
} from "@domain/schemas";
import { composeMockExam, composeUnseenAssessmentExam } from "@domain/exams/examComposer";

const DATA = path.join(process.cwd(), "public", "data");
const META_SLOP_RE =
  /(有关“|有关的细节|关于“|运用“|使用“|表达“|这个词|正确用法|举例说明|常见搭配|核对第\d+份|关键位置|这类情况|围绕“|有机结合|练习用“|特意举例|与“[^”]{1,12}”相关|核对“|我们在说“|记住了“|顺便练习|顺便处理“|结合词卡|请结合亲身经验)/;
const BROKEN_GLOSS_RE =
  /(dạng biến thể|biến thể er hoá|dùng trong\s+\S+|phản động|chống cộng sản|\(\([^)]*\)\)|CL:|LT:|\[[a-z]+\d|[\u4e00-\u9fff]+\|[\u4e00-\u9fff]+|\]\)|Lượng từ:\s*[\u4e00-\u9fff]+|Thập lục quốc|Tứ thư 四書|viết tắt của 書經)/;

function readJson<T>(rel: string): T {
  return JSON.parse(fs.readFileSync(path.join(DATA, rel), "utf8")) as T;
}

describe("Independent Quality Gate (M36-M42)", () => {
  it("has 0% meta-slop and 0 broken CC-CEDICT glosses across curriculum, visuals, and exams", () => {
    const vocab = readJson<VocabEntry[]>("vocab/hsk-all.json");
    const hanzi = readJson<HanziEntry[]>("hanzi/hsk-all.json");
    const grammar = readJson<GrammarPoint[]>("grammar/hsk1-6.json");
    const confusables = readJson<ConfusableGroup[]>("confusables.json");
    const lessons = readJson<Lesson[]>("lessons.json");
    const translations = readJson<TranslationItem[]>("translations.json");
    const writings = readJson<WritingTask[]>("writings.json");
    const speakings = readJson<SpeakingTask[]>("speakings.json");
    const listenings = readJson<ListeningTask[]>("listenings.json");
    const readings = readJson<ReadingPassage[]>("readings.json");
    const examPool = readJson<ExamPoolQuestion[]>("exam-pool.json");
    const examUnseen = readJson<ExamPoolQuestion[]>("exam-unseen-assessment.json");
    const manifest = JSON.parse(fs.readFileSync(path.join(process.cwd(), "ASSET_MANIFEST.json"), "utf8")) as {
      assets: VisualAsset[];
    };

    expect(vocab.filter((v) => META_SLOP_RE.test(v.basicExample?.zh ?? ""))).toEqual([]);
    expect(vocab.filter((v) => BROKEN_GLOSS_RE.test(v.viMeaning))).toEqual([]);
    expect(hanzi.filter((h) => BROKEN_GLOSS_RE.test(h.viMeaning))).toEqual([]);
    expect(grammar.filter((g) => META_SLOP_RE.test(g.easyExamples[0]?.zh ?? ""))).toEqual([]);
    expect(confusables.filter((c) => META_SLOP_RE.test(c.correctSentences[0]?.zh ?? ""))).toEqual([]);
    expect(lessons.filter((l) => l.dialogue.lines.some((ln) => META_SLOP_RE.test(ln.zh)))).toEqual([]);
    expect(translations.filter((t) => META_SLOP_RE.test(t.zh))).toEqual([]);
    expect(writings.filter((w) => META_SLOP_RE.test(w.referenceAnswerZh))).toEqual([]);
    expect(speakings.filter((s) => META_SLOP_RE.test(s.promptZh))).toEqual([]);
    expect(listenings.filter((x) => META_SLOP_RE.test(x.transcriptZh))).toEqual([]);
    expect(readings.filter((r) => r.sentences.some((s) => META_SLOP_RE.test(s.zh)))).toEqual([]);
    expect(examPool.filter((q) => META_SLOP_RE.test(q.stimulusZh))).toEqual([]);
    expect(examUnseen.filter((q) => META_SLOP_RE.test(q.stimulusZh))).toEqual([]);
    expect(manifest.assets.filter((a) => BROKEN_GLOSS_RE.test(`${a.altVi} ${a.learningObjectiveVi}`))).toEqual([]);

    const publicManifest = readJson<VisualAsset[]>("asset-manifest.json");
    expect(publicManifest).toHaveLength(manifest.assets.length);
    expect(publicManifest.map((a) => a.id)).toEqual(manifest.assets.map((a) => a.id));
  });

  it("enforces 0% pairwise overlap across all 60 mock exams and 0% overlap with unseen assessment bank", () => {
    const examPool = readJson<ExamPoolQuestion[]>("exam-pool.json");
    const examUnseen = readJson<ExamPoolQuestion[]>("exam-unseen-assessment.json");
    const lessons = readJson<Lesson[]>("lessons.json");
    const translations = readJson<TranslationItem[]>("translations.json");

    expect(examPool).toHaveLength(3940);
    expect(examUnseen).toHaveLength(394);

    const norm = (s: string) => s.replace(/[\s，。？！：、“”‘’（）()《》.,?!:-]/g, "");
    const knownStimuli = new Set<string>([
      ...examPool.map((q) => norm(q.stimulusZh)),
      ...translations.map((t) => norm(t.zh)),
      ...lessons.flatMap((l) => l.dialogue.lines.map((ln) => norm(ln.zh)))
    ]);

    for (const lv of [1, 2, 3, 4, 5, 6] as HskLevel[]) {
      const seenInLevel = new Set<string>();
      for (let setNum = 1; setNum <= 10; setNum++) {
        const exam = composeMockExam(lv, setNum, examPool);
        for (const q of exam.allQuestions) {
          expect(seenInLevel.has(q.id)).toBe(false);
          seenInLevel.add(q.id);
        }
      }

      const unseenExam = composeUnseenAssessmentExam(lv, examUnseen);
      expect(unseenExam.allQuestions.length).toBe(
        lv === 1 ? 40 : lv === 2 ? 60 : lv <= 4 ? 70 : lv === 5 ? 72 : 82
      );
      for (const uq of unseenExam.allQuestions) {
        expect(knownStimuli.has(norm(uq.stimulusZh))).toBe(false);
      }
    }
  });
});
