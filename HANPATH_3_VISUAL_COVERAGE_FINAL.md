# Kiểm kê hình học theo ID tại release gate

## Hiện hành: Wave 22, ngày 09/12/2026

Đọc registry thực tế: **496 ID duy nhất**; tất cả đường dẫn có tệp. Trong 500 từ đầu, trạng thái theo thứ tự **có hình / không cần hình riêng / cần bổ sung**: HSK 1 **258 / 42 / 0**; HSK 2 **183 / 17 / 0**; tổng **441 / 59 / 0**. 100 mục của đợt xử lý khoảng trống mang cờ captionRequired. Không coi đó là hình đủ cho bài đoán từ không chữ.

|HSK|Có hình|Nét nội tuyến|SVG riêng|OpenMoji|Ảnh Commons|
|---|---:|---:|---:|---:|---:|
|1|258|73|165|6|14|
|2|183|53|115|6|9|
|3|16|6|10|0|0|
|4|12|4|8|0|0|
|5|13|4|9|0|0|
|6|14|4|10|0|0|

HSK 1: sau sửa, 25/25 mục từng bị giữ đã qua rà soát độc lập trên bản render Edge Windows (hsk1-gap/repair-0.png, repair-12.png, repair-24.png). 32/32 mục từng bị giữ nay được tích hợp sau hai lượt rà soát; lý do cũ được giữ ở phụ lục để truy nguyên. Không phải tất cả 496 hình đã được kiểm tra trên mọi thiết bị.

HSK 2: render lại cả 7 SVG thực tế tại .cache/han-validation/visual-tally/recheck7.png. 304/342: nhóm học sinh và sơ đồ bậc học; 398: vẻ chán sau các lượt giống nhau; 404: mỗi ô một người rồi gom nhóm; 410/412: sơ đồ anh chị em, độ tuổi, ký hiệu và lời tự giới thiệu; 436: tư thế thay đổi khi có đệm. Đều đạt khi học với lời dẫn; không suy giới tính từ hình dáng một người. Chưa xác minh iOS hoặc hiệu quả học trên người thật.

## Lịch sử: Wave 20, ngày 09/12/2026

Đọc registry đã nối ở source: **464 ID khác nhau**, không thiếu tệp hình được tham chiếu. Đây không phải xác nhận triển khai production.

|HSK|Có hình|Nét nội tuyến|SVG riêng|OpenMoji|Ảnh Commons|
|---|---:|---:|---:|---:|---:|
|1|233|73|140|6|14|
|2|176|53|108|6|9|
|3|16|6|10|0|0|
|4|12|4|8|0|0|
|5|13|4|9|0|0|
|6|14|4|10|0|0|

HSK 1: **233 có hình / 42 không cần hình riêng / 25 chờ sửa** (300). HSK 2: **176 / 17 / 7** (200). Tổng: **409 / 59 / 32** trên 500 ID.

Cả 70 ứng viên HSK 1 và 30 ứng viên HSK 2 đã được render và xem độc lập trên contact sheet Windows. HSK 1: 45 đạt, 25 giữ lại; HSK 2: 23 đạt, 7 giữ lại. Xem .cache/han-validation/hsk1-gap/sheet-{0,18,36,54}.png và hsk2-gap/sheet-{1,2,3}.png (cùng thư mục cha). 32 SVG giữ lại vẫn là ứng viên trong source, không có trong registry; không tính vào 409. Cả 68 mục mới được đánh dấu captionRequired và bị loại khỏi lựa chọn bài đoán từ; hình được duyệt để học với lời dẫn, không mặc định đủ cho bài kiểm tra đoán nghĩa không chữ. Chưa xác minh cách iOS vẽ emoji/phông chữ hoặc hiệu quả trên người học.

## Mốc trước đó: Wave 16, ngày 09/12/2026 (không phải số hiện hành)
**Phạm vi:** registry của worktree feature/hanpath-3.0 (HEAD nền 16f9b8a, có thay đổi chưa commit). Đây là số liệu ở source, không phải xác nhận đã deploy hoặc kết quả thử nghiệm với học viên.

| HSK | ID có hình đã tích hợp | Nét/sơ đồ nội tuyến | SVG minh họa hoặc sơ đồ riêng | OpenMoji | Ảnh Commons |
|---|---:|---:|---:|---:|---:|
|1|188|73|95|6|14|
|2|153|53|85|6|9|
|3|16|6|10|0|0|
|4|12|4|8|0|0|
|5|13|4|9|0|0|
|6|14|4|10|0|0|
|Tổng|396|144|217|12|23|

Phân loại dựa trên tài nguyên thực sự được ưu tiên (assetPath trước path), kết hợp MIME, thư mục và nguồn manifest. 217 SVG riêng gồm tranh tình huống, chuỗi hành động và sơ đồ; không gọi chúng là ảnh chụp, cũng không mặc định tất cả là tranh tình huống. Đã kiểm tra tồn tại tất cả đường dẫn tệp; 396/396 ID khác nhau.

## 500 quyết định HSK 1–2
| Cấp | Số từ | Có trong registry | Cần bổ sung | Không cần hình riêng |
|---|---:|---:|---:|---:|
|HSK 1|300|188|70|42|
|HSK 2|200|153|30|17|
|Tổng|500|341|100|59|

Hai coverage.json là **ảnh chụp quyết định ban đầu**; không lấy trường status nguyên bản để báo cáo trạng thái hiện hành. Đối chiếu canonical theo ID, cấp, chữ: 500 ID khác nhau; không có chữ/cấp lệch khi khớp với registry. Nếu ID đã tích hợp, xếp vào có hình; nếu chưa thì giữ no-standalone hoặc pending. Ba từ v-352, v-374, v-472 từng không cần hình riêng, nay có tranh ngữ cảnh. 370/500 liên kết legacy (220+150), 130 không liên kết: đây là **ứng viên**, không phải số hình đúng nghĩa. Báo cáo kiểm kê trước ghi năm contact sheet legacy-1.png đến legacy-5.png tại .cache/han-validation/visual-early; không coi các ảnh lọt vào sheet là đã đạt.

