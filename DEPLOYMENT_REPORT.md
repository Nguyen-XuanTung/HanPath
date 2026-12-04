# Báo cáo phát hành GitHub và triển khai Cloud cá nhân HanPath (v1.0.0)

Ngày cập nhật: 2026-12-04.

## 1. Thông tin phát hành và trạng thái triển khai trung thực

- **GitHub Repository**: `https://github.com/Nguyen-XuanTung/HanPath` (public, giữ nguyên visibility theo hiện trạng).
- **Nhánh chính**: `main` (đã chuẩn hóa từ `master` và giữ nguyên toàn bộ lịch sử commit).
- **Commit trước khi cấu hình deploy (M42 Feature Freeze)**: `584dabc`
- **Commit cấu hình deployment và sửa lỗi mobile/cloud**: `e09253e` (`feat(deploy): configure Cloudflare Workers Free, D1 sync, PWA icons, mobile fixes, and CI/CD`), kèm commit bổ sung tài liệu báo cáo này.
- **Release Tag**: `v1.0.0` (annotated tag, không ghi đè tag cũ).
- **Production URL thực tế**: **Chưa có URL `*.workers.dev` hoạt động trên mạng** vì môi trường máy tính hiện tại chưa đăng nhập Cloudflare Wrangler (`npx wrangler whoami` trả về chưa xác thực) và chưa cấu hình chính sách email cá nhân trên Cloudflare Zero Trust Dashboard. Báo cáo này giữ nguyên nguyên tắc trung thực tuyệt đối, không bịa URL chưa kiểm chứng.
- **Trạng thái CI/CD (`.github/workflows/ci-cd.yml`)**: Đã đẩy lên nhánh `main`. Toàn bộ 10 bước kiểm định của job `ci` đã chạy và đạt 100% trên máy cục bộ trước khi push; job `deploy` chỉ tự động chạy sau khi người dùng bổ sung 2 GitHub Secrets (`CLOUDFLARE_API_TOKEN` và `CLOUDFLARE_ACCOUNT_ID`).

## 2. Kết quả kiểm thử cục bộ và mô phỏng Workers runtime

### 2.1. Kiểm định mã nguồn, học liệu và kiểm thử đơn vị
- `npm run typecheck`: 0 lỗi (bao gồm `src`, `server`, `worker`, `scripts`, `tests`).
- `npm run lint`: 0 lỗi ESLint.
- `npm run validate:no-slop`: 0 vi phạm em dash, en dash, emoji trang trí và tiếng Việt không dấu.
- `npm run validate:content`: 19/19 tệp JSON giáo trình hợp lệ (`5.400` từ vựng, `1.940` chữ Hán, `465` ngữ pháp, `300` bài học, `432` bài đọc, `3.024` câu dịch, `3.940` đề thi thử, `394` đề đánh giá độc lập).
- `npm run validate:assets`: `3.559` tài nguyên hình ảnh độc lập hợp lệ trên đĩa.
- `npm run validate:pinyin`: `16.780` câu tiếng Trung và Pinyin khớp 100%, 0 lỗi.
- `npm test` (Vitest): **24/24 tệp, 60/60 test đạt** (bao gồm `cloudSync.test.ts` kiểm tra gộp dữ liệu mới hơn và loại bỏ `audioBlob`, cùng `worker.test.ts` kiểm tra chặn truy cập chưa xác thực 401/403 và khóa phiên bản D1 409).

### 2.2. Đóng gói production và thông số hạn mức Cloudflare Free
- `npm run build`: tạo thành công bản production trong `dist/`.
- Tổng số tệp trong `dist/`: **3.614 tệp** (hạn mức Cloudflare Workers Static Assets Free: tối đa `20.000` tệp, đang dùng 18,1%).
- Tổng dung lượng `dist/`: **117,09 MB**.
- Tệp lớn nhất (`dist/data/vocab/hsk-all.json`): **18,34 MiB** (nhỏ hơn giới hạn tối đa `25 MiB` mỗi tệp của gói Free).
- Service Worker (`dist/sw.js`): chỉ precache **20 mục** (2.208,35 KiB gồm vỏ ứng dụng, manifest và icon PNG/SVG); **0** hình ảnh học liệu bị ép tải trước.

### 2.3. Kiểm thử runtime Cloudflare Workers (`npx wrangler dev --port 8799 --local`)
Đã khởi chạy mô phỏng trực tiếp Worker + Static Assets cục bộ và kiểm tra từng đường dẫn:
- `GET /` -> `200 text/html; charset=utf-8` (1.062 bytes)
- `GET /lessons/l-2-01` -> `200 text/html; charset=utf-8` (SPA fallback hoạt động khi vào trực tiếp URL con)
- `GET /api/health` -> `200 application/json` (`ok=true`, `localAiGateway=false`, `cloudSyncConfigured=false`)
- `GET /api/ai/config` -> `501 application/json` (trả JSON thông báo chỉ chạy cục bộ, không trả HTML nhầm)
- `GET /api/sync/snapshot` -> `401 application/json` (chặn tuyệt đối truy cập đồng bộ chưa qua Cloudflare Access)
- `GET /manifest.webmanifest` -> `200 application/manifest+json` (chứa icon PNG 192px, 512px và SVG)
- `GET /icons/icon-192.png` -> `200 image/png` (7.112 bytes)
- `GET /fonts/LXGWWenKai-HSK.ttf` -> `200 font/ttf` (8.113.116 bytes)

