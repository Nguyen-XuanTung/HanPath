import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const TARGET_DIRS = ["src", "server", "worker", "public/data"];
const ROOT_FILES = [
  "index.html",
  "README.md",
  "USER_GUIDE_VI.md",
  "CURRICULUM_MAP.md",
  "HSK_SYLLABUS_MAPPING.md",
  "CONTENT_SOURCES.md",
  "DATA_LICENSES.md",
  "CONTENT_COVERAGE_REPORT.md",
  "CONTENT_VALIDATION_REPORT.md",
  "ARCHITECTURE.md",
  "TEST_REPORT.md",
  "SECURITY_REVIEW.md",
  "FINAL_RELEASE_REPORT.md",
  "VISUAL_AND_PEDAGOGICAL_AUDIT.md",
  "VISUAL_CONTENT_COVERAGE.md",
  "IMAGE_CREDITS.md",
  "PEDAGOGICAL_QUALITY_REPORT.md",
  "PERFORMANCE_REPORT.md",
  "INDEPENDENT_QUALITY_AUDIT.md",
  "LEARNING_EXPERIENCE_REPORT.md",
  "EXAM_QUALITY_REPORT.md",
  "MEMORY_ENGINE_REPORT.md",
  "PLACEMENT_QUALITY_REPORT.md",
  "CHECKPOINT.md",
  "DEPLOYMENT_GUIDE_VI.md",
  "DEPLOYMENT_REPORT.md"
];

const EM_DASH = /\u2014/g;
const EN_DASH = /\u2013/g;
const EMOJI_REGEX = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const ASCII_VIETNAMESE_REGEX =
  /\b(Nghe hieu|Doc hieu|tieng Trung|nguoi Viet|De cuong|khong co|chuan HSK|Cau hoi|Bai tap|Tu vung|Ngu phap|hoan thanh|kiem tra)\b/i;

interface Violation {
  file: string;
  line: number;
  reason: string;
  snippet: string;
}

function walkFiles(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "dist" || entry.name === ".cache") continue;
      walkFiles(full, out);
    } else if (/\.(ts|tsx|json|md|html)$/i.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function checkFile(filePath: string): Violation[] {
  const violations: Violation[] = [];
  const raw = fs.readFileSync(filePath, "utf8");
  const lines = raw.split(/\r?\n/);
  const rel = path.relative(ROOT, filePath);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (EM_DASH.test(line)) {
      violations.push({
        file: rel,
        line: i + 1,
        reason: "Cấm sử dụng em dash (U+2014)",
        snippet: line.trim().slice(0, 100)
      });
    }
    if (EN_DASH.test(line)) {
      violations.push({
        file: rel,
        line: i + 1,
        reason: "Cấm sử dụng en dash (U+2013)",
        snippet: line.trim().slice(0, 100)
      });
    }
    if (EMOJI_REGEX.test(line)) {
      violations.push({
        file: rel,
        line: i + 1,
        reason: "Cấm sử dụng emoji trang trí",
        snippet: line.trim().slice(0, 100)
      });
    }
    if (ASCII_VIETNAMESE_REGEX.test(line)) {
      violations.push({
        file: rel,
        line: i + 1,
        reason: "Phát hiện cụm tiếng Việt không dấu",
        snippet: line.trim().slice(0, 100)
      });
    }
  }
  return violations;
}

function main() {
  const files: string[] = [];
  for (const d of TARGET_DIRS) {
    walkFiles(path.join(ROOT, d), files);
  }
  for (const doc of ROOT_FILES) {
    const full = path.join(ROOT, doc);
    if (fs.existsSync(full)) files.push(full);
  }

  const allViolations: Violation[] = [];
  for (const f of files) {
    allViolations.push(...checkFile(f));
  }

  if (allViolations.length > 0) {
    console.error(`[validate-no-slop] Phát hiện ${allViolations.length} vi phạm:`);
    for (const v of allViolations.slice(0, 50)) {
      console.error(`  ${v.file}:${v.line} -> ${v.reason}: ${v.snippet}`);
    }
    process.exit(1);
  }
  console.log(
    `[validate-no-slop] Đạt chuẩn: đã kiểm tra ${files.length} tệp, 0 em/en dash, 0 emoji, 0 tiếng Việt không dấu.`
  );
}

main();
