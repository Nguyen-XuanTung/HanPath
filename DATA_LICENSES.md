# Giấy phép dữ liệu và mã nguồn bên thứ ba

HanPath tuân thủ đầy đủ điều khoản cấp phép, ghi nhận nguồn gốc (`attribution`) và bảo toàn văn bản giấy phép của toàn bộ tài nguyên mở được sử dụng. Các tệp văn bản giấy phép đầy đủ được lưu trong thư mục `public/licenses/`.

## 1. Bảng tổng hợp giấy phép tài nguyên dữ liệu

| Thành phần | Nguồn gốc | Giấy phép | Điều kiện bắt buộc đã thực hiện | Tệp giấy phép trong dự án |
| :--- | :--- | :--- | :--- | :--- |
| Dữ liệu đường nét chữ Hán (`graphics`) | Make Me a Hanzi (chuyển đổi từ phông chữ Arphic PL KaitiM GB & Arphic PL UKai của Arphic Technology Co., Ltd., 1999) | Arphic Public License (APPL) | Ghi nhận Arphic Technology Co., Ltd. và giữ nguyên văn bản `ARPHICPL.TXT` kèm theo bản phân phối | `public/licenses/ARPHICPL.TXT` |
| Dữ liệu từ điển cấu tạo chữ (`dictionary.txt`) | Make Me a Hanzi (dẫn xuất từ CJKlib và Unihan) | GNU Lesser General Public License v3 (LGPL-3.0) | Giữ nguyên điều khoản LGPL-3.0 và ghi nhận nguồn gốc | `public/licenses/LGPL-3.0.txt` |
| Dữ liệu Unicode Unihan (`Unihan_Readings`, `Unihan_IRGSources`, `Unihan_Variants`) | Unicode Consortium | Unicode License v3 | Bảo lưu thông báo bản quyền Unicode, Inc. và điều khoản miễn trừ | `public/licenses/UNICODE_LICENSE.txt` |
| Từ điển Trung Việt `CVDICT` | `ph0ngp/CVDICT` (dẫn xuất từ CC-CEDICT) | Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0) | Ghi nhận cộng đồng CC-CEDICT và CVDICT, phân phối phần từ điển phái sinh theo CC BY-SA 4.0 | `public/licenses/CC-BY-SA-4.0.txt` |
| Danh sách đối chiếu HSK 2.0 cũ | `drkameleon/complete-hsk-vocabulary` | MIT License | Giữ nguyên thông báo bản quyền tác giả | Tích hợp ghi nhận trong màn hình Cài đặt và Nguồn dữ liệu |
| Phông chữ hiển thị (`Source Sans 3`, `Noto Sans SC`, `LXGW WenKai`, `JetBrains Mono`) | Adobe, Google Noto, LXGW, JetBrains | SIL Open Font License 1.1 (OFL-1.1) | Chỉ nhúng và phân phối phông chữ mã nguồn mở hợp lệ; cho phép nhúng tập con vào tệp PDF bài tập in | Gắn metadata nguồn phông chữ trong `package.json` và trang Cài đặt |

## 2. Ghi nhận về đề cương HSK

Các danh mục từ vựng, chữ Hán, điểm ngữ pháp, chủ đề và quy cách kỳ thi HSK 3.0 thuộc bản quyền của Trung tâm Hợp tác Giao lưu Ngôn ngữ Trung Ngoại (CLEC) và Hán Khảo Quốc tế (CTI). HanPath chỉ sử dụng danh mục tiêu chuẩn để tổ chức cấu trúc học tập và đối chiếu năng lực, không sao chép hay phát tán lại đề thi chính thức hoặc sách giáo khoa có bản quyền thương mại.

## 3. Chính sách tách biệt giấy phép phần mềm và dữ liệu

Mã nguồn ứng dụng TypeScript/React của HanPath độc lập với các tệp dữ liệu CC BY-SA 4.0 và LGPL-3.0 nằm trong `public/data/`. Các tệp dữ liệu có điều khoản ShareAlike được giữ dưới dạng dữ liệu tĩnh phân tách rõ ràng kèm tệp giấy phép tương ứng.
