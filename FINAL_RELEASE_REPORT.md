# Báo cáo nghiệm thu phát hành chính thức HanPath (汉语之路 - M42 Feature Freeze)

Ngày hoàn tất và đóng băng tính năng (Feature Freeze): 2026-12-04.

## 1. Tóm tắt bàn giao sản phẩm

HanPath là nền tảng web học tiếng Trung offline-first dành riêng cho người Việt Nam theo đề cương HSK 3.0 (công bố 11/2025) từ HSK 1 đến HSK 6, ưu tiên Đọc, Viết, Nói và cho phép tắt Nghe linh hoạt. Sau bản nền tảng `cfaece3` (M00-M24) và đợt nâng cấp trực quan M25-M35, giai đoạn M36-M42 đã thực hiện kiểm toán độc lập toàn diện và khắc phục tận gốc toàn bộ khiếm khuyết về ngôn ngữ, hình ảnh, thuật toán ghi nhớ, liên kết kiến thức và ngân hàng đề thi trước khi đóng băng tính năng.

## 2. Kết quả kiểm toán độc lập và nâng cấp M36 đến M42

- **Kiểm toán độc lập và loại bỏ 100% khung câu rập khuôn (`INDEPENDENT_QUALITY_AUDIT.md`)**:
  - Loại bỏ từ 90%-100% xuống còn **0.0%** câu siêu ngôn ngữ khuôn mẫu trên toàn bộ 5.400 ví dụ từ vựng, 465 điểm ngữ pháp, 300 hội thoại bài học, 520 nhóm từ dễ nhầm, 3.024 câu dịch, 504 bài viết, 1.008 bài nói, 216 bài nghe, 432 bài đọc, 450 hội thoại/truyện tranh, 300 nói theo tranh, 200 viết theo tranh, 3.940 đề thi thử và 394 đề đánh giá độc lập.
  - Làm sạch toàn bộ 98 nghĩa từ vựng và 145 nghĩa chữ Hán còn sót cụm máy móc CC-CEDICT (`dạng biến thể của`, `biến thể er hoá của`, `phản động; chống cộng sản`, `]);`).
- **Kiểm toán ngữ nghĩa tài nguyên trực quan (`VISUAL_CONTENT_COVERAGE.md`)**:
  - Xóa 107 biểu tượng OpenMoji thuộc nhóm cấm (`symbols`, `extras-openmoji`) và gỡ bỏ hình khỏi 88 từ chức năng/trừu tượng bị gán nhầm (như `是`, `会`, `可以`, `能`, `班`, `对`, `去`, `和`, `里`), thay thế 20 biểu tượng cụ thể chuẩn xác (`家`, `洗`, `画`, `等`, v.v.) và bảo toàn 374 ảnh thực tế Wikimedia Commons cho từ vựng cụ thể + 211 ảnh văn hóa Openverse/Wikimedia.
  - Tổng tài nguyên sau làm sạch đồng bộ 1-to-1 giữa đĩa, `ASSET_MANIFEST.json` và `public/data/asset-manifest.json`: **3.559 tệp hợp lệ (0 tệp dư thừa)**.
- **Động cơ ghi nhớ FSRS 8 chiều & Bản đồ kiến thức (`MEMORY_ENGINE_REPORT.md`)**:
  - Giao diện `/review` hỗ trợ bài kiểm tra tương tác tách biệt cho cả **8 chiều**: Nhớ nghĩa, Nhận diện mặt chữ, Nhớ Pinyin, Nhớ thanh điệu, Nhớ cách viết (bảng nét `HanziStrokePad`), Nhận diện khi nghe (`TTS`), Dùng đúng ngữ cảnh (câu chuyển hóa mới) và Chủ động đặt câu (`evaluateChineseWriting`).
  - Yêu cầu đạt đồng thời cả chiều nhận diện (>= 7 ngày) và chiều sản sinh/chuyển hóa (>= 21 ngày, >= 3 lượt, 0 lần quên) mới tính là `Chủ động sử dụng`; tự động đóng băng `0` từ mới khi tồn đọng >= 80 thẻ hoặc tỷ lệ sai >= 42%.
  - Bản đồ kiến thức hợp nhất (`knowledgeGraph.ts` + `KnowledgeMapDrawer.tsx`) nhúng trực tiếp trong Bài học, Đọc hiểu, Ngữ pháp và Sổ tay lỗi sai, cho phép bấm `"Truy ngược tiên quyết"` trên bất kỳ câu tiếng Trung nào để lần về từ vựng, chữ Hán, bộ thủ, ngữ pháp và lỗi sai gốc.
