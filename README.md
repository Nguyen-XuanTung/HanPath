# HanPath | 汉语之路

Nền tảng web học tiếng Trung toàn diện dành riêng cho người Việt Nam, xây dựng theo đề cương HSK 3.0 (công bố tháng 11/2025) từ HSK 1 đến HSK 6, ưu tiên Đọc, Viết, Nói, học liệu trực quan chuẩn ngữ nghĩa và hỗ trợ Nghe có thể bật/tắt linh hoạt.

## 1. Tính năng cốt lõi

- **Học trọn vẹn ngoại tuyến (chi phí 0 đồng/tháng)**: Mọi dữ liệu từ vựng, chữ Hán, thứ tự nét SVG, ngữ pháp, bài học 10 bước, Daily Chinese 9 bước, bản đồ kiến thức truy ngược tiên quyết, đọc hiểu, chấm lỗi viết, nói/nghe, 60 đề thi thử, đề đánh giá độc lập, 7 công cụ dạy lại kiến thức và xuất PDF khổ A4 hoạt động trực tiếp trên trình duyệt với IndexedDB (Dexie) và PWA.
- **Chế độ Daily Chinese 9 bước thống nhất (`/study-plan?mode=daily`)**: Liên kết một mạch từ Ôn cũ, Từ mới chủ đề, Chữ Hán, Ngữ pháp, Hội thoại, Bài đọc, Luyện viết, Luyện nói đến Kiểm tra cuối buổi; tự động giảm dần Pinyin và nghĩa tiếng Việt khi độ ổn định FSRS tăng.
- **Bản đồ kiến thức và truy ngược tiên quyết**: Khi gặp câu khó ở Bài học, Đọc hiểu, Ngữ pháp hoặc Sổ tay lỗi sai, bấm "Truy ngược tiên quyết" để phân tách từng từ vựng, chữ Hán, bộ thủ, mẫu ngữ pháp và lỗi sai cũ theo thứ tự ưu tiên từ yếu nhất đến vững.
- **Hệ sinh thái học liệu trực quan 3.559 tài nguyên độc lập**: Gồm **1.387** minh họa từ vựng cụ thể (374 ảnh thật WebP Wikimedia Commons, 825 biểu tượng OpenMoji, 188 sơ đồ khái niệm), **324** sơ đồ cấu tạo chữ Hán, **255** sơ đồ ngữ pháp, **450** hội thoại/truyện tranh, **300** bài nói theo hình, **200** bài viết theo tranh, **432** bài đọc có minh họa (gồm 12 bộ truyện dài 10 chương), và **211** ảnh tư liệu văn hóa Trung Quốc bản quyền mở (`/culture`).
- **Chuẩn HSK 3.0 tháng 11/2025**: Đủ 5.400 từ vựng tích lũy, 1.940 chữ nhận diện, 700 chữ viết tay và 465 điểm ngữ pháp. Toàn bộ 15 bộ dữ liệu đạt **0,0%** câu siêu ngôn ngữ khuôn mẫu và **0** lỗi ký hiệu CC-CEDICT.
- **Động cơ ghi nhớ FSRS v5 đủ 8 chiều (`/review`)**: Kiểm tra riêng cả 8 chiều gồm nhớ nghĩa, nhận diện mặt chữ, Pinyin, thanh điệu, viết tay, nghe, chuyển hóa ngữ cảnh mới và tự đặt câu; đóng băng `0` từ mới khi tồn đọng từ >= 80 thẻ hoặc tỷ lệ sai >= 42%.
- **Trung tâm luyện thi 0% trùng lặp (`/exams`)**: 3.940 câu chia thành 60 bộ đề thi thử (0% trùng lặp giữa 10 bộ cùng cấp), kèm 394 câu đề đánh giá độc lập chưa từng gặp (`exam-unseen-assessment.json`) và cảnh báo trung thực khi làm lại đề cũ.

## 2. Ảnh chụp màn hình thực tế

![Màn hình Hôm nay trên điện thoại 375px](docs/screenshots/26-mobile-today-375.png)

![Phiên Daily Chinese 5 phút tự lưu tiến độ trên điện thoại 390px](docs/screenshots/27-mobile-daily-5min-390.png)

![Khu vực Học nhanh với điều hướng 4 mục trên điện thoại 360px](docs/screenshots/28-mobile-learn-hub-360.png)

![Thẻ ôn tập FSRS 8 chiều thao tác một tay trên điện thoại 390px](docs/screenshots/29-mobile-flashcard-390.png)

![Bảng điều khiển học tập chế độ sáng trên máy tính](docs/screenshots/01-dashboard-light.png)

