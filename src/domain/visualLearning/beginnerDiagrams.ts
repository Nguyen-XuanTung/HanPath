import type { VisualWord } from './index';

// Original 64-unit line drawings. The caption names the visual cue.
export const beginnerDiagrams: VisualWord[] = [
  {
    "id": "v-54",
    "zh": "飞机",
    "pinyin": "fēijī",
    "vi": "máy bay",
    "level": 1,
    "topic": "Đi lại",
    "note": "Hai cánh dài vươn ngang thân; hai cánh nhỏ nằm sát đuôi.",
    "path": "M32 4 Q36 6 35 25 L57 37 V42 L35 35 V49 L43 54 V57 L32 54 L21 57 V54 L29 49 V35 L7 42 V37 L29 25 Q28 9 32 4Z"
  },
  {
    "id": "v-36",
    "zh": "电脑",
    "pinyin": "diànnǎo",
    "vi": "máy tính",
    "level": 1,
    "topic": "Góc học",
    "note": "Màn hình đặt trên chân đế; bàn phím nằm phía trước.",
    "path": "M7 8H57V38H7Z M12 13H52V33H12Z M28 39V44H36V39 M16 48H48L55 56H9Z M22 52H41"
  },
  {
    "id": "v-260",
    "zh": "椅子",
    "pinyin": "yǐzi",
    "vi": "ghế",
    "level": 1,
    "topic": "Trong nhà",
    "note": "Bốn chân đỡ mặt ghế; lưng tựa nhô cao một phía.",
    "path": "M14 8H40V29H14Z M14 29L28 37H53L40 29 M14 29V50 M28 37V56 M53 37V53 M40 30V44"
  },
  {
    "id": "v-189",
    "zh": "手机",
    "pinyin": "shǒujī",
    "vi": "điện thoại di động",
    "level": 1,
    "topic": "Trong nhà",
    "note": "Chiếc điện thoại có màn hình dọc và loa nhỏ phía trên.",
    "path": "M21 5H43Q47 5 47 9V55Q47 59 43 59H21Q17 59 17 55V9Q17 5 21 5Z M21 15H43V49H21Z M29 10H35 M30 54H34"
  },
  {
    "id": "v-84",
    "zh": "鸡蛋",
    "pinyin": "jīdàn",
    "vi": "trứng gà",
    "level": 1,
    "topic": "Bàn ăn",
    "note": "Một quả trứng còn nguyên vỏ cạnh hai nửa vỏ nứt hình răng cưa.",
    "path": "M7 39C7 29 15 12 21 12S35 29 35 39C35 55 7 55 7 39Z M36 37L41 40L45 35L50 40L56 35Q58 52 46 52Q38 52 36 45Z"
  },
  {
    "id": "v-127",
    "zh": "面条儿",
    "pinyin": "miàntiáor",
    "vi": "mì sợi",
    "level": 1,
    "topic": "Bàn ăn",
    "note": "Đũa nhấc ba sợi mì uốn xuống bát.",
    "path": "M5 36Q30 46 56 36Q52 53 38 54H24Q9 51 5 36Z M27 17L57 6 M29 21L59 10 M26 20C20 27 31 29 24 36 M32 18C27 24 38 28 31 36 M37 17C32 24 43 28 38 35"
  },
  {
    "id": "v-227",
    "zh": "下雨",
    "pinyin": "xià yǔ",
    "vi": "trời mưa",
    "level": 1,
    "topic": "Ngoài trời",
    "note": "Các vệt nước rơi xiên từ dưới đám mây.",
    "path": "M12 30Q3 28 7 20Q9 15 16 16Q18 5 28 8Q35 8 37 15Q46 10 51 18Q62 19 57 29Z M17 36L12 45 M29 38L22 50 M41 36L35 47 M52 39L45 51"
  },
  {
    "id": "v-298",
    "zh": "坐",
    "pinyin": "zuò",
    "vi": "ngồi",
    "level": 1,
    "topic": "Chuyển động",
    "note": "Một người gập đầu gối và tựa trên mặt ghế, hai bàn chân chạm đất.",
    "path": "M19 12A5 5 0 1 0 29 12A5 5 0 1 0 19 12 M24 19L25 35H43V50H51 M24 24L32 29H41 M15 22V40H36 M18 40V54 M35 40V54"
  },
  {
    "id": "v-426",
    "zh": "上面",
    "pinyin": "shàngmiàn",
    "vi": "phía trên",
    "level": 2,
    "topic": "Vị trí",
    "note": "Quả bóng nằm phía trên mặt bàn, giữa hai vật có một khoảng trống.",
    "path": "M26 15A6 6 0 1 0 38 15A6 6 0 1 0 26 15 M9 32H55V37H9Z M14 37V55 M50 37V55"
  },
  {
    "id": "v-459",
    "zh": "下面",
    "pinyin": "xiàmiàn",
    "vi": "phía dưới",
    "level": 2,
    "topic": "Vị trí",
    "note": "Quả bóng nằm giữa hai chân bàn, bên dưới mặt bàn.",
    "path": "M8 19H56V24H8Z M14 24V54 M50 24V54 M26 44A6 6 0 1 0 38 44A6 6 0 1 0 26 44"
  },
  {
    "id": "v-383",
    "zh": "裤子",
    "pinyin": "kùzi",
    "vi": "quần dài",
    "level": 2,
    "topic": "Trong nhà",
    "note": "Từ một cạp quần, hai ống dài tách ra ở giữa.",
    "path": "M18 7H46L51 55H35L32 30L29 55H13Z M18 13H46 M32 14V23 M24 15Q24 21 18 23 M40 15Q40 21 46 23"
  },
  {
    "id": "v-467",
    "zh": "眼睛",
    "pinyin": "yǎnjing",
    "vi": "mắt",
    "level": 2,
    "topic": "Cơ thể",
    "note": "Hai mí mắt bao quanh tròng mắt; đồng tử nằm chính giữa.",
    "path": "M4 32Q32 4 60 32Q32 60 4 32Z M21 32A11 11 0 1 0 43 32A11 11 0 1 0 21 32 M28 32A4 4 0 1 0 36 32A4 4 0 1 0 28 32"
  },
  {
    "id": "v-415",
    "zh": "跑步",
    "pinyin": "pǎobù",
    "vi": "chạy bộ",
    "level": 2,
    "topic": "Chuyển động",
    "note": "Người chạy nghiêng về trước, đầu gối nâng cao, chân kia duỗi về sau.",
    "path": "M37 11A5 5 0 1 0 47 11A5 5 0 1 0 37 11 M38 19L27 35L41 41L35 55 M28 34L20 45L8 41 M34 22L24 19L17 27 M36 22L42 29L53 23 M5 54H20"
  },
  {
    "id": "v-478",
    "zh": "游泳",
    "pinyin": "yóuyǒng",
    "vi": "bơi",
    "level": 2,
    "topic": "Chuyển động",
    "note": "Một người nghiêng đầu trên mặt nước, cánh tay vòng lên khi bơi.",
    "path": "M38 27A5 5 0 1 0 48 27A5 5 0 1 0 38 27 M13 36L28 25L21 18L11 24 M28 25L38 33 M4 41Q11 35 18 41T32 41T46 41T60 41 M4 50Q11 44 18 50T32 50T46 50T60 50"
  },
  {
    "id": "v-310",
    "zh": "笔",
    "pinyin": "bǐ",
    "vi": "bút",
    "level": 2,
    "topic": "Góc học",
    "note": "Thân bút dài có nắp gài; đầu viết thuôn nhọn xuống giấy.",
    "path": "M12 51L16 40L45 8Q48 5 51 8L55 12L22 47Z M16 40L22 47 M40 15L47 21 M49 9L54 6L59 11L48 24 M9 56H40"
  },
  {
    "id": "v-401",
    "zh": "门口",
    "pinyin": "ménkǒu",
    "vi": "ngưỡng cửa, lối cửa ra vào",
    "level": 2,
    "topic": "Vị trí",
    "note": "Mũi tên từ lối đi chỉ vào ngưỡng ngay giữa hai bên khung cửa.",
    "path": "M13 45V7H51V45 M18 45V12H46V45 M9 46H55 M32 59V48 M27 53L32 48L37 53"
  }
];
