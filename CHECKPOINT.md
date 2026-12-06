# Báo cáo tiến độ và bàn giao thực tế HanPath (Phiên bản HC01-HC40 Wave 1)

Ngày cập nhật: 2026-12-06.
Nhánh: `main`. Trạng thái: Hoàn tất bản Wave 1 đầy đủ chức năng, dữ liệu và kiểm định; không gắn nhãn hoàn thành giả 100% cho các chỉ tiêu mở rộng dài hạn Wave 2-3 ở mục D dưới đây.

## A. Tổng quan trạng thái HC01 đến HC40

| Nhóm cột mốc | Nội dung triển khai | Trạng thái | Ghi chú kiểm chứng thực tế |
| :--- | :--- | :--- | :--- |
| HC01-HC05 | Nâng cấp Zod schema, Dexie v2 (18 bảng), giữ nguyên 15 bảng v1, tương thích sao lưu `.hanpath.json` `schemaVersion: 1` và `mergeBackups`, FSRS 8 chiều cho `chunk` & `playbook`, tiêu đề bảo mật Worker (`Referrer-Policy`, `CSP`, `X-Content-Type-Options`) | Hoàn tất | `npm run test` (`backup.test.ts`, `globalSearchAndDbV2.test.ts`, `worker.test.ts`) đạt 100% |
| HC06-HC12 | My Chinese Playbook: 300 nhóm khung câu 3 tầng phức tạp, `validateTemplateComposition`, Ngữ pháp thực dụng (60), Nói/Viết HSK/HSKK CTI (21+36+30), Bộ ứng cứu khẩn cấp (45), Story Bank (42), Hội thoại biến tấu (60), Ngân hàng ý tưởng (800 / 40 chủ đề), `db.userTemplates` kèm lịch sử `previousVersions` và khôi phục bản trước, `PlaybookQuickDrawer` ẩn tuyệt đối khi bật Chế độ thi | Hoàn tất | `tests/unit/playbookAndSlots.test.ts` + Playwright `playbook-discovery-ux.spec.ts` |
| HC13-HC17 | Watch & Speak + Shadowing/Retell: 741 video tiếng Phổ thông đã kiểm chứng HTTP 200 qua `youtube.com/oembed`, `YouTubeEmbedPlayer` chỉ tải `<iframe>` khi bấm mở (`Referrer-Policy: strict-origin-when-cross-origin`), tốc độ phát, liên kết dự phòng YouTube, chế độ Xem giải trí vs Xem để học 5-30 phút, 420 bài Shadowing/Thanh điệu ngữ cảnh + 300 bài Retell | Hoàn tất | `scripts/curate_and_verify_videos.py` + `YouTubeEmbedPlayer` kiểm tra trong E2E |
| HC18-HC23 | Thư viện truyện tiếng Trung: 120 truyện ngắn (20 thể loại, 20 truyện đa cấp độ 3 tầng), 18 bộ truyện nhiều chương (`108` chương + `SerialStoryBible` + `prevChapterSummary` không lộ tình tiết sau), sửa Pinyin ngữ cảnh (`来自未来的手机` -> `láizì wèilái de shǒujī`), trình đọc dọc Book-Grade (Just Read, bật tắt Pinyin / Nghĩa Việt / Chữ Hán đơn giản độc lập, bottom-sheet chạm cụm, lưu vị trí đọc `contentStates` không đánh dấu `read` sớm) | Hoàn tất | `validate:discovery` + `playbookAndSlots.test.ts` + E2E `/stories` |
| HC24-HC27 | Discover the World & What If? + Culture Discovery: 120 bài Khoa học & Nhân văn, 80 tình huống What If? (`如果……会怎么样？`), 60 bài Khám phá văn hóa mới + giữ nguyên 211 bài văn hóa ảnh thật hiện có | Hoàn tất | `validate:discovery` + E2E `/discover` & `/what-if` |
| HC28-HC33 | Think in Chinese: 200 tình huống 7 lớp trực tiếp (Bối cảnh -> Câu gốc -> Tiếng Trung đơn giản hơn -> Cụm nghĩa -> Pinyin -> Nghĩa Việt -> Kiểm tra hiểu ý), 5.000 cụm từ ngữ cảnh tách mảnh `chunks-hsk1..6.json` + lưu FSRS, 600 bài luyện hiểu ý 15 dạng không dịch máy, 120 sơ đồ ngữ cảnh SVG (`ctx_001.svg`..`ctx_120.svg`) đồng bộ vào manifest | Hoàn tất | `validate:assets` (3.679 tài nguyên) + E2E `/think-in-chinese` |
| HC34-HC40 | Tinh chỉnh kiến trúc thông tin 4 tab dưới (`Hôm nay`, `Luyện HSK`, `Khám phá`, `Của tôi`), nâng cấp tìm kiếm đa chỉ mục `globalSearchEngine.ts` (tiếng Việt có/không dấu, Hanzi, Pinyin thanh số `ba3`), làm rõ trung thực đường cao độ F0 micro vs mẫu trong `PronunciationLabPage`, kiểm thử Vitest + Playwright + triển khai Cloudflare Workers Free | Hoàn tất | 29/29 tệp Vitest (77/77 test), 13/13 E2E Playwright, 0 lỗi kiểm định |

## B. Bảng đối chiếu trung thực: Mới tạo vs Tái sử dụng vs Mục tiêu dài hạn Wave 2-3

