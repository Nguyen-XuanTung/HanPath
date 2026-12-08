import type { CinemaCue } from "./transcript";

type Line = [string, string, string];
export interface StudioChapter {
  id: string;
  titleZh: string;
  titleVi: string;
  stop: "dorm" | "station" | "museum";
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
  ])}
];