### 2.4. Kiểm thử đầu cuối Playwright (`npm run test:e2e`)
- Kết quả: **8/8 test đạt** trong 26,3 giây (kiểm thử trên trình duyệt Chromium giả lập viewport; **không tuyên bố đã kiểm thử trên thiết bị iPhone vật lý thực tế**).
- Đã xác minh không có lỗi tràn ngang (`scrollWidth <= innerWidth + 2px`) tại **360px, 375px, 390px và 430px** trên `/`, `/study-plan?mode=daily`, `/review`, `/hanzi-lab`, `/reading`, `/speaking`, `/workbook`, `/settings` (sau khi sửa lỗi co giãn ở `ReadingStudioPage.tsx` và `HanziLabPage.tsx`).
- Đã xác minh tải `manifest.webmanifest`, icon PNG PWA, Service Worker `/sw.js`, tải lại trang con SPA `/lessons/l-2-01` và lưu bền vững IndexedDB sau khi F5 trên `/settings`.
- Đã kiểm tra xuất PDF A4 hai mặt, từ chối micro ở `/pronunciation-lab` và `/speaking`, 60 đề thi thử `/exams` và Gia sư ngoại tuyến `/tutor`.

## 3. Thao tác còn lại để hoàn tất mở truy cập trên điện thoại

Vì bảo mật tài khoản cá nhân, người dùng tự thực hiện 3 bước sau trên máy tính (chi tiết lệnh nằm trong [DEPLOYMENT_GUIDE_VI.md](./DEPLOYMENT_GUIDE_VI.md)):

1. **Đăng nhập và đẩy lên Cloudflare Workers Free (0 đồng)**:
   ```bash
   npx wrangler login
   npm run deploy
   ```
   Sau khi chạy xong, Wrangler trả về URL thật dạng `https://hanpath.<subdomain>.workers.dev` và chạy smoke test trực tiếp trên URL đó.
2. **Bật Cloudflare Access Free cho đúng 1 email cá nhân**:
   - Trong Cloudflare Zero Trust Dashboard, gắn Access cho Worker `hanpath` (`*.workers.dev`, `preview_urls` đã tắt sẵn trong `wrangler.jsonc`).
   - Đặt Policy `Allow` chỉ gồm **duy nhất 1 email cá nhân của bạn** (One-time PIN hoặc Google IdP cho đúng email đó), không mở rộng theo tên miền `@gmail.com` và không bật đăng ký công khai.
3. **Tùy chọn bật đồng bộ D1 và auto-deploy CI/CD**:
   - Nếu muốn tự đồng bộ tiến độ PC và điện thoại, tạo D1 `hanpath-sync-db` theo mục 6 của `DEPLOYMENT_GUIDE_VI.md`.
   - Thêm 2 GitHub Secrets `CLOUDFLARE_API_TOKEN` (quyền tối thiểu Workers Scripts Edit) và `CLOUDFLARE_ACCOUNT_ID` để nhánh `main` tự deploy sau mỗi lần push đạt CI.

## 4. Hướng dẫn tóm tắt sử dụng hằng ngày và giới hạn thực tế

- **Đăng nhập trên điện thoại**: Mở trình duyệt di động vào URL `*.workers.dev`, nhập mã OTP gửi về email cá nhân từ màn hình Cloudflare Access.
- **Thêm vào màn hình chính (PWA)**: Chrome Android chọn `Cài đặt ứng dụng` / `Thêm vào Màn hình chính`; iPhone Safari chọn `Chia sẻ` -> `Thêm vào Màn hình chính`.
- **Chuyển dữ liệu từ `localhost` sang cloud**: Xuất tệp `.hanpath.json` ở Cài đặt bản local -> gửi sang điện thoại -> Khôi phục tệp `.hanpath.json` ở Cài đặt bản cloud.
- **Cơ chế đồng bộ**: Một cơ chế duy nhất qua Cloudflare D1 Free (khi gắn binding `DB` và Access JWT), mặc định dùng IndexedDB cục bộ + `.hanpath.json`; tuyệt đối không tải `audioBlob` ghi âm lên đám mây; gộp xung đột bằng dấu thời gian mới hơn (`mergeBackups`) và xếp hàng tự động thử lại khi có mạng.
- **Bảo mật thiết bị lạ**: Đăng xuất Cloudflare Access không tự xóa IndexedDB hay PWA cache trên trình duyệt đã mở trước đó; khi dùng máy lạ cần bấm `Xóa dữ liệu cục bộ trên thiết bị này` trong Cài đặt.
- **Chi phí thực tế**: **0 đồng/tháng** (Cloudflare Workers Free + Static Assets Free + Cloudflare Access Free + GitHub Actions Free; không mua tên miền, không bật Workers Paid).
- **Chức năng cloud chưa hỗ trợ**: Cổng Gemini API server (`server/index.ts`) chỉ hỗ trợ chạy cục bộ trên `localhost`; trên cloud giữ nguyên 13 chế độ Gia sư ngoại tuyến và Cầu nối Google AI Ultra thủ công.
