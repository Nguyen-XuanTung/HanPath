# Báo cáo phát hành GitHub và triển khai Cloud cá nhân HanPath (v1.1.0)

Ngày cập nhật: 2026-12-04.

## 1. Thông tin phát hành và triển khai thực tế

- **GitHub Repository**: `https://github.com/Nguyen-XuanTung/HanPath` (public, giữ nguyên visibility).
- **Nhánh chính**: `main` (giữ toàn bộ lịch sử từ M00 đến M42 `584dabc`, các commit `e09253e`, `2cabf5a`, `289bbea` và commit báo cáo này).
- **Release Tags**: `v1.0.0` (phát hành nền tảng cloud), `v1.1.0` (bản tinh chỉnh mobile-first, tách chunk theo route và đã deploy live lên Cloudflare Workers Free).
- **Production URL thực tế đã kiểm chứng**: `https://hanpath.hanpath.workers.dev`
  - **Worker Version ID**: `387eb883-3aff-4cb1-aff5-20616d003fae`
  - **Preview URLs**: Đã tắt trong `wrangler.jsonc` (`preview_urls: false`).
  - **Trạng thái Cloudflare Access**: API đồng bộ (`/api/sync/*`) đã chặn mặc định (`401`) khi thiếu phiên Cloudflare Access. Giao diện tĩnh tại `https://hanpath.hanpath.workers.dev` hiện đang phản hồi trực tiếp `200 OK`; bạn cần bật **Cloudflare Access Free** trong Cloudflare Dashboard -> Workers & Pages -> `hanpath` -> Settings -> Domains & Routes -> Enable Access (chỉ định Policy Allow duy nhất email cá nhân của bạn) để khóa truy cập công khai.
- **Trạng thái CI/CD (`.github/workflows/ci-cd.yml`)**: Đã đẩy lên `main`. Tự động chạy kiểm định khi push/PR lên `main`; bước deploy tự động chỉ chạy sau khi bạn cấu hình 2 GitHub Secrets (`CLOUDFLARE_API_TOKEN` quyền Workers tối thiểu và `CLOUDFLARE_ACCOUNT_ID`).

## 2. Kết quả tối ưu mobile-first và hiệu năng thực tế

- **Điều hướng mobile 4 khu vực chính (`AppShell.tsx`)**: Thanh dưới cùng cho điện thoại gồm `Hôm nay`, `Học` (bảng chọn nhanh Từ vựng, Chữ Hán, Ngữ pháp, Đọc, Viết, Nói, và Nghe có điều kiện theo tùy chọn cá nhân), `Ôn từ` và `Luyện thi`; toàn bộ chức năng nâng cao nằm gọn trong menu phụ.
- **Màn hình Hôm nay gọn nhẹ (`DashboardPage.tsx`)**: Trả lời ngay hôm nay học gì, số thẻ đến hạn ôn, bài đang học dở và kiến thức yếu nhất; vào buổi học Daily Chinese trong tối đa 2 thao tác.
- **Phiên học ngắn 5 đến 90 phút và tự khôi phục**: Hỗ trợ mốc `5`, `10`, `15`, `30`, `60`, `90` phút (co giãn số bước từ 3, 4, 5 đến đủ 9 bước); tự động lưu bước hiện tại và nháp viết của cả Daily Chinese lẫn Bài học HSK 10 bước để tiếp tục đúng bước đang dở.
- **Tối ưu tải trang trên mạng di động**:
  - Tách chunk theo 27 route trong `src/App.tsx`: JS tải đầu tiên giảm từ `2.179,70 kB` (`798,54 kB` gzip) xuống còn `539,26 kB` (`161,82 kB` gzip), tức giảm **79,7%** dung lượng nén tải lúc mở app.
  - Từ vựng trong Daily Chinese và Bài học tải từng cấp theo nhu cầu qua `vocabLoader.ts` (ví dụ `hsk2.json` chỉ `736 KB` thay vì `18,34 MB` cho `hsk-all.json`).
- **Thông số gói `dist/` vs hạn mức Cloudflare Workers Free**:
  - Tổng số tệp: **3.660 tệp** (giới hạn gói Free: `20.000` tệp).
  - Tổng dung lượng: **117,12 MB**.
  - Tệp lớn nhất (`hsk-all.json`): **18,34 MiB** (giới hạn gói Free: `25 MiB` mỗi tệp).
  - Service Worker (`dist/sw.js`): precache **66 mục** vỏ ứng dụng và chunk JS (`2.236,16 KiB`); **0** hình ảnh học liệu bị ép tải trước.