![Bản đồ kiến thức và truy ngược tiên quyết](docs/screenshots/24-knowledge-map-prereq.png)

## 3. Kiến trúc hệ thống

- **Tầng giao diện (`src/ui/`)**: React 19, Tailwind CSS v4, Vite 6 và `vite-plugin-pwa` (Workbox precache vỏ ứng dụng; 3.559 hình ảnh tải theo nhu cầu hoặc theo từng gói cấp độ để không làm nặng lần mở đầu).
- **Tầng nghiệp vụ (`src/domain/`)**: Thuật toán thuần TypeScript cho FSRS v5 8 chiều, Daily Chinese 9 bước, Knowledge Graph, chẩn đoán 10 nhóm lỗi viết của người Việt, tách từ, chấm câu ghép nhiều trật tự hợp lệ, xuất PDF hai mặt A4 (`pdf-lib` + `fontkit`).
- **Tầng dữ liệu cục bộ (`src/db/`)**: Dexie IndexedDB 15 bảng (`hanpath_db`) kèm cơ chế xuất/nhập bản sao lưu `.hanpath.json` (tương thích ngược chuẩn `schemaVersion: 1`, tự động loại bỏ `audioBlob`).
- **Tầng cloud miễn phí (`worker/`, `wrangler.jsonc`)**: Cloudflare Workers Free với Static Assets SPA (`not_found_handling: "single-page-application"`, tắt `preview_urls`), bảo vệ một người dùng duy nhất qua Cloudflare Access Free, kèm API đồng bộ tùy chọn Cloudflare D1 Free (hòa giải xung đột theo dấu thời gian mới hơn, tự xếp hàng thử lại khi mất mạng).
- **Máy chủ AI cục bộ tùy chọn (`server/`)**: Hono Gateway chạy thuần cục bộ trên máy tính cá nhân (`127.0.0.1:8787`) khi muốn dùng Gemini API key riêng; không đẩy lên cloud.

Chi tiết phân tầng xem tại [ARCHITECTURE.md](./ARCHITECTURE.md).

## 4. Cách chạy cục bộ trên máy tính

Yêu cầu môi trường:
- Node.js 20 trở lên (đã kiểm thử trên Node v24.14.0) và npm.
- Python 3.10 trở lên kèm `pypinyin` nếu chạy kiểm định âm tiết (`pip install pypinyin`).

```bash
npm install
npm run dev          # Giao diện học tập tại http://localhost:5173
npm run dev:server   # (Tùy chọn) Máy chủ cục bộ Hono khi dùng Gemini API key riêng
```

Các lệnh kiểm định chất lượng:

```bash
npm run typecheck         # Kiểm tra TypeScript strict (0 lỗi)
npm run lint              # Kiểm tra ESLint (0 lỗi)
npm run validate:no-slop    # Kiểm tra nguyên tắc văn phong và tiếng Việt có dấu
npm run validate:content  # Xác thực toàn bộ 19 bộ JSON giáo trình
npm run validate:assets   # Xác thực 3.559 tài nguyên trong ASSET_MANIFEST.json
npm run validate:pinyin   # Đối chiếu pinyin toàn bộ câu mẫu bằng pypinyin
npm test                  # Chạy toàn bộ bộ kiểm thử đơn vị Vitest
npm run build             # Tạo bản production + PWA trong thư mục dist/
npm run test:e2e          # Chạy kiểm thử đầu cuối Playwright (bao gồm viewport mobile)
```

## 5. Cách triển khai cá nhân miễn phí 0 đồng

HanPath được cấu hình sẵn để triển khai trên **Cloudflare Workers Free (Static Assets)** và bảo vệ bằng **Cloudflare Access Free** cho một tài khoản email cá nhân duy nhất, hoàn toàn sử dụng tên miền miễn phí `*.workers.dev` mà không cần mua tên miền hay nâng cấp gói trả phí.

Xem hướng dẫn từng bước tại [DEPLOYMENT_GUIDE_VI.md](./DEPLOYMENT_GUIDE_VI.md) và tình trạng phát hành tại [DEPLOYMENT_REPORT.md](./DEPLOYMENT_REPORT.md).

## 6. Hướng dẫn học hằng ngày

