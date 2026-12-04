# Kiến trúc hệ thống HanPath

HanPath được xây dựng theo kiến trúc Local-First (ưu tiên dữ liệu trên máy người học), phân tách rạch ròi giữa tầng Domain thuần TypeScript, tầng lưu trữ IndexedDB, giao diện React 19 và máy chủ API cục bộ tùy chọn.

## 1. Sơ đồ phân tầng mã nguồn

```text
src/
  domain/         # Luật sư phạm và tính toán thuần (không phụ thuộc React hay DOM)
    ai/           # Gia sư ngoại tuyến, cầu nối Gemini Ultra thủ công
    audio/        # Ước lượng tần số cơ bản F0 bằng tự tương quan chuẩn hóa
    curriculum/   # Kế hoạch học tập cá nhân 18-24 tháng và bài học 10 bước
    error-notebook/ # Tổng hợp lỗi và sinh bài luyện chuyển hóa không lặp câu cũ
    exams/        # Ghép 60 đề thi thử từ exam-pool.json và chấm điểm ước lượng
    fsrs/         # Thuật toán FSRS v5 8 chiều kỹ năng và ngưỡng chủ động >= 21 ngày
    pinyin/       # Chuẩn hóa Pinyin, dấu thanh và quy tắc biến điệu
    placement/    # Kiểm tra đầu vào thích ứng 12 năng lực
    segmentation/ # Tách từ tiếng Trung tham chiếu từ điển HSK 3.0
    sentence-builder/ # Chấm ghép câu chấp nhận nhiều trật tự hợp lệ
    syllabus/     # ExamSpecs phân phiên bản tách bạch HSK 3.0 (11/2025) và HSK 2.0
    vocabulary/   # 14 chiều luyện tập từ vựng
    workbook/     # Trình tạo tệp PDF 2 mặt khổ A4 (pdf-lib + fontkit)
    writing-evaluator/ # Chẩn đoán 10 nhóm lỗi viết của người Việt và diff từ
  db/             # Dexie IndexedDB (15 bảng) và sao lưu/khôi phục .hanpath.json (Zod)
  infrastructure/ # Bộ đồng bộ Supabase tùy chọn (mặc định tắt)
  ui/             # Giao diện React 19 + Tailwind CSS v4 (30 tuyến đường chức năng)
server/           # Máy chủ Hono cục bộ (127.0.0.1:8787) bảo vệ khóa Gemini API
public/data/      # Dữ liệu JSON tĩnh đã kiểm định schema và pypinyin
public/fonts/     # Font tĩnh SIL OFL 1.1 (LXGWWenKai-HSK.ttf, NotoSans-Static)
```

## 2. Tầng lưu trữ dữ liệu cục bộ (IndexedDB + PWA)

- **15 bảng Dexie (`HanPathDatabase`)**: `preferences`, `fsrsCards`, `errors`, `placements`, `lessonProgress`, `hanziPractice`, `writingSubmissions`, `speakingSessions`, `readingHistory`, `examAttempts`, `externalListening`, `customDictionary`, `notes`, `bookmarks`, `studyLogs`.
- **Chiến lược bộ nhớ đệm PWA (`vite-plugin-pwa`)**: Precache mã ứng dụng (`dist/sw.js`), runtime cache `CacheFirst` cho `/data/*.json` và `/fonts/*`, kèm nút tải trước 1 chạm trong Cài đặt.
- **Sao lưu kiểm định schema**: Hàm `exportBackup` và `importBackup` trong `src/db/backup.ts` xác thực toàn bộ tệp `.hanpath.json` bằng Zod trước khi ghi vào IndexedDB.

## 3. Tầng xuất bản PDF đa hệ chữ

- `src/domain/workbook/pdfWorkbookGenerator.ts` dùng `pdf-lib` và `@pdf-lib/fontkit` nhúng đồng thời `LXGWWenKai-HSK.ttf` (bao phủ 15.395 điểm mã chữ Hán) và `NotoSans-Static` (tiếng Việt + Pinyin có dấu thanh).
- Bộ tách phân đoạn văn bản (`splitMixedSegments`) tự động chuyển font theo từng ký tự CJK và Latin trong cùng một dòng để tránh lỗi thiếu ký tự khi trộn tiếng Việt, Pinyin và chữ Hán.

## 4. Tầng AI và ranh giới máy chủ

- Mọi phân hệ học tập chạy 100% ở phía trình duyệt mà không cần máy chủ AI.
- Khi người dùng muốn dùng Gemini API bằng khóa riêng, Vite proxy đường dẫn `/api/*` tới `http://127.0.0.1:8787` (`server/index.ts`), nơi quản lý khóa bí mật và kiểm soát ngân sách độc lập với trình duyệt.
