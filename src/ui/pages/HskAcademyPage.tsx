import {Link, useParams} from "react-router-dom";
import type {HskLevel} from "@domain/schemas";
import {CurriculumCatalog} from "@ui/components/curriculumV3/CurriculumCatalog";
export function HskAcademyPage() {
  const {level} = useParams();
  const n = Number(level);
  if (!Number.isInteger(n) || n < 1 || n > 6) return <div><h1>Không tìm thấy cấp độ này</h1><Link to="/hsk-hub">Chọn cấp độ HSK</Link></div>;
  return <div className="mx-auto max-w-3xl space-y-4">
    <Link to="/hsk-hub" className="inline-flex min-h-11 items-center text-sm text-[var(--text-secondary)] underline underline-offset-4 hover:text-[var(--brand-jade)]">Các cấp độ HSK</Link>
    <h1 className="!mt-0 text-3xl font-semibold">Giáo trình HSK {n}</h1>
    <CurriculumCatalog level={n as HskLevel}/>
  </div>;
}
