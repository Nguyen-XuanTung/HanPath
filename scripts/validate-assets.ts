import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { VisualAssetSchema } from "../src/domain/schemas/index.ts";

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, "public");
const MANIFEST_PATH = path.join(ROOT, "ASSET_MANIFEST.json");

function main(): void {
  if (!fs.existsSync(MANIFEST_PATH)) {
    console.log("[validate-assets] Chưa có ASSET_MANIFEST.json (chạy từ M27).");
    return;
  }

  const raw = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8")) as {
    assets?: unknown[];
  };
  const items = Array.isArray(raw) ? raw : (raw.assets ?? []);

  const seenIds = new Set<string>();
  const seenPaths = new Set<string>();
  const seenHashes = new Set<string>();
  const errors: string[] = [];

  for (const entry of items) {
    const parsed = VisualAssetSchema.safeParse(entry);
    if (!parsed.success) {
      errors.push(`Schema lỗi: ${JSON.stringify(parsed.error.issues.slice(0, 2))}`);
      continue;
    }

    const asset = parsed.data;
    if (seenIds.has(asset.id)) errors.push(`Trùng asset ID: ${asset.id}`);
    if (seenPaths.has(asset.path)) errors.push(`Trùng đường dẫn: ${asset.path}`);
    if (seenHashes.has(asset.sha256)) errors.push(`Trùng mã băm SHA-256 ở tài nguyên: ${asset.id}`);
    seenIds.add(asset.id);
    seenPaths.add(asset.path);
    seenHashes.add(asset.sha256);

    if (asset.path.startsWith("http://") || asset.path.startsWith("https://")) {
      errors.push(`Cấm dùng hotlink ngoài trong path: ${asset.path}`);
      continue;
    }

    const diskPath = path.join(PUBLIC_DIR, asset.path.replace(/^\/+/, ""));
    if (!fs.existsSync(diskPath)) {
      errors.push(`Thiếu tệp trên đĩa: ${asset.path}`);
      continue;
    }

    const buf = fs.readFileSync(diskPath);
    if (buf.length < 32) {
      errors.push(`Tệp hình ảnh bị rỗng/lỗi: ${asset.path}`);
      continue;
    }

    const actualSha = crypto.createHash("sha256").update(buf).digest("hex");
    if (actualSha !== asset.sha256) {
      errors.push(`Sai lệch SHA-256 tại ${asset.path}`);
    }

    if (asset.mediaType === "image/webp") {
      const riff = buf.subarray(0, 4).toString("ascii");
      const webp = buf.subarray(8, 12).toString("ascii");
      if (riff !== "RIFF" || webp !== "WEBP") {
        errors.push(`Sai header WebP tại ${asset.path}`);
      }
    } else if (asset.mediaType === "image/svg+xml") {
      const txt = buf.toString("utf8");
      if (!txt.includes("<svg") || !txt.includes("</svg>")) {
        errors.push(`SVG không hợp lệ tại ${asset.path}`);
      }
    }

    if (errors.length >= 25) break;
  }

  if (errors.length > 0) {
    console.error(`[validate-assets] Phát hiện ${errors.length} lỗi:`);
    for (const e of errors) console.error("  -", e);
    process.exit(1);
  }

  console.log(`[validate-assets] Đạt chuẩn: ${items.length} tài nguyên hình ảnh độc lập hợp lệ trên đĩa.`);
}

main();
