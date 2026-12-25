import type { BookmarkRecord, HanPathDatabase } from "@db/hanpathDb";

/**
 * All bookmarks, newest first. The bookmarks store indexes id, entityType, entityId and collection only, so
 * ordering by createdAt in Dexie throws a SchemaError; the list is small and is sorted here instead.
 */
export async function listBookmarks(database: HanPathDatabase): Promise<BookmarkRecord[]> {
  const rows = await database.bookmarks.toArray();
  return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
}
