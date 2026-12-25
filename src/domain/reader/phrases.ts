type Topic = { vi: string; pinyin: string };
const topics = new Map<string, Topic>([
  ["中国文化", { vi: "văn hóa Trung Quốc", pinyin: "Zhōngguó wénhuà" }],
  ["音乐", { vi: "âm nhạc", pinyin: "yīnyuè" }],
  ["历史", { vi: "lịch sử", pinyin: "lìshǐ" }],
  ["汉语", { vi: "tiếng Trung", pinyin: "Hànyǔ" }],
  ["电影", { vi: "điện ảnh", pinyin: "diànyǐng" }],
]);
const degree = new Map([["", ""], ["很","rất "], ["非常","rất "], ["特别","đặc biệt "], ["不","không "], ["不太","không mấy "]]);

// Exact textbook forms only: never infer or translate an unfamiliar expression.
const weekdays = new Map<string, Topic>([
  ["星期一", { vi: "thứ Hai", pinyin: "xīngqīyī" }],
  ["星期二", { vi: "thứ Ba", pinyin: "xīngqī'èr" }],
  ["星期三", { vi: "thứ Tư", pinyin: "xīngqīsān" }],
  ["星期四", { vi: "thứ Năm", pinyin: "xīngqīsì" }],
  ["星期五", { vi: "thứ Sáu", pinyin: "xīngqīwǔ" }],
  ["星期六", { vi: "thứ Bảy", pinyin: "xīngqīliù" }],
  ["星期日", { vi: "Chủ nhật", pinyin: "xīngqīrì" }],
  ["星期天", { vi: "Chủ nhật", pinyin: "xīngqītiān" }],
]);

// Phrases whose words alone mislead: 长 is not "lớn lên" here and 样 not the measure word "loại".
const fixed = new Map<string, Topic>([
  ["长什么样", { vi: "trông thế nào (hỏi dáng người, mặt mũi)", pinyin: "zhǎng shénme yàng" }],
  ["什么样", { vi: "như thế nào, kiểu gì (hỏi kiểu, dáng)", pinyin: "shénmeyàng" }],
]);

type ReaderPhrase = { label: string; vi: string; pinyin?: string; pattern?: string };

export function readerPhrase(raw: string): ReaderPhrase | undefined {
  const text = raw.trim().replace(/[。！？.!?]$/u, "");
  const weekday = weekdays.get(text);
  if (weekday) return { label: "Ngày trong tuần", ...weekday };
  const phrase = fixed.get(text);
  if (phrase) return { label: "Cụm từ", ...phrase };
  if (text === "入乡随俗" || text === "入鄉隨俗") return {
    label: "Thành ngữ", pinyin: "rù xiāng suí sú",
    vi: "Nhập gia tùy tục: đến nơi nào thì làm theo phong tục nơi đó.",
  };
  if (text === "中国文化") return { label: "Cụm từ", vi: "văn hóa Trung Quốc", pinyin: "Zhōngguó wénhuà" };
  if (!text.startsWith("对") || !text.endsWith("感兴趣")) return;
  const middle = text.slice(1, -3);
  for (const [zh, topic] of topics) {
    if (!middle.startsWith(zh)) continue;
    const modifier = degree.get(middle.slice(zh.length));
    if (modifier !== undefined) return {
      label: "Mẫu ngữ pháp", pattern: "对…感兴趣", vi: modifier + "hứng thú với " + topic.vi,
    };
  }
}
