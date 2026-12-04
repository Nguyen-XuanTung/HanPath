# Đánh giá bảo mật và an toàn dữ liệu HanPath

Tài liệu này mô tả các cơ chế kiểm soát bảo mật, quyền riêng tư và giới hạn chi phí được triển khai thực tế trong mã nguồn HanPath.

## 1. Quản lý khóa bí mật Gemini API

- **Chỉ lưu trên máy chủ cục bộ**: Khóa API do người học nhập tại `/settings` được gửi qua `POST /api/ai/config` tới máy chủ Hono (`server/index.ts`) chạy trên `127.0.0.1:8787` và ghi vào tệp `.data/ai-secrets.json` với quyền hạn chế (`0o600`).
- **Thư mục `.data/` nằm trong `.gitignore`**: Ngăn chặn rủi ro đẩy nhầm khóa bí mật hoặc nhật ký cache lên kho mã nguồn Git.
- **Không bao giờ trả khóa về trình duyệt**: Route `GET /api/ai/config` và `POST /api/ai/config` chỉ trả cấu hình công khai (`configured`, `model`, `costConsent`, `dailyRequestLimit`, `monthlyUsdCap`, `usedToday`, `estimatedUsdThisMonth`), không chứa trường `apiKey`. Cơ chế này đã được kiểm chứng tự động trong `tests/unit/aiProvider.test.ts`.
- **Không lưu khóa trên trình duyệt**: Giao diện không lưu API key vào `localStorage`, `sessionStorage`, IndexedDB hay biến môi trường `VITE_*`.

## 2. Kiểm soát chi phí và chống gọi API ngoài ý muốn

- **Cổng đồng ý chi phí (`costConsent`)**: Hàm `callGeminiServerSide` trong `server/ai/geminiGateway.ts` từ chối mọi yêu cầu tới Gemini API nếu `costConsent !== true`.
- **Giới hạn tần suất (Rate limit)**: Kiểm tra cửa sổ trượt tối đa 15 yêu cầu/phút tại `checkRateLimit(15)`.
- **Trần ngày và trần tháng**: Chặn yêu cầu khi `requestsToday >= dailyRequestLimit` hoặc `estimatedUsdThisMonth >= monthlyUsdCap`.
- **Bộ nhớ đệm cục bộ SHA-256**: Mọi phản hồi hợp lệ được lưu vào `.data/ai-cache/<sha256>.json`; câu hỏi lặp lại dùng bộ nhớ đệm với chi phí `$0`.
- **Timeout và giới hạn thử lại**: Đặt `AbortController` 25 giây và tối đa 1 lần thử lại cho lỗi máy chủ HTTP 5xx.

## 3. Ranh giới với Google AI Ultra

- HanPath **không** đọc cookie trình duyệt, **không** trích xuất token phiên đăng nhập Google và **không** tự động hóa giao diện web của Google AI Ultra.
- Cầu nối Google AI Ultra trong `/tutor` hoạt động thuần túy theo cơ chế người học chủ động sao chép prompt được chuẩn bị sẵn và dán phản hồi về HanPath để kiểm định bằng `ManualUltraResponseSchema` (Zod).

## 4. An toàn dữ liệu cục bộ, micro và đồng bộ tùy chọn

- **Kiểm định nhập sao lưu**: Tệp `.hanpath.json` khi khôi phục tại `importBackup` phải vượt qua kiểm định Zod toàn phần cho mọi bảng Dexie trước khi cập nhật dữ liệu.
- **Không giữ token Supabase trong IndexedDB**: Tính năng đồng bộ Supabase mặc định tắt (`supabaseSyncEnabled: false`); token chỉ dùng trong bộ nhớ phiên khi người học chủ động bấm đẩy hoặc tải bản sao lưu.
- **Quyền micro và nhận dạng giọng nói**: Từ chối quyền micro hoặc thiếu `SpeechRecognition` không làm sập ứng dụng; giao diện hiển thị thông báo tiếng Việt rõ ràng và cung cấp đường nhập transcript dự phòng.
