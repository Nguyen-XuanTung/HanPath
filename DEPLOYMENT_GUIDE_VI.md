# Hướng dẫn triển khai cá nhân HanPath (Cloudflare Workers Free, 0 đồng/tháng)

Tài liệu này hướng dẫn từng bước triển khai HanPath lên **Cloudflare Workers Free (Static Assets)** sử dụng tên miền miễn phí `*.workers.dev`, bảo vệ riêng tư cho một người học duy nhất qua **Cloudflare Access Free**, cài PWA lên điện thoại, chuyển dữ liệu học tập từ máy tính sang điện thoại, và bật đồng bộ tùy chọn trên Cloudflare D1 Free.

---

## 1. Hạn mức Cloudflare Free và thông số gói đóng gói của HanPath

- **Workers Static Assets (Gói Free)**:
  - Giới hạn **20.000** tệp tĩnh trên mỗi Worker, tối đa **25 MiB** mỗi tệp.
  - Tổng lượng yêu cầu và băng thông tải static assets: **0 đồng (không giới hạn số request static asset miễn phí)**.
  - HanPath phù hợp hoàn toàn với hạn mức này: toàn bộ `dist/` chứa khoảng **3.615 tệp** (chỉ bằng 18% ngưỡng 20.000), tệp lớn nhất `data/vocab/hsk-all.json` nặng **18,34 MB** (nhỏ hơn ngưỡng 25 MiB).
- **Worker Script Invocations (khi xử lý `/api/*`)**: **100.000 lượt gọi/ngày** miễn phí. Toàn bộ điều hướng UI (`/`, `/study-plan`, `/review`, ảnh học liệu, font chữ Hán) phục vụ thẳng từ Static Assets nên gần như không tiêu tốn Worker invocation.
- **Preview URLs**: Đã tắt sẵn trong [wrangler.jsonc](./wrangler.jsonc) (`"preview_urls": false`) để tránh phát sinh URL phụ không được bảo vệ bởi Cloudflare Access.
- **Cloudflare Access Free**: Miễn phí tới 50 người dùng/tháng (HanPath chỉ cấp phép 1 email cá nhân duy nhất).
- **Cloudflare D1 Free (tùy chọn)**: 5 GB lưu trữ, 5 triệu dòng đọc/ngày, 100.000 dòng ghi/ngày.

---

## 2. Triển khai lần đầu từ máy tính lên Cloudflare Workers Free

1. Mở PowerShell hoặc Terminal trong thư mục dự án HanPath, đăng nhập tài khoản Cloudflare miễn phí qua trình duyệt chính chủ:
   ```bash
   npx wrangler login
   ```
2. Kiểm tra danh tính vừa đăng nhập (không chia sẻ token này vào mã nguồn):
   ```bash
   npx wrangler whoami
   ```
3. Build bản production và đẩy lên Cloudflare Workers Free:
   ```bash
   npm run deploy
   ```
4. Sau khi hoàn tất, Wrangler sẽ in ra địa chỉ production dạng `https://hanpath.<ten-workers-cua-ban>.workers.dev`. Hãy lưu lại chính xác URL này để cài đặt bảo vệ Cloudflare Access ở bước 3.

---

## 3. Thiết lập bảo vệ riêng tư một người dùng bằng Cloudflare Access Free

Để đảm bảo chỉ mình bạn truy cập được website (kể cả trên tên miền `*.workers.dev` miễn phí):

1. Mở **Cloudflare Zero Trust Dashboard** (gói Free, 0 đồng; nếu kích hoạt Zero Trust lần đầu và Cloudflare hỏi chọn gói, chọn gói **Zero Trust Free**).
2. Vào **Cloudflare Dashboard -> Compute (Workers & Pages) -> Workers & Pages -> `hanpath` -> Settings -> Domains & Routes**.
3. Kiểm tra **Workers.dev** đã bật; bảo đảm **Preview URLs** đang tắt (khớp `"preview_urls": false` trong `wrangler.jsonc`).
4. Ngay tại mục `Domains & Routes` trên Worker `hanpath` (hoặc tạo Application mới trong **Zero Trust -> Access -> Applications -> Self-hosted**), bấm **Enable Cloudflare Access** trên tên miền `hanpath.<ten-workers>.workers.dev`.
5. Trong chính sách (**Policy**) của Application:
   - Đặt tên policy: `Owner Only`
   - Action: `Allow`
   - Include rule: chọn **Emails** và nhập chính xác **duy nhất một địa chỉ email cá nhân của bạn** (tuyệt đối không chọn `Emails ending in @gmail.com` hay bất kỳ tên miền chung nào).
   - Đặt phương thức đăng nhập: **One-time PIN** (gửi mã về email cá nhân mỗi khi đăng nhập thiết bị mới) hoặc liên kết Google IdP riêng cho chính email đó.
   - Tắt hoàn toàn các rule mở công khai hoặc đăng ký tự do.
