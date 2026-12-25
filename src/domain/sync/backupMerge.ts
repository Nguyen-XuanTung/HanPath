import type { BackupPayload, SpeakingSessionSummary } from "@db/backup";

function parseTimeMs(value: string | null | undefined): number {
  if (!value) return 0;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : 0;
}

function mergeByKey<T>(
  localItems: T[],
  remoteItems: T[],
  getKey: (item: T) => string,
  chooseWinner: (a: T, b: T) => T
): T[] {
  const map = new Map<string, T>();
  for (const item of remoteItems) {
    map.set(getKey(item), item);
  }
  for (const item of localItems) {
    const k = getKey(item);
    const prev = map.get(k);
    map.set(k, prev ? chooseWinner(prev, item) : item);
  }
  return Array.from(map.values());
}

/**
 * Hợp nhất hai bản sao lưu theo hướng bảo toàn tiến độ mới hơn ở cả hai thiết bị,
 * không ghi đè dữ liệu mới bằng dữ liệu cũ và loại bỏ hoàn toàn blob âm thanh.
 */
export function mergeBackups(local: BackupPayload, remote: BackupPayload): BackupPayload {
  const preferences = mergeByKey(
    local.data.preferences,
    remote.data.preferences,
    (p) => p.id,
    (a, b) => (parseTimeMs(b.updatedAt) >= parseTimeMs(a.updatedAt) ? b : a)
  );

  const fsrsCards = mergeByKey(
    local.data.fsrsCards,
    remote.data.fsrsCards,
    (c) => c.key,
    (a, b) => {
      const diff = parseTimeMs(b.lastReviewAt) - parseTimeMs(a.lastReviewAt);
      if (diff !== 0) return diff > 0 ? b : a;
      if (b.reps !== a.reps) return b.reps > a.reps ? b : a;
      return b.stability >= a.stability ? b : a;
    }
  );

  const errors = mergeByKey(
    local.data.errors,
    remote.data.errors,
    (e) => e.id,
    (a, b) => {
      const aTime = Math.max(parseTimeMs(a.detectedAt), parseTimeMs(a.nextReviewAt));
      const bTime = Math.max(parseTimeMs(b.detectedAt), parseTimeMs(b.nextReviewAt));
      const newer = bTime >= aTime ? b : a;
      return {
        ...newer,
        occurrences: Math.max(a.occurrences, b.occurrences)
      };
    }
  );

  const placements = mergeByKey(
    local.data.placements,
    remote.data.placements,
    (p) => p.id,
    (a, b) => (parseTimeMs(b.takenAt) >= parseTimeMs(a.takenAt) ? b : a)
  );

  const lessonProgress = mergeByKey(
    local.data.lessonProgress,
    remote.data.lessonProgress,
    (l) => l.lessonId,
    (a, b) => {
      const steps = Array.from(new Set([...a.completedSteps, ...b.completedSteps])).sort(
        (x, y) => x - y
      );
      const completedAt =
        a.completedAt && b.completedAt
          ? parseTimeMs(a.completedAt) <= parseTimeMs(b.completedAt)
            ? a.completedAt
            : b.completedAt
          : a.completedAt ?? b.completedAt;
      const bNewer = parseTimeMs(b.lastStudiedAt) >= parseTimeMs(a.lastStudiedAt);
      const [older, newer] = bNewer ? [a, b] : [b, a];
      // Word groups and parts finished on either device stay finished; the place in the lesson is the newer one's.
      const sections = a.completedSections || b.completedSections
        ? { completedSections: Array.from(new Set([...(a.completedSections ?? []), ...(b.completedSections ?? [])])) }
        : {};
      const positions = a.sectionPositions || b.sectionPositions
        ? { sectionPositions: { ...older.sectionPositions, ...newer.sectionPositions } }
        : {};
      return {
        ...newer,
        ...sections,
        ...positions,
        completedSteps: steps,
        currentStep: Math.max(a.currentStep, b.currentStep),
        score: Math.max(a.score, b.score),
        completedAt,
        lastStudiedAt: newer.lastStudiedAt
      };
    }
  );

  const hanziPractice = mergeByKey(
    local.data.hanziPractice,
    remote.data.hanziPractice,
    (h) => `${h.char}|${h.mode}|${h.practicedAt}`,
    (a, b) => (b.completed && !a.completed ? b : a)
  ).map(({ id: _omit, ...rest }) => rest);

  const writingSubmissions = mergeByKey(
    local.data.writingSubmissions,
    remote.data.writingSubmissions,
    (w) => w.id,
    (a, b) => (parseTimeMs(b.updatedAt) >= parseTimeMs(a.updatedAt) ? b : a)
  );

  const readingHistory = mergeByKey(
    local.data.readingHistory,
    remote.data.readingHistory,
    (r) => r.passageId,
    (a, b) => {
      const highlightMap = new Map<string, { sentenceIndex: number; text: string; note?: string }>();
      for (const h of [...a.highlights, ...b.highlights]) {
        highlightMap.set(`${h.sentenceIndex}|${h.text}`, h);
      }
      const newer = parseTimeMs(b.lastReadAt) >= parseTimeMs(a.lastReadAt) ? b : a;
      return {
        ...newer,
        completed: a.completed || b.completed,
        quizScore: Math.max(a.quizScore, b.quizScore),
        highlights: Array.from(highlightMap.values())
      };
    }
  );

  const examAttempts = mergeByKey(
    local.data.examAttempts,
    remote.data.examAttempts,
    (ex) => ex.id,
    (a, b) => (parseTimeMs(b.takenAt) >= parseTimeMs(a.takenAt) ? b : a)
  );

  const externalListening = mergeByKey(
    local.data.externalListening,
    remote.data.externalListening,
    (el) => el.id,
    (a, b) => (parseTimeMs(b.recordedAt) >= parseTimeMs(a.recordedAt) ? b : a)
  );

  const customDictionary = mergeByKey(
    local.data.customDictionary,
    remote.data.customDictionary,
    (cd) => cd.id,
    (a, b) => (parseTimeMs(b.createdAt) >= parseTimeMs(a.createdAt) ? b : a)
  );

  const notes = mergeByKey(
    local.data.notes,
    remote.data.notes,
    (n) => n.id,
    (a, b) => (parseTimeMs(b.updatedAt) >= parseTimeMs(a.updatedAt) ? b : a)
  );

  const bookmarks = mergeByKey(
    local.data.bookmarks,
    remote.data.bookmarks,
    (bm) => bm.id,
    (a, b) => (parseTimeMs(b.createdAt) >= parseTimeMs(a.createdAt) ? b : a)
  );

  const studyLogs = mergeByKey(
    local.data.studyLogs,
    remote.data.studyLogs,
    (s) =>
      `${s.dateKey}|${s.module}|${s.skillDimension ?? ""}|${s.minutes}|${s.itemsReviewed}|${s.correctCount}`,
    (a) => a
  ).map(({ id: _omit, ...rest }) => rest);

  const speakingSessions = mergeByKey<SpeakingSessionSummary>(
    local.data.speakingSessions ?? [],
    remote.data.speakingSessions ?? [],
    (sp) => sp.id,
    (a, b) => (parseTimeMs(b.createdAt) >= parseTimeMs(a.createdAt) ? b : a)
  );

  const userTemplates = mergeByKey(
    local.data.userTemplates ?? [],
    remote.data.userTemplates ?? [],
    (t) => t.id,
    (a, b) => {
      const winner = parseTimeMs(b.updatedAt) >= parseTimeMs(a.updatedAt) ? b : a;
      const versionMap = new Map<string, { savedAt: string; zh: string; pinyin: string; vi: string; notes: string }>();
      for (const v of [...a.previousVersions, ...b.previousVersions]) {
        versionMap.set(`${v.savedAt}|${v.zh}`, v);
      }
      return {
        ...winner,
        previousVersions: Array.from(versionMap.values()).sort((x, y) =>
          y.savedAt.localeCompare(x.savedAt)
        )
      };
    }
  );

  const contentStates = mergeByKey(
    local.data.contentStates ?? [],
    remote.data.contentStates ?? [],
    (s) => s.key,
    (a, b) => {
      const winner = parseTimeMs(b.updatedAt) >= parseTimeMs(a.updatedAt) ? b : a;
      return {
        ...winner,
        bookmarked: a.bookmarked || b.bookmarked,
        wantRevisit: a.wantRevisit || b.wantRevisit
      };
    }
  );

  const offlinePacks = mergeByKey(
    local.data.offlinePacks ?? [],
    remote.data.offlinePacks ?? [],
    (p) => p.packId,
    (a, b) => (parseTimeMs(b.downloadedAt) >= parseTimeMs(a.downloadedAt) ? b : a)
  );

  const grammarProgress = mergeByKey(
    local.data.grammarProgress ?? [],
    remote.data.grammarProgress ?? [],
    (g) => g.grammarId,
    (a, b) => {
      const winner = parseTimeMs(b.updatedAt) >= parseTimeMs(a.updatedAt) ? b : a;
      return {
        ...winner,
        saved: a.saved || b.saved,
        practiceAttempts: Math.max(a.practiceAttempts, b.practiceAttempts),
        practiceCorrect: Math.max(a.practiceCorrect, b.practiceCorrect),
        competencies: {
          recognized: a.competencies.recognized || b.competencies.recognized,
          understoodMeaning: a.competencies.understoodMeaning || b.competencies.understoodMeaning,
          choseUsageCorrectly: a.competencies.choseUsageCorrectly || b.competencies.choseUsageCorrectly,
          builtOwnSentence: a.competencies.builtOwnSentence || b.competencies.builtOwnSentence,
          distinguishedSimilar: a.competencies.distinguishedSimilar || b.competencies.distinguishedSimilar,
          usedInDialogue: a.competencies.usedInDialogue || b.competencies.usedInDialogue
        }
      };
    }
  );

  const personalVocab = mergeByKey(
    local.data.personalVocab ?? [],
    remote.data.personalVocab ?? [],
    (pv) => pv.entityKey,
    (a, b) => {
      const winner = parseTimeMs(b.updatedAt) >= parseTimeMs(a.updatedAt) ? b : a;
      const sentMap = new Map<string, { id: string; zh: string; pinyin?: string; vi?: string; createdAt: string }>();
      for (const s of [...a.ownSentences, ...b.ownSentences]) {
        sentMap.set(s.id, s);
      }
      return {
        ...winner,
        isHard: a.isHard || b.isHard,
        priorityLearn: a.priorityLearn || b.priorityLearn,
        customMnemonic: winner.customMnemonic || (a.customMnemonic || b.customMnemonic),
        personalNote: winner.personalNote || (a.personalNote || b.personalNote),
        savedExampleIds: Array.from(new Set([...a.savedExampleIds, ...b.savedExampleIds])),
        customTags: Array.from(new Set([...a.customTags, ...b.customTags])),
        ownSentences: Array.from(sentMap.values())
      };
    }
  );

  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    appName: "HanPath",
    data: {
      preferences,
      fsrsCards,
      errors,
      placements,
      lessonProgress,
      hanziPractice,
      writingSubmissions,
      readingHistory,
      examAttempts,
      externalListening,
      customDictionary,
      notes,
      bookmarks,
      studyLogs,
      ...(speakingSessions.length > 0 ? { speakingSessions } : {}),
      ...(userTemplates.length > 0 ? { userTemplates } : {}),
      ...(contentStates.length > 0 ? { contentStates } : {}),
      ...(offlinePacks.length > 0 ? { offlinePacks } : {}),
      ...(grammarProgress.length > 0 ? { grammarProgress } : {}),
      ...(personalVocab.length > 0 ? { personalVocab } : {})
    }
  };
}
