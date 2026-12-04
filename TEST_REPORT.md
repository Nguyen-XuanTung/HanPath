# Báo cáo kiểm thử toàn diện HanPath (M42)

Mọi kết quả dưới đây được ghi nhận trực tiếp từ lần chạy kiểm định cuối cùng ngày 2026-12-04 (`audit:reports`, `validate:assets`, `lint`, `typecheck`, `validate:no-slop`, `validate:content`, `validate:pinyin`, `npm test`, `npm run build`, `m34_performance_audit` và `npm run test:e2e`).

## 1. Tổng hợp kết quả kiểm thử tự động

| Hạng mục kiểm thử | Lệnh chạy | Kết quả quan sát |
| :--- | :--- | :--- |
| Kiểm tra quy tắc mã nguồn (ESLint) | `npm run lint` | Đạt (0 lỗi, 0 cảnh báo) |
| Kiểm tra kiểu TypeScript nghiêm ngặt | `npm run typecheck` | Đạt (0 lỗi) |
| Kiểm tra tài nguyên trực quan | `npm run validate:assets` | Đạt: 3.559 tài nguyên hình ảnh độc lập hợp lệ trên đĩa (0 tệp dư thừa) |
| Kiểm tra chống AI slop và dấu tiếng Việt | `npm run validate:no-slop` | Đạt (0 em/en dash, 0 emoji, 0 tiếng Việt mất dấu) |
| Kiểm định cấu trúc dữ liệu Zod | `npm run validate:content` | Đạt (19 tệp JSON hợp lệ, bao gồm `exam-unseen-assessment.json`, 0 ID trùng lặp) |
| Kiểm tra đối chiếu âm tiết `pypinyin` | `npm run validate:pinyin` | Đạt (16.780 câu tiếng Trung và Pinyin, 0 lỗi) |
| Kiểm thử đơn vị và tích hợp (Vitest) | `npm test` | Đạt: 22/22 tệp kiểm thử, 55/55 ca kiểm thử đạt |
| Xây dựng bản sản phẩm và PWA | `npm run build` | Đạt: sinh `dist/sw.js` với 14 mục precache (796.46 KB JS gzip, 0 ảnh học liệu bị ép precache) |
| Kiểm thử đầu cuối trên trình duyệt (Playwright) | `npm run test:e2e` | Đạt: 6/6 kịch bản đạt trên Chromium (desktop 1440x900 và mobile 375x812) |

## 2. Chi tiết 22 bộ kiểm thử đơn vị (Vitest: 55/55 đạt)

