# Bàn giao trước khi phát hành

Chỉ phát triển trên feature/hanpath-3.0. Điểm khôi phục mã nguồn: backup/pre-hanpath-3.0-20261208 tại 2bd19bb. Mã Cloudflare 3985836e-11d6-44ee-82df-31a2db309c97 là thông tin lịch sử, chưa xác minh là phiên bản đang chạy. Không coi tài liệu này là phê duyệt phát hành.

## Nghiệm thu bản giáo trình minh họa · 09/12/2026

Bản thử Windows: `index-muOrvhMy.js`. Validator đạt; 223/223 unit và 40/40 Chromium E2E đạt khi chạy lại. Lượt đầu có hai timeout riêng ở kiểm tra checksum và màn hình ngữ pháp 430 px; cả hai ca đều đạt khi chạy riêng, không đổi assertion hay timeout. Tải lại ngay sau khi chuyển từ và tiếp tục qua trang chủ đều về đúng vị trí trong 5/5 lần mỗi luồng.

Giữ đủ 95 bài, 5.400 từ, 1.940 chữ và 571 mục ngữ pháp. Đã kiểm 554 checksum offline, đọc lần đầu khi ngắt mạng và workbook bốn trang. Bản trước lần sửa lưu vị trí đã được duyệt trực tiếp 441/441 hình qua 30 chương HSK 1–2; 59 từ chủ ý không có hình riêng. Khôi phục bản sao Studio giữ đúng câu và thẻ ôn. Chưa nghiệm thu iPhone thật, chưa xác minh phát phim thương mại trong ứng dụng; không coi kiểm kê 900 nội dung truyện là đọc biên tập toàn bộ.

Chỉ là checkpoint phát triển. Để đối chiếu hoặc quay lại giao diện trước, dùng `cc717de` trong worktree riêng; không reset dữ liệu học. `main` và `backup/pre-hanpath-3.0-20261208` vẫn ở `2bd19bb`. Chưa push, merge hay deploy; chờ người dùng duyệt production.


## Trạng thái release gate

Wave 24: build index-CuhpC621.js; 213/213 kiểm thử đơn vị và tích hợp, 37/37 E2E. Preview đúng dist tại http://127.0.0.1:43194/ trên máy Windows. Có thể khởi động lại bằng lệnh node ở dưới nếu dist đã tồn tại. [Phiếu nghiệm thu](HANPATH_3_ACCEPTANCE.md) ghi rõ phần chưa được chứng nhận trên thiết bị thật và với nguồn phim ngoài.

Điểm khôi phục ban đầu 2bd19bb; checkpoint phát triển trước đó 16f9b8a. Chưa ghi nhận hash mới cho lần bàn giao này. Wave 16 đối chiếu nội dung của 3.231 SVG đã được theo dõi với index khi đó: không có chênh lệch nội dung. Số 2.287 từng ghi ở đợt xử lý xuống dòng không phải số tệp thay đổi hiện tại. Đối chiếu lại Git diff ở checkpoint cuối, bao gồm đường dẫn mới.

Không phát hành staging hoặc production. Dừng trước merge, push main hay deploy để chủ dự án duyệt.

## Xem bản thử trên máy

Chạy PowerShell từ worktree .cache\hanpath-3.0 bên trong repository HanPath, với dependency cấp dự án đã sẵn sàng. Dùng hồ sơ trình duyệt thử, không nhập dữ liệu học thật.

~~~powershell
if ((git branch --show-current) -ne 'feature/hanpath-3.0') { throw 'Sai worktree' }
$r = Join-Path (Get-Location) '.cache\han-validation'
$env:TEMP = Join-Path $r 'temp'
$env:TMP = $env:TEMP
$env:NPM_CONFIG_CACHE = Join-Path $r 'npm'
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $r 'browsers'
$env:NPM_CONFIG_USERCONFIG = Join-Path $r 'empty.npmrc'
$env:NPM_CONFIG_GLOBALCONFIG = Join-Path $r 'empty-global.npmrc'
$env:NPM_CONFIG_UPDATE_NOTIFIER = 'false'
New-Item -ItemType Directory -Force $env:TEMP,$env:NPM_CONFIG_CACHE | Out-Null
npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw 'Build không đạt' }
node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 43194 --strictPort
~~~

Mở http://127.0.0.1:43194/ trên cùng máy. Đây không phải preview công khai hoặc kết quả thử trên iPhone. Dừng đúng tiến trình bằng Ctrl+C. Nếu cổng đã dùng, không dừng tiến trình của người khác. Bộ E2E dùng cổng riêng 43193; kiểm tra cổng còn trống trước khi chạy.

## Chốt bản và quay lui

1. Người kiểm thử ghi Git diff từ 2bd19bb, kiểm tra cả tệp mới chưa được theo dõi. Loại cache, hồ sơ thử, dữ liệu học và bí mật khỏi bản đề nghị merge. Chạy lint, validate:all, bộ kiểm tra chương 3.0, build và Playwright trên cùng bản. Đọc phiếu nghiệm thu và audit độc lập.
2. Chủ dự án duyệt diff, preview và các giới hạn. Dừng trước merge, push main hoặc deploy. Workflow CI có thể triển khai khi push main; không thử phát hành bằng thao tác này. Không tự chạy npm run deploy.
3. Nếu chưa merge: đóng preview, giữ worktree để điều tra; production không cần quay lui. Nếu đã merge nhưng chưa deploy: đề xuất commit hoàn tác qua nhánh riêng để duyệt, không reset lịch sử. Nếu đã deploy và có sự cố: ghi nhận ID production thực tế và phiên bản tốt đã kiểm chứng; chỉ khôi phục bản triển khai đó sau khi chủ dự án duyệt. Thử lại trang chính, liên kết sâu, tài nguyên tĩnh và chế độ ngoại tuyến.
4. Rollback mã không phục hồi dữ liệu trình duyệt. Không reset IndexedDB, không xóa cache người học hàng loạt và không nhập bản sao đè lên tiến độ mới. Xem HANPATH_3_MIGRATION.md.
