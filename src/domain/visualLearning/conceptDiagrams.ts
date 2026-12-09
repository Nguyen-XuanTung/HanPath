import type { VisualWord } from './index';

// Original 64-unit diagrams; captions explain how to read each illustration.
export const conceptDiagrams: VisualWord[] = [
  {
    "id": "v-1089",
    "zh": "出口",
    "pinyin": "chūkǒu",
    "vi": "lối ra",
    "level": 4,
    "topic": "Quan hệ và chuyển động",
    "path": "M28 8H8V55H28 M17 31H54L45 22 M54 31L45 40",
    "note": "Mũi tên đi từ trong phòng qua cửa ra ngoài."
  },
  {
    "id": "v-1623",
    "zh": "入口",
    "pinyin": "rùkǒu",
    "vi": "lối vào",
    "level": 4,
    "topic": "Quan hệ và chuyển động",
    "path": "M35 8H56V55H35 M6 31H47L38 22 M47 31L38 40",
    "note": "Mũi tên từ ngoài đi qua cửa vào trong phòng."
  },
  {
    "id": "v-1793",
    "zh": "下降",
    "pinyin": "xiàjiàng",
    "vi": "giảm xuống",
    "level": 4,
    "topic": "Quan hệ và chuyển động",
    "path": "M9 9V53H57 M14 16L26 24 36 22 53 41 M44 41H53V32",
    "note": "Đọc từ trái sang phải: đường cuối biểu đồ thấp hơn lúc đầu."
  },
  {
    "id": "v-1804",
    "zh": "相反",
    "pinyin": "xiāngfǎn",
    "vi": "trái ngược",
    "level": 4,
    "topic": "Quan hệ và chuyển động",
    "path": "M29 32H6L14 24 M6 32L14 40 M35 32H58L50 24 M58 32L50 40",
    "note": "Hai mũi tên cùng nằm trên một đường nhưng chỉ hai hướng ngược nhau."
  },
  {
    "id": "v-2016",
    "zh": "包含",
    "pinyin": "bāohán",
    "vi": "bao gồm",
    "level": 5,
    "topic": "Quan hệ và chuyển động",
    "path": "M7 10H57V54H7Z M14 20H28V33H14Z M35 39a6 6 0 1 0 12 0a6 6 0 1 0 -12 0",
    "note": "Cả hình vuông và hình tròn đều nằm trong khung lớn."
  },
  {
    "id": "v-2841",
    "zh": "平衡",
    "pinyin": "pínghéng",
    "vi": "cân bằng",
    "level": 5,
    "topic": "Quan hệ và chuyển động",
    "path": "M8 22H56 M32 15V50 M22 53H42 M15 22L7 38H23Z M49 22L41 38H57Z",
    "note": "Hai đĩa cân ngang nhau; thanh cân không nghiêng về phía nào."
  },
  {
    "id": "v-2537",
    "zh": "集中",
    "pinyin": "jízhōng",
    "vi": "tập trung",
    "level": 5,
    "topic": "Quan hệ và chuyển động",
    "path": "M6 8L23 25 M15 25H23V17 M57 8L41 25 M41 17V25H49 M32 57V39L26 45 M32 39L38 45 M29 32a3 3 0 1 0 6 0a3 3 0 1 0 -6 0",
    "note": "Từ ba hướng khác nhau, các mũi tên cùng chỉ về một điểm."
  },
  {
    "id": "v-2185",
    "zh": "传递",
    "pinyin": "chuándì",
    "vi": "truyền từ người này sang người khác",
    "level": 5,
    "topic": "Quan hệ và chuyển động",
    "path": "M4 29H12V37H4Z M16 33H26L22 29 M26 33L22 37 M29 29H37V37H29Z M40 33H49L45 29 M49 33L45 37 M52 29H60V37H52Z",
    "note": "Vật được chuyển từ người đầu đến người giữa rồi mới đến người cuối."
  },
  {
    "id": "v-3816",
    "zh": "垂直",
    "pinyin": "chuízhí",
    "vi": "vuông góc",
    "level": 6,
    "topic": "Quan hệ và chuyển động",
    "path": "M6 47H58 M29 9V55 M29 36H40V47",
    "note": "Ô vuông nhỏ đánh dấu góc 90 độ tại giao điểm của hai đường."
  },
  {
    "id": "v-3929",
    "zh": "对称",
    "pinyin": "duìchèn",
    "vi": "đối xứng",
    "level": 6,
    "topic": "Quan hệ và chuyển động",
    "path": "M32 5V12 M32 18V25 M32 31V38 M32 44V51 M32 56V60 M25 15L8 30 25 45Z M39 15L56 30 39 45Z",
    "note": "Nếu gấp theo nét đứt ở giữa, hai tam giác sẽ chồng khít lên nhau."
  },
  {
    "id": "v-4957",
    "zh": "弯曲",
    "pinyin": "wānqū",
    "vi": "uốn cong",
    "level": 6,
    "topic": "Quan hệ và chuyển động",
    "path": "M7 47Q10 12 31 14T57 40 M11 49Q15 17 31 18T53 42",
    "note": "Dải hẹp đổi hướng mềm mại thay vì chạy theo một đường thẳng."
  },
  {
    "id": "v-5322",
    "zh": "中断",
    "pinyin": "zhōngduàn",
    "vi": "bị gián đoạn",
    "level": 6,
    "topic": "Quan hệ và chuyển động",
    "path": "M5 31H22L26 25 M37 37L41 31H59 M29 16L34 11 M31 49L36 44",
    "note": "Hai đầu đường truyền còn cách nhau một khoảng; tín hiệu không đi qua được."
  }
];