## 3. Kết quả kiểm thử cục bộ và kiểm thử production thực tế

### 3.1. Bộ kiểm định đầy đủ trước khi phát hành
- `npm run typecheck` và `npm run lint`: 0 lỗi.
- `npm run validate:no-slop`: 127 tệp đạt chuẩn, 0 em/en dash, 0 emoji trang trí, 0 tiếng Việt mất dấu.
- `npm run validate:content`: 19/19 tệp JSON giáo trình hợp lệ (`5.400` từ, `1.940` chữ Hán, `465` ngữ pháp, `300` bài học, `432` bài đọc, `3.024` câu dịch, `3.940` câu thi thử, `394` đề đánh giá độc lập).
- `npm run validate:assets`: `3.559` tài nguyên hình ảnh độc lập hợp lệ.
- `npm run validate:pinyin`: `16.780` cặp chữ Hán và Pinyin đạt chuẩn, 0 lỗi.
- `npm test` (Vitest): **25/25 tệp, 62/62 test đạt** (gồm `mobileFirstLearning.test.ts`, `cloudSync.test.ts`, `worker.test.ts`, `backup.test.ts`).
- `npm run test:e2e` (Playwright Chromium): **9/9 kịch bản đạt** trong 36,3 giây across desktop và viewport di động **360px, 375px, 390px và 430px**, kèm 5 ảnh chụp màn hình mobile mới (`26` đến `30` trong `docs/screenshots/`). Lưu ý trung thực: kiểm thử di động sử dụng giả lập viewport Chromium, **không tuyên bố đã kiểm thử trên thiết bị iPhone vật lý**.

### 3.2. Smoke test trực tiếp trên URL production `https://hanpath.hanpath.workers.dev`
- `GET /`, `GET /lessons/l-2-01`, `GET /study-plan?mode=daily&mins=5` -> `200 text/html` (SPA routing và truy cập thẳng URL con hoạt động ổn định).
- `GET /manifest.webmanifest` -> `200 application/manifest+json`; `GET /icons/icon-192.png` -> `200 image/png`; `GET /fonts/LXGWWenKai-HSK.ttf` -> `200 font/ttf`; `GET /data/vocab/hsk2.json` -> `200 application/json`.
- `GET /api/health` -> `200 application/json` (`ok=true`, `localAiGateway=false`, `cloudSyncConfigured=false`).
- `GET /api/ai/config` -> `501 application/json` (trả JSON sạch, không lỗi SPA HTML).
- `GET /api/sync/snapshot` -> `401 application/json` (chặn truy cập đồng bộ chưa xác thực).
- Kiểm thử trình duyệt không đầu ở viewport `390x844` trực tiếp trên `https://hanpath.hanpath.workers.dev`: mở `/`, bấm chọn phiên `5 phút` -> `Bắt đầu học ngay`, đi tiếp `Bước 2/3` và tải lại trang vẫn tự khôi phục đúng bước, mở `/vocabulary`, `/review`, `/settings` (`Chỉ chạy trên máy tính`), tràn ngang `0 px`, lỗi trang `[]`, yêu cầu tới `localhost/127.0.0.1` `[]`.

## 4. Vận hành hằng ngày, chi phí và giới hạn

- **Chi phí thực tế**: **0 đồng/tháng** (Cloudflare Workers Free + Static Assets Free + GitHub Actions Free; không mua tên miền, không bật Workers Paid).
- **Cách thêm PWA trên điện thoại**: Android Chrome dùng `Cài đặt ứng dụng`; iPhone Safari dùng `Chia sẻ -> Thêm vào Màn hình chính`.
- **Chuyển tiến độ từ máy tính sang điện thoại**: Xuất tệp `.hanpath.json` ở `/settings` trên bản local -> Khôi phục từ tệp `.hanpath.json` ở `/settings` trên bản cloud (hoặc gắn tùy chọn Cloudflare D1 Free theo `DEPLOYMENT_GUIDE_VI.md`).
- **Cơ chế đồng bộ**: Một cơ chế duy nhất (Cloudflare D1 Free sau Cloudflare Access kết hợp IndexedDB cục bộ; không tải tệp ghi âm `audioBlob`; gộp theo dấu thời gian mới hơn và xếp hàng thử lại khi có mạng).
- **Chức năng chỉ hỗ trợ cục bộ**: Máy chủ Hono Gemini API Gateway (`server/index.ts`) chỉ chạy trên `localhost`; trên cloud sử dụng Gia sư ngoại tuyến 13 chế độ và Cầu nối Google AI Ultra thủ công.
