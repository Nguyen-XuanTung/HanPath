import type { CinemaCue } from "./transcript";

type Line = [id: string, zh: string, pinyin: string, vi: string];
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
  return rows.map(([id, zh, pinyin, vi]) => ({ id, zh, pinyin, vi, start: null, end: null }));
}
export const studioChapters: readonly StudioChapter[] = [
  { id: "studio-map", stop: "dorm", titleZh: "先去哪里？", titleVi: "Mình đi đâu trước?", sceneZh: "宿舍", sceneVi: "Bản đồ gấp làm tư rơi ra một tấm ảnh cũ. Tiểu Lâm nhận ra nét chữ của bà ở mặt sau, nhưng góc ghi địa chỉ đã rách. Mai gợi ý đi xem triển lãm ảnh của thành phố.", cues: lines([
    ["line-1", "今天有空吗？我们去博物馆吧。", "Jīntiān yǒu kòng ma? Wǒmen qù bówùguǎn ba.", "Hôm nay cậu rảnh không? Bọn mình đi bảo tàng nhé."],
    ["line-2", "好啊！从宿舍走过去远吗？", "Hǎo a! Cóng sùshè zǒu guòqu yuǎn ma?", "Được đấy! Từ ký túc xá đi bộ đến đó có xa không?"],
    ["line-3", "有点远。先走到车站，再坐公交车。", "Yǒudiǎn yuǎn. Xiān zǒu dào chēzhàn, zài zuò gōngjiāochē.", "Hơi xa. Mình đi bộ ra bến trước, rồi bắt xe buýt."],
    ["line-4", "车站在地图的哪儿？", "Chēzhàn zài dìtú de nǎr?", "Bến xe ở chỗ nào trên bản đồ?"],
    ["line-5", "你看，蓝色的点就是车站。", "Nǐ kàn, lánsè de diǎn jiù shì chēzhàn.", "Cậu nhìn này, chấm xanh là bến xe đấy."],
    ["photo-back", "背面是奶奶的字，可是地址看不清了。", "Bèimiàn shì nǎinai de zì, kěshì dìzhǐ kàn bu qīng le.", "Mặt sau là chữ của bà, nhưng địa chỉ thì không đọc rõ nữa."]
  ])},
  { id: "studio-bus", stop: "station", titleZh: "坐哪路车？", titleVi: "Bắt tuyến nào?", sceneZh: "车站", sceneVi: "Hai tuyến dừng ở cùng một bến. Mai nhìn nhầm bảng xe; Tiểu Lâm giữ tấm ảnh trong túi trong khi hai bạn hỏi đường tới bảo tàng.", cues: lines([
    ["line-1", "师傅您好，请问这辆车到博物馆吗？", "Shīfu nín hǎo, qǐngwèn zhè liàng chē dào bówùguǎn ma?", "Cháu chào bác, cho cháu hỏi xe này có đến bảo tàng không ạ?"],
    ["line-2", "不到。你们坐后面那辆六路车。", "Bú dào. Nǐmen zuò hòumian nà liàng liù lù chē.", "Không cháu ạ. Các cháu đi xe số sáu ở phía sau nhé."],
    ["line-3", "谢谢！小林，你带公交卡了吗？", "Xièxie! Xiǎo Lín, nǐ dài gōngjiāokǎ le ma?", "Cháu cảm ơn! Tiểu Lâm, cậu mang thẻ xe buýt chưa?"],
    ["line-4", "带了。我们在第三站下车。", "Dài le. Wǒmen zài dì sān zhàn xià chē.", "Mang rồi. Đến trạm thứ ba thì mình xuống."],
    ["line-5", "好，我来数站。", "Hǎo, wǒ lái shǔ zhàn.", "Được, để tớ đếm trạm cho."],
    ["ticket-stub", "车来了。你拿好照片，我来数站。", "Chē lái le. Nǐ ná hǎo zhàopiàn, wǒ lái shǔ zhàn.", "Xe tới rồi. Cậu giữ ảnh cho chắc nhé, để tớ đếm trạm."]
  ])},
  { id: "studio-ticket", stop: "museum", titleZh: "我们到了", titleVi: "Đến nơi rồi", sceneZh: "博物馆", sceneVi: "Trong sảnh bảo tàng, tấm áp phích có ba ô cửa sổ giống hệt trong ảnh của bà. Tiểu Lâm muốn tìm bức ảnh gốc trước giờ hẹn ở cửa.", cues: lines([
    ["line-1", "请给我两张学生票。", "Qǐng gěi wǒ liǎng zhāng xuéshēngpiào.", "Cho em hai vé sinh viên ạ."],
    ["line-2", "好的。请出示学生证。", "Hǎo de. Qǐng chūshì xuéshēngzhèng.", "Được em. Cho chị xem thẻ sinh viên nhé."],
    ["line-3", "给您。小林，你最想看什么？", "Gěi nín. Xiǎo Lín, nǐ zuì xiǎng kàn shénme?", "Thẻ của em đây ạ. Tiểu Lâm, cậu muốn xem gì nhất?"],
    ["line-4", "我想先看老照片。我们四点在门口见，好吗？", "Wǒ xiǎng xiān kàn lǎo zhàopiàn. Wǒmen sì diǎn zài ménkǒu jiàn, hǎo ma?", "Tớ muốn xem ảnh xưa trước. Bốn giờ gặp nhau ở cửa nhé?"],
    ["line-5", "好，四点见！", "Hǎo, sì diǎn jiàn!", "Ừ, bốn giờ gặp nhé!"],
    ["three-windows", "等等！海报上也有这三扇窗。", "Děngdeng! Hǎibào shang yě yǒu zhè sān shàn chuāng.", "Khoan đã! Trên áp phích cũng có ba ô cửa này."]
  ])},
  { id: "studio-photo", stop: "photo", titleZh: "照片里的桥", titleVi: "Cây cầu trong ảnh", sceneZh: "老照片", sceneVi: "Gần bốn giờ, Mai tìm thấy Tiểu Lâm trước một bức ảnh toàn cảnh. Lần này, nhờ chú thích nguyên vẹn, hai bạn đọc được tên cây cầu cạnh hiệu sách của bà.", cues: lines([
    ["line-1", "这座桥怎么没有名字？", "Zhè zuò qiáo zěnme méiyǒu míngzi?", "Sao cây cầu này không có tên nhỉ?"],
    ["line-2", "你看照片下面，那里有一行小字。", "Nǐ kàn zhàopiàn xiàmian, nàli yǒu yì háng xiǎozì.", "Nhìn bên dưới tấm ảnh kìa, có một dòng chữ nhỏ."],
    ["line-3", "原来叫月亮桥！你去过吗？", "Yuánlái jiào Yuèliang Qiáo! Nǐ qùguo ma?", "Thì ra nó tên là cầu Mặt Trăng! Cậu từng đến chưa?"],
    ["line-4", "我小时候常跟奶奶去。以前桥边有家书店。", "Wǒ xiǎoshíhou cháng gēn nǎinai qù. Yǐqián qiáobiān yǒu jiā shūdiàn.", "Hồi nhỏ tớ hay đi với bà. Ngày trước cạnh cầu có một hiệu sách."],
    ["line-5", "那我们明天去找找吧。", "Nà wǒmen míngtiān qù zhǎozhao ba.", "Thế mai mình đi tìm thử nhé."],
    ["bridge-name", "照片上的小字还在，我们把桥名记下来吧。", "Zhàopiàn shang de xiǎozì hái zài, wǒmen bǎ qiáomíng jì xialai ba.", "Dòng chữ nhỏ trên ảnh vẫn còn. Mình ghi tên cầu lại nhé."]
  ])},
  { id: "studio-detour", stop: "crossing", titleZh: "桥在哪一边？", titleVi: "Cầu ở phía nào?", sceneZh: "站牌", sceneVi: "Sáng hôm sau, ở chỗ đáng lẽ nhìn thấy con sông lại là một bức tường công viên. Đi vòng tới ngã tư, Mai nhìn ra hình vòm cầu trong tấm ảnh.", cues: lines([
    ["line-1", "地图上明明有条河，我怎么只看见公园？", "Dìtú shang míngmíng yǒu tiáo hé, wǒ zěnme zhǐ kànjiàn gōngyuán?", "Trên bản đồ rõ ràng có con sông, sao tớ chỉ thấy công viên?"],
    ["line-2", "别急，我问问路。阿姨，请问月亮桥怎么走？", "Bié jí, wǒ wènwen lù. Āyí, qǐngwèn Yuèliang Qiáo zěnme zǒu?", "Đừng vội, để tớ hỏi đường. Cô ơi, cho cháu hỏi đường đến cầu Mặt Trăng ạ?"],
    ["line-3", "过马路，沿着公园的围墙往前走。", "Guò mǎlù, yánzhe gōngyuán de wéiqiáng wǎng qián zǒu.", "Qua đường rồi cứ đi thẳng men theo tường rào công viên."],
    ["line-4", "到红绿灯那里要转弯吗？", "Dào hónglǜdēng nàli yào zhuǎnwān ma?", "Đến chỗ đèn giao thông thì có cần rẽ không ạ?"],
    ["line-5", "不用。过了路口就能看见桥。", "Bú yòng. Guòle lùkǒu jiù néng kànjiàn qiáo.", "Không cần đâu. Qua ngã tư là sẽ thấy cầu."],
    ["stone-arch", "看，墙后面的桥跟照片里的一样！", "Kàn, qiáng hòumian de qiáo gēn zhàopiàn li de yíyàng!", "Nhìn kìa, cây cầu sau bức tường giống hệt trong ảnh!"]
  ])},
  { id: "studio-postcard", stop: "bridge", titleZh: "寄给奶奶的明信片", titleVi: "Tấm bưu thiếp gửi bà", sceneZh: "月亮桥", sceneVi: "Hiệu sách nay là bưu điện, nhưng cả ba ô cửa vẫn còn. Hai bạn tìm đúng góc máy ngày xưa. Lần này, Tiểu Lâm sẽ viết địa chỉ thật rõ trên tấm bưu thiếp gửi bà.", cues: lines([
    ["line-1", "是这儿！窗户跟照片里的一模一样。", "Shì zhèr! Chuānghu gēn zhàopiàn lǐ de yìmúyíyàng.", "Đúng chỗ này rồi! Mấy ô cửa sổ giống hệt trong ảnh."],
    ["line-2", "不过门口写着“邮局”，不是书店了。", "Búguò ménkǒu xiězhe “yóujú”, bú shì shūdiàn le.", "Nhưng trước cửa ghi “bưu điện”, không còn là hiệu sách nữa."],
    ["line-3", "我想寄张明信片给奶奶。你帮我拍张照，好吗？", "Wǒ xiǎng jì zhāng míngxìnpiàn gěi nǎinai. Nǐ bāng wǒ pāi zhāng zhào, hǎo ma?", "Tớ muốn gửi cho bà một tấm bưu thiếp. Cậu chụp giúp tớ một tấm ảnh nhé?"],
    ["line-4", "往左站一点，这样桥也在照片里。", "Wǎng zuǒ zhàn yìdiǎn, zhèyàng qiáo yě zài zhàopiàn lǐ.", "Đứng sang trái một chút để cây cầu cũng lọt vào ảnh."],
    ["line-5", "我要写：奶奶，我找到你说的地方了。", "Wǒ yào xiě: Nǎinai, wǒ zhǎodào nǐ shuō de dìfang le.", "Tớ sẽ viết: Bà ơi, cháu tìm thấy nơi bà kể rồi."],
    ["home-address", "这次，我要把地址写清楚。", "Zhè cì, wǒ yào bǎ dìzhǐ xiě qīngchu.", "Lần này, tớ sẽ viết địa chỉ thật rõ."]
  ])}
];
const speakersByChapter: Record<string, readonly string[]> = {
  "studio-map":["Mai","Tiểu Lâm","Mai","Tiểu Lâm","Mai","Tiểu Lâm"],
  "studio-bus":["Mai","Bác tài","Mai","Tiểu Lâm","Mai","Mai"],
  "studio-ticket":["Mai","Nhân viên bảo tàng","Mai","Tiểu Lâm","Mai","Tiểu Lâm"],
  "studio-photo":["Mai","Tiểu Lâm","Mai","Tiểu Lâm","Mai","Tiểu Lâm"],
  "studio-detour":["Mai","Tiểu Lâm","Cô đi đường","Mai","Cô đi đường","Mai"],
  "studio-postcard":["Tiểu Lâm","Mai","Tiểu Lâm","Mai","Tiểu Lâm","Tiểu Lâm"]
};
export function studioSpeaker(sourceId: string, cueId: string): string | undefined {
  const chapter = studioChapters.find(c => sourceId === "cinema:" + c.id);
  return chapter ? speakersByChapter[chapter.id]?.[chapter.cues.findIndex(c => c.id === cueId)] : undefined;
}
export const studioSeasons = [
  { title: "Một buổi ở bảo tàng", chapters: studioChapters.slice(0, 3) },
  { title: "Theo dấu bức ảnh cũ", chapters: studioChapters.slice(3) }
] as const;
