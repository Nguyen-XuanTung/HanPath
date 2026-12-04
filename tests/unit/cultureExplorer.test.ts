import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import type { CultureExplorerItem, VisualAsset } from "@domain/schemas";

const DATA_DIR = path.join(process.cwd(), "public", "data");
const PUBLIC_DIR = path.join(process.cwd(), "public");

describe("Chinese Culture Explorer (M32)", () => {
  it("provides >= 200 verified real WebP photographs across 14 domains with unique sha256", () => {
    const items = JSON.parse(
      fs.readFileSync(path.join(DATA_DIR, "visual", "culture.json"), "utf8")
    ) as CultureExplorerItem[];
    const manifest = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "ASSET_MANIFEST.json"), "utf8")
    ) as { assets: VisualAsset[] };

    expect(items.length).toBeGreaterThanOrEqual(200);
    const domains = new Set(items.map((i) => i.domain));
    expect(domains.size).toBe(14);

    const byId = new Map(manifest.assets.map((a) => [a.id, a]));
    const cultureShas = new Set<string>();

    for (const item of items) {
      expect(item.assetPath.startsWith("/assets/culture/")).toBe(true);
      expect(item.assetPath.endsWith(".webp")).toBe(true);
      const asset = byId.get(item.assetId);
      expect(asset).toBeDefined();
      expect(asset?.mediaType).toBe("image/webp");
      expect(asset?.category).toBe("culture");
      expect(asset?.author.length).toBeGreaterThan(0);
      expect(asset?.license.length).toBeGreaterThan(0);
      if (asset) cultureShas.add(asset.sha256);

      const diskPath = path.join(PUBLIC_DIR, item.assetPath.replace(/^\//, ""));
      expect(fs.existsSync(diskPath)).toBe(true);
      expect(fs.statSync(diskPath).size).toBeGreaterThan(1024);
    }

    expect(cultureShas.size).toBe(items.length);
  });
});