- **Chế độ Daily Chinese thống nhất 9 bước (`LEARNING_EXPERIENCE_REPORT.md`)**:
  - Tích hợp ngay trong `/study-plan?mode=daily` và `/dashboard` không đẻ thêm trang thừa, hoạt động 100% offline, nối cùng bộ từ vựng chủ đề qua 9 bước liên hoàn và tự động giảm dần Pinyin/nghĩa Việt theo năng lực FSRS thực tế.
- **Ngân hàng đề thi 0% trùng lặp và Mô phỏng 30 đến 365 ngày (`EXAM_QUALITY_REPORT.md`)**:
  - Mở rộng `exam-pool.json` lên **3.940 câu** độc nhất (giảm trùng lặp giữa 10 đề cùng cấp xuống **0.0%** ở cả 6 cấp HSK 1 đến 6), bổ sung ngân hàng **394 câu đề đánh giá độc lập chưa từng gặp** (`exam-unseen-assessment.json`, 0% trùng lặp với kho luyện tập) và cảnh báo rõ khi làm lại đề đã gặp (`checkExamRetakeStatus`).
  - Kiểm chứng thuật toán qua mô phỏng phần mềm 30, 90, 180 và 365 ngày cùng kiểm thử sao lưu/khôi phục `.hanpath.json` ngày thứ 90 đạt toàn vẹn 100%.

## 3. Giới hạn trung thực và việc cần chuyên gia bản ngữ rà soát tiếp

1. **Phạm vi mô phỏng phần mềm**: Kết quả mô phỏng 30 đến 365 ngày xác nhận thuật toán lập lịch FSRS, giảm tải backlog, tắt Nghe (`includeListening: false`) và bảo toàn dữ liệu Dexie hoạt động ổn định; điều này không thay thế bằng chứng thực nghiệm trên người học thật.
2. **Thẩm định giáo viên bản ngữ**: Các câu ví dụ HSK 5 đến 6 và đề đọc/viết luận HSK 5 đến 6 đã sạch khuôn mẫu máy móc nhưng vẫn gắn trạng thái `automated_checked` cho tới khi có giáo viên tiếng Trung bản ngữ rà soát sắc thái tự nhiên từng câu.
3. **Chấm nét và âm thanh**: Bảng nét Arphic (`hanzi-writer`) chấm hình học nét cơ bản (không chấm thư pháp); giọng đọc tích hợp dùng TTS trình duyệt gắn nhãn `(TTS)`. Điểm thi thử `/exams` là điểm ước lượng luyện tập nội bộ, không thay thế kỳ thi CTI chính thức.

## 4. Bộ 8 báo cáo nghiệm thu trọng tâm và tài liệu liên quan

1. [INDEPENDENT_QUALITY_AUDIT.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/INDEPENDENT_QUALITY_AUDIT.md)
2. [LEARNING_EXPERIENCE_REPORT.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/LEARNING_EXPERIENCE_REPORT.md)
3. [EXAM_QUALITY_REPORT.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/EXAM_QUALITY_REPORT.md)
4. [MEMORY_ENGINE_REPORT.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/MEMORY_ENGINE_REPORT.md)
5. [CONTENT_VALIDATION_REPORT.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/CONTENT_VALIDATION_REPORT.md)
6. [PEDAGOGICAL_QUALITY_REPORT.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/PEDAGOGICAL_QUALITY_REPORT.md)
7. [TEST_REPORT.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/TEST_REPORT.md)
8. [FINAL_RELEASE_REPORT.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/FINAL_RELEASE_REPORT.md)
9. Tài liệu tham chiếu bổ sung: `README.md`, `USER_GUIDE_VI.md`, `VISUAL_CONTENT_COVERAGE.md`, `PERFORMANCE_REPORT.md`, `CONTENT_COVERAGE_REPORT.md`, `SECURITY_REVIEW.md`, `ARCHITECTURE.md`, `IMAGE_CREDITS.md`, `docs/CHECKPOINT.md`.
