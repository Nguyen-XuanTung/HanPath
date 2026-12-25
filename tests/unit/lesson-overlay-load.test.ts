import { afterEach, describe, expect, it, vi } from "vitest";

// A lesson's overlay holds its word groups (with their ids, which progress is saved under), dialogues and
// grammar notes. When the overlay index cannot be fetched, the loader must say so: answering "this lesson has
// no overlay" makes the lesson open with other groups ("Nhóm 1") and record progress under other ids.
async function freshLoader(fetchImpl: (url: string) => Promise<Response>) {
  vi.resetModules();
  vi.stubGlobal("fetch", vi.fn(fetchImpl));
  return import("@infra/data/learnData");
}
const ok = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } }));
afterEach(() => { vi.unstubAllGlobals(); });

describe("loadLessonOverlay", () => {
  it("rejects when the overlay index cannot be loaded, for book and HSK 3.0 lessons", async () => {
    const { loadLessonOverlay } = await freshLoader(() => Promise.reject(new TypeError("Failed to fetch")));
    await expect(loadLessonOverlay("nhsk2026-h3-01")).rejects.toThrow();
    await expect(loadLessonOverlay("hp3-h1-01")).rejects.toThrow();
  });

  it("rejects on an HTTP error for the index", async () => {
    const { loadLessonOverlay } = await freshLoader(() => Promise.resolve(new Response("nope", { status: 503 })));
    await expect(loadLessonOverlay("nhsk2026-h3-01")).rejects.toThrow();
  });

  it("answers null only when the index loads and does not list the lesson", async () => {
    const { loadLessonOverlay } = await freshLoader((url) => ok({ lessons: url.includes("textbook-2026") ? ["nhsk2026-h3-02"] : ["hp3-h1-02"] }));
    expect(await loadLessonOverlay("nhsk2026-h3-01")).toBeNull();
    expect(await loadLessonOverlay("hp3-h1-01")).toBeNull();
  });

  it("tries the index again after a failure", async () => {
    let up = false;
    const { loadLessonOverlay } = await freshLoader((url) => {
      if (!up) return Promise.reject(new TypeError("Failed to fetch"));
      return url.endsWith("index.json") ? ok({ lessons: ["nhsk2026-h3-01"] }) : ok({ id: "nhsk2026-h3-01", reviewStatus: "x" });
    });
    await expect(loadLessonOverlay("nhsk2026-h3-01")).rejects.toThrow();
    up = true;
    expect((await loadLessonOverlay("nhsk2026-h3-01"))?.id).toBe("nhsk2026-h3-01");
  });
});
