# Báo cáo kiểm thử toàn diện HanPath

Mọi kết quả dưới đây được ghi nhận trực tiếp từ lần chạy kiểm định cuối cùng ngày 2026-12-04 (`audit:reports`, `lint`, `build`, `validate:all` và `test:e2e`).

## 1. Tổng hợp kết quả kiểm thử tự động

| Hạng mục kiểm thử | Lệnh chạy | Kết quả quan sát |
| :--- | :--- | :--- |
| Kiểm tra quy tắc mã nguồn (ESLint) | `npm run lint` | Đạt (0 lỗi, 0 cảnh báo) |
| Kiểm tra kiểu TypeScript nghiêm ngặt | `npm run typecheck` | Đạt (0 lỗi) |
| Kiểm tra chống AI slop và dấu tiếng Việt | `npm run validate:no-slop` | Đạt (0 em/en dash, 0 emoji, 0 tiếng Việt mất dấu trên toàn bộ 93 tệp mã nguồn, dữ liệu và tài liệu) |
| Kiểm định cấu trúc dữ liệu Zod | `npm run validate:content` | Đạt (12 tệp JSON hợp lệ, 0 ID trùng lặp) |
| Kiểm tra đối chiếu âm tiết `pypinyin` | `npm run validate:pinyin` | Đạt (9.973 câu tiếng Trung và Pinyin, 0 lỗi) |
| Kiểm thử đơn vị và tích hợp (Vitest) | `npm test` | Đạt: 12/12 tệp kiểm thử, 34/34 ca kiểm thử đạt |
| Xây dựng bản sản phẩm và PWA | `npm run build` | Đạt trong 5,79 giây; sinh `dist/sw.js` và 12 mục precache (2.032,08 KiB) |
| Kiểm thử đầu cuối trên trình duyệt (Playwright) | `npm run test:e2e` | Đạt: 4/4 kịch bản đạt trong 20,8 giây trên Chromium |

## 2. Chi tiết 12 bộ kiểm thử đơn vị (Vitest: 34/34 đạt)

1. `tests/unit/syllabus.test.ts` (4 tests): Đối chiếu phiên bản HSK 3.0 (11/2025) tách biệt HSK 2.0.
2. `tests/unit/coverage.test.ts` (2 tests): Kiểm tra đúng 5.400 từ vựng (300/200/500/1.000/1.600/1.800), 1.940 chữ nhận diện, 700 chữ viết tay và 1.940 bộ nét viết offline.
3. `tests/unit/pinyinAndSegmentation.test.ts` (4 tests): Tách từ đa âm tiết, chuẩn hóa Pinyin và biến điệu `3+3`, `一`, `不`.
4. `tests/unit/fsrsAndPlan.test.ts` (5 tests): FSRS v5 8 chiều, điều tiết hàng đợi khi quá tải và phân cấp Nhận diện vs Chủ động.
5. `tests/unit/pitchAnalyzer.test.ts` (1 test): Ước lượng tần số cơ bản F0 sóng 200 Hz và đoạn im lặng.
6. `tests/unit/sentenceBuilder.test.ts` (1 test): Chấm ghép câu đa trật tự từ hợp lệ.
7. `tests/unit/writingEvaluator.test.ts` (3 tests): Phát hiện lỗi lượng từ (`二书` -> `两本书`), trợ từ (`说的` -> `说得`), dấu câu và diff từng từ.
8. `tests/unit/backup.test.ts` (2 tests): Xuất và khôi phục `.hanpath.json` qua Dexie + Zod.
9. `tests/unit/aiProvider.test.ts` (4 tests): Đủ 13 chế độ AI Tutor, che giấu API key trên `/api/ai/config`, chặn gọi API khi chưa đồng ý chi phí, cầu nối Ultra thủ công và phân tích ngoại tuyến.
10. `tests/unit/errorRemediation.test.ts` (3 tests): Sinh 3 bài tập biến thể mới không lặp câu sai cũ và chuyển trạng thái `open` -> `practicing` -> `resolved`.
11. `tests/unit/examComposer.test.ts` (3 tests): Đủ 60 bộ đề thi thử HSK 1 đến 6 với số câu chuẩn (40, 60, 70, 70, 72, 82), 0 câu trùng lặp trong cùng 1 đề và chấm lỗi tự động.
12. `tests/unit/pdfWorkbook.test.ts` (2 tests): Hỗ trợ 12 dạng phiếu bài tập, header `%PDF-`, số trang luôn chẵn cho in 2 mặt khổ A4 (`595,28 x 841,89`).

## 3. Chi tiết kiểm thử đầu cuối (Playwright: 4/4 đạt) và ảnh chụp thực tế

1. Luồng học tập đầy đủ không cần API key trên 15 tuyến đường (`/`, `/placement-test`, `/study-plan`, `/hsk/2`, `/lessons/l-2-01`, `/vocabulary`, `/hanzi-lab`, `/grammar`, `/sentence-builder`, `/reading`, `/writing`, `/tutor`, `/errors`, `/review`, `/analytics`), không phát sinh lỗi runtime (`pageerror`).
2. Mô phỏng từ chối quyền micro (`NotAllowedError`) tại `/pronunciation-lab` và `/speaking` kèm thiếu `SpeechRecognition`: hiển thị cảnh báo tiếng Việt và cho phép nhập transcript hoàn chỉnh.
3. Hiển thị đủ 10 bộ đề/cấp tại `/exams`, nộp bài xem kết quả ước lượng và tải thành công tệp `.pdf` (> 10 KB) từ `/workbook`.
4. Mở Từ điển nhanh qua `Ctrl+K`, truy cập `/settings`, kiểm tra hiển thị responsive Tablet (`768x1024`) và Mobile (`375x812`).

Ảnh chụp màn hình thực tế được lưu tại `docs/screenshots/`:
- `01-dashboard-light.png` và `02-dashboard-dark.png`
- `03-lesson-player.png`
- `04-hanzi-lab.png`
- `05-reading-studio.png`
- `06-writing-studio.png`
- `07-ai-tutor.png`
- `08-exam-center.png`
- `09-workbook-pdf.png`
- `10-analytics.png`
- `11-mobile-375.png`
