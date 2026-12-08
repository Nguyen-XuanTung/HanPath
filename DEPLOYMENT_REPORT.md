# Báo cáo phát hành GitHub và triển khai Cloud cá nhân HanPath (Cập nhật Grammar Academy HSK 1-6)

Ngày cập nhật: 2026-12-08.

## 1. Thông tin phát hành và triển khai thực tế

- **GitHub Repository**: `https://github.com/Nguyen-XuanTung/HanPath` (public, giữ nguyên visibility).
- **Nhánh chính**: `main` (giữ toàn bộ lịch sử từ M00 đến M42 `584dabc`, các mốc v1.0.0, v1.1.0 và bản nâng cấp Học viện Ngữ pháp HSK 1-6).
- **Release Tags**: `v1.0.0` (phát hành nền tảng cloud), `v1.1.0` (bản tinh chỉnh mobile-first, tách chunk theo route). Bản nâng cấp Học viện Ngữ pháp được đẩy trực tiếp lên nhánh `main` và triển khai live.
- **Production URL thực tế đã kiểm chứng**: `https://hanpath.hanpath.workers.dev`
  - **Worker Version ID hiện tại**: `1d78a293-9229-4c91-9e66-71d5ee66ce1f` (kế thừa từ bản `387eb883-3aff-4cb1-aff5-20616d003fae`).
  - **Preview URLs**: Đã tắt trong `wrangler.jsonc` (`preview_urls: false`).
  - **Trạng thái Cloudflare Access**: API đồng bộ (`/api/sync/*`) đã chặn mặc định (`401`) khi thiếu phiên Cloudflare Access. Giao diện tĩnh tại `https://hanpath.hanpath.workers.dev` hiện đang phản hồi trực tiếp `200 OK`; bạn cần bật **Cloudflare Access Free** trong Cloudflare Dashboard -> Workers & Pages -> `hanpath` -> Settings -> Domains & Routes -> Enable Access (chỉ định Policy Allow duy nhất email cá nhân của bạn) để khóa truy cập công khai.
- **Trạng thái CI/CD (`.github/workflows/ci-cd.yml`)**: Tự động chạy đầy đủ các cổng kiểm định khi push/PR lên `main`, bao gồm `validate:annotations`, `validate:quality-gate` và `validate:grammar` mới bổ sung; bước deploy tự động chỉ chạy sau khi bạn cấu hình 2 GitHub Secrets (`CLOUDFLARE_API_TOKEN` quyền Workers tối thiểu và `CLOUDFLARE_ACCOUNT_ID`).

## 2. Kết quả tối ưu mobile-first và hiệu năng thực tế

- **Điều hướng mobile 4 khu vực chính (`AppShell.tsx`)**: Thanh dưới cùng cho điện thoại gồm `Hôm nay`, `Học` (bảng chọn nhanh Từ vựng, Chữ Hán, Ngữ pháp, Đọc, Viết, Nói, và Nghe có điều kiện theo tùy chọn cá nhân), `Ôn từ` và `Luyện thi`; toàn bộ chức năng nâng cao nằm gọn trong menu phụ.
- **Màn hình Hôm nay gọn nhẹ (`DashboardPage.tsx`)**: Trả lời ngay hôm nay học gì, số thẻ đến hạn ôn, bài đang học dở và kiến thức yếu nhất; vào buổi học Daily Chinese trong tối đa 2 thao tác.
- **Phiên học ngắn 5 đến 90 phút và tự khôi phục**: Hỗ trợ mốc `5`, `10`, `15`, `30`, `60`, `90` phút (co giãn số bước từ 3, 4, 5 đến đủ 9 bước); tự động lưu bước hiện tại và nháp viết của cả Daily Chinese lẫn Bài học HSK 10 bước để tiếp tục đúng bước đang dở.
- **Tối ưu tải trang trên mạng di động**:
  - Tách chunk theo route trong `src/App.tsx`: JS tải đầu tiên (`dist/assets/index-B54U8DUO.js`) đạt `594,09 kB` (`175,50 kB` gzip); chunk của Học viện Ngữ pháp (`dist/assets/GrammarAcademyPage-DVg9s5cY.js`) tải lười chỉ `76,45 kB` (`20,87 kB` gzip).
  - Từ vựng trong Daily Chinese và Bài học tải từng cấp theo nhu cầu qua `vocabLoader.ts`; dữ liệu ngữ pháp tách mảnh theo HSK 1-6 qua `grammarLoader.ts`.
- **Thông số gói `dist/` vs hạn mức Cloudflare Workers Free (đo tại build deploy ngày 2026-12-08)**:
  - Tổng số tệp: **3.982 tệp** (giới hạn gói Free: `20.000` tệp).
  - Tổng dung lượng: **235,78 MiB**.
  - Tệp lớn nhất (`hsk-all.json`): **13,57 MiB** (`14.232.021` byte, dưới giới hạn `25 MiB` mỗi tệp của gói Free).
  - Service Worker (`dist/sw.js`): precache **88 mục** vỏ ứng dụng và chunk JS (`2.599,75 KiB`); **0** hình ảnh học liệu bị ép tải trước.

## 3. Kết quả kiểm thử cục bộ và kiểm thử production thực tế

