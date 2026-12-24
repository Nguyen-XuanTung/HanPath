import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { HanPathDatabase } from "@db/hanpathDb";
import { scheduleLearnedWords } from "@domain/fsrs/learnedWords";
import { KNOWN_TAG, knownIds, setWordKnown, setWordsKnown, wordStates } from "@domain/learner/knownWords";
import { BackupPayloadSchema } from "@db/backup";

const fresh = () => new HanPathDatabase(`hanpath_known_${Date.now()}_${Math.random().toString(36).slice(2)}`);
const data = (p: string) => JSON.parse(readFileSync(path.resolve(__dirname, "../../public/data", p), "utf8"));

describe("known words", () => {
  it("marking a word known keeps personal data and never creates or changes a review card", async () => {
    const db = fresh();
    await db.personalVocab.put({ entityKey: "vocab:v-90", entityType: "vocab", entityId: "v-90", hskLevel: 1, isHard: true, priorityLearn: false,
      customMnemonic: "mẹo", personalNote: "ghi chú", savedExampleIds: ["s"], ownSentences: [], customTags: ["riêng"], updatedAt: "2026-01-01T00:00:00Z" });
    await scheduleLearnedWords(db, [{ id: "v-91", level: 1 }], "2026-01-01T00:00:00Z");
    const card = await db.fsrsCards.get("vocab:v-91:meaning_recall");
    await setWordKnown(db, { id: "v-90", level: 1 }, true);
    await setWordKnown(db, { id: "v-91", level: 1 }, true);
    const row = (await db.personalVocab.get("vocab:v-90"))!;
    expect(row).toMatchObject({ isHard: true, customMnemonic: "mẹo", personalNote: "ghi chú", savedExampleIds: ["s"] });
    expect(row.customTags.sort()).toEqual([KNOWN_TAG, "riêng"].sort());
    expect(await db.fsrsCards.count()).toBe(1);
    expect(await db.fsrsCards.get("vocab:v-91:meaning_recall")).toEqual(card);
    // A card wins over the mark: the word is under review.
    expect(Object.fromEntries(await wordStates(db, ["v-90", "v-91", "v-92"]))).toEqual({ "v-90": "known", "v-91": "learning" });
    await setWordKnown(db, { id: "v-90", level: 1 }, false);
    expect((await db.personalVocab.get("vocab:v-90"))!.customTags).toEqual(["riêng"]);
  });

  it("unmarking a word that has no row writes nothing; marking twice keeps one tag", async () => {
    const db = fresh();
    await setWordKnown(db, { id: "v-5", level: 1 }, false);
    expect(await db.personalVocab.count()).toBe(0);
    await setWordsKnown(db, [{ id: "v-5", level: 1 }, { id: "v-6", level: 1 }], true);
    await setWordsKnown(db, [{ id: "v-5", level: 1 }], true);
    expect((await db.personalVocab.get("vocab:v-5"))!.customTags).toEqual([KNOWN_TAG]);
    expect([...(await knownIds(db, ["v-5", "v-6", "v-7"]))].sort()).toEqual(["v-5", "v-6"]);
  });

  it("the prior-study preference survives a backup round trip", () => {
    const prefs = { id: "primary", targetLevel: 4, currentEstimatedLevel: 3, dailyMinutes: 15, targetMonths: 6, includeListening: true, scriptVariant: "simplified",
      themeMode: "system", reducedMotion: false, fontScale: 1, aiMode: "offline", supabaseSyncEnabled: false, supabaseUrl: "", priorStudy: "hsk2_2010", updatedAt: "2026-12-20T00:00:00Z" };
    const schema = BackupPayloadSchema.shape.data.shape.preferences;
    expect(schema.parse([prefs])[0]!.priorStudy).toBe("hsk2_2010");
    const old: Partial<typeof prefs> = { ...prefs };
    delete old.priorStudy;
    expect(schema.parse([old])[0]!.priorStudy).toBeUndefined();
  });
});

describe("background words for learners of the HSK 2.0 levels 1-2 lists", () => {
  const bg = data("curriculum/v4/background-hsk2.json") as { words: Array<{ id: string; w: string; L: number; tier: number }>; lessons: Record<string, string[]> };
  const old = readFileSync(path.resolve(__dirname, "../../content/v4/hsk2-2010-levels-1-2.txt"), "utf8").split(/\r?\n/).filter((s) => s && !s.startsWith("#"));

  it("lists the HSK 3.0 level 1-2 words missing from the old lists, and only those", () => {
    // 300 words: the 2012 list writes 哪（哪儿）, 那（那儿）, 这（这儿）; the file lists both forms.
    expect(old.length).toBe(300);
    const level12 = [1, 2].flatMap((l) => data(`vocab/hsk${l}.json`) as Array<{ id: string; simplified: string; legacyHsk2Level: number | null }>);
    const missing = level12.filter((v) => !(typeof v.legacyHsk2Level === "number" && v.legacyHsk2Level <= 2) && !old.includes(v.simplified)).map((v) => v.id).sort();
    expect(bg.words.map((w) => w.id).sort()).toEqual(missing);
    expect(bg.words.length).toBe(225);
    for (const w of bg.words) expect(old.includes(w.w), w.w).toBe(false);
  });

  it("tiers are honest: tier 3 words have a character the old lists never had", () => {
    const chars = new Set(old.join(""));
    for (const w of bg.words) {
      const allOld = Array.from(w.w).every((c) => chars.has(c));
      expect(w.tier, w.w).toBe(!allOld ? 3 : Array.from(w.w).length === 1 ? 2 : 1);
    }
  });

  it("only HSK 3-6 lessons and the lessons of 新HSK教程3 point at background words, and only at listed ones", () => {
    const ids = new Set(bg.words.map((w) => w.id));
    for (const [lesson, list] of Object.entries(bg.lessons)) {
      expect(lesson).toMatch(/^(hp3-h[3-6]|nhsk2026-h3)-\d\d$/);
      for (const id of list) expect(ids.has(id), lesson + " " + id).toBe(true);
    }
  });
});
