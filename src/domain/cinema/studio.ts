import type { CinemaCue } from "./transcript";

type Line = [string, string, string];
export interface StudioChapter {
  id: string;
  titleZh: string;
  titleVi: string;
  stop: "dorm" | "station" | "museum" | "photo" | "crossing" | "bridge";
  sceneVi: string;
  sceneZh: string;
  cues: CinemaCue[];
}
function lines(rows: Line[]): CinemaCue[] {
  return rows.map(([zh, pinyin, vi], i) => ({ id: "line-" + (i + 1), zh, pinyin, vi, start: null, end: null }));
}
export const studioChapters: readonly StudioChapter[] = [
  { id: "studio-map", stop: "dorm", titleZh: "先去哪里？", titleVi: "Mình đi đâu trước?", sceneZh: "宿舍", sceneVi: "Mai và Tiểu Lâm rời ký túc xá. Họ cần tìm ga trước khi đến bảo tàng.", cues: lines([
    ["今天有空吗？我们去博物馆吧。", "Jīntiān yǒu kòng ma? Wǒmen qù bówùguǎn ba.", "Hôm nay cậu rảnh không? Bọn mình đi bảo tàng nhé."],
    ["好啊！从宿舍走过去远吗？", "Hǎo a! Cóng sùshè zǒu guòqu yuǎn ma?", "Được đấy! Từ ký túc xá đi bộ đến đó có xa không?"],
    ["有点远。先走到车站，再坐公交车。", "Yǒudiǎn yuǎn. Xiān zǒu dào chēzhàn, zài zuò gōngjiāochē.", "Hơi xa. Mình đi bộ ra bến trước, rồi bắt xe buýt."],
    ["车站在地图的哪儿？", "Chēzhàn zài dìtú de nǎr?", "Bến xe ở chỗ nào trên bản đồ?"],
    ["你看，蓝色的点就是车站。", "Nǐ kàn, lánsè de diǎn jiù shì chēzhàn.", "Cậu nhìn này, chấm xanh là bến xe đấy."]
  ])},
  { id: "studio-bus", stop: "station", titleZh: "坐哪路车？", titleVi: "Bắt tuyến nào?", sceneZh: "车站", sceneVi: "Đến bến, hai bạn nhận ra có hai tuyến chạy qua. Họ hỏi bác tài trước khi lên xe.", cues: lines([
    ["师傅您好，请问这辆车到博物馆吗？", "Shīfu nín hǎo, qǐngwèn zhè liàng chē dào bówùguǎn ma?", "Cháu chào bác, cho cháu hỏi xe này có đến bảo tàng không ạ?"],
    ["不到。你们坐后面那辆六路车。", "Bú dào. Nǐmen zuò hòumian nà liàng liù lù chē.", "Không cháu ạ. Các cháu đi xe số sáu ở phía sau nhé."],
    ["谢谢！小林，你带公交卡了吗？", "Xièxie! Xiǎo Lín, nǐ dài gōngjiāokǎ le ma?", "Cháu cảm ơn! Tiểu Lâm, cậu mang thẻ xe buýt chưa?"],
    ["带了。我们在第三站下车。", "Dài le. Wǒmen zài dì sān zhàn xià chē.", "Mang rồi. Đến trạm thứ ba thì mình xuống."],
    ["好，我来数站。", "Hǎo, wǒ lái shǔ zhàn.", "Được, để tớ đếm trạm cho."]
  ])},
  { id: "studio-ticket", stop: "museum", titleZh: "我们到了", titleVi: "Đến nơi rồi", sceneZh: "博物馆", sceneVi: "Tới bảo tàng, Mai mua vé và hẹn giờ gặp lại Tiểu Lâm ở cửa.", cues: lines([
    ["请给我两张学生票。", "Qǐng gěi wǒ liǎng zhāng xuéshēngpiào.", "Cho em hai vé sinh viên ạ."],
    ["好的。请出示学生证。", "Hǎo de. Qǐng chūshì xuéshēngzhèng.", "Được em. Cho chị xem thẻ sinh viên nhé."],
    ["给您。小林，你最想看什么？", "Gěi nín. Xiǎo Lín, nǐ zuì xiǎng kàn shénme?", "Thẻ của em đây ạ. Tiểu Lâm, cậu muốn xem gì nhất?"],
    ["我想先看老照片。我们四点在门口见，好吗？", "Wǒ xiǎng xiān kàn lǎo zhàopiàn. Wǒmen sì diǎn zài ménkǒu jiàn, hǎo ma?", "Tớ muốn xem ảnh xưa trước. Bốn giờ gặp nhau ở cửa nhé?"],
    ["好，四点见！", "Hǎo, sì diǎn jiàn!", "Ừ, bốn giờ gặp nhé!"]
  ])},
  { id: "studio-photo", stop: "photo", titleZh: "照片里的桥", titleVi: "Cây cầu trong ảnh", sceneZh: "老照片", sceneVi: "Trong phòng ảnh, Mai chú ý đến một cây cầu. Tiểu Lâm nhận ra nơi bà từng ở.", cues: lines([
    ["这座桥怎么没有名字？", "Zhè zuò qiáo zěnme méiyǒu míngzi?", "Sao cây cầu này không có tên nhỉ?"],
    ["你看照片下面，那里有一行小字。", "Nǐ kàn zhàopiàn xiàmian, nàli yǒu yì háng xiǎozì.", "Nhìn bên dưới tấm ảnh kìa, có một dòng chữ nhỏ."],
    ["原来叫月亮桥！你去过吗？", "Yuánlái jiào Yuèliang Qiáo! Nǐ qùguo ma?", "Thì ra nó tên là cầu Mặt Trăng! Cậu từng đến chưa?"],
    ["我小时候常跟奶奶去。以前桥边有家书店。", "Wǒ xiǎoshíhou cháng gēn nǎinai qù. Yǐqián qiáobiān yǒu jiā shūdiàn.", "Hồi nhỏ tớ hay đi với bà. Ngày trước cạnh cầu có một hiệu sách."],
    ["那我们明天去找找吧。", "Nà wǒmen míngtiān qù zhǎozhao ba.", "Thế mai mình đi tìm thử nhé."]
  ])},
  { id: "studio-detour", stop: "crossing", titleZh: "桥在哪一边？", titleVi: "Cầu ở phía nào?", sceneZh: "站牌", sceneVi: "Sáng hôm sau, hai bạn xuống xe. Bên này đường là một công viên chứ không phải dòng sông trong bức ảnh.", cues: lines([
    ["地图上明明有条河，我怎么只看见公园？", "Dìtú shang míngmíng yǒu tiáo hé, wǒ zěnme zhǐ kànjiàn gōngyuán?", "Trên bản đồ rõ ràng có con sông, sao tớ chỉ thấy công viên?"],
    ["别急，我问问路。阿姨，请问月亮桥怎么走？", "Bié jí, wǒ wènwen lù. Āyí, qǐngwèn Yuèliang Qiáo zěnme zǒu?", "Đừng vội, để tớ hỏi đường. Cô ơi, cho cháu hỏi đường đến cầu Mặt Trăng ạ?"],
    ["过马路，沿着公园的围墙往前走。", "Guò mǎlù, yánzhe gōngyuán de wéiqiáng wǎng qián zǒu.", "Qua đường rồi cứ đi thẳng men theo tường rào công viên."],
    ["到红绿灯那里要转弯吗？", "Dào hónglǜdēng nàli yào zhuǎnwān ma?", "Đến chỗ đèn giao thông thì có cần rẽ không ạ?"],
    ["不用。过了路口就能看见桥。", "Bú yòng. Guòle lùkǒu jiù néng kànjiàn qiáo.", "Không cần đâu. Qua ngã tư là sẽ thấy cầu."]
  ])},
  { id: "studio-postcard", stop: "bridge", titleZh: "寄给奶奶的明信片", titleVi: "Tấm bưu thiếp gửi bà", sceneZh: "月亮桥", sceneVi: "Trên cầu, hai bạn nhìn xuống mái hiệu sách cũ. Nó vẫn còn đó, nhưng bên trong nay là bưu điện.", cues: lines([
    ["是这儿！窗户跟照片里的一模一样。", "Shì zhèr! Chuānghu gēn zhàopiàn lǐ de yìmúyíyàng.", "Đúng chỗ này rồi! Mấy ô cửa sổ giống hệt trong ảnh."],
    ["不过门口写着“邮局”，不是书店了。", "Búguò ménkǒu xiězhe “yóujú”, bú shì shūdiàn le.", "Nhưng trước cửa ghi “bưu điện”, không còn là hiệu sách nữa."],
    ["我想寄张明信片给奶奶。你帮我拍张照，好吗？", "Wǒ xiǎng jì zhāng míngxìnpiàn gěi nǎinai. Nǐ bāng wǒ pāi zhāng zhào, hǎo ma?", "Tớ muốn gửi cho bà một tấm bưu thiếp. Cậu chụp giúp tớ một tấm ảnh nhé?"],
    ["往左站一点，这样桥也在照片里。", "Wǎng zuǒ zhàn yìdiǎn, zhèyàng qiáo yě zài zhàopiàn lǐ.", "Đứng sang trái một chút để cây cầu cũng lọt vào ảnh."],
    ["我要写：奶奶，我找到你说的地方了。", "Wǒ yào xiě: Nǎinai, wǒ zhǎodào nǐ shuō de dìfang le.", "Tớ sẽ viết: Bà ơi, cháu tìm thấy nơi bà kể rồi."]
  ])}
];
export const studioSeasons = [
  { title: "Một buổi ở bảo tàng", chapters: studioChapters.slice(0, 3) },
  { title: "Theo dấu bức ảnh cũ", chapters: studioChapters.slice(3) }
] as const;
