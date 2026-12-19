export interface CityObject {
  id:string; word:string; vocabId:string; x:number; y:number; w:number; h:number;
  zh:string; vi:string;
}
export interface CityPlace {
  id:string; title:string; hanzi:string; description:string;
  setting:'living'|'kitchen'|'counter'|'market'|'school'|'shelves'|'rail'|'airport'|'bedroom'|'clinic'|'park'|'office'|'bank'|'shop';
  tint:string; objects:readonly CityObject[];
}
// Object drawing and click target use the same view box. All artwork is original HanPath vector art.
const o=(id:string,word:string,vocabId:string,x:number,y:number,w:number,h:number,zh:string,vi:string):CityObject=>({id,word,vocabId,x,y,w,h,zh,vi});
const p=(id:string,hanzi:string,title:string,description:string,setting:CityPlace['setting'],tint:string,objects:CityObject[]):CityPlace=>({id,hanzi,title,description,setting,tint,objects});
export const cityPlaces:readonly CityPlace[]=[
 p('home','家','Nhà ở','Bạn vừa về đến nhà. Qua cửa sổ đã thấy đèn trong phòng khách.','living','#c4d4b0',[
 o('sofa','沙发','v-822',112,132,235,99,'外套在沙发上。','Áo khoác ở trên ghế sofa.'),
 o('lamp','灯','v-588',337,83,74,119,'天黑了，我去开灯。','Trời tối rồi, để mình đi bật đèn.'),
 o('window','窗户','v-1096',23,34,112,85,'请把窗户打开。','Bạn mở cửa sổ giúp mình nhé.')]),
 p('kitchen','厨房','Nhà bếp','Đặt bát lên bàn rồi tìm đôi đũa cạnh cốc nước.','kitchen','#d6c7ac',[
 o('fridge','冰箱','v-536',16,47,104,176,'牛奶在冰箱里。','Sữa nằm trong tủ lạnh.'),
 o('cup','杯子','v-9',123,144,58,51,'这个杯子是我的。','Chiếc cốc này là của mình.'),
 o('sticks','筷子','v-741',241,150,65,52,'请给我一双筷子。','Cho mình xin một đôi đũa.'),
 o('bowl','碗','v-869',176,124,73,54,'把米饭盛在碗里。','Xới cơm vào bát nhé.'),
 o('knife','刀','v-1137',307,153,61,49,'切完菜，把刀放好。','Thái rau xong thì cất dao đúng chỗ.'),
 o('kettle','水壶','',380,103,85,83,'水壶里的水还很烫。','Nước trong ấm vẫn còn rất nóng.')]),
 p('restaurant','餐厅','Nhà hàng','Một bàn sát cửa sổ vừa dọn xong. Thực đơn đang mở ở món hôm nay.','counter','#debfa0',[
 o('menu','菜单','v-545',53,103,112,100,'我先看一下菜单。','Cho mình xem thực đơn trước nhé.'),
 o('plate','盘子','v-792',180,145,101,67,'再拿一个小盘子吧。','Lấy thêm một chiếc đĩa nhỏ nhé.'),
 o('sticks','筷子','v-741',315,137,84,66,'我的筷子掉了。','Đũa của mình rơi mất rồi.')]),
 p('cafe','咖啡馆','Quán cà phê','Người pha chế vừa đặt đồ uống lên quầy gỗ.','counter','#cda987',[
 o('coffee','咖啡','v-377',53,108,109,89,'这杯咖啡不用加糖。','Ly cà phê này không cần thêm đường.'),
 o('milk','牛奶','v-151',229,81,71,118,'我的咖啡可以加一点牛奶吗？','Có thể thêm một ít sữa vào cà phê của mình không?'),
 o('spoon','勺子','v-825',322,143,83,59,'用勺子轻轻搅一下。','Dùng thìa khuấy nhẹ một chút.')]),
 p('supermarket','超市','Siêu thị','Quầy nông sản nằm bên giỏ trứng. Bạn đang mua đồ cho bữa sáng.','market','#b8c59e',[
 o('apple','苹果','v-159',35,117,109,80,'这几个苹果一共多少钱？','Mấy quả táo này tổng cộng bao nhiêu tiền?'),
 o('banana','香蕉','v-891',175,111,114,88,'我想买一串香蕉。','Mình muốn mua một nải chuối.'),
 o('eggs','鸡蛋','v-84',316,127,122,75,'买鸡蛋时要轻轻拿。','Khi mua trứng phải cầm nhẹ tay.')]),
 p('university','大学','Trường đại học','Trong lớp, một dòng chữ còn trên bảng. Bên dưới là bàn của sinh viên.','school','#becdc1',[
 o('board','黑板','v-669',48,41,186,87,'老师在黑板上写了明天的作业。','Thầy viết bài tập cho ngày mai lên bảng.'),
 o('table','桌子','v-295',230,133,166,95,'我们把两张桌子拼在一起吧。','Mình ghép hai chiếc bàn lại nhé.'),
 o('bag','书包','v-435',90,149,80,77,'我的书包在教室里。','Cặp sách của mình ở trong lớp.')]),
 p('library','图书馆','Thư viện','Gần cửa sổ có kệ sách và một góc đọc báo.','shelves','#c7b793',[
 o('shelf','书架','v-3058',30,44,162,163,'词典在右边的书架上。','Từ điển ở trên kệ bên phải.'),
 o('newspaper','报纸','v-516',213,144,112,62,'今天的报纸到了吗？','Báo hôm nay đã đến chưa?'),
 o('book','书','v-190',355,137,71,78,'这本书可以借多久？','Có thể mượn cuốn sách này trong bao lâu?')]),
 p('station','火车站','Ga tàu','Trên sân ga, kiểm tra tấm vé trước khi lên tàu.','rail','#acbfc0',[
 o('train','火车','v-83',41,74,224,93,'开往成都的火车到了。','Tàu đi Thành Đô đã đến.'),
 o('ticket','票','v-416',297,153,104,56,'请把票拿出来。','Vui lòng lấy vé ra.'),
 o('map','地图','v-592',320,38,90,75,'我们先看看车站的地图。','Mình xem sơ đồ nhà ga trước nhé.')]),
 p('airport','机场','Sân bay','Nhìn qua kính là đường băng. Hộ chiếu và hành lý vẫn ở cạnh bạn.','airport','#b5ced6',[
 o('plane','飞机','v-54',178,40,190,90,'我们的飞机还没起飞。','Máy bay của chúng ta vẫn chưa cất cánh.'),
 o('passport','护照','v-674',63,133,65,84,'过关前先准备好护照。','Hãy chuẩn bị sẵn hộ chiếu trước khi qua cửa kiểm soát.'),
 o('suitcase','行李','v-909',321,133,100,96,'这是我托运的行李。','Đây là hành lý mình đã ký gửi.')]),
 p('hotel','酒店','Khách sạn','Bên giường đã để sẵn khăn gấp. Chìa khóa còn trên khay.','bedroom','#c7b9a6',[
 o('bed','床','v-321',23,129,204,95,'我订的是一张大床。','Mình đã đặt phòng có một giường lớn.'),
 o('key','钥匙','v-1860',252,147,74,53,'退房时请把钥匙交给前台。','Khi trả phòng, vui lòng đưa chìa khóa cho lễ tân.'),
 o('towel','毛巾','v-1497',337,107,83,77,'能再给我一条毛巾吗？','Có thể cho mình thêm một chiếc khăn không?')]),
 p('hospital','医院','Bệnh viện','Ở khu chờ, bạn tìm ghế trống và nghe nhân viên hướng dẫn.','clinic','#c0d8d3',[
 o('chair','椅子','v-260',46,117,114,111,'您先坐在这把椅子上。','Mời ông ngồi vào chiếc ghế này trước.'),
 o('medicine','药','v-468',235,112,74,79,'这是医生给我的药。','Đây là thuốc bác sĩ đưa cho mình.'),
 o('phone','电话','v-35',333,128,85,63,'我想借电话联系家人。','Mình muốn mượn điện thoại để liên lạc với người nhà.')]),
 p('park','公园','Công viên','Lối đi men theo tán cây rồi vòng qua luống hoa.','park','#b5cc9f',[
 o('tree','树','v-842',31,36,159,177,'我们在那棵树下见吧。','Mình gặp nhau dưới gốc cây kia nhé.'),
 o('flower','花','v-357',210,152,95,67,'花开了，请不要摘。','Hoa đã nở, xin đừng hái.'),
 o('map','地图','v-592',339,100,88,83,'地图上画着通往湖边的小路。','Trên bản đồ có con đường nhỏ dẫn ra bờ hồ.')]),
 p('office','办公室','Văn phòng','Trên bàn làm việc có tài liệu vừa in, bên cạnh điện thoại bàn.','office','#b3c5c2',[
 o('computer','电脑','v-36',51,74,147,124,'这台电脑可以开视频会议。','Máy tính này có thể dùng để họp trực tuyến.'),
 o('phone','电话','v-35',231,130,89,60,'请把电话转给王经理。','Vui lòng chuyển máy cho quản lý Vương.'),
 o('file','文件','v-1777',340,137,80,67,'麻烦你把文件发给我。','Phiền bạn gửi tài liệu cho mình nhé.')]),
 p('bank','银行','Ngân hàng','Ở quầy giao dịch, nhân viên đặt tiền và thẻ vào khay trả lại.','bank','#a7c5bb',[
 o('card','银行卡','v-937',63,130,108,65,'我的银行卡找不到了。','Mình không tìm thấy thẻ ngân hàng.'),
 o('cash','现金','v-1797',198,136,110,64,'我需要取一点现金。','Mình cần rút một ít tiền mặt.'),
 o('pen','笔','v-310',335,145,82,46,'请用这支笔签名。','Vui lòng dùng cây bút này để ký tên.')]),
 p('bookshop','书店','Hiệu sách','Bàn sách mới trưng từ điển, tiểu thuyết và tạp chí.','shelves','#d8bd96',[
 o('dictionary','词典','v-569',39,113,94,92,'这本词典有拼音吗？','Cuốn từ điển này có pinyin không?'),
 o('novel','小说','v-1814',180,112,91,94,'这本小说还有下册吗？','Cuốn tiểu thuyết này còn tập sau không?'),
 o('magazine','杂志','v-1913',323,126,105,73,'这本杂志是刚到的。','Cuốn tạp chí này vừa về.')]),
 p('mall','商场','Khu mua sắm','Ghé gian hàng quần áo và thử hỏi cỡ giày.','shop','#d6b8ab',[
 o('shirt','衣服','v-255',38,64,127,126,'这件衣服有大一号的吗？','Mẫu áo này có cỡ lớn hơn một số không?'),
 o('hat','帽子','v-1499',201,115,94,73,'我想试试这顶帽子。','Mình muốn thử chiếc mũ này.'),
 o('shoe','鞋','v-901',334,150,101,59,'这双鞋有点儿紧。','Đôi giày này hơi chật.')])
];
export const cityPlaceById=(id:string|null)=>cityPlaces.find(p=>p.id===id);
export const cityArtCredit='Minh họa vector nguyên bản cho HanPath. Đồ vật và vùng chạm được vẽ cùng một hệ tọa độ.';