### 3.1. Bộ kiểm định đầy đủ trước khi phát hành
- `npm run typecheck` và `npm run lint`: 0 lỗi.
- `npm run validate:no-slop`: đạt chuẩn, 0 em/en dash, 0 emoji trang trí, 0 tiếng Việt mất dấu.
- `npm run validate:content`: **33/33** bộ JSON hợp lệ (gồm `571` điểm ngữ pháp HSK 1-6, `1.717` bài luyện ngữ pháp 16 dạng, `131` bảng phân biệt, `292` chỉ mục `word-usage-index` bên cạnh kho từ vựng, chữ Hán, bài đọc và đề thi).
- `npm run validate:assets`: **3.815** tài nguyên hình ảnh độc lập hợp lệ (gồm **361** SVG khái niệm ngữ pháp duy nhất thuộc **28** họ sơ đồ).
- `npm run validate:pinyin`: **25.323** cặp chữ Hán và Pinyin đạt chuẩn, 0 lỗi.
- `npm run validate:annotations`: **19/19** bộ dữ liệu đạt chuẩn 100%.
- `npm run validate:discovery`, `npm run validate:quality-gate` và `npm run validate:grammar`: đạt chuẩn 100%, 0 vi phạm.
- `npm test` (Vitest): **31/31 tệp, 88/88 test đạt 100%** (bao gồm `grammarAcademy.test.ts` 8/8, `independentQualityGate.test.ts` 2/2, `mobileFirstLearning.test.ts`, `cloudSync.test.ts`, `worker.test.ts`, `backup.test.ts`).
- `npx playwright test --workers=2` (Playwright Chromium): **16/16 kịch bản đạt** trong 1,5 phút trên desktop và các viewport di động (`320px`, `360px`, `375px`, `390px`, `430px`), chạy với `--workers=2` để tránh tranh chấp ghi ảnh `docs/screenshots/*.png` trên Windows. Lưu ý trung thực: kiểm thử di động sử dụng giả lập viewport Chromium, **không tuyên bố đã kiểm thử trên thiết bị iPhone/Android vật lý**.
- `npm audit --omit=dev`: ghi nhận 2 cảnh báo phụ thuộc có sẵn (`@hono/node-server` mức moderate và `zod < 4.6.6` mức high cần nâng cấp breaking lên Zod v4; không ảnh hưởng tĩnh phía trình duyệt).

### 3.2. Smoke test HTTPS trực tiếp trên URL production `https://hanpath.hanpath.workers.dev` (2026-12-08)
- `GET /` và `GET /grammar` -> `200 text/html` (SPA routing và truy cập thẳng đường dẫn Học viện Ngữ pháp hoạt động ổn định).
- `GET /data/grammar/hsk1-6.json` (`571` mục), `GET /data/grammar/handbook-hsk1.json` (`99` mục), `GET /data/grammar/handbook-hsk6.json` (`51` mục), `GET /data/grammar/comparisons.json` (`131` nhóm), `GET /data/grammar/exercises-hsk1.json` (`363` bài), `GET /data/grammar/word-usage-index.json` (`292` mục) -> đều phản hồi `200 application/json` với đúng số lượng bản ghi.
- `GET /assets/grammar/gr_gh-1-particle-le.svg` -> `200 image/svg+xml` (`6.777` byte, chứa `<svg`).
- `GET /api/health` -> `200 application/json` (`ok=true`, `runtime="cloudflare-workers"`, `localAiGateway=false`, `cloudSyncConfigured=false`).
- `GET /api/sync/snapshot` -> `401 application/json` (chặn truy cập đồng bộ chưa xác thực qua Cloudflare Access).
- Lưu ý: kiểm thử trình duyệt không đầu trực tiếp trên URL cloud cho luồng học 5 phút (`v1.1.0`) đã thực hiện ở lần phát hành `2026-12-04`; ở bản `2026-12-08` này phần UI được kiểm thử E2E qua `vite preview` (16/16 kịch bản) kết hợp xác minh HTTPS trên production.

## 4. Vận hành hằng ngày, chi phí và giới hạn

- **Chi phí thực tế**: **0 đồng/tháng** (Cloudflare Workers Free + Static Assets Free + GitHub Actions Free; không mua tên miền, không bật Workers Paid).
- **Cách thêm PWA trên điện thoại**: Android Chrome dùng `Cài đặt ứng dụng`; iPhone Safari dùng `Chia sẻ -> Thêm vào Màn hình chính`.
- **Chuyển tiến độ từ máy tính sang điện thoại**: Xuất tệp `.hanpath.json` ở `/settings` trên bản local -> Khôi phục từ tệp `.hanpath.json` ở `/settings` trên bản cloud (hoặc gắn tùy chọn Cloudflare D1 Free theo `DEPLOYMENT_GUIDE_VI.md`).
- **Cơ chế đồng bộ**: Một cơ chế duy nhất (Cloudflare D1 Free sau Cloudflare Access kết hợp IndexedDB cục bộ; không tải tệp ghi âm `audioBlob`; gộp theo dấu thời gian mới hơn và xếp hàng thử lại khi có mạng).
- **Chức năng chỉ hỗ trợ cục bộ**: Máy chủ Hono Gemini API Gateway (`server/index.ts`) chỉ chạy trên `localhost`; trên cloud sử dụng Gia sư ngoại tuyến 13 chế độ và Cầu nối Google AI Ultra thủ công.
