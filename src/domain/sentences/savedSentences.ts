import type { HanPathDatabase, UserTemplateRecord } from "@db/hanpathDb";
import type { HskLevel } from "@domain/schemas";

/**
 * Saved sentences live in the existing userTemplates table (category "sentence"), which is
 * already part of backup, merge and sync. Unsaving archives the row instead of deleting it,
 * so a merge from another device cannot bring a removed sentence back silently.
 */
export type SavedMark = "hay" | "khó";
export interface SentenceToSave { id: string; zh: string; py: string; vi: string; level: HskLevel; from?: string }

export const savedSentenceKey = (sentenceId: string) => "sentence:" + sentenceId;

export async function saveSentence(database: HanPathDatabase, s: SentenceToSave, mark: SavedMark, now = new Date().toISOString()) {
  const id = savedSentenceKey(s.id);
  await database.transaction("rw", database.userTemplates, async () => {
    const old = await database.userTemplates.get(id);
    const row: UserTemplateRecord = {
      id, sourceTemplateId: s.id, category: "sentence", hskLevel: s.level, titleVi: s.from ?? "Câu đã lưu",
      zh: s.zh, pinyin: s.py, vi: s.vi, notes: mark, customSlots: [], familiarWords: [],
      isFavorite: mark === "hay", isFallback: false, archived: false,
      previousVersions: old?.previousVersions ?? [], createdAt: old?.createdAt ?? now, updatedAt: now
    };
    await database.userTemplates.put(row);
  });
}

export async function unsaveSentence(database: HanPathDatabase, sentenceId: string, now = new Date().toISOString()) {
  const id = savedSentenceKey(sentenceId);
  const old = await database.userTemplates.get(id);
  if (old && !old.archived) await database.userTemplates.put({ ...old, archived: true, updatedAt: now });
}

export async function listSavedSentences(database: HanPathDatabase) {
  const rows = await database.userTemplates.where("category").equals("sentence").toArray();
  return rows.filter((r) => !r.archived && r.id.startsWith("sentence:")).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function savedMarks(database: HanPathDatabase, ids: string[]): Promise<Record<string, SavedMark>> {
  const rows = await database.userTemplates.bulkGet(ids.map(savedSentenceKey));
  const out: Record<string, SavedMark> = {};
  rows.forEach((r, i) => { if (r && !r.archived && (r.notes === "hay" || r.notes === "khó")) out[ids[i]!] = r.notes; });
  return out;
}