1. Mở chế độ **Daily Chinese 9 bước** tại `/study-plan?mode=daily` hoặc bắt đầu phiên ôn tập tại `/review` mỗi ngày 30 đến 60 phút.
2. Khi ôn từ hoặc đọc hiểu gặp chỗ chưa nắm chắc, dùng nút **"Truy ngược tiên quyết"** để lần về chữ Hán, bộ thủ, cấu trúc ngữ pháp và lỗi sai gốc.
3. Khi tự luyện Nghe bên ngoài (podcast, phim, lớp học), có thể tắt Nghe trong lịch hằng ngày ở `/settings` hoặc `/study-plan` và ghi nhận thời lượng vào Nhật ký nghe ngoài.
4. Trên bản cloud/điện thoại, dùng tab **Phân tích ngoại tuyến** hoặc **Cầu nối Google AI Ultra thủ công** tại `/tutor` để tra cứu và phân tích câu mà không cần API key.

## 7. Hướng dẫn sao lưu và chuyển dữ liệu từ máy tính sang điện thoại

Dữ liệu IndexedDB ở `http://localhost` trên máy tính và ở tên miền cloud `https://hanpath.<tài-khoản>.workers.dev` trên điện thoại nằm ở hai gốc lưu trữ trình duyệt khác nhau nên không tự đồng bộ nếu chưa kích hoạt Cloudflare D1.

Quy trình chuyển toàn bộ lịch sử FSRS và tiến độ học:
1. Mở bản HanPath đang dùng trên máy tính, vào **Cài đặt (`/settings`)**, bấm **Xuất sao lưu `.hanpath.json`**.
2. Gửi tệp `.hanpath.json` qua thiết bị điện thoại (AirDrop, Google Drive cá nhân, Telegram Saved Messages hoặc cáp USB).
3. Mở bản HanPath trên điện thoại, vào **Cài đặt (`/settings`)**, bấm **Khôi phục từ tệp `.hanpath.json`** và chọn tệp vừa chuyển.
4. Kiểm tra lại số thẻ ôn tập, bài học đang dở và điểm thi ở Dashboard hoặc `/analytics`.

## 8. Giới hạn thực tế

- **Cổng Gemini API (`server/`)**: Chỉ hoạt động khi chạy cục bộ trên máy tính cá nhân (`localhost`). Bản cloud hoạt động đầy đủ với Gia sư ngoại tuyến 13 chế độ và Cầu nối Google AI Ultra thủ công.
- **Giọng đọc (TTS) và nhận dạng giọng nói**: Phụ thuộc engine Text-to-Speech và Web Speech API của từng trình duyệt/hệ điều hành; trên iOS Safari hoặc thiết bị không hỗ trợ `SpeechRecognition`, người học dùng tính năng ghi âm phát lại hoặc nhập transcript thủ công.
- **Chấm nét viết chữ Hán**: Chấm đúng thứ tự nét và hình học cơ bản theo bộ dữ liệu Arphic/Make Me a Hanzi, không chấm thẩm mỹ thư pháp.
- **Thẩm định bản ngữ**: Các câu ví dụ và bài đọc HSK 5 đến 6 đã sạch khuôn mẫu máy móc và kiểm định bằng công cụ tự động, cần thêm bước giáo viên bản ngữ rà soát sắc thái tự nhiên. Hội thoại, bài đọc và nhóm từ của 95 bài 4.0 do Claude soạn, chưa có người bản ngữ duyệt; trạng thái này ghi trong trường `reviewStatus` và `provenance` của từng tệp bài.

## 9. Tài liệu nghiệm thu và giấy phép dữ liệu mở

HanPath công khai đầy đủ văn bản giấy phép trong thư mục `public/licenses/` và chi tiết ghi công tại [DATA_LICENSES.md](./DATA_LICENSES.md), [IMAGE_CREDITS.md](./IMAGE_CREDITS.md).

Bộ báo cáo nghiệm thu kỹ thuật và chất lượng:
1. [INDEPENDENT_QUALITY_AUDIT.md](./INDEPENDENT_QUALITY_AUDIT.md)
2. [LEARNING_EXPERIENCE_REPORT.md](./LEARNING_EXPERIENCE_REPORT.md)
3. [EXAM_QUALITY_REPORT.md](./EXAM_QUALITY_REPORT.md)
4. [MEMORY_ENGINE_REPORT.md](./MEMORY_ENGINE_REPORT.md)
5. [CONTENT_VALIDATION_REPORT.md](./CONTENT_VALIDATION_REPORT.md)
6. [PEDAGOGICAL_QUALITY_REPORT.md](./PEDAGOGICAL_QUALITY_REPORT.md)
7. [TEST_REPORT.md](./TEST_REPORT.md)
8. [FINAL_RELEASE_REPORT.md](./FINAL_RELEASE_REPORT.md)
9. [DEPLOYMENT_GUIDE_VI.md](./DEPLOYMENT_GUIDE_VI.md)
10. [DEPLOYMENT_REPORT.md](./DEPLOYMENT_REPORT.md)

