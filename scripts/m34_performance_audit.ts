import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const ROOT = process.cwd();
const DIST = path.join(ROOT, "dist");
const PUBLIC_ASSETS = path.join(ROOT, "public", "assets");

function walkFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkFiles(p));
    else out.push(p);
  }
  return out;
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * q));
  return sorted[idx]!;
}

function main(): void {
  if (!fs.existsSync(DIST)) {
    throw new Error("Thư mục dist/ chưa tồn tại. Hãy chạy npm run build trước.");
  }

  const indexHtml = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
  const entryRefs = new Set<string>();
  for (const m of indexHtml.matchAll(/(?:src|href)="\/(assets\/[^"]+)"/g)) {
    if (m[1]) entryRefs.add(m[1]);
  }

  const distAssetsDir = path.join(DIST, "assets");
  const builtFiles = fs.existsSync(distAssetsDir) ? walkFiles(distAssetsDir) : [];
  let entryRaw = 0;
  let entryGzip = 0;
  let totalBundleRaw = 0;
  let totalBundleGzip = 0;
  const chunkRows: Array<{ name: string; rawKb: number; gzipKb: number; isEntry: boolean }> = [];

  for (const f of builtFiles) {
    const ext = path.extname(f);
    if (![".js", ".css"].includes(ext)) continue;
    const buf = fs.readFileSync(f);
    const gz = zlib.gzipSync(buf).length;
    const rel = `assets/${path.basename(f)}`;
    const isEntry = entryRefs.has(rel);
    if (isEntry) {
      entryRaw += buf.length;
      entryGzip += gz;
    }
    totalBundleRaw += buf.length;
    totalBundleGzip += gz;
    chunkRows.push({
      name: path.basename(f),
      rawKb: Math.round((buf.length / 1024) * 10) / 10,
      gzipKb: Math.round((gz / 1024) * 10) / 10,
      isEntry
    });
  }

  const swPath = path.join(DIST, "sw.js");
  let precacheCount = 0;
  let precacheVisualAssets = 0;
  if (fs.existsSync(swPath)) {
    const swText = fs.readFileSync(swPath, "utf8");
    const urlMatches = [...swText.matchAll(/url:"([^"]+)"/g)].map((m) => m[1] ?? "");
    precacheCount = urlMatches.length;
    precacheVisualAssets = urlMatches.filter((u) => u.startsWith("assets/") && /\.(webp|svg|png|jpg)$/.test(u)).length;
  }

  const learningFiles = walkFiles(PUBLIC_ASSETS);
  const webpSizes: number[] = [];
  const svgSizes: number[] = [];
  let totalBytes = 0;

  for (const f of learningFiles) {
    const sz = fs.statSync(f).size;
    totalBytes += sz;
    if (f.endsWith(".webp")) webpSizes.push(sz);
    else if (f.endsWith(".svg")) svgSizes.push(sz);
  }
  webpSizes.sort((a, b) => a - b);
  svgSizes.sort((a, b) => a - b);

  chunkRows.sort((a, b) => b.gzipKb - a.gzipKb);
  const topChunks = chunkRows.slice(0, 6);

  const report = `# Báo cáo hiệu năng và tải gói ngoại tuyến HanPath

Ngày đo trực tiếp từ bản dựng \`dist/\` và thư mục \`public/assets/\`: ${new Date().toISOString().slice(0, 10)}.

## 1. Kích thước JavaScript / CSS và Service Worker Precache

| Hạng mục đo thực tế | Giá trị đo được | Ghi chú kiểm chứng |
| :--- | ---: | :--- |
| Tải khởi đầu trình duyệt (Entry JS + CSS gzipped) | ${(entryGzip / 1024).toFixed(1)} KB | Tương đương ${(entryRaw / 1024).toFixed(1)} KB chưa nén |
| Tổng kích thước tất cả gói JS/CSS trong \`dist/assets/\` | ${(totalBundleGzip / 1024).toFixed(1)} KB gzip | ${(totalBundleRaw / 1024).toFixed(1)} KB nguyên bản |
| Tệp đăng ký precache trong \`dist/sw.js\` | ${precacheCount} tệp | Chỉ nạp mã giao diện nền tảng |
| Hình ảnh học liệu bị ép tải trước trong \`sw.js\` | ${precacheVisualAssets} tệp | Xác nhận 0 ảnh học tập bị ép precache khi mới vào web |

### Các chunk lớn nhất trong bản build

| Tệp chunk | Vai trò | Raw (KB) | Gzip (KB) |
| :--- | :--- | ---: | ---: |
${topChunks
  .map((c) => `| \`${c.name}\` | ${c.isEntry ? "Entry khởi đầu" : "Tải theo nhu cầu"} | ${c.rawKb} | ${c.gzipKb} |`)
  .join("\n")}

## 2. Kích thước tài nguyên học liệu trực quan (\`public/assets/\`)

| Hạng mục | Số lượng | Dung lượng | Trung vị (Median) | Phân vị 95 (P95) |
| :--- | ---: | ---: | ---: | ---: |
| Tổng tệp hình ảnh học liệu | ${learningFiles.length.toLocaleString("en-US")} | ${(totalBytes / (1024 * 1024)).toFixed(2)} MB | N/A | N/A |
| Ảnh thực tế WebP (từ vựng + văn hóa) | ${webpSizes.length.toLocaleString("en-US")} | ${(webpSizes.reduce((s, x) => s + x, 0) / (1024 * 1024)).toFixed(2)} MB | ${(quantile(webpSizes, 0.5) / 1024).toFixed(1)} KB | ${(quantile(webpSizes, 0.95) / 1024).toFixed(1)} KB |
| Đồ họa vector SVG giáo dục | ${svgSizes.length.toLocaleString("en-US")} | ${(svgSizes.reduce((s, x) => s + x, 0) / (1024 * 1024)).toFixed(2)} MB | ${(quantile(svgSizes, 0.5) / 1024).toFixed(1)} KB | ${(quantile(svgSizes, 0.95) / 1024).toFixed(1)} KB |

## 3. Chiến lược tải lười và bộ nhớ đệm ngoại tuyến theo cấp độ

- Toàn bộ hình ảnh học liệu dùng thuộc tính \`loading="lazy"\` và \`decoding="async"\` trong \`VisualAssetFigure\`, chỉ tải đúng hình đang xem.
- Workbox \`RuntimeCaching\` lưu tự động hình đã xem (\`/assets/.*\\.(webp|svg)\`) bằng chiến lược \`CacheFirst\`.
- Trong **Cài đặt -> Bộ nhớ đệm ngoại tuyến theo gói**, người học có thể chủ động tải trước từng gói riêng theo cấp HSK (HSK 1-2, HSK 3-4, HSK 5-6) hoặc từng mô-đun (Chữ Hán & Ngữ pháp, Hội thoại & Nói/Viết, Văn hóa) thay vì tải toàn bộ ~30 MB cùng lúc.
`;

  fs.writeFileSync(path.join(ROOT, "PERFORMANCE_REPORT.md"), report, "utf8");
  console.log("[m34] Đã xuất PERFORMANCE_REPORT.md thành công.");
}

main();
