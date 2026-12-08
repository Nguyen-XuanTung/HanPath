import {Link, useParams} from "react-router-dom";
import type {HskLevel} from "@domain/schemas";
import {CurriculumCatalog} from "@ui/components/curriculumV3/CurriculumCatalog";
export function HskAcademyPage() {
  const {level} = useParams();
  const n = Number(level);
  if (!Number.isInteger(n) || n < 1 || n > 6) return <main><h1>Không tìm thấy cấp độ này</h1><Link to="/hsk-hub">Chọn cấp độ HSK</Link></main>;
  return <main className="mx-auto max-w-3xl space-y-5">
    <Link to="/hsk-hub" className="text-sm underline">Các cấp độ HSK</Link>
    <h1 className="text-3xl font-semibold">Giáo trình HSK {n}</h1>
    <CurriculumCatalog level={n as HskLevel}/>
  </main>;
}
