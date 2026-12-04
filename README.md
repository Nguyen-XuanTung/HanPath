# HanPath | 汉语之路

Nền tảng web học tiếng Trung toàn diện dành riêng cho người Việt Nam, xây dựng theo đề cương HSK 3.0 (bản công bố tháng 11/2025) từ HSK 1 đến HSK 6, ưu tiên Đọc, Viết, Nói, học liệu trực quan và hỗ trợ Nghe có thể bật/tắt linh hoạt.

## Điểm cốt lõi của hệ thống

- **Hoạt động trọn vẹn ngoại tuyến (không cần API key)**: Mọi dữ liệu từ vựng, chữ Hán, nét viết SVG, ngữ pháp, bài học 10 bước, đọc hiểu, chấm lỗi viết 10 nhóm, luyện nghe/nói, thi thử, 7 công cụ dạy lại kiến thức và xuất PDF A4 chạy trực tiếp trên trình duyệt với IndexedDB (Dexie) và bộ nhớ đệm PWA.
- **Hệ sinh thái học liệu trực quan 3.752 tài nguyên độc lập**: Gồm 1.580 thẻ từ vựng có hình (20 nhóm nghĩa + 9 chế độ luyện tập), 324 minh họa cấu tạo chữ Hán từ nét thật Arphic, 255 sơ đồ ngữ pháp, 450 hội thoại và truyện tranh 4 khung (`/conversations`), 300 bài nói theo hình, 200 bài viết theo tranh (ẩn đáp án trước khi nộp), 432 bài đọc phân cấp kèm 12 bộ truyện dài 10 chương, và 211 ảnh tư liệu văn hóa Trung Quốc có bản quyền mở qua 14 lĩnh vực (`/culture`).
- **Chuẩn HSK 3.0 công bố tháng 11/2025**: Đủ 5.400 từ vựng tích lũy (300 / 200 / 500 / 1.000 / 1.600 / 1.800), 1.940 chữ nhận diện, 700 chữ viết tay bắt buộc và 465 điểm ngữ pháp. Toàn bộ 5.400 từ vựng đã làm sạch markup CC-CEDICT và bổ sung ví dụ `basicExample`; 465 điểm ngữ pháp, 300 bài học, 3.024 câu dịch và 1.306 câu ngân hàng đề thi đều đã kiểm định chống trùng lặp.
- **Lộ trình thích ứng cho người Việt**: Kiểm tra đầu vào 12 năng lực phát hiện lỗ hổng nền tảng HSK 1 đến 2; FSRS v5 theo dõi 8 chiều kỹ năng tách riêng Nhận diện (từ 7 ngày) và Chủ động sử dụng (từ 21 ngày).
- **Sổ tay lỗi sai chống học vẹt**: Tự động ghi nhận lỗi sai và sinh 3 bài tập biến thể hoàn toàn mới để kiểm tra chuyển hóa kiến thức trước khi đóng lỗi.
- **Xuất phiếu bài tập in khổ A4 hai mặt**: Nhúng bộ font tĩnh tiếng Việt + chữ Hán (`LXGWWenKai-HSK.ttf` + `NotoSans`), mọi trang lẻ chỉ có đề bài và ô chữ điền `田字格`, mọi trang chẵn kế tiếp là đáp án và giải thích.

## Yêu cầu môi trường và khởi chạy

- Node.js 20 trở lên (đã kiểm thử trên Node v24.14.0) và npm.
- Python 3.10 trở lên kèm gói `pypinyin`, `Pillow`, `requests` nếu chạy lại các script biên dịch hoặc kiểm định âm tiết.

```bash
# 1. Cài đặt phụ thuộc
npm install

# 2. Chạy ứng dụng học tập (Vite dev server tại http://localhost:5173)
npm run dev

# 3. (Tùy chọn) Chạy máy chủ cục bộ Hono nếu muốn dùng Gemini API qua khóa riêng
npm run dev:server
```

## Các lệnh kiểm định và xây dựng

```bash
npm run lint              # Kiểm tra ESLint
npm run build             # Kiểm tra TypeScript strict và tạo bản production + PWA trong dist/
npm run validate:assets   # Xác thực toàn bộ 3.752 tệp trong ASSET_MANIFEST.json trên đĩa
npm run validate:all      # Chạy typecheck, chống AI slop, 18 schema JSON, đối chiếu pypinyin và Vitest
npm run audit:reports     # Tự động xuất báo cáo độ phủ chữ, trực quan và chất lượng sư phạm
npm run test:e2e          # Chạy kiểm thử đầu cuối Playwright (cần build trước)
```

## Cấu trúc thư mục chính

- `src/domain/`: Thuật toán sư phạm (FSRS v5, kiểm tra đầu vào, tách từ, Pinyin, đánh giá viết tiếng Trung, sinh bài tập chuyển hóa, ghép 60 đề thi, xuất PDF A4, cầu nối AI, danh mục học liệu hình ảnh).
- `src/db/`: Lưu trữ IndexedDB với Dexie (`hanpathDb.ts`) và sao lưu/khôi phục `.hanpath.json` kiểm định Zod tương thích ngược từ bản v1 (`backup.ts`).
- `src/ui/`: 32 màn hình học tập thực tế theo phong cách "Modern Sinological Studio" (hỗ trợ nền sáng/tối, Giản thể/Phồn thể, bật/tắt Nghe, tra từ nhanh `Ctrl+K`).
- `server/`: Máy chủ cục bộ Hono (`127.0.0.1:8787`) bảo vệ Gemini API key ở `.data/ai-secrets.json`.
- `public/data/` và `public/assets/`: Kho dữ liệu JSON chuẩn hóa, 3.752 tệp hình ảnh tối ưu cục bộ và `public/licenses/` chứa toàn bộ giấy phép nguồn mở.
- `scripts/`: Bộ script biên dịch học liệu trực quan, làm sạch sư phạm và kiểm định tự động.
- `tests/`: Bộ kiểm thử đơn vị (Vitest) và kiểm thử đầu cuối (Playwright).

## Bộ tài liệu nghiệm thu

1. [README.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/README.md)
2. [USER_GUIDE_VI.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/USER_GUIDE_VI.md)
3. [CURRICULUM_MAP.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/CURRICULUM_MAP.md)
4. [HSK_SYLLABUS_MAPPING.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/HSK_SYLLABUS_MAPPING.md)
5. [CONTENT_SOURCES.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/CONTENT_SOURCES.md)
6. [DATA_LICENSES.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/DATA_LICENSES.md)
7. [CONTENT_COVERAGE_REPORT.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/CONTENT_COVERAGE_REPORT.md)
8. [CONTENT_VALIDATION_REPORT.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/CONTENT_VALIDATION_REPORT.md)
9. [VISUAL_AND_PEDAGOGICAL_AUDIT.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/VISUAL_AND_PEDAGOGICAL_AUDIT.md)
10. [VISUAL_CONTENT_COVERAGE.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/VISUAL_CONTENT_COVERAGE.md)
11. [PEDAGOGICAL_QUALITY_REPORT.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/PEDAGOGICAL_QUALITY_REPORT.md)
12. [PERFORMANCE_REPORT.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/PERFORMANCE_REPORT.md)
13. [IMAGE_CREDITS.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/IMAGE_CREDITS.md)
14. [ARCHITECTURE.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/ARCHITECTURE.md)
15. [TEST_REPORT.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/TEST_REPORT.md)
16. [SECURITY_REVIEW.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/SECURITY_REVIEW.md)
17. [FINAL_RELEASE_REPORT.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/FINAL_RELEASE_REPORT.md)
