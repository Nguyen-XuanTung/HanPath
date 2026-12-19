# HanPath: ghi chú cho Claude

Ứng dụng học tiếng Trung cá nhân cho một sinh viên Việt Nam. Local-first (React 19 + Vite + Dexie/IndexedDB + PWA), triển khai Cloudflare Workers. Mục tiêu: học dễ hơn, nhớ lâu hơn, đọc và nói nhiều hơn. Không thêm tính năng chỉ để trông to hơn.

## Git: mã thật nằm ở đâu (kiểm tra lại trước mỗi việc)

- `origin/main` = `039f404` (tag v3.0.0). Worktree này: `.cache/hanpath-4.0`. Việc 4.0 làm trên nhánh `feature/hanpath-4.0-learning` (điểm khôi phục: commit `39f2433`, nhánh `backup/hanpath-4.0-wip-20261219`).
- Checkout gốc `HanPath/` đang ở `main` cục bộ `2bd19bb`, **chậm 5 commit** so với remote. Đừng sửa ở đó.
- Worktree này có nhiều thay đổi **chưa commit** (Immersion, Lens, KnowledgeMap, VoicePractice, đồng bộ v4...). Đó là việc dở của chủ dự án: không xoá, không reset, không stash.
- Không commit, push, merge, deploy nếu chưa được duyệt. Push lên main có thể kích hoạt CI deploy.

## Bản đồ mã

- `src/App.tsx`: 44 tuyến. Điều hướng: `src/ui/layout/AppShell.tsx` (5 tab + menu khoảng 35 mục).
- Luồng học chính 3.0: `/hsk-hub` → `/hsk/:level` (`CurriculumCatalog`) → `/lessons/hp3-hN-NN` → `src/ui/components/curriculumV3/CourseLesson.tsx`. Có 5 phần: từ, ngữ pháp, hội thoại, đọc, luyện.
- Bộ nạp bài 3.0: `src/infrastructure/data/curriculumV3.ts` (chuẩn hoá nhiều dạng JSON shard).
- Bài cũ `l-*` (300) và `c-*` (295): `LessonPlayerPage.tsx` + `public/data/lessons/`. Ánh xạ sang 3.0 ở `src/domain/sync/curriculumV3Migration.ts`.
- Daily Chinese 9 bước (một lộ trình song song): `src/ui/components/DailyChineseSession.tsx`, `/study-plan?mode=daily`.
- FSRS: `src/domain/fsrs/`, trang `/review` (`DailyReviewPage.tsx`). Trong bài 3.0, nút "Xong nhóm này" tạo đúng 1 thẻ `meaning_recall` cho mỗi từ chưa có thẻ (`src/domain/fsrs/learnedWords.ts`). Không bao giờ ghi đè thẻ cũ.
- 4.0 (bản mẫu): học từ `src/ui/components/learn/` (WordStudy, HanziLayers, GrammarFocus, ReadAloud, speech.ts), `/practice` (đọc liên tục), `/word/:id`, `/words/:setId`. Ngân hàng câu `public/data/sentences/` do `node scripts/build-sentence-bank.ts` sinh ra. Lớp phủ bài viết tay: `public/data/curriculum/v4/` (hiện có hp3-h1-01, hp3-h2-05).
- Sổ tay đọc + thẻ FSRS: `src/domain/reader/save.ts` (`saveReadingEncounter`). Reader: `src/ui/components/reader/InteractiveReader.tsx`.
- TTS: `AudioButton` trong `src/ui/components/Primitives.tsx` (Web Speech, zh-CN, mỗi lần một câu). Không có audio thu sẵn.
- DB: `src/db/hanpathDb.ts` (Dexie, tên `hanpath_db`). Sao lưu: `src/db/backup.ts`. Đồng bộ: `src/infrastructure/sync/`, `worker/`.

## Dữ liệu (public/data, khoảng 281 MB; đừng đọc cả file vào context, hãy dùng script)