1. `tests/unit/syllabus.test.ts` (4 tests): Đối chiếu phiên bản HSK 3.0 (11/2025) tách biệt HSK 2.0.
2. `tests/unit/coverage.test.ts` (2 tests): Kiểm tra đúng 5.400 từ vựng (300/200/500/1.000/1.600/1.800), 1.940 chữ nhận diện, 700 chữ viết tay và 1.940 bộ nét viết offline.
3. `tests/unit/pinyinAndSegmentation.test.ts` (4 tests): Tách từ đa âm tiết, chuẩn hóa Pinyin và biến điệu `3+3`, `一`, `不`.
4. `tests/unit/fsrsAndPlan.test.ts` (5 tests): FSRS v5 8 chiều, điều tiết hàng đợi khi quá tải và phân cấp Nhận diện vs Chủ động.
5. `tests/unit/pitchAnalyzer.test.ts` (1 test): Ước lượng tần số cơ bản F0 sóng 200 Hz và đoạn im lặng.
6. `tests/unit/sentenceBuilder.test.ts` (1 test): Chấm ghép câu đa trật tự từ hợp lệ.
7. `tests/unit/writingEvaluator.test.ts` (3 tests): Phát hiện lỗi lượng từ (`二书` -> `两本书`), trợ từ (`说的` -> `说得`), dấu câu và diff từng từ.
8. `tests/unit/backup.test.ts` (3 tests): Xuất và khôi phục `.hanpath.json` qua Dexie + Zod, bao gồm tương thích ngược bản v1 từ `cfaece3`.
9. `tests/unit/aiProvider.test.ts` (4 tests): Đủ 13 chế độ AI Tutor, che giấu API key trên `/api/ai/config`, chặn gọi API khi chưa đồng ý chi phí và phân tích ngoại tuyến.
10. `tests/unit/errorRemediation.test.ts` (3 tests): Sinh 3 bài tập biến thể mới và chuyển trạng thái `open` -> `practicing` -> `resolved`.
11. `tests/unit/examComposer.test.ts` (3 tests): Đủ 60 bộ đề thi thử HSK 1 đến 6 với số câu chuẩn, 0 câu trùng lặp.
12. `tests/unit/pdfWorkbook.test.ts` (2 tests): Hỗ trợ 12 dạng phiếu bài tập, header `%PDF-`, số trang chẵn cho in 2 mặt khổ A4.
13. `tests/unit/visualVocab.test.ts` (2 tests): Kiểm chứng >= 1.100 (thực tế 1.387) hình minh họa cho từ cụ thể, 0 từ chức năng gán nhầm ảnh, 0 mã OpenMoji cấm và đủ 9 chế độ luyện hình.
14. `tests/unit/visualHanziGrammar.test.ts` (2 tests): 324 minh họa cấu tạo chữ Hán và 255 sơ đồ ngữ pháp liên kết đúng ID đề cương.
15. `tests/unit/visualConversations.test.ts` (1 test): 300 tình huống + 150 truyện tranh 4 khung với đường dẫn duy nhất và >= 2 đáp án nhập vai.
16. `tests/unit/visualSpeakingWriting.test.ts` (2 tests): 300 bài nói theo hình và 200 bài viết theo tranh.
17. `tests/unit/visualReaders.test.ts` (1 test): 432 bài đọc có minh họa, 12 series x 10 chương, độ dài tăng dần thực sự từ HSK 1 lên HSK 6.
18. `tests/unit/cultureExplorer.test.ts` (1 test): 211 ảnh thật WebP bản quyền mở qua 14 lĩnh vực với SHA-256 duy nhất.
19. `tests/unit/pedagogicalQuality.test.ts` (3 tests): 0 lỗi CC-CEDICT, 5.400/5.400 ví dụ `basicExample`, 3.024/3.024 câu dịch duy nhất, 7/7 nút dạy lại kiến thức.
20. `tests/unit/independentQualityGate.test.ts` (2 tests): Cưỡng chế 0% câu siêu ngôn ngữ trên cả 15 tệp JSON dữ liệu, đồng bộ `ASSET_MANIFEST.json` với `public/data/asset-manifest.json`, 0% trùng lặp giữa 60 đề thi và 0% trùng với `exam-unseen-assessment.json`.
21. `tests/unit/memoryAndKnowledgeGraph.test.ts` (3 tests): Tạo đủ 8 chiều FSRS, cấm nâng mức `active_mastered` khi chỉ đúng 1 lần hoặc thiếu chiều sản sinh, đóng băng 0 từ mới khi tồn đọng >= 80 thẻ và truy ngược tiên quyết câu chữ 把.
22. `tests/unit/dailyChineseAndUnseenExam.test.ts` (3 tests): Kiểm tra buổi học Daily Chinese 9 bước liên kết từ khóa, giảm dần Pinyin thích ứng, an toàn khi `includeListening=false`, đề đánh giá độc lập, cảnh báo thi lại và mô phỏng 90 ngày gián đoạn.

## 3. Kiểm thử đầu cuối Playwright (6/6 đạt) và 25 ảnh chụp thực tế

- `hanpath.spec.ts` (4 tests): luồng học 15 tuyến đường cốt lõi, xử lý từ chối micro (`NotAllowedError`), 60 đề thi + PDF A4, `Ctrl+K` + Tablet `768px` + Mobile `375px`.
- `visual-learning.spec.ts` (2 tests): kiểm chứng hình ảnh trực quan, 7 nút dạy lại offline, mobile `375x812` và đầy đủ 4 luồng nâng cấp M39-M42 (Daily Chinese 9 bước, ôn tập FSRS 8 chiều, ngăn kéo Bản đồ kiến thức truy ngược tiên quyết, và Đề đánh giá độc lập + Cảnh báo làm lại đề).

Ảnh chụp thực tế trong `docs/screenshots/`:
- Nhóm nền tảng M22 (`01-dashboard-light.png` đến `11-mobile-375.png`).
- Nhóm trực quan & cứu hộ M35 đã làm mới (`12-visual-vocab.png` đến `21-visual-mobile-375.png`).
- Nhóm hoàn thiện M42 (`22-daily-chinese-session.png`, `23-fsrs-8dim-review.png`, `24-knowledge-map-prereq.png`, `25-unseen-assessment-exam.png`).