## Kho 3.815 và bằng chứng sử dụng
Chạy lại node scripts/audit-visual-coverage.mjs: 3.815 ID, 3.815 đường dẫn, 0 thiếu; 3.230 SVG, 585 WebP. Phân loại: 1.387 ứng viên hình nghĩa từ (825 OpenMoji, 374 Commons, 188 sơ đồ HanPath), 324 cấu tạo chữ, 361 ngữ pháp, 150 tranh ngữ cảnh, 150 truyện hội thoại, 300 cảnh hội thoại, 211 văn hóa, 432 đọc, 300 nói, 200 viết. Toàn bộ có tham chiếu JSON; **chưa xác minh sử dụng trên màn hình cho mọi asset**, chưa thể nói chính xác số trang trí hay không sử dụng. Ngoài manifest, script phát hiện 4 icon UI và 227 hình chưa phân loại bởi script đó; không cộng vào 3.815. Trong registry Wave 16 dùng lại 35 asset từ manifest (23 ảnh, 12 OpenMoji). Sáu tệp dữ liệu thứ tự nét không phải minh họa nghĩa từ.

## Đã render và xem
Render bằng sharp từ tệp thật hoặc nét vector gốc, 17/17 mẫu hiện hình trong .cache/han-validation/visual-tally/sample.png. Mỗi nhóm ngữ cảnh mới chọn đầu, giữa, cuối (9); mỗi cấp HSK 3–6 chọn đầu, cuối (8). Thứ tự trên sheet: v-171, 167, 229, 326, 352, 450, 305, 313, 489, 741, 820, 1089, 1860, 2016, 3283, 3816, 5099. Ví dụ: 还是 đặt trà cạnh cà phê và dấu hỏi; 不好意思 gắn lời xin lỗi với giờ hẹn và giờ đến; 垂直 có góc vuông. Các chữ trong bóng thoại nhỏ khi thu nhỏ: mẫu ảnh không thay thế kiểm thử kích thước điện thoại, trình đọc màn hình, hoặc người học thật. Chưa đánh giá ngữ nghĩa toàn bộ 396 bởi người độc lập.


## Phụ lục hiện hành: 500 ID

