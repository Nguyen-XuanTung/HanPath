# Đồng bộ trong bản thử nghiệm HanPath 4.0

Không cần đăng nhập để học trên một thiết bị. Bản xem trước mặc định không gắn cơ sở dữ liệu đám mây.

Để kiểm tra trên hai thiết bị, người quản trị cần một Worker thử nghiệm tách biệt, cùng D1 riêng và Cloudflare Access bảo vệ đường dẫn API trên cùng một origin HTTPS. Không dùng tài nguyên HanPath 3.0. Chỉ tạo tài nguyên sau khi đã kiểm tra phạm vi và chi phí.

1. Trong bảng điều khiển Cloudflare chính thức, cấu hình ứng dụng Access và chính sách người học được phép. Dùng đăng nhập tương tác của Access trên trình duyệt; HanPath không yêu cầu mật khẩu hoặc cookie của nhà cung cấp.
2. Gắn D1 thử nghiệm dưới tên DB và đặt CF_ACCESS_TEAM_DOMAIN, CF_ACCESS_AUD theo thông tin ứng dụng Access. ALLOWED_EMAIL là giới hạn bổ sung, không thay thế kiểm tra chữ ký. Nhập cấu hình trực tiếp vào môi trường thử nghiệm; không gửi thông tin xác thực qua chat hay commit.
3. Áp dụng lần lượt các migration trong worker/migrations lên D1 thử nghiệm đã xác minh. Migration 0002 thêm cột ghi nhận thao tác đồng bộ; không xóa bản ghi nào. Chỉ tài khoản có định danh đã được Access ký mới được đọc hoặc ghi snapshot của tài khoản đó. Snapshot cũ mang khóa email không tự động chuyển cho một danh tính mới. Nếu có dữ liệu cũ, hãy xuất backup từ thiết bị trước.
4. Sau đăng nhập, HanPath lấy định danh từ trạng thái đồng bộ và gắn nó với yêu cầu tiếp theo. Nếu đổi tài khoản, xác nhận lại hồ sơ trước khi tải dữ liệu lên. Không chuyển bản ghi âm và ảnh cá nhân bằng đường đồng bộ này.
5. Kiểm tra theo hai hồ sơ thử nghiệm: cập nhật mất mạng, nối lại, tải lại cùng thao tác, xóa mục, đổi tài khoản, xuất backup và phục hồi. Dùng bản sao dữ liệu giả lập. Không cần chỉnh production để chạy kiểm thử cục bộ.

Xác thực theo [hướng dẫn kiểm tra JWT của Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/). Luồng ký bằng khóa công khai của tài khoản, đối chiếu nhà phát hành, ứng dụng nhận và hạn sử dụng. Khi thiếu cấu hình, HanPath không bật đồng bộ.