6. Lưu Application và ghi lại hai thông số nếu muốn bật kiểm chứng chữ ký JWT sâu ở tầng Worker:
   - **Team domain**: `<ten-team>.cloudflareaccess.com`
   - **Application Audience (AUD) Tag** hiển thị trong tab Basic Information của Application.
7. Khai báo biến bảo vệ sâu trên Worker bằng Wrangler Secret (lưu phía Cloudflare, không lưu trong Git):
   ```bash
   npx wrangler secret put ALLOWED_EMAIL
   npx wrangler secret put CF_ACCESS_TEAM_DOMAIN
   npx wrangler secret put CF_ACCESS_AUD
   ```

---

## 4. Đăng nhập trên điện thoại và thêm PWA vào màn hình chính

### Cách đăng nhập
1. Mở Safari (iPhone/iPad) hoặc Chrome (Android), truy cập URL `https://hanpath.<ten-workers>.workers.dev`.
2. Màn hình Cloudflare Access sẽ yêu cầu xác thực bằng email đã cấp phép ở bước 3 (ví dụ nhận mã One-time PIN trong hộp thư email của bạn).
3. Sau khi xác thực xong, trình duyệt sẽ chuyển vào giao diện HanPath bình thường.

### Thêm HanPath vào màn hình chính (PWA)
- **Trên Android (Chrome)**: Bấm menu ba chấm ở góc trên bên phải -> chọn **Cài đặt ứng dụng (Install app)** hoặc **Thêm vào Màn hình chính (Add to Home screen)**.
- **Trên iPhone/iPad (Safari)**: Bấm nút **Chia sẻ (Share)** ở thanh dưới -> cuộn xuống chọn **Thêm vào Màn hình chính (Add to Home Screen)** -> đặt tên `HanPath` và xác nhận.
- Khi cần học lúc mất mạng hoàn toàn (trên tàu xe, máy bay), vào **Cài đặt (`/settings`)** trên điện thoại và tải sẵn gói từ điển hoặc các gói hình ảnh theo cấp độ HSK bạn đang học (không cần tải trước toàn bộ 3.559 hình nếu dung lượng máy hạn chế).

---

## 5. Quy trình 4 bước chuyển dữ liệu học từ `localhost` sang cloud

Vì `http://localhost:5173` và `https://hanpath.<ten-workers>.workers.dev` là hai tên miền độc lập, IndexedDB trên trình duyệt máy tính không tự di chuyển sang điện thoại:

1. Mở phiên bản HanPath chạy ở máy tính, vào **Cài đặt (`/settings`)**, bấm **Xuất sao lưu `.hanpath.json`**.
2. Chuyển tệp `.hanpath.json` sang điện thoại qua phương thức cá nhân an toàn.
3. Mở phiên bản HanPath trên điện thoại, đăng nhập Cloudflare Access xong, vào **Cài đặt (`/settings`)**, bấm **Khôi phục từ tệp `.hanpath.json`** và chọn tệp vừa xuất.
4. Kiểm tra lại số thẻ FSRS, lịch sử bài học, Sổ tay lỗi sai và kết quả thi thử ở **Tổng quan (`/`)** và **Phân tích năng lực (`/analytics`)**.

---

## 6. Kích hoạt tùy chọn đồng bộ tự động trên Cloudflare D1 Free (một cơ chế duy nhất)

Nếu chưa kích hoạt D1, ứng dụng vẫn học bình thường 100% với IndexedDB + sao lưu `.hanpath.json`. Khi muốn đồng bộ hai chiều giữa máy tính và điện thoại qua Worker đã gắn Cloudflare Access:

1. Tạo cơ sở dữ liệu D1 miễn phí:
   ```bash
   npx wrangler d1 create hanpath-sync-db
   ```