|ID|Chữ|Cách dạy|Trạng thái|Kết quả gate bổ sung|
|---|---|---|---|---|
| v-1 | 爱 | Tranh tình huống | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Chỉ có mẹo nhớ hoặc nhãn, thiếu ngữ cảnh |
| v-2 | 八 | Sơ đồ | Có trong registry |  |
| v-3 | 爸爸 | Sơ đồ | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Chưa thể hiện khác biệt thế hệ |
| v-4 | 吧 | Không cần hình | Không cần hình riêng |  |
| v-5 | 白天 | Sơ đồ | Có trong registry |  |
| v-6 | 百 | Sơ đồ | Có trong registry |  |
| v-7 | 半 | Sơ đồ | Có trong registry |  |
| v-8 | 包子 | Hình ảnh trực tiếp | Có trong registry |  |
| v-9 | 杯子 | Hình ảnh trực tiếp | Có trong registry |  |
| v-10 | 本 | Mẹo liên tưởng | Có trong registry |  |
| v-11 | 边 | Sơ đồ | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-12 | 病 | Tranh tình huống | Có trong registry |  |
| v-13 | 不 | Không cần hình | Không cần hình riêng |  |
| v-14 | 不客气 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-15 | 不要 | Không cần hình | Không cần hình riêng |  |
| v-16 | 菜 | Hình ảnh trực tiếp | Có trong registry |  |
| v-17 | 茶 | Hình ảnh trực tiếp | Có trong registry |  |
| v-18 | 唱 | Tranh tình huống | Có trong registry |  |
| v-19 | 超市 | Hình ảnh trực tiếp | Có trong registry |  |
| v-20 | 车 | Hình ảnh trực tiếp | Có trong registry |  |
| v-21 | 吃 | Tranh tình huống | Có trong registry |  |
| v-22 | 出租车 | Hình ảnh trực tiếp | Có trong registry |  |
| v-23 | 穿 | Chuỗi hình hành động | Có trong registry |  |
| v-24 | 打电话 | Chuỗi hình hành động | Có trong registry |  |
| v-25 | 大 | So sánh trực quan | Có trong registry |  |
| v-26 | 大家 | Tranh tình huống | Có trong registry |  |
| v-27 | 大学 | Tranh tình huống | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Chỉ có mẹo nhớ hoặc nhãn, thiếu ngữ cảnh |
| v-28 | 大学生 | Tranh tình huống | Có trong registry |  |
| v-29 | 到 | Sơ đồ | Có trong registry |  |
| v-30 | 的 | Không cần hình | Không cần hình riêng |  |
| v-31 | 第 | Mẹo liên tưởng | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-32 | 弟弟 | Sơ đồ | Có trong registry |  |
| v-33 | 点 | Sơ đồ | Có trong registry |  |
| v-34 | 店 | Hình ảnh trực tiếp | Có trong registry |  |
| v-35 | 电话 | Hình ảnh trực tiếp | Có trong registry |  |
| v-36 | 电脑 | Hình ảnh trực tiếp | Có trong registry |  |
| v-37 | 电视 | Hình ảnh trực tiếp | Có trong registry |  |
| v-38 | 电影 | Tranh tình huống | Có trong registry |  |
| v-39 | 电影院 | Hình ảnh trực tiếp | Có trong registry |  |
| v-40 | 东西 | Không cần hình | Không cần hình riêng |  |
| v-41 | 都 | Không cần hình | Không cần hình riêng |  |
| v-42 | 读 | Tranh tình huống | Có trong registry |  |
| v-43 | 读书 | Tranh tình huống | Có trong registry |  |
| v-44 | 对 | Không cần hình | Không cần hình riêng |  |
| v-45 | 对不起 | Tranh tình huống | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Mũi tên che chữ |
| v-46 | 多 | So sánh trực quan | Có trong registry |  |
| v-47 | 多少 | So sánh trực quan | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-48 | 儿子 | Tranh tình huống | Có trong registry |  |
| v-49 | 二 | Sơ đồ | Có trong registry |  |
| v-50 | 饭 | Hình ảnh trực tiếp | Có trong registry |  |
| v-51 | 饭店 | Hình ảnh trực tiếp | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Chỉ có mẹo nhớ hoặc nhãn, thiếu ngữ cảnh |
| v-52 | 房间 | Hình ảnh trực tiếp | Có trong registry |  |
| v-53 | 非常 | So sánh trực quan | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-54 | 飞机 | Hình ảnh trực tiếp | Có trong registry |  |
| v-55 | 分 | Sơ đồ | Có trong registry |  |
| v-56 | 分钟 | Sơ đồ | Có trong registry |  |
| v-57 | 高兴 | Tranh tình huống | Có trong registry |  |
| v-58 | 歌 | Tranh tình huống | Có trong registry |  |
| v-59 | 哥哥 | Sơ đồ | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-60 | 个 | Mẹo liên tưởng | Có trong registry |  |
| v-61 | 给 | Chuỗi hình hành động | Có trong registry |  |
| v-62 | 公司 | Tranh tình huống | Có trong registry |  |
| v-63 | 工作 | Tranh tình huống | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Chỉ có mẹo nhớ hoặc nhãn, thiếu ngữ cảnh |
| v-64 | 狗 | Hình ảnh trực tiếp | Có trong registry |  |
| v-65 | 贵 | So sánh trực quan | Có trong registry |  |
| v-66 | 国 | Sơ đồ | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-67 | 还 | Không cần hình | Không cần hình riêng |  |
| v-68 | 孩子 | Hình ảnh trực tiếp | Có trong registry |  |
| v-69 | 汉语 | Tranh tình huống | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Mũi tên che chữ |
| v-70 | 汉字 | Cấu tạo chữ | Có trong registry |  |
| v-71 | 好 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-72 | 好吃 | Tranh tình huống | Có trong registry |  |
| v-73 | 好看 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-74 | 好听 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-75 | 好玩儿 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-76 | 号 | So sánh trực quan | Có trong registry |  |
| v-77 | 喝 | Chuỗi hình hành động | Có trong registry |  |
| v-78 | 和 | Không cần hình | Không cần hình riêng |  |
| v-79 | 很 | So sánh trực quan | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Không thể hiện rõ mức độ |
| v-80 | 后 | Sơ đồ | Có trong registry |  |
| v-81 | 回 | Tranh tình huống | Có trong registry |  |
| v-82 | 会 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-83 | 火车 | Hình ảnh trực tiếp | Có trong registry |  |
| v-84 | 鸡蛋 | Hình ảnh trực tiếp | Có trong registry |  |
| v-85 | 几 | Sơ đồ | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-86 | 家 | Tranh tình huống | Có trong registry |  |
| v-87 | 家人 | Sơ đồ | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-88 | 见 | Tranh tình huống | Có trong registry |  |
| v-89 | 件 | Mẹo liên tưởng | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-90 | 饺子 | Hình ảnh trực tiếp | Có trong registry |  |
| v-91 | 叫 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-92 | 姐姐 | Sơ đồ | Có trong registry |  |
| v-93 | 今年 | Sơ đồ | Có trong registry |  |
| v-94 | 今天 | Sơ đồ | Có trong registry |  |
| v-95 | 九 | Sơ đồ | Có trong registry |  |
| v-96 | 觉得 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-97 | 开 | Chuỗi hình hành động | Có trong registry |  |
| v-98 | 开车 | Chuỗi hình hành động | Có trong registry |  |
| v-99 | 看 | Tranh tình huống | Có trong registry |  |
| v-100 | 看病 | Tranh tình huống | Có trong registry |  |
| v-101 | 看见 | Tranh tình huống | Có trong registry |  |
| v-102 | 可以 | Không cần hình | Không cần hình riêng |  |
| v-103 | 课 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-104 | 口 | Sơ đồ | Có trong registry |  |
| v-105 | 块 | Mẹo liên tưởng | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Hai mũi tên thay cho dấu cộng |
| v-106 | 来 | Chuỗi hình hành động | Có trong registry |  |
| v-107 | 老师 | Hình ảnh trực tiếp | Có trong registry |  |
| v-108 | 了 | Không cần hình | Không cần hình riêng |  |
| v-109 | 冷 | So sánh trực quan | Có trong registry |  |
| v-110 | 里 | Sơ đồ | Có trong registry |  |
| v-111 | 两 | Sơ đồ | Có trong registry |  |
| v-112 | 零 | Sơ đồ | Có trong registry |  |
| v-113 | 六 | Sơ đồ | Có trong registry |  |
| v-114 | 妈妈 | Sơ đồ | Có trong registry |  |
| v-115 | 吗 | Không cần hình | Không cần hình riêng |  |
| v-116 | 买 | So sánh trực quan | Có trong registry |  |
| v-117 | 卖 | So sánh trực quan | Có trong registry |  |
| v-118 | 忙 | Tranh tình huống | Có trong registry |  |
| v-119 | 猫 | Hình ảnh trực tiếp | Có trong registry |  |
| v-120 | 没关系 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-121 | 没事 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-122 | 没有 | Không cần hình | Không cần hình riêng |  |
| v-123 | 妹妹 | Sơ đồ | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-124 | 们 | Không cần hình | Không cần hình riêng |  |
| v-125 | 米饭 | Hình ảnh trực tiếp | Có trong registry |  |
| v-126 | 面包 | Hình ảnh trực tiếp | Có trong registry |  |
| v-127 | 面条儿 | Hình ảnh trực tiếp | Có trong registry |  |
| v-128 | 明年 | Sơ đồ | Có trong registry |  |
| v-129 | 明天 | Sơ đồ | Có trong registry |  |
| v-130 | 名字 | Tranh tình huống | Có trong registry |  |
| v-131 | 哪 | So sánh trực quan | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-132 | 哪个 | So sánh trực quan | Có trong registry |  |
| v-133 | 哪里 | So sánh trực quan | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Đường đi không diễn tả câu hỏi ở đâu |
| v-134 | 哪儿 | So sánh trực quan | Có trong registry |  |
| v-135 | 哪些 | So sánh trực quan | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-136 | 那 | So sánh trực quan | Có trong registry |  |
| v-137 | 那边 | Sơ đồ | Có trong registry |  |
| v-138 | 那个 | Sơ đồ | Có trong registry |  |
| v-139 | 那里 | Sơ đồ | Có trong registry |  |
| v-140 | 那儿 | Sơ đồ | Có trong registry |  |
| v-141 | 那些 | So sánh trực quan | Có trong registry |  |
| v-142 | 男 | So sánh trực quan | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Cùng một bóng người, chỉ nhãn khác |
| v-143 | 男朋友 | Tranh tình huống | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Quan hệ giữa hai người chưa rõ |
| v-144 | 呢 | Không cần hình | Không cần hình riêng |  |
| v-145 | 能 | Không cần hình | Không cần hình riêng |  |
| v-146 | 你 | Không cần hình | Không cần hình riêng |  |
| v-147 | 你好 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-148 | 你们 | Không cần hình | Không cần hình riêng |  |
| v-149 | 年 | Sơ đồ | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-150 | 您 | Không cần hình | Không cần hình riêng |  |
| v-151 | 牛奶 | Hình ảnh trực tiếp | Có trong registry |  |
| v-152 | 女 | So sánh trực quan | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Cùng một bóng người, chỉ nhãn khác |
| v-153 | 女儿 | Tranh tình huống | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Chưa thể hiện khác biệt thế hệ |
| v-154 | 女朋友 | Tranh tình huống | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Quan hệ giữa hai người chưa rõ |
| v-155 | 女士 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-156 | 朋友 | Tranh tình huống | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Chỉ có mẹo nhớ hoặc nhãn, thiếu ngữ cảnh |
| v-157 | 便宜 | So sánh trực quan | Có trong registry |  |
| v-158 | 漂亮 | So sánh trực quan | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Chỉ có mẹo nhớ hoặc nhãn, thiếu ngữ cảnh |
| v-159 | 苹果 | Hình ảnh trực tiếp | Có trong registry |  |
| v-160 | 七 | Sơ đồ | Có trong registry |  |
| v-161 | 起床 | Chuỗi hình hành động | Có trong registry |  |
| v-162 | 千 | Sơ đồ | Có trong registry |  |
| v-163 | 前 | Sơ đồ | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Đi về phía cờ chưa diễn tả vị trí phía trước |
| v-164 | 钱 | Hình ảnh trực tiếp | Có trong registry |  |
| v-165 | 请 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-166 | 请问 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-167 | 去 | Chuỗi hình hành động | Có trong registry |  |
| v-168 | 去年 | Sơ đồ | Có trong registry |  |
| v-169 | 热 | Tranh tình huống | Có trong registry |  |
| v-170 | 人 | Hình ảnh trực tiếp | Có trong registry |  |
| v-171 | 认识 | Tranh tình huống | Có trong registry |  |
| v-172 | 日 | Sơ đồ | Có trong registry |  |
| v-173 | 三 | Sơ đồ | Có trong registry |  |
| v-174 | 商店 | Hình ảnh trực tiếp | Có trong registry |  |
| v-175 | 上 | Sơ đồ | Có trong registry |  |
| v-176 | 上班 | Tranh tình huống | Có trong registry |  |
| v-177 | 上课 | Tranh tình huống | Có trong registry |  |
| v-178 | 上午 | Sơ đồ | Có trong registry |  |
| v-179 | 上学 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-180 | 少 | So sánh trực quan | Có trong registry |  |
| v-181 | 谁 | Không cần hình | Không cần hình riêng |  |
| v-182 | 什么 | Không cần hình | Không cần hình riêng |  |
| v-183 | 生病 | Tranh tình huống | Có trong registry |  |
| v-184 | 十 | Sơ đồ | Có trong registry |  |
| v-185 | 时候 | Sơ đồ | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-186 | 时间 | Sơ đồ | Có trong registry |  |
| v-187 | 事 | Tranh tình huống | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Chỉ có mẹo nhớ hoặc nhãn, thiếu ngữ cảnh |
| v-188 | 是 | Không cần hình | Không cần hình riêng |  |
| v-189 | 手机 | Hình ảnh trực tiếp | Có trong registry |  |
| v-190 | 书 | Hình ảnh trực tiếp | Có trong registry |  |
| v-191 | 书店 | Hình ảnh trực tiếp | Có trong registry |  |
| v-192 | 水 | Hình ảnh trực tiếp | Có trong registry |  |
| v-193 | 水果 | Hình ảnh trực tiếp | Có trong registry |  |
| v-194 | 睡 | Tranh tình huống | Có trong registry |  |
| v-195 | 睡觉 | Tranh tình huống | Có trong registry |  |
| v-196 | 说 | Tranh tình huống | Có trong registry |  |
| v-197 | 说话 | Tranh tình huống | Có trong registry |  |
| v-198 | 四 | Sơ đồ | Có trong registry |  |
| v-199 | 岁 | Sơ đồ | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-200 | 他 | Không cần hình | Không cần hình riêng |  |
| v-201 | 它 | Không cần hình | Không cần hình riêng |  |
| v-202 | 她 | Không cần hình | Không cần hình riêng |  |
| v-203 | 他们 | Không cần hình | Không cần hình riêng |  |
| v-204 | 它们 | Không cần hình | Không cần hình riêng |  |
| v-205 | 她们 | Không cần hình | Không cần hình riêng |  |
| v-206 | 太 | Không cần hình | Không cần hình riêng |  |
| v-207 | 天 | Sơ đồ | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-208 | 天气 | Sơ đồ | Có trong registry |  |
| v-209 | 听 | Tranh tình huống | Có trong registry |  |
| v-210 | 听见 | Tranh tình huống | Có trong registry |  |
| v-211 | 同学 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-212 | 外 | Sơ đồ | Có trong registry |  |
| v-213 | 外边 | Sơ đồ | Có trong registry |  |
| v-214 | 玩 | Tranh tình huống | Có trong registry |  |
| v-215 | 晚 | Sơ đồ | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Không rõ giờ hẹn để so với 09:20 |
| v-216 | 晚饭 | Sơ đồ | Có trong registry |  |
| v-217 | 晚上 | Sơ đồ | Có trong registry |  |
| v-218 | 喂 | Không cần hình | Không cần hình riêng |  |
| v-219 | 问 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-220 | 问题 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-221 | 我 | Không cần hình | Không cần hình riêng |  |
| v-222 | 我们 | Không cần hình | Không cần hình riêng |  |
| v-223 | 五 | Sơ đồ | Có trong registry |  |
| v-224 | 午饭 | Sơ đồ | Có trong registry |  |
| v-225 | 喜欢 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-226 | 下 | Sơ đồ | Có trong registry |  |
| v-227 | 下雨 | Chuỗi hình hành động | Có trong registry |  |
| v-228 | 下班 | Chuỗi hình hành động | Có trong registry |  |
| v-229 | 下课 | Chuỗi hình hành động | Có trong registry |  |
| v-230 | 下午 | Sơ đồ | Có trong registry |  |
| v-231 | 先生 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-232 | 现在 | Sơ đồ | Có trong registry |  |
| v-233 | 想 | Tranh tình huống | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Xe nằm ngoài khung suy nghĩ |
| v-234 | 小 | So sánh trực quan | Có trong registry |  |
| v-235 | 小朋友 | Hình ảnh trực tiếp | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Chỉ có mẹo nhớ hoặc nhãn, thiếu ngữ cảnh |
| v-236 | 小时 | Sơ đồ | Có trong registry |  |
| v-237 | 小学 | So sánh trực quan | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-238 | 小学生 | Tranh tình huống | Có trong registry |  |
| v-239 | 些 | So sánh trực quan | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-240 | 写 | Chuỗi hình hành động | Có trong registry |  |
| v-241 | 谢谢 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-242 | 新 | So sánh trực quan | Có trong registry |  |
| v-243 | 星期 | Sơ đồ | Có trong registry |  |
| v-244 | 星期日 | Sơ đồ | Có trong registry |  |
| v-245 | 星期天 | Sơ đồ | Có trong registry |  |
| v-246 | 休息 | Tranh tình huống | Có trong registry |  |
| v-247 | 学 | Tranh tình huống | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Chỉ có mẹo nhớ hoặc nhãn, thiếu ngữ cảnh |
| v-248 | 学生 | Tranh tình huống | Có trong registry |  |
| v-249 | 学习 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-250 | 学校 | Hình ảnh trực tiếp | Có trong registry |  |
| v-251 | 雪 | Hình ảnh trực tiếp | Có trong registry |  |
| v-252 | 要 | Không cần hình | Không cần hình riêng |  |
| v-253 | 也 | Không cần hình | Không cần hình riêng |  |
| v-254 | 一 | Sơ đồ | Có trong registry |  |
| v-255 | 衣服 | Hình ảnh trực tiếp | Có trong registry |  |
| v-256 | 医生 | Hình ảnh trực tiếp | Có trong registry |  |
| v-257 | 医院 | Hình ảnh trực tiếp | Có trong registry |  |
| v-258 | 一半 | Sơ đồ | Có trong registry |  |
| v-259 | 一下 | Không cần hình | Không cần hình riêng |  |
| v-260 | 椅子 | Hình ảnh trực tiếp | Có trong registry |  |
| v-261 | 一点儿 | So sánh trực quan | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-262 | 一些 | So sánh trực quan | Có trong registry |  |
| v-263 | 有 | Không cần hình | Không cần hình riêng |  |
| v-264 | 有的 | So sánh trực quan | Có trong registry |  |
| v-265 | 有点儿 | So sánh trực quan | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Không thể hiện rõ mức độ |
| v-266 | 有些 | So sánh trực quan | Có trong registry |  |
| v-267 | 雨 | Hình ảnh trực tiếp | Có trong registry |  |
| v-268 | 元 | Sơ đồ | Có trong registry |  |
| v-269 | 月 | Hình ảnh trực tiếp | Có trong registry |  |
| v-270 | 再 | Không cần hình | Không cần hình riêng |  |
| v-271 | 在 | Không cần hình | Không cần hình riêng |  |
| v-272 | 再见 | Tranh tình huống | Có trong registry |  |
| v-273 | 早 | Sơ đồ | Có trong registry |  |
| v-274 | 早饭 | Sơ đồ | Có trong registry |  |
| v-275 | 早上 | Sơ đồ | Có trong registry |  |
| v-276 | 怎么 | Không cần hình | Không cần hình riêng |  |
| v-277 | 怎么样 | Không cần hình | Không cần hình riêng |  |
| v-278 | 找 | Tranh tình huống | Có trong registry |  |
| v-279 | 这 | So sánh trực quan | Có trong registry |  |
| v-280 | 这边 | Sơ đồ | Có trong registry |  |
| v-281 | 这个 | So sánh trực quan | Có trong registry |  |
| v-282 | 这里 | Sơ đồ | Có trong registry |  |
| v-283 | 这儿 | Sơ đồ | Có trong registry |  |
| v-284 | 这些 | So sánh trực quan | Có trong registry |  |
| v-285 | 真 | Không cần hình | Không cần hình riêng |  |
| v-286 | 正在 | So sánh trực quan | Có trong registry |  |
| v-287 | 只 | Mẹo liên tưởng | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-288 | 知道 | Tranh tình huống | Có trong registry |  |
| v-289 | 中国 | Sơ đồ | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-290 | 中文 | Không cần hình | Không cần hình riêng |  |
| v-291 | 中午 | Sơ đồ | Có trong registry |  |
| v-292 | 中学 | Tranh tình huống | Có trong registry |  |
| v-293 | 中学生 | Tranh tình huống | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Chỉ có mẹo nhớ hoặc nhãn, thiếu ngữ cảnh |
| v-294 | 住 | Tranh tình huống | Có trong registry |  |
| v-295 | 桌子 | Hình ảnh trực tiếp | Có trong registry |  |
| v-296 | 字 | Cấu tạo chữ | Có trong registry |  |
| v-297 | 昨天 | Sơ đồ | Có trong registry |  |
| v-298 | 坐 | Chuỗi hình hành động | Có trong registry |  |
| v-299 | 做 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-300 | 做饭 | Chuỗi hình hành động | Có trong registry |  |
| v-301 | 啊 | Không cần hình | Không cần hình riêng |  |
| v-302 | 爱好 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-303 | 白色 | Hình ảnh trực tiếp | Có trong registry |  |
| v-304 | 班 | Tranh tình huống | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Danh sách/lớp học chỉ truyền nghĩa qua nhãn chữ |
| v-305 | 帮 | Tranh tình huống | Có trong registry |  |
| v-306 | 帮忙 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-307 | 包 | Hình ảnh trực tiếp | Có trong registry |  |
| v-308 | 本子 | Hình ảnh trực tiếp | Có trong registry |  |
| v-309 | 比 | So sánh trực quan | Có trong registry |  |
| v-310 | 笔 | Hình ảnh trực tiếp | Có trong registry |  |
| v-311 | 别 | Không cần hình | Không cần hình riêng |  |
| v-312 | 不错 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-313 | 不好意思 | Tranh tình huống | Có trong registry |  |
| v-314 | 长 | So sánh trực quan | Có trong registry |  |
| v-315 | 车站 | Hình ảnh trực tiếp | Có trong registry |  |
| v-316 | 出 | Chuỗi hình hành động | Có trong registry |  |
| v-317 | 出国 | Chuỗi hình hành động | Có trong registry |  |
| v-318 | 出来 | Chuỗi hình hành động | Có trong registry |  |
| v-319 | 出门 | Chuỗi hình hành động | Có trong registry |  |
| v-320 | 出去 | Chuỗi hình hành động | Có trong registry |  |
| v-321 | 床 | Hình ảnh trực tiếp | Có trong registry |  |
| v-322 | 词 | Cấu tạo chữ | Có trong registry |  |
| v-323 | 次 | Sơ đồ | Có trong registry |  |
| v-324 | 从 | Sơ đồ | Có trong registry |  |
| v-325 | 从小 | Sơ đồ | Có trong registry |  |
| v-326 | 错 | Tranh tình huống | Có trong registry |  |
| v-327 | 打 | Không cần hình | Không cần hình riêng |  |
| v-328 | 打车 | Chuỗi hình hành động | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-329 | 打开 | Chuỗi hình hành động | Có trong registry |  |
| v-330 | 但 | Không cần hình | Không cần hình riêng |  |
| v-331 | 但是 | Không cần hình | Không cần hình riêng |  |
| v-332 | 得 | Không cần hình | Không cần hình riêng |  |
| v-333 | 地 | Không cần hình | Không cần hình riêng |  |
| v-334 | 等 | Tranh tình huống | Có trong registry |  |
| v-335 | 地铁 | Hình ảnh trực tiếp | Có trong registry |  |
| v-336 | 点 | Sơ đồ | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-337 | 懂 | Tranh tình huống | Có trong registry |  |
| v-338 | 动 | Chuỗi hình hành động | Có trong registry |  |
| v-339 | 饭馆 | Hình ảnh trực tiếp | Có trong registry |  |
| v-340 | 飞 | Chuỗi hình hành động | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-341 | 高 | So sánh trực quan | Có trong registry |  |
| v-342 | 高中 | So sánh trực quan | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Danh sách/lớp học chỉ truyền nghĩa qua nhãn chữ |
| v-343 | 告诉 | Tranh tình huống | Có trong registry |  |
| v-344 | 个子 | Sơ đồ | Có trong registry |  |
| v-345 | 跟 | Không cần hình | Không cần hình riêng |  |
| v-346 | 公交车 | Hình ảnh trực tiếp | Có trong registry |  |
| v-347 | 过 | Chuỗi hình hành động | Có trong registry |  |
| v-348 | 过来 | Chuỗi hình hành động | Có trong registry |  |
| v-349 | 过年 | Tranh tình huống | Có trong registry |  |
| v-350 | 过去 | Sơ đồ | Có trong registry |  |
| v-351 | 过 | Không cần hình | Không cần hình riêng |  |
| v-352 | 还是 | Không cần hình | Có trong registry |  |
| v-353 | 黑色 | Hình ảnh trực tiếp | Có trong registry |  |
| v-354 | 红茶 | Hình ảnh trực tiếp | Có trong registry |  |
| v-355 | 红色 | Hình ảnh trực tiếp | Có trong registry |  |
| v-356 | 后面 | Sơ đồ | Có trong registry |  |
| v-357 | 花 | Không cần hình | Không cần hình riêng |  |
| v-358 | 花 | Hình ảnh trực tiếp | Có trong registry |  |
| v-359 | 画 | Chuỗi hình hành động | Có trong registry |  |
| v-360 | 坏 | Tranh tình huống | Có trong registry |  |
| v-361 | 回来 | Chuỗi hình hành động | Có trong registry |  |
| v-362 | 回去 | Chuỗi hình hành động | Có trong registry |  |
| v-363 | 机场 | Hình ảnh trực tiếp | Có trong registry |  |
| v-364 | 机票 | Hình ảnh trực tiếp | Có trong registry |  |
| v-365 | 记得 | Tranh tình huống | Có trong registry |  |
| v-366 | 间 | Sơ đồ | Có trong registry |  |
| v-367 | 教 | Tranh tình huống | Có trong registry |  |
| v-368 | 教室 | Hình ảnh trực tiếp | Có trong registry |  |
| v-369 | 介绍 | Tranh tình huống | Có trong registry |  |
| v-370 | 进 | Chuỗi hình hành động | Có trong registry |  |
| v-371 | 近 | So sánh trực quan | Có trong registry |  |
| v-372 | 进来 | Chuỗi hình hành động | Có trong registry |  |
| v-373 | 进去 | Chuỗi hình hành động | Có trong registry |  |
| v-374 | 经常 | Không cần hình | Có trong registry |  |
| v-375 | 酒店 | Hình ảnh trực tiếp | Có trong registry |  |
| v-376 | 就 | Không cần hình | Không cần hình riêng |  |
| v-377 | 咖啡 | Hình ảnh trực tiếp | Có trong registry |  |
| v-378 | 开始 | Tranh tình huống | Có trong registry |  |
| v-379 | 开学 | Tranh tình huống | Có trong registry |  |
| v-380 | 考 | Tranh tình huống | Có trong registry |  |
| v-381 | 考试 | Tranh tình huống | Có trong registry |  |
| v-382 | 可能 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-383 | 裤子 | Hình ảnh trực tiếp | Có trong registry |  |
| v-384 | 快 | So sánh trực quan | Có trong registry |  |
| v-385 | 快乐 | Tranh tình huống | Có trong registry |  |
| v-386 | 快要 | So sánh trực quan | Có trong registry |  |
| v-387 | 篮球 | Hình ảnh trực tiếp | Có trong registry |  |
| v-388 | 累 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-389 | 离 | Sơ đồ | Có trong registry |  |
| v-390 | 里面 | Sơ đồ | Có trong registry |  |
| v-391 | 楼 | Hình ảnh trực tiếp | Có trong registry |  |
| v-392 | 路 | Hình ảnh trực tiếp | Có trong registry |  |
| v-393 | 路上 | Sơ đồ | Có trong registry |  |
| v-394 | 旅游 | Chuỗi hình hành động | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-395 | 绿茶 | Hình ảnh trực tiếp | Có trong registry |  |
| v-396 | 绿色 | Hình ảnh trực tiếp | Có trong registry |  |
| v-397 | 慢 | So sánh trực quan | Có trong registry |  |
| v-398 | 没意思 | Tranh tình huống | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Không thấy dấu hiệu chán trong hành động |
| v-399 | 每 | Sơ đồ | Có trong registry |  |
| v-400 | 门 | Hình ảnh trực tiếp | Có trong registry |  |
| v-401 | 门口 | Hình ảnh trực tiếp | Có trong registry |  |
| v-402 | 门票 | Hình ảnh trực tiếp | Có trong registry |  |
| v-403 | 面 | Tranh tình huống | Có trong registry |  |
| v-404 | 名 | Mẹo liên tưởng | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Chỉ nhấn chữ 名, chưa minh họa lượng từ chỉ người |
| v-405 | 拿 | Chuỗi hình hành động | Có trong registry |  |
| v-406 | 那么 | So sánh trực quan | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-407 | 那样 | So sánh trực quan | Có trong registry |  |
| v-408 | 奶茶 | Hình ảnh trực tiếp | Có trong registry |  |
| v-409 | 奶奶 | Sơ đồ | Có trong registry |  |
| v-410 | 男孩儿 | Tranh tình huống | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Bóng người chung chung, chỉ lời tự giới thiệu truyền nghĩa |
| v-411 | 鸟 | Hình ảnh trực tiếp | Có trong registry |  |
| v-412 | 女孩儿 | Tranh tình huống | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Bóng người chung chung, chỉ lời tự giới thiệu truyền nghĩa |
| v-413 | 旁边 | Sơ đồ | Có trong registry |  |
| v-414 | 跑 | Chuỗi hình hành động | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-415 | 跑步 | Chuỗi hình hành động | Có trong registry |  |
| v-416 | 票 | Hình ảnh trực tiếp | Có trong registry |  |
| v-417 | 妻子 | Sơ đồ | Có trong registry |  |
| v-418 | 起来 | Chuỗi hình hành động | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-419 | 前面 | Sơ đồ | Có trong registry |  |
| v-420 | 晴 | Tranh tình huống | Có trong registry |  |
| v-421 | 球 | Hình ảnh trực tiếp | Có trong registry |  |
| v-422 | 让 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-423 | 肉 | Hình ảnh trực tiếp | Có trong registry |  |
| v-424 | 商场 | Hình ảnh trực tiếp | Có trong registry |  |
| v-425 | 上来 | Chuỗi hình hành động | Có trong registry |  |
| v-426 | 上面 | Sơ đồ | Có trong registry |  |
| v-427 | 上去 | Chuỗi hình hành động | Có trong registry |  |
| v-428 | 上网 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-429 | 身体 | Hình ảnh trực tiếp | Có trong registry |  |
| v-430 | 生日 | Tranh tình huống | Có trong registry |  |
| v-431 | 时 | Sơ đồ | Có trong registry |  |
| v-432 | 事情 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-433 | 手 | Hình ảnh trực tiếp | Có trong registry |  |
| v-434 | 手表 | Hình ảnh trực tiếp | Có trong registry |  |
| v-435 | 书包 | Hình ảnh trực tiếp | Có trong registry |  |
| v-436 | 舒服 | Tranh tình huống | Có trong registry | Đạt sau khi vẽ lại; chỉ học với lời dẫn. Lý do giữ ở Wave 20: Ngồi bình thường, chỉ chú thích nói dễ chịu |
| v-437 | 送 | Tranh tình huống | Có trong registry |  |
| v-438 | 虽然 | Không cần hình | Không cần hình riêng |  |
| v-439 | 所以 | Không cần hình | Không cần hình riêng |  |
| v-440 | 疼 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-441 | 踢 | Chuỗi hình hành động | Có trong registry |  |
| v-442 | 题 | Tranh tình huống | Có trong registry |  |
| v-443 | 条 | Mẹo liên tưởng | Có trong registry |  |
| v-444 | 跳舞 | Chuỗi hình hành động | Có trong registry |  |
| v-445 | 头 | Hình ảnh trực tiếp | Có trong registry |  |
| v-446 | 外国 | Sơ đồ | Có trong registry |  |
| v-447 | 外面 | Sơ đồ | Có trong registry |  |
| v-448 | 完 | So sánh trực quan | Có trong registry |  |
| v-449 | 万 | Sơ đồ | Có trong registry |  |
| v-450 | 往 | Sơ đồ | Có trong registry |  |
| v-451 | 网上 | Tranh tình huống | Có trong registry |  |
| v-452 | 忘 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-453 | 位 | Mẹo liên tưởng | Có trong registry |  |
| v-454 | 为什么 | Không cần hình | Không cần hình riêng |  |
| v-455 | 希望 | Tranh tình huống | Có trong registry |  |
| v-456 | 洗 | Chuỗi hình hành động | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-457 | 洗手间 | Hình ảnh trực tiếp | Có trong registry |  |
| v-458 | 下来 | Chuỗi hình hành động | Có trong registry |  |
| v-459 | 下面 | Sơ đồ | Có trong registry |  |
| v-460 | 下去 | Chuỗi hình hành động | Có trong registry |  |
| v-461 | 小孩儿 | Tranh tình huống | Có trong registry |  |
| v-462 | 小时候 | Sơ đồ | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-463 | 笑 | Tranh tình huống | Có trong registry |  |
| v-464 | 姓 | Tranh tình huống | Có trong registry |  |
| v-465 | 姓名 | Tranh tình huống | Có trong registry |  |
| v-466 | 颜色 | Hình ảnh trực tiếp | Có trong registry |  |
| v-467 | 眼睛 | Hình ảnh trực tiếp | Có trong registry |  |
| v-468 | 药 | Hình ảnh trực tiếp | Có trong registry |  |
| v-469 | 药店 | Hình ảnh trực tiếp | Có trong registry |  |
| v-470 | 爷爷 | Sơ đồ | Có trong registry |  |
| v-471 | 一会儿 | Sơ đồ | Có trong registry |  |
| v-472 | 已经 | Không cần hình | Có trong registry |  |
| v-473 | 一起 | Tranh tình huống | Có trong registry |  |
| v-474 | 意思 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-475 | 阴 | Tranh tình huống | Có trong registry |  |
| v-476 | 因为 | Không cần hình | Không cần hình riêng |  |
| v-477 | 游 | Chuỗi hình hành động | Có trong registry |  |
| v-478 | 游泳 | Chuỗi hình hành động | Có trong registry |  |
| v-479 | 有意思 | Tranh tình huống | Có trong registry |  |
| v-480 | 有时 | So sánh trực quan | Có trong registry |  |
| v-481 | 右 | Sơ đồ | Có trong registry |  |
| v-482 | 右边 | Sơ đồ | Có trong registry |  |
| v-483 | 鱼 | Hình ảnh trực tiếp | Có trong registry |  |
| v-484 | 远 | So sánh trực quan | Có trong registry |  |
| v-485 | 运动 | Tranh tình huống | Có trong registry |  |
| v-486 | 站 | Sơ đồ | Có trong registry |  |
| v-487 | 丈夫 | Sơ đồ | Có trong registry |  |
| v-488 | 这么 | So sánh trực quan | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-489 | 这样 | So sánh trực quan | Có trong registry |  |
| v-490 | 着 | Không cần hình | Không cần hình riêng |  |
| v-491 | 正 | Không cần hình | Không cần hình riêng |  |
| v-492 | 周 | Sơ đồ | Có trong registry |  |
| v-493 | 准备 | Tranh tình huống | Có trong registry |  |
| v-494 | 自己 | Tranh tình huống | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-495 | 走 | Chuỗi hình hành động | Có trong registry |  |
| v-496 | 走路 | Chuỗi hình hành động | Có trong registry | Đạt: ngữ cảnh và lời dẫn cùng thể hiện nét nghĩa |
| v-497 | 足球 | Hình ảnh trực tiếp | Có trong registry |  |
| v-498 | 最 | So sánh trực quan | Có trong registry |  |
| v-499 | 左 | Sơ đồ | Có trong registry |  |
| v-500 | 左边 | Sơ đồ | Có trong registry |  |
