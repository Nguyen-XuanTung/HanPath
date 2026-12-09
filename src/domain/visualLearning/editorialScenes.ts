export interface EditorialPlate { level:number; slug:string; kind:'scene'|'science'; altVi:string; captionVi:string }
export const editorialPlates: Readonly<Record<string, EditorialPlate>> = {
  'v-306':{level:2,slug:'moving-day',kind:'scene',altVi:'Hai người khom gối ở hai đầu chiếc thùng, mỗi người đỡ một tay nắm.',captionVi:'Chiếc thùng quá nặng để nhấc một mình. Người bạn tới đỡ đầu bên kia.'},
  'v-336':{level:2,slug:'noodle-counter',kind:'scene',altVi:'Một thực khách chỉ vào hình bát mì trên thực đơn; người bán cầm bút ghi phiếu.',captionVi:'Ở quán mì, 点 là gọi món. Khách chọn bát mì trên thực đơn trước khi món được mang ra.'},
  'v-717':{level:3,slug:'passing-shop',kind:'scene',altVi:'Người đạp xe đi ngang hiệu sách; chiếc xe vẫn ở ngoài đường, không rẽ vào cửa hiệu.',captionVi:'Người đi xe ngang qua hiệu sách, không dừng lại ở đó.'},
  'v-1169':{level:4,slug:'traffic-queue',kind:'scene',altVi:'Nhiều ô tô nối đuôi sát nhau trước nút giao, trong khi làn ngược chiều thưa xe.',captionVi:'Phía bên này đường bị kẹt xe. Hàng ô tô không tiến được qua nút giao.'},
  'v-2912':{level:5,slug:'detour',kind:'scene',altVi:'Đường thẳng bị rào công trình chắn. Vệt bước chân vòng sang con đường cạnh hàng cây rồi quay lại.',captionVi:'Không thể đi thẳng qua chỗ đang đào. Người đi bộ phải vòng qua bên cạnh.'},
  'v-4714':{level:6,slug:'melting',kind:'science',altVi:'Cùng một chiếc đĩa qua ba thời điểm: khối băng nguyên, khối nhỏ trong vũng nước, rồi chỉ còn nước.',captionVi:'Băng tan thành nước lỏng trong cùng chiếc đĩa. Đây là thay đổi trạng thái, không phải nước biến mất.'}
};
export const editorialPlatePath=(p:EditorialPlate)=>'/assets/context/editorial/'+p.slug+'.svg';
