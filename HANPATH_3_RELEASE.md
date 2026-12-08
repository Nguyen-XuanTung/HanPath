# Bàn giao trước khi phát hành

Chỉ phát triển trên feature/hanpath-3.0. Điểm khôi phục mã nguồn: backup/pre-hanpath-3.0-20261208 tại 2bd19bb. Mã Cloudflare 3985836e-11d6-44ee-82df-31a2db309c97 là thông tin lịch sử, chưa xác minh là phiên bản đang chạy. Không coi tài liệu này là phê duyệt phát hành.

## Trạng thái release gate

Build, bộ kiểm tra dữ liệu, 150/150 kiểm thử đơn vị và tích hợp, 33/33 E2E đã đạt ở Wave 10. Preview frontend tại http://127.0.0.1:43194/ đã trả HTTP 200 khớp bản dist được thử. Không có thay đổi production. Chờ chủ dự án duyệt; xem phần giới hạn trong HANPATH_3_ACCEPTANCE.md. Không lấy phiên bản Cloudflare lịch sử làm bằng chứng live.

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
