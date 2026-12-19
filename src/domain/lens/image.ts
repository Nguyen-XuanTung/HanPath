// Read dimensions before decoding a potentially huge image.
export const MAX_FILE = 12 * 1024 * 1024;
export const MAX_SOURCE_PIXELS = 25_000_000;
export const MAX_OCR_PIXELS = 2_400_000;
export function dimensions(bytes: Uint8Array): [number, number] | null {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length >= 24 && v.getUint32(0) === 0x89504e47 && v.getUint32(4) === 0x0d0a1a0a && v.getUint32(12) === 0x49484452) return [v.getUint32(16), v.getUint32(20)];
  if (bytes.length < 4 || bytes[0] !== 255 || bytes[1] !== 216) return null;
  let p = 2;
  while (p + 4 <= bytes.length) {
    if (bytes[p++] !== 255) return null;
    while (p < bytes.length && bytes[p] === 255) p++;
    const tag = bytes[p++]; if (tag === undefined || tag === 217 || tag === 218 || p + 2 > bytes.length) break;
    const size = v.getUint16(p); if (size < 2 || p + size > bytes.length) break;
    if ([192,193,194].includes(tag) && size >= 8) return [v.getUint16(p + 5), v.getUint16(p + 3)];
    p += size;
  }
  return null;
}
export function targetSize(width: number, height: number): [number, number] {
  if (!width || !height || width * height > MAX_SOURCE_PIXELS || Math.max(width,height) > 14000) throw new Error("Ảnh quá lớn. Hãy cắt riêng phần có chữ rồi chọn lại.");
  const scale = Math.min(1, 2200 / Math.max(width,height), Math.sqrt(MAX_OCR_PIXELS / (width * height)));
  return [Math.max(1,Math.round(width*scale)), Math.max(1,Math.round(height*scale))];
}
export async function imageCanvas(file: File): Promise<HTMLCanvasElement> {
  if (!file.size || file.size > MAX_FILE) throw new Error("Chọn ảnh PNG hoặc JPEG không quá 12 MiB.");
  const dims = dimensions(new Uint8Array(await file.slice(0,512 * 1024).arrayBuffer()));
  if (!dims) throw new Error("Không đọc được kích thước ảnh PNG hoặc JPEG. Hãy xuất lại ảnh hoặc nhập chữ bên dưới.");
  targetSize(...dims);
  const url=URL.createObjectURL(file), image=new Image();
  try {
    image.src=url; await image.decode();
    const [w,h]=targetSize(image.naturalWidth,image.naturalHeight);
    const out=document.createElement("canvas"); out.width=w; out.height=h;
    const ctx=out.getContext("2d"); if(!ctx) throw new Error("Trình duyệt không hỗ trợ xử lý ảnh.");
    ctx.fillStyle="#ffffff";ctx.fillRect(0,0,w,h);ctx.drawImage(image,0,0,w,h);
    return out;
  } finally { URL.revokeObjectURL(url); }
}
