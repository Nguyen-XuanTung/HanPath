import type { ReaderLexicon, ReaderSense } from "../reader/model";
export type Relation = "lexical"|"letters"|"contains"|"shape"|"meaning"|"sound"|"shapeFamily"|"meaningFamily"|"soundFamily"|"family"|"pair"|"confuse"|"grammar"|"antonym"|"synonym"|"topic"|"idiom";
export const labels:Record<Relation,string>={lexical:"Mục từ điển",letters:"Chữ trong từ",contains:"Từ viết bằng chữ này",shape:"Thành phần hình thể",meaning:"Thành phần gợi nghĩa",sound:"Thành phần gợi âm",shapeFamily:"Cùng hình thể",meaningFamily:"Họ chữ gợi nghĩa",soundFamily:"Họ chữ gợi âm",family:"Họ từ",pair:"Thường đi cùng",confuse:"Dễ nhầm",grammar:"Cách dùng ngữ pháp",antonym:"Nghĩa đối lập",synonym:"Gần nghĩa",topic:"Cùng chủ đề",idiom:"Thành ngữ liên quan"};
export type Edge=[Relation,string,string,string,string|null];
export interface Neighborhood {e:Edge[];g?:[string,string];x?:[string,string,string]}
const shards=import.meta.glob<{default:Record<string,Neighborhood>}>("./slices/*.json");
export function shardId(key:string){let h=0;for(const c of key)h=(h*31+c.codePointAt(0)!)>>>0;return h%32;}
export async function readNeighborhood(key:string){const get=shards["./slices/"+shardId(key)+".json"];if(!get)throw new Error("Không tìm thấy gói bản đồ.");return (await get()).default[key]??{e:[]};}
export function uniqueSenses(lex:ReaderLexicon){return [...new Map([...lex.values()].flat().map(x=>[x.id,x])).values()];}
const pickByForm=(list:ReaderSense[],text:string)=>{const options=list.filter(w=>w.zh===text);return options.length===1?"w:"+options[0]!.id:null;};
const reviewed:ReadonlyArray<[string,Relation,string,string]>=[
["大","antonym","小","大小 mô tả hai đầu của cùng một thang kích thước."],["小","antonym","大","Cùng nói về kích thước, nhưng theo hai hướng đối lập."],
["学生","topic","老师","Hai vai trò trong tình huống lớp học, không phải từ đồng nghĩa."],["老师","topic","学生","Người dạy và người học cùng thuộc bối cảnh lớp học."],
["学习","synonym","学","Khi dùng làm động từ chỉ việc học, hai từ gần nghĩa. Không thay từng chữ 学 trong mọi từ ghép."],
["家乡","idiom","入乡随俗","Nhập gia tùy tục: đến nơi khác thì tôn trọng phong tục ở đó. Chữ 乡 gợi liên hệ với nơi chốn, không phải hai biểu thức đồng nghĩa."]];
export function edgesFor(key:string,text:string,row:Neighborhood,words:ReaderSense[]):Edge[]{const extras:Edge[]=[];
if(key.startsWith("c:"))for(const w of words){if(w.zh===text)extras.push(["lexical",w.zh,[w.pinyin,w.vi].filter(Boolean).join(" · "),"vocab/"+w.id,"w:"+w.id]);else if(w.zh.includes(text))extras.push(["contains",w.zh,w.vi,"vocab/"+w.id+"/simplified","w:"+w.id]);}
for(const [a,t,b,note] of reviewed)if(a===text)extras.push([t,b,note,"Bài đối chiếu HanPath 4.0",pickByForm(words,b)]);
return [...row.e,...extras];}
export const drills=[
{q:"Trong 清, phần nào gợi âm đọc?",choices:["氵","青","日"],answer:1,why:"青 gợi âm qīng. 氵 gợi liên hệ với nước. Cùng họ gợi âm không có nghĩa là luôn đọc giống nhau.",source:"cf-phon-9752"},
{q:"Chọn từ có chữ 学 và có nghĩa là khoa học.",choices:["文学","学校","科学"],answer:2,why:"科学 là khoa học. 文学 là văn học, còn 学校 là trường học.",source:"v-1426"},
{q:"Chọn từ đối lập với 小 khi nói về kích thước.",choices:["少","大","短"],answer:1,why:"大 và 小 so sánh kích thước; 少 nói về số lượng, 短 nói về độ dài.",source:"Bài đối chiếu HanPath 4.0"},
{q:"Trời đã tạnh, ngày mai sẽ nắng. Chọn chữ điền vào 明天是一个＿天。",choices:["晴","睛","情"],answer:0,why:"晴天 là ngày trời quang. 晴 có 日; 睛 có 目 và xuất hiện trong 眼睛.",source:"cf-phon-9752"},
{q:"Chọn cụm dùng khi muốn mở lời hỏi đường.",choices:["清问","晴问","请问"],answer:2,why:"请问 là cách mở lời lịch sự. Chữ 请 có 讠; không thay bằng 清 hoặc 晴 chỉ vì cùng họ gợi âm.",source:"cf-phon-9752"},
{q:"朋友 chỉ một người bạn. Khi nói đã quen người này, nên chọn cách nào?",choices:["我认识他。","我知道答案。","我认识这个答案。"],answer:0,why:"认识他 nói về quen biết một người. 知道答案 là biết đáp án, không diễn tả quan hệ quen biết.",source:"conf-renshi-zhidao"}];