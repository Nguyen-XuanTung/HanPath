# Báo cáo nghiệm thu phát hành HanPath (汉语之路)

Ngày hoàn tất: 2026-12-04.

## 1. Tóm tắt bàn giao sản phẩm

Tiếp nối bản phát hành nền tảng (M00 đến M24 tại `cfaece3`), HanPath đã hoàn thành đầy đủ chu trình kiểm toán, nâng cấp học liệu trực quan và chuẩn hóa chất lượng sư phạm (M25 đến M35) trên toàn bộ 32 màn hình học tập, luyện thi và phân tích dữ liệu cục bộ (IndexedDB Dexie) mà không phá bỏ cấu trúc dữ liệu người dùng.

## 2. Kết quả nâng cấp trực quan và chất lượng sư phạm

- **Tổng tài nguyên hình ảnh học tập độc lập (khử trùng lặp theo SHA-256 trong `ASSET_MANIFEST.json`)**: **3.752 tệp** (`29.78 MB` trên đĩa, khớp 100% 1-to-1 không còn tệp dư thừa), tách bạch rõ với **1.580 lượt tham chiếu tái sử dụng** trong 300 bài học:
  - Từ vựng bằng hình ảnh: **1.580** tệp (380 ảnh thực tế WebP Wikimedia Commons, 995 biểu tượng OpenMoji CC BY-SA 4.0, 205 sơ đồ SVG giáo dục) kèm 20 nhóm nghĩa và 9 bài luyện tập hình ảnh.
  - Minh họa cấu tạo chữ Hán: **324** sơ đồ từ nét viết thật Arphic / Make Me a Hanzi, tách rạch ròi 3 mục (nguồn gốc có căn cứ, phân tích cấu tạo hiện đại, mẹo liên tưởng).
  - Sơ đồ minh họa ngữ pháp: **255** sơ đồ kèm ô thực hành đặt câu chấm tại chỗ.
  - Tình huống giao tiếp và truyện tranh: **450** tệp (**300** tình huống thực tế + **150** hội thoại 4 khung tranh tại `/conversations`).
  - Luyện nói theo tranh: **300** tệp (100 HSK 1-2, 100 HSK 3-4, 100 HSK 5-6; phân tách luyện giao tiếp và chuẩn HSKK phần 2/3).
  - Luyện viết theo tranh: **200** tệp (gồm chuỗi 4 khung sắp xếp trình tự `sequence_order`, ẩn đáp án mẫu trước khi nộp và hỗ trợ viết lại so sánh `Word Diff`).
  - Truyện đọc phân cấp có minh họa: **432** bài đọc kèm 432 minh họa riêng (gồm **12 bộ truyện dài x 10 chương = 120 chương** nối tiếp và 312 bài độc lập thuộc 14 thể loại), độ dài trung bình tăng dần thực sự từ **100.6 chữ (HSK 1)** lên **786.5 chữ (HSK 6)**.
  - Khám phá văn hóa Trung Quốc (`/culture`): **211** ảnh tư liệu thật định dạng WebP từ Wikimedia Commons và Openverse trên đủ **14 lĩnh vực** (mỗi lĩnh vực 13 đến 16 ảnh có tác giả và giấy phép mở rõ ràng).
- **Khắc phục triệt để các vấn đề sư phạm trong `VISUAL_AND_PEDAGOGICAL_AUDIT.md` (`PEDAGOGICAL_QUALITY_REPORT.md`)**:
  - Làm sạch 100% ký hiệu CC-CEDICT (`820 -> 0` lỗi ở từ vựng, `320 -> 0` lỗi ở chữ Hán) và bổ sung `basicExample` cho đủ **5.400 / 5.400** từ vựng.
  - Xóa 100% khung mẫu rập khuôn ở 465 điểm ngữ pháp, 300 bài học, 520 từ dễ nhầm, 504 viết, 1.008 nói, 216 nghe.
  - Khử trùng lặp hoàn toàn `translations.json` (`13 -> 3.024 / 3.024` câu duy nhất) và gỡ bỏ nút thắt 4 câu gốc trên `exam-pool.json` (`296 -> 1.306 / 1.306` câu duy nhất).
  - Bổ sung đủ **7 / 7 nút Dạy lại kiến thức hoạt động offline** trong `LessonPlayerPage.tsx`.
- **Hiệu năng và bộ nhớ đệm PWA (`PERFORMANCE_REPORT.md`)**:
  - Gói JS/CSS khởi đầu đạt **773.5 KB gzip**; `dist/sw.js` chỉ precache **14 tệp nền tảng** (**0 ảnh học tập bị ép tải trước**). Hỗ trợ tải ngoại tuyến theo 6 gói cấp độ/mô-đun trong `/settings` và tương thích ngược tệp sao lưu `.hanpath.json` bản v1.

## 3. Các giới hạn và ghi chú trung thực

- **Chấm nét chữ Hán**: Bảng luyện viết (`hanzi-writer` + Arphic strokes) kiểm tra chính xác thứ tự nét và hướng nét gần đúng theo tọa độ hình học, không thay thế việc nhận xét thẩm mỹ thư pháp từ giáo viên.
- **Âm thanh luyện tập**: Phát âm tích hợp mặc định sử dụng giọng tổng hợp của trình duyệt (`TTS`) và được gắn nhãn `(TTS)` rõ ràng trên giao diện; người dùng có thể tự ghi chép thêm nguồn nghe bên ngoài tại `/listening`.
- **Điểm thi thử**: Kết quả thi tại `/exams` là điểm ước lượng luyện tập nội bộ HanPath theo cấu trúc đề cương HSK 3.0 (11/2025), không thay thế chứng chỉ hay bảng điểm chính thức của CTI.
- **Trạng thái kiểm định ngữ nghĩa**: Các mục học liệu tự biên soạn gắn `automated_checked` đã vượt qua kiểm tra Zod schema, chống AI slop, `validate-assets` và đối chiếu `pypinyin`, chưa gắn nhãn `human_reviewed` khi chưa có chuyên gia bản ngữ rà soát từng câu.

## 4. Danh mục tài liệu nghiệm thu tại thư mục gốc

1. `README.md`
2. `USER_GUIDE_VI.md`
3. `CURRICULUM_MAP.md`
4. `HSK_SYLLABUS_MAPPING.md`
5. `CONTENT_SOURCES.md`
6. `DATA_LICENSES.md`
7. `CONTENT_COVERAGE_REPORT.md`
8. `CONTENT_VALIDATION_REPORT.md`
9. `VISUAL_AND_PEDAGOGICAL_AUDIT.md`
10. `VISUAL_CONTENT_COVERAGE.md`
11. `PEDAGOGICAL_QUALITY_REPORT.md`
12. `PERFORMANCE_REPORT.md`
13. `IMAGE_CREDITS.md`
14. `ARCHITECTURE.md`
15. `TEST_REPORT.md`
16. `SECURITY_REVIEW.md`
17. `FINAL_RELEASE_REPORT.md`