2. Chạy tệp khởi tạo bảng đã chuẩn bị sẵn:
   ```bash
   npx wrangler d1 migrations apply hanpath-sync-db --remote
   ```
   (hoặc thực thi [worker/migrations/0001_sync_snapshots.sql](./worker/migrations/0001_sync_snapshots.sql) trên database vừa tạo bằng `npx wrangler d1 execute hanpath-sync-db --remote --file=worker/migrations/0001_sync_snapshots.sql`).
3. Thêm block `d1_databases` vào `wrangler.jsonc` trên máy khi triển khai:
   ```jsonc
   "d1_databases": [
     {
       "binding": "DB",
       "database_name": "hanpath-sync-db",
       "database_id": "<DÁN_DATABASE_ID_THỰC_TẾ_VÀO_ĐÂY>"
     }
   ]
   ```
4. Deploy lại bằng `npm run deploy`. Từ lúc này:
   - Mọi yêu cầu `/api/sync/*` đều kiểm tra xác thực Cloudflare Access trước khi chạm D1 (trả mã 401 hoặc 403 nếu thiếu phiên hợp lệ).
   - Cơ chế gộp dữ liệu (`mergeBackups`) so sánh dấu thời gian `updatedAt` / `lastReviewAt` để giữ phiên bản mới hơn, không ghi đè dữ liệu mới bằng bản cũ và **không bao giờ tải tệp ghi âm giọng nói (`audioBlob`) lên đám mây**.
   - Nếu đồng bộ thất bại do mất mạng, ứng dụng tự xếp hàng thử lại ngay khi thiết bị trực tuyến trở lại.

---

## 7. Cấu hình GitHub Actions CI/CD tự động

Workflow [.github/workflows/ci-cd.yml](./.github/workflows/ci-cd.yml) tự động chạy toàn bộ bước kiểm định (`typecheck`, `lint`, `validate:no-slop`, `validate:content`, `validate:assets`, `validate:pinyin`, Vitest, Vite production build, Playwright E2E) mỗi khi có push hoặc pull request vào nhánh `main`. Không có lịch chạy cron định kỳ tốn quota.

Để bật tự động deploy lên Cloudflare Workers sau khi nhánh `main` vượt qua kiểm thử:
1. Vào **Cloudflare Dashboard -> My Profile -> API Tokens -> Create Token**, chọn template **Edit Cloudflare Workers** với phạm vi tối thiểu cho đúng tài khoản của bạn.
2. Vào **GitHub Repository -> Settings -> Secrets and variables -> Actions**, tạo 2 Repository Secrets:
   - `CLOUDFLARE_API_TOKEN`: token vừa tạo.
   - `CLOUDFLARE_ACCOUNT_ID`: Account ID của tài khoản Cloudflare của bạn.
3. Không bao giờ ghi trực tiếp các giá trị này vào tệp YAML hay mã nguồn.

---

## 8. Bảo mật khi sử dụng trên thiết bị lạ hoặc không đáng tin cậy

Cần phân biệt rõ hai lớp dữ liệu:
1. **Phiên đăng nhập Cloudflare Access**: bảo vệ quyền tải ứng dụng và gọi API `/api/sync/*` ở lần truy cập mới.
2. **Dữ liệu học tập đã lưu ngoại tuyến trên trình duyệt (IndexedDB và bộ nhớ đệm PWA)**: vẫn nằm trên máy/điện thoại đó kể cả khi bạn đã đăng xuất Cloudflare Access hoặc thiết bị bị mất mạng.

Nếu lỡ mở HanPath trên một thiết bị công cộng hoặc thiết bị mượn:
1. Mở mục **Cài đặt (`/settings`)** -> phần **Bảo mật khi dùng máy lạ hoặc thiết bị không đáng tin cậy** -> bấm **Xóa dữ liệu cục bộ trên thiết bị này** và bấm xác nhận lần hai để xóa sạch 15 bảng IndexedDB cùng Cache Storage của PWA.
2. Truy cập `https://hanpath.<ten-workers>.workers.dev/cdn-cgi/access/logout` để kết thúc ngay phiên Cloudflare Access trên trình duyệt đó.
3. Đăng nhập lại Cloudflare Zero Trust Dashboard để thu hồi phiên (Revoke existing tokens) nếu cần.
