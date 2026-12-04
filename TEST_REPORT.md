# Báo cáo kiểm thử toàn diện HanPath

Mọi kết quả dưới đây được ghi nhận trực tiếp từ lần chạy kiểm định cuối cùng ngày 2026-12-04 (`audit:reports`, `validate:assets`, `lint`, `validate:all`, `build`, `m34_performance_audit`, `validate:no-slop` và `test:e2e`).

## 1. Tổng hợp kết quả kiểm thử tự động

| Hạng mục kiểm thử | Lệnh chạy | Kết quả quan sát |
| :--- | :--- | :--- |
| Kiểm tra quy tắc mã nguồn (ESLint) | `npm run lint` | Đạt (0 lỗi, 0 cảnh báo) |
| Kiểm tra kiểu TypeScript nghiêm ngặt | `npm run typecheck` | Đạt (0 lỗi) |
| Kiểm tra tài nguyên trực quan | `npm run validate:assets` | Đạt: 3.752 tài nguyên hình ảnh độc lập hợp lệ trên đĩa |
| Kiểm tra chống AI slop và dấu tiếng Việt | `npm run validate:no-slop` | Đạt (0 em/en dash, 0 emoji, 0 tiếng Việt mất dấu trên toàn bộ tệp kiểm tra) |
| Kiểm định cấu trúc dữ liệu Zod | `npm run validate:content` | Đạt (18 tệp JSON hợp lệ, 0 ID trùng lặp) |
| Kiểm tra đối chiếu âm tiết `pypinyin` | `npm run validate:pinyin` | Đạt (13.452 câu tiếng Trung và Pinyin, 0 lỗi) |
| Kiểm thử đơn vị và tích hợp (Vitest) | `npm test` | Đạt: 19/19 tệp kiểm thử, 47/47 ca kiểm thử đạt |
| Xây dựng bản sản phẩm và PWA | `npm run build` | Đạt: sinh `dist/sw.js` và 14 mục precache (0 ảnh học liệu bị ép precache) |
| Kiểm thử đầu cuối trên trình duyệt (Playwright) | `npm run test:e2e` | Đạt: 5/5 kịch bản đạt trên Chromium (desktop 1440x900 và mobile 375x812) |

## 2. Chi tiết 19 bộ kiểm thử đơn vị (Vitest: 47/47 đạt)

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
11. `tests/unit/examComposer.test.ts` (3 tests): Đủ 60 bộ đề thi thử HSK 1 đến 6 với số câu chuẩn, 0 câu trùng lặp trong cùng 1 đề.
12. `tests/unit/pdfWorkbook.test.ts` (2 tests): Hỗ trợ 12 dạng phiếu bài tập, header `%PDF-`, số trang chẵn cho in 2 mặt khổ A4.
13. `tests/unit/visualVocab.test.ts` (2 tests): Đủ >= 1.500 hình từ vựng qua 20 nhóm nghĩa và 9 bài luyện tập hình ảnh.
14. `tests/unit/visualHanziGrammar.test.ts` (2 tests): >= 300 minh họa cấu tạo chữ Hán (tách 3 mục giải thích) và >= 250 sơ đồ ngữ pháp liên kết đúng ID đề cương.
15. `tests/unit/visualConversations.test.ts` (1 test): >= 300 tình huống + >= 150 truyện tranh 4 khung với đường dẫn duy nhất và >= 2 đáp án nhập vai.
16. `tests/unit/visualSpeakingWriting.test.ts` (2 tests): 300 bài nói theo hình (300/300 duy nhất, phân cấp HSK 1-2, 3-4, 5-6) và 200 bài viết theo tranh (200/200 duy nhất, đủ 4 khung `sequence_order`).
17. `tests/unit/visualReaders.test.ts` (1 test): >= 400 bài đọc có minh họa, 12 series x 10 chương, độ dài tăng dần theo cấp (HSK 6 >= 700 chữ) và 0 mẫu nhân bản M21.
18. `tests/unit/cultureExplorer.test.ts` (1 test): >= 200 ảnh thật WebP bản quyền mở qua 14 lĩnh vực với SHA-256 duy nhất.
19. `tests/unit/pedagogicalQuality.test.ts` (3 tests): 0 lỗi CC-CEDICT trong từ vựng/chữ Hán, 5.400/5.400 ví dụ `basicExample`, 0 mẫu ngữ pháp/bài học nhân bản, 3.024/3.024 câu dịch duy nhất, >= 1.100 đề thi duy nhất và đủ 7/7 nút dạy lại kiến thức trong `LessonPlayerPage.tsx`.

## 3. Kiểm thử đầu cuối Playwright (5/5 đạt) và 21 ảnh chụp thực tế

- `hanpath.spec.ts` (4 tests): luồng học 15 tuyến đường cốt lõi, xử lý từ chối micro (`NotAllowedError`), 60 đề thi + PDF A4, `Ctrl+K` + Tablet `768px` + Mobile `375px`.
- `visual-learning.spec.ts` (1 test tổng hợp): kiểm chứng trực tiếp `img.complete && img.naturalWidth > 0`, 0 lỗi HTTP `/assets/`, ẩn đáp án trước khi nộp ở Picture Writing, chuyển chương 1..10 ở Reading, bấm đủ 7 nút dạy lại ở `/lessons/l-2-01` và kiểm tra không tràn ngang trên mobile `375x812`.

Ảnh chụp thực tế trong `docs/screenshots/`:
- Nhóm nền tảng M22 (`01-dashboard-light.png` đến `11-mobile-375.png`).
- Nhóm học liệu trực quan & sửa lỗi M35 (`12-visual-vocab.png`, `13-illustrated-hanzi.png`, `14-visual-grammar.png`, `15-conversations-comic.png`, `16-picture-speaking.png`, `17-picture-writing.png`, `18-illustrated-readers.png`, `19-culture-explorer.png`, `20-lesson-rescue-tools.png`, `21-visual-mobile-375.png`).