Bảng sau ghi rõ số lượng đã tạo mới trong Wave 1, số liệu gốc kế thừa từ nền tảng v1.2.0, và phần chênh lệch cần mở rộng tiếp ở Wave 2-3 thay vì tự nhận đạt hết các con số dài hạn:

| Hạng mục học liệu | Đã tạo mới (Wave 1) | Đã tái sử dụng / giữ nguyên | Mục tiêu dài hạn (§20) | Kế hoạch mở rộng Wave 2-3 |
| :--- | :---: | :---: | :---: | :--- |
| Nhóm khung câu Playbook (`sentence-playbook.json`) | 300 nhóm (900 câu 3 tầng) | 184 khung ghép câu `sentenceBuilder.ts` | 300+ nhóm đa dạng mọi chủ đề | Đã đạt quy mô mục tiêu Wave 1 |
| Ngữ pháp thực dụng (`grammar-playbook.json`) | 60 điểm | 465 điểm trong `grammar/hsk1-6.json` | 60-80 điểm | Đã đạt |
| Playbook Nói / Viết HSK / HSKK CTI | 21 + 36 + 30 (87 bài) | 504 viết + 1.008 nói + 300 nói tranh | 87 bài theo chuẩn thi | Đã đạt |
| Bộ ứng cứu khẩn cấp (`Emergency Kit`) | 45 cụm | Tích hợp từ bài hội thoại | 40+ cụm | Đã đạt |
| Personal Story Bank | 42 câu chuyện | Khung lưu người dùng `db.userTemplates` | 42 câu chuyện | Đã đạt |
| Hội thoại Playbook & Ngân hàng ý tưởng | 60 hội thoại + 800 ý tưởng | 450 hội thoại trực quan v1 | 60 hội thoại + 800 ý tưởng | Đã đạt |
| Video YouTube đã xác minh `oEmbed` | 741 video khả dụng | Tôn trọng bật/tắt kỹ năng Nghe | 100-750 video sống | Đã đạt ngưỡng trên |
| Truyện ngắn nguyên bản (`stories-short.json`) | 120 truyện (20 truyện đa cấp độ) | 432 bài đọc HSK hiện có (`ReadingStudioPage`) | 600 truyện (500 thường + 100 đa cấp độ) | Cần bổ sung thêm 480 truyện (trong đó 80 truyện đa cấp độ) ở Wave 2-3 |
| Truyện dài nhiều chương (`stories-serial.json`) | 18 bộ (108 chương) | 0 | 30 bộ (300 chương) | Cần bổ sung thêm 12 bộ (192 chương) ở Wave 2-3 |
| Discover the World + What If? + Culture | 120 + 80 + 60 bài | 211 bài văn hóa ảnh thật (`culture-explorer.json`) | 500 World + 200 What If? | Cần bổ sung thêm 380 bài World và 120 bài What If? ở Wave 2-3 |
| Think in Chinese (7 lớp trực tiếp) | 200 tình huống | 1.800 bài tập trong 300 bài học | 200 tình huống | Đã đạt |
| Cụm từ ngữ cảnh (`chunks-hsk1..6.json`) | 5.000 cụm | 5.400 mục từ HSK 1-6 | 5.000 cụm | Đã đạt |
| Bài luyện hiểu ý (15 dạng không dịch) | 600 bài | 1.020 bài từ dễ nhầm + 3.024 câu dịch | 600-1.200 bài | Có thể mở rộng thêm 600 bài biến thể ở Wave 2 |
| Shadowing / Thanh điệu ngữ cảnh & Retell | 420 + 300 mục | Lab phát âm F0 hiện có | 1.200 Shadowing + 300 Retell | Cần bổ sung thêm 780 bài Shadowing theo nhịp tự nhiên ở Wave 2 |
| Tài nguyên trực quan & SVG ngữ cảnh | 120 SVG ngữ cảnh | 3.559 tài nguyên ảnh & SVG v1.2 | >= 3.679 tài nguyên hợp lệ | Hiện đạt 3.679 tài nguyên đồng bộ 100% manifest |

## C. Kết quả kiểm thử và kiểm định đã chạy

1. `npm run typecheck` (`tsc --noEmit`): 0 lỗi.
2. `npm run lint` (`eslint .`): 0 lỗi.
3. `npm run validate:no-slop`: kiểm tra 169 tệp nguồn và dữ liệu, 0 em/en dash, 0 emoji, 0 tiếng Việt không dấu.
4. `npm run validate:discovery`: kiểm định cấu trúc toàn bộ JSON Playbook, Video `oEmbed`, Truyện ngắn/dài, World/What If?/Culture, Think in Chinese, 5.000 cụm, 600 bài luyện hiểu ý, Shadowing/Retell và chỉ mục tìm kiếm -> Đạt 100%.
5. `npm run validate:assets`: kiểm định 3.679/3.679 tài nguyên khớp đĩa, SHA-256 duy nhất, schema chuẩn.
6. `npm run test` (Vitest): 29/29 tệp kiểm thử (77/77 test) đạt 100%.
7. `npx playwright test`: 13/13 kịch bản E2E (bao phủ 21 đường dẫn trên 4 kích thước di động 320px-430px, Chế độ tối, Khóa Playbook khi thi, Video YouTube chỉ mở khi bấm, Reader/Playbook CRUD và Tìm kiếm toàn cục) đạt 100%, 0 lỗi console/trang, tràn ngang `<= 2px`.
