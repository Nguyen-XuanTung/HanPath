import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import type { IllustratedConversation } from "@domain/schemas";

const DATA_DIR = path.join(process.cwd(), "public", "data");

describe("Illustrated Conversation Studio (M29)", () => {
  it("provides at least 300 scenarios and 150 comics with unique assets and roleplay replies", () => {
    const items = JSON.parse(
      fs.readFileSync(path.join(DATA_DIR, "visual", "conversations.json"), "utf8")
    ) as IllustratedConversation[];

    const scenarios = items.filter((item) => item.kind === "scenario");
    const comics = items.filter((item) => item.kind === "comic");

    expect(scenarios.length).toBeGreaterThanOrEqual(300);
    expect(comics.length).toBeGreaterThanOrEqual(150);

    const uniquePaths = new Set(items.map((item) => item.assetPath));
    expect(uniquePaths.size).toBe(items.length);

    for (const item of items) {
      expect(item.id.length).toBeGreaterThan(3);
      expect(item.hskLevel).toBeGreaterThanOrEqual(1);
      expect(item.hskLevel).toBeLessThanOrEqual(6);
      expect(item.titleVi.length).toBeGreaterThan(3);
      expect(item.contextVi.length).toBeGreaterThan(5);
      expect(item.assetId.length).toBeGreaterThan(3);
      expect(item.assetPath.startsWith("/assets/conversations/")).toBe(true);
      expect(item.lines.length).toBeGreaterThanOrEqual(3);
      expect(item.expressionNotesVi.length).toBeGreaterThan(5);
      expect(item.question.options.length).toBeGreaterThanOrEqual(3);
      expect(item.roleplayPromptVi.length).toBeGreaterThan(5);
      expect(item.acceptedRoleplayReplies.length).toBeGreaterThanOrEqual(2);
    }
  });
});