## HanPath 4.0: học theo bài

- Trang đầu cho biết bài và nhóm từ đang học dở; bấm một lần là vào học tiếp.
- 95 bài HSK 1 đến 6. Mỗi bài chia nhóm từ vừa sức, có hội thoại và bài đọc dùng đúng từ và điểm ngữ pháp của bài. Câu ví dụ có pinyin và nghĩa tiếng Việt.
- Chữ Hán được giải thích ngay trong bài: nguồn gốc lịch sử, cấu tạo hiện đại và mẹo nhớ tách riêng.
- Đọc và nói theo từng câu: chỉnh tốc độ, lặp câu khó, tự dừng khi rời trang; báo rõ khi máy không có giọng tiếng Trung.
- "Xong nhóm này" tạo thẻ FSRS cho từ mới và không ghi đè thẻ cũ. Daily Chinese lấy từ và ngữ pháp của bài đang học.
- Câu mẫu và từ vựng tách theo bài, chỉ tải khi mở bài. Gói ngoại tuyến theo từng cấp ở `/me`.
- Nâng cấp từ 3.0 giữ nguyên tiến độ, thẻ ôn, ghi chú và câu đã lưu; tệp `.hanpath.json` cũ vẫn khôi phục được.
- Soạn bài: `content/v4/hskN.txt`, biên dịch bằng `python scripts/v4/compile_overlays.py hskN` (xem CLAUDE.md).

## HanPath 4.1: lộ trình riêng và họ từ

- Đã học HSK 2 theo giáo trình cũ (2.0)? Trang đầu hỏi một lần, rồi bắt đầu từ HSK 3. Không có bài kiểm tra xếp lớp.
- 228 từ HSK 1-2 chuẩn 3.0 không có trong danh sách cũ (so với danh sách HSK 2.0 cấp 1-2 của complete-hsk-vocabulary, MIT) được nhắc đúng bài cần dùng, kèm cách đọc, nghĩa và một câu dễ. Bấm "Biết rồi" để bỏ qua: không tạo thẻ ôn. Danh sách đầy đủ ở `/words/background`.
- Ôn tập chỉ gồm từ đã học thật hoặc tự chọn "Học từ này"; ứng dụng không tự đánh dấu đã thuộc.
- Câu ví dụ của mỗi từ: câu dễ trước (ít nhất 90% chữ đã gặp đến bài đó), câu mở rộng sau một nút, nghĩa từ mới ghi ngay dưới câu.
- Họ từ trên trang từ: các từ có cùng chữ với cùng âm và cùng nghĩa (发现 → 出发, 发展), âm khác tách riêng (头发 fà). Từ phiên âm như 沙发 không bị gom. Bấm một từ để xem nhanh ngay tại chỗ.
- Học liệu do Claude soạn và kiểm tra bằng script, chưa có người bản ngữ duyệt.

## HanPath 4.2: hoàn thiện giao diện

- Trang đầu: bài đang học, chỗ sẽ mở lại (phần và nhóm từ) và nút Tiếp tục; bên cạnh là một danh sách ôn tập, từ nền, sửa lỗi, nghe đọc và gợi ý đọc. Trang chỉ hiện khi đã đọc xong tiến độ, nên không nhảy.
- Mục lục HSK: mỗi bài ghi chưa học, đang học (ở phần nào) hoặc đã xong; thẻ "Đang học" đưa thẳng về bài dở.
- Trang từ: hình nhỏ không còn ép nghĩa trên điện thoại; ô cấu tạo không để dấu + lơ lửng; mẹo nhớ có nhãn liên tưởng ngắn; cụm từ xếp lưới; cảnh báo chỉ có vạch màu.
- Ngữ pháp hiện công thức thành từng phần (cố định, bắt buộc, có thể bỏ). Hội thoại không còn giãn rời từng chữ; mỗi người nói một màu.
- Ôn tập: thẻ lên đầu, bộ lọc và hồ sơ trí nhớ gom vào một mục thu gọn, không hiện dòng 0/0. Thanh nghe đọc: phát, lặp, câu trước/sau cùng một hàng.
- Không thêm thư viện; gói tải đầu tăng khoảng 1,6 KB (gzip). Dữ liệu học, ID, FSRS, ghi chú, sao lưu và đồng bộ không đổi.

## Bản thử HanPath 3.0

[Preview và rollback](HANPATH_3_RELEASE.md) · [Phiếu nghiệm thu](HANPATH_3_ACCEPTANCE.md) · [Bảo toàn tiến độ](HANPATH_3_MIGRATION.md). Bản thử trên nhánh riêng, chưa được duyệt phát hành.
