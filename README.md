# HanPath | 汉语之路

Nền tảng web học tiếng Trung toàn diện dành riêng cho người Việt Nam, xây dựng theo đề cương HSK 3.0 (bản công bố tháng 11/2025) từ HSK 1 đến HSK 6, ưu tiên Đọc, Viết, Nói, học liệu trực quan chuẩn ngữ nghĩa và hỗ trợ Nghe có thể bật/tắt linh hoạt.

## Điểm cốt lõi của hệ thống (Đã đóng băng tính năng tại M42)

- **Hoạt động trọn vẹn ngoại tuyến (không cần API key)**: Mọi dữ liệu từ vựng, chữ Hán, nét viết SVG, ngữ pháp, bài học 10 bước, Daily Chinese 9 bước, bản đồ kiến thức truy ngược tiên quyết, đọc hiểu, chấm lỗi viết, luyện nói/nghe, 60 đề thi thử, đề đánh giá độc lập, 7 công cụ dạy lại kiến thức và xuất PDF A4 chạy trực tiếp trên trình duyệt với IndexedDB (Dexie) và bộ nhớ đệm PWA.
- **Chế độ Daily Chinese 9 bước thống nhất (`/study-plan?mode=daily`)**: Liên kết một mạch từ Ôn cũ, Từ mới chủ đề, Chữ Hán, Ngữ pháp, Hội thoại, Bài đọc, Luyện viết, Luyện nói đến Kiểm tra cuối buổi; tự động giảm dần Pinyin và nghĩa tiếng Việt khi độ ổn định FSRS tăng.
- **Bản đồ kiến thức và truy ngược tiên quyết**: Khi gặp câu khó ở Bài học, Đọc hiểu, Ngữ pháp hoặc Sổ tay lỗi sai, bấm "Truy ngược tiên quyết" để phân tách ngay từng từ vựng, chữ Hán, bộ thủ, mẫu ngữ pháp và lỗi sai cũ xếp theo thứ tự ưu tiên từ yếu nhất đến vững.
- **Hệ sinh thái học liệu trực quan 3.559 tài nguyên độc lập**: Đã kiểm toán ngữ nghĩa M38 để giữ lại đúng **1.387** minh họa từ vựng cụ thể (374 ảnh thật WebP Wikimedia Commons, 825 biểu tượng OpenMoji đã loại nhóm cấm, 188 sơ đồ khái niệm; không ép gán ảnh cho từ chức năng), kèm **324** sơ đồ cấu tạo chữ Hán, **255** sơ đồ ngữ pháp, **450** hội thoại/truyện tranh, **300** nói theo hình, **200** viết theo tranh, **432** bài đọc có minh họa (gồm 12 bộ truyện x 10 chương), và **211** ảnh tư liệu văn hóa Trung Quốc bản quyền mở (`/culture`).
- **Chuẩn HSK 3.0 công bố tháng 11/2025**: Đủ 5.400 từ vựng tích lũy, 1.940 chữ nhận diện, 700 chữ viết tay và 465 điểm ngữ pháp. Toàn bộ 15 bộ dữ liệu đều đạt **0.0%** câu siêu ngôn ngữ rập khuôn và **0** lỗi ký hiệu CC-CEDICT.
- **Động cơ ghi nhớ FSRS v5 đủ 8 chiều (`/review`)**: Có bài kiểm tra riêng cho cả 8 chiều bao gồm Pinyin, thanh điệu, viết tay, nghe, chuyển hóa ngữ cảnh mới và đặt câu; đóng băng `0` từ mới khi tồn đọng quá tải (>= 80 thẻ hoặc sai >= 42%).
- **Trung tâm luyện thi 0% trùng lặp (`/exams`)**: 3.940 câu chia thành 60 bộ đề thi thử (0% trùng lặp giữa 10 bộ cùng cấp), kèm 394 câu đề đánh giá độc lập chưa từng gặp (`exam-unseen-assessment.json`) và cảnh báo trung thực khi làm lại đề cũ.

## Yêu cầu môi trường và khởi chạy

- Node.js 20 trở lên (đã kiểm thử trên Node v24.14.0) và npm.
- Python 3.10 trở lên kèm `pypinyin`, `Pillow`, `requests` nếu chạy lại các script biên dịch hoặc kiểm định âm tiết.

```bash
npm install
npm run dev          # Chạy giao diện học tập tại http://localhost:5173
npm run dev:server   # (Tùy chọn) Máy chủ cục bộ Hono khi dùng Gemini API key riêng
```

## Các lệnh kiểm định và xây dựng

```bash
npm run lint              # Kiểm tra ESLint (0 lỗi)
npm run build             # Kiểm tra TypeScript strict và tạo bản production + PWA trong dist/
npm run validate:assets   # Xác thực toàn bộ 3.559 tệp trong ASSET_MANIFEST.json trên đĩa
npm run validate:all      # Chạy typecheck, chống AI slop, 19 schema JSON, 16.780 câu pypinyin và 22 bộ Vitest
npm run audit:reports     # Tự động xuất báo cáo độ phủ chữ, trực quan và chất lượng sư phạm
npm run test:e2e          # Chạy 6 bộ kiểm thử đầu cuối Playwright
```

## Bộ báo cáo kiểm toán và nghiệm thu tại thư mục gốc

1. [INDEPENDENT_QUALITY_AUDIT.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/INDEPENDENT_QUALITY_AUDIT.md)
2. [LEARNING_EXPERIENCE_REPORT.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/LEARNING_EXPERIENCE_REPORT.md)
3. [EXAM_QUALITY_REPORT.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/EXAM_QUALITY_REPORT.md)
4. [MEMORY_ENGINE_REPORT.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/MEMORY_ENGINE_REPORT.md)
5. [CONTENT_VALIDATION_REPORT.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/CONTENT_VALIDATION_REPORT.md)
6. [PEDAGOGICAL_QUALITY_REPORT.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/PEDAGOGICAL_QUALITY_REPORT.md)
7. [TEST_REPORT.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/TEST_REPORT.md)
8. [FINAL_RELEASE_REPORT.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/FINAL_RELEASE_REPORT.md)
