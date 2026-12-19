import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "@db/hanpathDb";
import { loadLearningProfile, type LearningProfile } from "@domain/learningProfile";
import { adjustMinutes, makePlan, type PracticeChoice } from "./plan";

function stored(key:string) { try { return localStorage.getItem(key); } catch { return null; } }
function remember(key:string,value:string) { try { localStorage.setItem(key,value); } catch { /* Plan remains usable in memory. */ } }
const preferredKey="hanpath:adaptive:practice";
export function AdaptiveToday({duration, level, reading}:{duration:number;level:number;reading?:string}) {
  const [profile,setProfile]=useState<LearningProfile|null>(null);
  const [error,setError]=useState(false);
  const [preference,setPreference]=useState<PracticeChoice>(()=>{const saved=stored(preferredKey);return saved==="talk"||saved==="speak"?saved:"read";});
  useEffect(()=>{let active=true;void loadLearningProfile(db).then(value=>{if(active)setProfile(value);}).catch(()=>{if(active)setError(true);});return ()=>{active=false;};},[]);
  const rows=useMemo(()=>profile?makePlan(profile,duration,preference,level,reading):[],[profile,duration,preference,level,reading]);
  const signature=duration+":"+preference+":"+rows.map(r=>r.to).join("|");
  const [custom,setCustom]=useState<{signature:string;values:number[]}|null>(null);
  const values=custom?.signature===signature?custom.values:rows.map(r=>r.minutes);
  const change=(i:number,delta:1|-1)=>setCustom({signature,values:adjustMinutes(values,i,delta)});
  return <section className="hp-folio-reading" aria-labelledby="adaptive-today">
    <h2 id="adaptive-today">Gợi ý cho phiên học này</h2>
    {!profile?<p>{error?"Không đọc được lịch sử trên thiết bị. Bạn vẫn có thể mở giáo trình ở trên.":"Đang đọc lịch sử học trên thiết bị."}</p>:<>
      <p>{profile.openErrors.length || profile.dueCardKeys.length || profile.recentLessons.length ? "Gợi ý dựa trên lịch ôn, sổ lỗi và chương đang học.":"Chưa có lỗi, thẻ đến hạn hay tiến độ chương để ưu tiên. Đây là gợi ý khởi đầu."} Không cần kết nối AI.</p>
      <p className="my-3"><label htmlFor="adaptive-choice">Bạn muốn luyện thêm gì? </label><select id="adaptive-choice" value={preference} onChange={e=>{const p=e.target.value as PracticeChoice; setPreference(p);remember(preferredKey,p);}} className="min-h-11 rounded bg-transparent px-2"><option value="read">Đọc truyện</option><option value="talk">Hội thoại tình huống</option><option value="speak">Luyện nói</option></select></p>
      <ol className="list-decimal space-y-3 pl-6">{rows.map((r,i)=><li key={r.kind}><Link className="hp-folio-link" to={r.to}>{r.title}</Link> · {values[i]} phút<p className="hp-folio-note">{r.reason}</p></li>)}</ol>
      <details className="mt-3"><summary className="cursor-pointer py-3">Chia lại {duration} phút</summary>
        <p className="hp-folio-note">Khi tăng hoặc giảm một phút, phần khác sẽ bù lại để giữ nguyên tổng thời gian.</p>
        {rows.map((r,i)=><div className="flex flex-wrap items-center gap-2" key={r.kind}><span>{r.title}: {values[i]} phút</span><button type="button" className="min-h-11 min-w-11" aria-label={"Giảm một phút: "+r.title} disabled={values[i]!<=1} onClick={()=>change(i,-1)}>−</button><button type="button" className="min-h-11 min-w-11" aria-label={"Thêm một phút: "+r.title} disabled={!values.some((v,j)=>j!==i&&v>1)} onClick={()=>change(i,1)}>+</button></div>)}
      </details>
    </>}
  </section>;
}
