import { useState } from "react";
import { Link } from "react-router-dom";
import { useAppState } from "@ui/context/AppStateContext";
import type { HskLevel } from "@domain/schemas";
import { CurriculumCatalog } from "@ui/components/curriculumV3/CurriculumCatalog";

const levels: HskLevel[] = [1,2,3,4,5,6];
const tools = [
  ["/vocabulary","Từ vựng"],["/hanzi-lab","Chữ Hán"],["/grammar","Ngữ pháp"],["/sentence-builder","Ghép câu"],
  ["/reading","Đọc hiểu"],["/writing","Viết và dịch"],["/speaking","Luyện nói"],
  ["/conversations","Hội thoại"],["/pronunciation-lab","Phát âm"],["/playbook","Sổ tay giao tiếp"],["/exams","Thi thử"],
  ["/errors","Sổ lỗi sai"],["/placement-test","Kiểm tra đầu vào"]
];
export function HskHubPage() {
  const {prefs,updatePrefs} = useAppState();
  const [level, setLevel] = useState<HskLevel>(prefs.currentEstimatedLevel);
  return <main className="mx-auto max-w-3xl space-y-6">
    <header><p className="text-sm text-[var(--brand-jade)]">Giáo trình tiếng Trung</p>
      <h1 className="my-2 text-3xl font-semibold">Học HSK</h1>
      <p>Chọn một cấp độ, rồi mở bài theo điều bạn muốn nói hoặc hiểu.</p></header>
    <div className="flex flex-wrap gap-2" role="group" aria-label="Chọn cấp độ HSK">{levels.map(n =>
      <button key={n} type="button" aria-pressed={n === level} className="min-h-11 rounded-md border border-[var(--border-subtle)] px-3 aria-pressed:bg-[var(--brand-jade-soft)]" onClick={() => {setLevel(n); void updatePrefs({currentEstimatedLevel:n}).catch(()=>{});}}>HSK {n}</button>)}</div>
    <CurriculumCatalog level={level}/>
    {prefs.includeListening ? <Link to="/listening" className="inline-block py-2 underline">Luyện nghe hiểu</Link> : <p className="text-sm text-[var(--text-muted)]">Luyện nghe đang tắt (bật lại ở thanh trên)</p>}
    <details><summary className="cursor-pointer py-3 font-semibold">Luyện riêng từng kỹ năng</summary>
      <nav className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Công cụ luyện tập">{tools.map(([url,label]) => <Link className="py-2 underline" to={url!} key={url}>{label}</Link>)}</nav>
    </details>
  </main>;
}
