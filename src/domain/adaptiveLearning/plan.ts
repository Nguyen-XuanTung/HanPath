import type { LearningProfile } from "@domain/learningProfile";
import { ERROR_CATEGORY_LABELS_VI } from "@domain/error-notebook/errorRemediationEngine";

export type ActivityKind = "review" | "repair" | "lesson" | "explore";
export type PracticeChoice = "read" | "talk" | "speak";
export interface PlanActivity {
  kind: ActivityKind; title: string; reason: string; to: string; minutes: number;
}
export function makePlan(profile: LearningProfile, budget: number, preference: PracticeChoice, level: number, reading?: string): PlanActivity[] {
  const minutes = Math.min(180, Math.max(5, Math.round(Number.isFinite(budget) ? budget : 15)));
  const rows: Array<Omit<PlanActivity,"minutes"> & { weight: number }> = [];
  const top = profile.openErrors[0];
  if (top) rows.push({kind:"repair", title:ERROR_CATEGORY_LABELS_VI[top.category], reason:`Bạn đã ghi nhận lỗi này ${top.occurrences} lần. Thử lại với một câu khác trong sổ lỗi.`,to:"/errors?entry="+encodeURIComponent(top.id), weight:3});
  if (profile.dueCardKeys.length) rows.push({kind:"review",title:"Nhớ lại trước khi xem đáp án",reason:`${profile.dueCardKeys.length} thẻ bạn từng ôn đã đến hạn.`,to:"/review",weight:3});
  const lesson = profile.recentLessons.find(l=>l.completedAt === null);
  rows.push({kind:"lesson",title:lesson?"Tiếp tục chương đang học":"Mở giáo trình HSK "+level,reason:lesson?"Bạn đã dừng giữa chương. Mở lại đúng vị trí đã lưu.":"Chọn một chương phù hợp. Việc mở chương không đánh dấu từ là đã thuộc.",to:lesson?"/lessons/"+encodeURIComponent(lesson.lessonId):"/hsk/"+level,weight:3});
  const practice = preference === "talk" ? {title:"Dùng tiếng Trung trong thành phố",to:"/immersion",reason:"Chọn một địa điểm và thử xử lý tình huống bằng tiếng Trung."} : preference === "speak" ? {title:"Tập nói một câu",to:"/pronunciation-lab",reason:"Nghe mẫu nếu thiết bị hỗ trợ, rồi tự nghe lại giọng mình."} : {title:reading?"Đọc tiếp nội dung đang dở":"Đọc một chương truyện",to:reading??"/stories",reason:reading?"Trang này có vị trí đọc đã lưu trên thiết bị.":"Chọn truyện vừa sức; thử đọc đoạn đầu trước khi bật bản dịch."};
  rows.push({kind:"explore",...practice,weight:4});
  // Keep short sessions realistic; the learner can always use the original unconstrained navigation.
  const limit = minutes < 10 ? 2 : minutes < 15 ? 3 : 4;
  const selected = [...rows.slice(0,-1).slice(0,limit-1), rows[rows.length-1]!];
  const sum = selected.reduce((n,r)=>n+r.weight,0);
  const shares = selected.map(r=>r.weight*minutes/sum);
  const result = selected.map(({weight: _weight,...r},i)=>({...r,minutes:Math.floor(shares[i]!)}));
  const order = shares.map((v,i)=>({i,frac:v-Math.floor(v)})).sort((a,b)=>b.frac-a.frac||a.i-b.i);
  const rest = minutes-result.reduce((n,r)=>n+r.minutes,0);
  for(const {i} of order.slice(0,rest)) result[i]!.minutes++;
  return result;
}

/** Shift time between tasks. The total never changes and each suggested task keeps at least one minute. */
export function adjustMinutes(values: readonly number[], at: number, delta: 1|-1): number[] {
  const result=[...values];
  if (at < 0 || at >= values.length || values.length<2 || (delta<0 && values[at]!<=1)) return result;
  const candidates=values.map((v,i)=>({i,v})).filter(x=>x.i!==at && (delta<0 || x.v>1));
  candidates.sort((a,b)=>(delta>0?b.v-a.v:a.v-b.v)||a.i-b.i);
  if (!candidates.length) return result;
  result[at]=values[at]!+delta; const other=candidates[0]!.i; result[other]=values[other]!-delta;
  return result;
}
