# Nguồn dữ liệu và quy trình kiểm định nội dung

Mọi dữ liệu giáo trình, từ điển, nét chữ và cấu trúc đề thi trong HanPath đều gắn mã nguồn (`sourceId`), phiên bản (`sourceVersion`) và trạng thái kiểm định (`verificationStatus`).

## 1. Danh sách nguồn gốc đã xác minh

| Mã nguồn | Tên tài liệu / Kho dữ liệu | Đơn vị phát hành / Bảo trì | URL tham chiếu | Dữ liệu trích xuất |
| :--- | :--- | :--- | :--- | :--- |
| `cti-hsk-3.0-2025-11` | Đề cương kỳ thi HSK (《HSK考试大纲》, 11/2025) | Trung tâm Hợp tác Giao lưu Ngôn ngữ Trung Ngoại (CLEC) và Hán Khảo Quốc tế (CTI) | `https://www.chinesetest.cn/HSK` và bản PDF phân phối `https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf` | Danh mục chữ nhận diện (1.940 chữ HSK 1 đến 6), chữ viết tay (700 chữ HSK 2 đến 6), cấu trúc ngữ pháp (586 dòng mục toàn bộ, 452 dòng mục HSK 1 đến 6), khung chủ đề và nhiệm vụ giao tiếp |
| `uranbekanarbaev-hsk30` | HSK 3.0 Vocabulary Dataset (bản chép số hóa 11.000 mục từ từ PDF 11/2025) | `uranbekanarbaev` | `https://github.com/uranbekanarbaev/hsk-3.0-vocabulary-dataset` | 5.400 mục từ HSK 1 đến 6 kèm Pinyin chuẩn đề cương, từ loại gốc, chỉ số đồng hình (`homograph`), nhãn cấp độ và số trang PDF gốc |
| `drkameleon-hsk` | Complete HSK Vocabulary | `drkameleon` | `https://github.com/drkameleon/complete-hsk-vocabulary` | Bảng đối chiếu cấp độ HSK 2.0 cũ (`legacyHsk2Level`), dạng chữ phồn thể bổ sung, phân loại tần suất |
| `unicode-unihan` | Unicode Unihan Database | Unicode Consortium | `https://www.unicode.org/Public/UCD/latest/ucd/Unihan.zip` | `Unihan_Readings.txt` (âm Hán Việt `kVietnamese`, âm Quan Thoại), `Unihan_IRGSources.txt` (tổng số nét `kTotalStrokes`), `Unihan_Variants.txt` (ánh xạ giản thể và phồn thể) |
| `makemeahanzi` | Make Me a Hanzi (`graphics.txt` và `dictionary.txt`) | Shaunak Kishore & cộng đồng | `https://github.com/skishore/makemeahanzi` | Dữ liệu đường nét SVG, thứ tự nét chuẩn (`medians`), bộ thủ, phân tích cấu trúc chữ (`decomposition`, `etymology`) |
| `cvdict` | Từ điển Trung Việt CVDICT (`CVDICT.u8`) | `ph0ngp` và cộng đồng đóng góp | `https://github.com/ph0ngp/CVDICT` | Nghĩa tiếng Việt tham chiếu theo chuẩn định dạng CEDICT, dùng làm dữ liệu nền từ điển mở rộng |
| `hanpath-curated` | Giáo trình, bài đọc, bài viết, câu hỏi và giải thích do HanPath biên soạn | Nhóm biên tập HanPath | Nội bộ dự án | Bài giảng 10 bước, giải thích tiếng Việt, nhóm từ gần nghĩa, bài đọc phân cấp, đề luyện tập |

## 2. Quy tắc bảo vệ bản quyền và phân biệt nguồn

1. Bản PDF gốc `新版HSK考试大纲1219.pdf` chỉ lưu trong thư mục tạm `.cache/raw-sources/` (đã đưa vào `.gitignore`) để đối chiếu chỉ mục và kiểm thử độ phủ; không đưa nguyên văn đề mẫu thương mại hay tệp PDF gốc vào mã nguồn phân phối.
2. Nghĩa từ vựng do cộng đồng dịch hoặc chuyển ngữ tự động (`cvdict`) được gắn nhãn rõ ràng, tách biệt với danh sách từ vựng, pinyin và cấp độ xác minh từ đề cương chính thức.
3. Trong mục phân tích chữ Hán, thông tin cấu tạo thành phần có căn cứ từ Unihan/Make Me a Hanzi (`attested_decomposition`) được tách riêng khỏi mẹo ghi nhớ sư phạm (`pedagogical_mnemonic`).
4. Trong mục đề thi, đề luyện tập tự biên soạn của HanPath (`hanpath_practice`) được ghi chú rõ là tài liệu luyện tập, không tuyên bố là đề thi thật của CTI và không quy đổi điểm thi thử thành bảo đảm đỗ kỳ thi chính thức.

## 3. Phân loại trạng thái kiểm định (`verificationStatus`)

- `source_verified`: Trích xuất và đối chiếu trực tiếp từ nguồn chính thức hoặc cơ sở dữ liệu mở chuẩn (`cti-hsk-3.0-2025-11`, `unicode-unihan`, `makemeahanzi`).
- `automated_checked`: Đã vượt qua bộ kiểm tra tự động (chữ Hán hợp lệ, Pinyin khớp dấu thanh, độ phủ từ vựng đúng cấp độ, không trùng lặp, đáp án duy nhất, không chứa AI slop).
- `human_review_needed`: Nội dung mới biên soạn hoặc dịch nghĩa tự động đang chờ giáo viên tiếng Trung có chuyên môn rà soát ngữ cảnh thực tế.
- `human_reviewed`: Đã được biên tập viên người thật kiểm duyệt thủ công.