- `vocab/hskN.json`: 5.400 từ. Trường chính: senses[], examples[] (thường 3 câu: simple/conversational/extended), basicExample, compoundAnalysis, memoryTipVi, hanViet, hanVietWarning, usageDetails, nearSynonyms, collocationItems.
- `hanzi/hsk-all.json`: 1.940 chữ. Gồm decomposition, etymologyType/Confidence, etymologyNoteVi, pedagogicalMnemonic, phonetic/semanticComponent.
- `grammar/`: `hsk1-6.json` (571 mục), `handbook-hskN.json` (usages, khoảng 6–10 câu/điểm, dialogues, selfApplyFrames), `exercises-hskN.json`, `comparisons.json`.
- `curriculum/v3/hskN.json`: 95 bài (15×5 + 20). Mỗi bài rất mỏng: khoảng 3–4 lượt thoại, khoảng 3 câu đọc, 1 câu ví dụ ngữ pháp, 2–3 bài tập.
- `stories-v3/`: 900 truyện. Văn tự nhiên hơn, nhưng 840 truyện `graded:false`, pinyin máy.
- `readings.json`: 432 bài. **Lặp khuôn nặng** (3.536 câu, chỉ 833 câu riêng biệt). Không dùng làm nguồn mẫu.
- Mọi `provenance.verificationStatus` = `automated_checked`. Chưa có người bản ngữ thẩm định.

## Bảo toàn tiến độ (bắt buộc)

- Không đổi ID từ, chữ, câu, bài, ngữ pháp (`v-*`, `hp3-*`, `l-*`, `c-*`, `gram-*`, `syl-g-*`, ID câu `v-N-exK`).
- Không xoá hay ghi đè bảng `fsrsCards`, `notes`, `bookmarks`, `personalVocab`, `lessonProgress`. Migration phải nằm trong transaction, chạy lại phải cho cùng kết quả.
- Thử nghiệm bằng hồ sơ trình duyệt mới, cổng khác production. Không đụng D1 production hay cấu hình Cloudflare.

## Lệnh

- `npm run dev` (5173). Nếu cần cổng riêng: `node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 43271 --strictPort`.
- `npm run typecheck`, `npm test` (vitest), `npm run test:e2e` (preview cổng 43193), `npm run validate:all`.
- Vitest trên máy này: chạy từ `C:/Users/...` (ổ C viết hoa). Nếu cwd là `c:/...`, cả 69 tệp lỗi "Cannot read properties of undefined (reading 'config')".
- Ghi chú: `npx tsx -e` từng bị treo trên máy này. Dùng Python cho script thống kê dữ liệu.

## Quy chuẩn học liệu tiếng Trung

- Tách bốn thứ: cấu tạo chữ hiện đại, nguồn gốc lịch sử (phải có nguồn), cách hình vị tạo nghĩa từ, mẹo liên tưởng (ghi rõ là mẹo).
- Không tách nghĩa gượng ép từ vay mượn, thành ngữ, từ không suy được nghĩa (东西, 沙发...).
- Pinyin: thống nhất biến điệu 一/不. Dữ liệu hiện trộn lẫn, ví dụ `bù` trước thanh 4 xuất hiện khoảng 391 lần, `yī bēi`. Thanh nhẹ đúng. Tên riêng viết hoa.
- Câu ví dụ phải đúng cấp: câu đầu tiên của từ chỉ nên dùng từ cùng cấp trở xuống.
- Đánh dấu bẫy Hán Việt (`hanVietWarning`). Hiện chỉ có 31/5.400 từ, ví dụ 手段 vẫn chưa có.
- Không ghi "đã được bản ngữ thẩm định" khi chưa có người thật duyệt.

## Mở file nào cho việc gì

- Sửa luồng học từ: `CourseLesson.tsx`, `ChapterReferences.tsx`, `curriculumV3.ts`.
- Ngữ pháp: `src/ui/components/grammar/`, `GrammarAcademyPage.tsx`, `grammar/handbook-*.json`.
- Ôn tập: `src/domain/fsrs/`, `DailyReviewPage.tsx`, `reader/save.ts`.
- Đọc/truyện: `InteractiveReader.tsx`, `StoryLibraryPage.tsx`, `src/infrastructure/data/storyV3.ts`.
- Nhật ký khảo sát và bước tiếp theo: `.ai-local/work.log`.
