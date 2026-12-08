import { Link } from "react-router-dom";
import { PictureDictionary } from "@ui/components/visualLearning";

export default function PictureDictionaryPage() {
  return <article className="mx-auto max-w-4xl space-y-5 px-1 pb-8">
    <header className="space-y-2">
      <Link to="/discover" className="inline-flex min-h-11 items-center text-sm text-[var(--brand-jade)] underline">Về Khám phá</Link>
      <h1 className="text-2xl font-semibold">Học từ qua hình</h1>
    </header>
    <PictureDictionary />
  </article>;
}
