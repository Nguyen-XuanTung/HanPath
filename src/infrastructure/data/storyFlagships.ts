import type { StoryItem } from "@domain/schemas";
import type { StoryCatalogue } from "./storyV3";
import chapters from "./storyBlueBowl.json";

export const bowlSeriesId = "hp4-blue-bowl";
export const flagshipIds = [bowlSeriesId, "ser-07", "ser-13", "ser-27", "ser-22", "ser-30"] as const;
const characters = [
  {nameZh:"小雨",namePinyin:"Xiǎoyǔ",roleVi:"Cô bé vừa chuyển nhà, để ý một chiếc bát lạ ngoài cửa."},
  {nameZh:"小东",namePinyin:"Xiǎodōng",roleVi:"Cậu bé sống ở tầng dưới, biết tên con mèo."},
  {nameZh:"小米",namePinyin:"Xiǎomǐ",roleVi:"Chú mèo trắng biết nhiều đường về nhà."}
];
const setting = "Một cầu thang chung, hai chiếc bát và khu chợ bên kia phố.";
const indexed = (rows:typeof chapters[number]["body"]) => rows.map((s,index)=>({...s,index}));
export function estimatedStoryMinutes(texts: readonly string[], charsPerMinute=60) {
  const chars=texts.reduce((n,s)=>n+(s.match(/\p{Script=Han}/gu)?.length??0),0);
  return Math.max(1,Math.ceil(chars/charsPerMinute));
}
export const bowlChapters:StoryItem[] = chapters.map((c,i)=>({
  id:bowlSeriesId+"-"+(i+1),seriesId:bowlSeriesId,kind:"serial_chapter",chapterNumber:i+1,
  hskLevel:1,genre:"Đời sống",topicTag:"Hàng xóm",estimatedMinutes:estimatedStoryMinutes(c.body.map(s=>s.zh)),
  titleZh:c.title.zh,titlePinyin:c.title.pinyin,titleVi:c.title.vi,introVi:"Đọc theo dấu chiếc bát xanh. Nếu gặp nhiều từ lạ, hãy thử bản dễ trước.",
  characters,settingVi:setting,sentences:indexed(c.body),keyChunks:c.chunks,optionalQuestions:[],
  gradedEditions:[{band:"hsk1_2",hskLevel:1,sentences:indexed(c.short)}],
  optionalRetellPrompt:{zh:"这一章说了什么？",pinyin:"Zhè yì zhāng shuō le shénme?",vi:"Chuyện gì xảy ra trong chương này?",cuesVi:c.chunks.map(k=>k.vi)},
  contentRevision:1,provenance:{sourceId:"hanpath-original-blue-bowl",sourceVersion:"4.0",verificationStatus:"human_review_needed"}
}));
export const bowlBible:StoryCatalogue["seriesBibles"][number]={
  seriesId:bowlSeriesId,titleVi:"Chiếc bát xanh ngoài cửa",titleZh:"门口的蓝碗",titlePinyin:"Ménkǒu de lán wǎn",primaryHskLevel:1,
  totalChapters:bowlChapters.length,premiseVi:"Nhà mới có một vị khách nhỏ và một cái bát không ai mang đến. Tiểu Vũ đi tìm người đã đặt nó ngoài cửa.",chapterIds:bowlChapters.map(c=>c.id)
};
export function addOriginalSeries(catalogue:StoryCatalogue):StoryCatalogue {
  if(catalogue.seriesBibles.some(s=>s.seriesId===bowlSeriesId))return catalogue;
  return {...catalogue, seriesBibles:[bowlBible,...catalogue.seriesBibles],entries:[...catalogue.entries,...bowlChapters.map(c=>({
    id:c.id,titleZh:c.titleZh,titleVi:c.titleVi,hskLevel:c.hskLevel,genre:c.genre,seriesId:c.seriesId,chapterNumber:c.chapterNumber,graded:true,pack:-1
  }))]};
}

export const marketPaths = [
  {label:"Hỏi người bán rau", passages:[
    {id:"vendor1",zh:"小雨问卖菜的人：“您认识这只猫吗？”",pinyin:"Xiǎoyǔ wèn mài cài de rén: “Nín rènshi zhè zhī māo ma?”",vi:"Tiểu Vũ hỏi người bán rau: “Bác có biết con mèo này không ạ?”"},
    {id:"vendor2",zh:"他笑了：“我只认识买菜的人。你问问那位奶奶吧。”",pinyin:"Tā xiào le: “Wǒ zhǐ rènshi mǎi cài de rén. Nǐ wènwen nà wèi nǎinai ba.”",vi:"Bác cười: “Bác chỉ quen người mua rau thôi. Cháu thử hỏi bà cụ kia xem.”"}
  ]},
  {label:"Đưa ảnh cho bà cụ đứng gần nhất", passages:[
    {id:"basket1",zh:"小雨把照片给一位奶奶看。奶奶摇摇头。",pinyin:"Xiǎoyǔ bǎ zhàopiàn gěi yí wèi nǎinai kàn. Nǎinai yáoyao tóu.",vi:"Tiểu Vũ đưa ảnh cho một bà cụ. Bà lắc đầu."},
    {id:"basket2",zh:"“我没见过它。我帮你问问她，好吗？”",pinyin:"“Wǒ méi jiànguo tā. Wǒ bāng nǐ wènwen tā, hǎo ma?”",vi:"“Bà chưa gặp nó. Để bà hỏi giúp cháu người bên kia nhé?”"}
  ]}
];
