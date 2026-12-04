# HanPath | 汉语之路

Nền tảng web học tiếng Trung toàn diện dành riêng cho người Việt Nam, xây dựng theo đề cương HSK 3.0 (bản công bố tháng 11/2025) từ HSK 1 đến HSK 6, ưu tiên Đọc, Viết, Nói và hỗ trợ Nghe có thể bật/tắt linh hoạt.

## Điểm cốt lõi của hệ thống

- **Hoạt động trọn vẹn ngoại tuyến (không cần API key)**: Mọi dữ liệu từ vựng, chữ Hán, nét viết SVG, ngữ pháp, bài học 10 bước, đọc hiểu, chấm lỗi viết 10 nhóm, luyện nghe/nói, thi thử và xuất PDF A4 chạy trực tiếp trên trình duyệt với IndexedDB (Dexie) và bộ nhớ đệm PWA.
- **Chuẩn HSK 3.0 công bố tháng 11/2025**: Đủ 5.400 từ vựng tích lũy (300 / 500 / 1.000 / 2.000 / 3.600 / 5.400), 1.940 chữ nhận diện, 700 chữ viết tay bắt buộc và 465 điểm ngữ pháp. Tách bạch hoàn toàn với mốc HSK 2.0 cũ (có bảng đối chiếu riêng).
- **Lộ trình thích ứng cho người Việt**: Kiểm tra đầu vào 12 năng lực phát hiện lỗ hổng nền tảng HSK 1 đến 2; FSRS v5 theo dõi 8 chiều kỹ năng tách riêng Nhận diện (từ 7 ngày) và Chủ động sử dụng (từ 21 ngày).
- **Sổ tay lỗi sai chống học vẹt**: Tự động ghi nhận lỗi sai và sinh 3 bài tập biến thể hoàn toàn mới để kiểm tra chuyển hóa kiến thức trước khi đóng lỗi.
- **Ba cơ chế gia sư AI**: Phân tích ngoại tuyến (0 API), cầu nối Google AI Ultra thủ công (sao chép prompt có ngữ cảnh + kiểm định JSON dán lại), và tùy chọn Gemini API trên máy chủ cục bộ Hono với cổng xác nhận chi phí và trần ngân sách.
- **Xuất phiếu bài tập in khổ A4 hai mặt**: Nhúng bộ font tĩnh tiếng Việt + chữ Hán (`LXGWWenKai-HSK.ttf` + `NotoSans`), mọi trang lẻ chỉ có đề bài và ô chữ điền `田字格`, mọi trang chẵn kế tiếp là đáp án và giải thích.

## Yêu cầu môi trường và khởi chạy

- Node.js 20 trở lên (đã kiểm thử trên Node v24.14.0) và npm.
- Python 3.10 trở lên kèm gói `pypinyin` nếu chạy lại các script biên dịch hoặc kiểm định âm tiết.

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
npm run validate:all      # Chạy typecheck, chống AI slop, schema JSON, đối chiếu pypinyin và Vitest
npm run audit:reports     # Tự động thống kê số lượng học liệu ra CONTENT_COVERAGE_REPORT.md
npm run test:e2e          # Chạy kiểm thử đầu cuối Playwright (cần build trước)
```

## Cấu trúc thư mục chính

- `src/domain/`: Toàn bộ thuật toán sư phạm (FSRS v5, kiểm tra đầu vào, tách từ, Pinyin, đánh giá viết tiếng Trung, sinh bài tập chuyển hóa, ghép 60 đề thi, xuất PDF A4, cầu nối AI).
- `src/db/`: Lưu trữ IndexedDB với Dexie (`hanpathDb.ts`) và sao lưu/khôi phục `.hanpath.json` kiểm định Zod (`backup.ts`).
- `src/ui/`: 30 màn hình học tập thực tế với thiết kế "Modern Sinological Studio" (hỗ trợ nền giấy sáng/mực tối, Giản thể/Phồn thể, bật/tắt Nghe, tra từ nhanh `Ctrl+K`).
- `server/`: Máy chủ cục bộ Hono (`127.0.0.1:8787`) bảo vệ Gemini API key ở `.data/ai-secrets.json`.
- `public/data/`: Kho dữ liệu JSON chuẩn hóa và `public/licenses/` chứa toàn bộ giấy phép nguồn mở.
- `scripts/`: Bộ script biên dịch học liệu và kiểm định chất lượng tự động.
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
9. [ARCHITECTURE.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/ARCHITECTURE.md)
10. [TEST_REPORT.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/TEST_REPORT.md)
11. [SECURITY_REVIEW.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/SECURITY_REVIEW.md)
12. [FINAL_RELEASE_REPORT.md](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/FINAL_RELEASE_REPORT.md)
