# Tiến độ tái cấu trúc từ vựng, chữ Hán và chương trình HSK 1-6 (VC01-VC20)

| Cột mốc | Nội dung | Trạng thái | Ghi chú kiểm chứng |
| :--- | :--- | :--- | :--- |
| VC01 | Kiểm toán toàn diện baseline | Hoàn tất | [VC_BASELINE_AUDIT.md](./VC_BASELINE_AUDIT.md) + `.cache/vc_batches/vc01_audit_stats.json` |
| VC02 | Nghiên cứu chương trình & Coverage Manifest + Homograph Audit | Hoàn tất | `public/data/curriculum/coverage-manifest.json` (5.400/5.400 khớp đề cương) + `.cache/vc_batches/homograph_audit.json` (64 nhóm / 130 mục) |
| VC03 | Thiết kế lại chương trình theo chủ đề HSK 1-6 | Hoàn tất | 258 bài học cốt lõi (HSK 1: 10-14 từ, HSK 2: 12-15, HSK 3: 15-20, HSK 4: 18-24, HSK 5: 20-26, HSK 6: 22-27) + 37 bài ôn tập & chuyển tiếp = 295 đơn vị; 5.400/5.400 từ, 1.940/1.940 chữ, 571/571 ngữ pháp, 300/300 ánh xạ legacy |
| VC04 | Chuẩn hóa Schema, Loader, Coverage Engine & Quality Gate | Hoàn tất | `src/domain/schemas/index.ts`, `vocabCoverageEngine.ts`, `lessonLoader.ts`, `hanziLoader.ts`, `validate_vocab_curriculum.py`, regression fixtures (4/4 test đạt) |
| VC05 | Pilot chất lượng 6 cấp HSK 1-6 | Hoàn tất | 172 chữ Hán, 116 từ vựng, 6 bài học 10 phần (`c-1-06..c-6-06`: Reading 109-691 chữ Hán, Listening TTS, Speaking 7 câu/bài, Writing & Drills) đạt 100% Python Gate & Zod |
| VC06 | Phân tích cấu tạo 1.940 chữ Hán & mẹo ghi nhớ | Hoàn tất | `public/data/hanzi/hsk-all.json`: 1.940/1.940 chữ Hán đạt Python Quality Gate & Zod |
| VC07 | Mạng lưới họ chữ & họ từ | Hoàn tất | `hanzi/component-families.json` (268 họ chữ) & `vocab/word-families.json` (239 họ từ, liên kết 1.636 từ) đạt Quality Gate & Zod |
| VC08 | Hoàn thiện HSK 1 | Hoàn tất | 300/300 từ vựng (`task-531`) & 25/25 bài học 10 phần (`task-536`) đạt 100% Python Gate + Independent Auditor |
| VC09 | Hoàn thiện HSK 2 | Hoàn tất | 200/200 từ vựng (`task-537`) & 15/15 bài học 10 phần (`task-569`) đạt 100% Python Gate + Independent Auditor |
| VC10 | Hoàn thiện HSK 3 | Hoàn tất | 500/500 từ vựng (`task-575`) & 28/28 bài học 10 phần (`task-626`) đạt 100% Python Gate + Independent Auditor |
| VC11 | Hoàn thiện HSK 4 | Hoàn tất | 1.000/1.000 từ vựng (`task-610`) & 48/48 bài học 10 phần (`task-627`) đạt 100% Python Gate + Independent Auditor |
| VC12 | Hoàn thiện HSK 5 | Hoàn tất | 1.600/1.600 từ vựng (`task-636`) & 70/70 bài học 10 phần (`task-650`) đạt 100% Python Gate + Independent Auditor |
| VC13 | Hoàn thiện HSK 6 | Hoàn tất | 1.800/1.800 từ vựng (`task-642`) & 72/72 bài học 10 phần (`task-656`) đạt 100% Python Gate + Independent Auditor |
| VC14 | Hoàn thiện bài ôn tập tích lũy & chuyển tiếp + tổng hợp dữ liệu | Hoàn tất | 37/37 bài ôn tập & chuyển tiếp (`task-686`), tổng hợp **295 đơn vị học** (`258` cốt lõi + `37` ôn tập/chuyển tiếp), **5.400 mục từ**, **1.940 chữ Hán**, **268 họ chữ**, **239 họ từ**, **16.200 câu ví dụ độc nhất**; đạt 100% 5 bộ kiểm định (`82.836` câu Pinyin 0 lỗi) |
| VC15 | Sổ tay cá nhân, Dexie v4 & Migration an toàn | Hoàn tất | `hanpathDb.ts` (Dexie v4), `curriculumMigration.ts` di chuyển an toàn tiến độ `l-*` sang `c-*`, sổ tay cá nhân & custom mnemonic lưu cục bộ |
| VC16 | Nâng cấp UI Vocabulary Academy, Hanzi Lab, Lesson Player & PDF | Hoàn tất | `VocabularyAcademyPage.tsx` (Deep Analysis 5 tab, họ từ, sổ tay cá nhân), `HanziLabPage.tsx` (`CharacterBreakdownView` tách nhãn cấu tạo xác minh vs mẹo liên tưởng), `LessonPlayerPage.tsx` (3 chế độ học, nhảy 10 phần) & 12 mẫu A4 PDF (`pdfWorkbook`) |
| VC17 | Tích hợp Grammar, Playbook, Search & Offline Packs | Hoàn tất | Tích hợp 571 điểm Grammar Academy vào 295 đơn vị học, xây dựng `search/index-core.json` (6.846 mục), `search/index-media.json` (2.931 mục), `featured-today.json` & gói học liệu HSK 1-6 < 13,2 MiB/tệp |
| VC18 | Kiểm toán nội dung độc lập toàn bộ 6 cấp | Hoàn tất | Hai kiểm toán viên độc lập rà soát toàn diện HSK 1-6; vá triệt để trên 1.940 chữ Hán, họ chữ `工`/`尧`, 5.400 từ vựng (`homographIndex`, `pinyinNumbered`, phồn thể) và 239 tệp bài học; 5 bộ kiểm định đạt 0 lỗi (`82.833` câu Pinyin) |
| VC19 | Kiểm thử tự động, hồi quy migration & responsive E2E | Hoàn tất | `npm run lint` (0 lỗi), `npm run validate:all` (`33/33` tệp, `94/94` tests), `npx playwright test --workers=2` (`22/22` tests đạt qua cả `vocab-curriculum.spec.ts` & bộ hồi quy trên mobile/desktop light/dark) |
| VC20 | Build production, Git commit/push, Cloudflare Workers deploy & Báo cáo cuối | Hoàn tất | Build `dist/` (`3.996` tệp, tệp lớn nhất `13,49 MiB`, `dist/sw.js` hợp lệ), hoàn thành [VC_ACCEPTANCE_REPORT.md](./VC_ACCEPTANCE_REPORT.md), commit/push `main` (`179528d`), deploy `https://hanpath.hanpath.workers.dev/` (Version `3985836e-11d6-44ee-82df-31a2db309c97`) & kiểm chứng live HTTP `200`/`401` |
