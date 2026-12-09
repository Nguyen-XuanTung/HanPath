type Topic = { vi: string; pinyin: string };
const topics = new Map<string, Topic>([
  ["中国文化", { vi: "văn hóa Trung Quốc", pinyin: "Zhōngguó wénhuà" }],
  ["音乐", { vi: "âm nhạc", pinyin: "yīnyuè" }],
  ["历史", { vi: "lịch sử", pinyin: "lìshǐ" }],
  ["汉语", { vi: "tiếng Trung", pinyin: "Hànyǔ" }],
  ["电影", { vi: "điện ảnh", pinyin: "diànyǐng" }],
]);
const degree = new Map([["", ""], ["很","rất "], ["非常","rất "], ["特别","đặc biệt "], ["不","không "], ["不太","không mấy "]]);

export function readerPhrase(raw: string) {
  const text = raw.trim().replace(/[。！？.!?]$/u, "");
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
