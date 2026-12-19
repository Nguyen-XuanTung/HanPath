import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useAppState } from "@ui/context/AppStateContext";
import { Button, PageHeader } from "@ui/components/Primitives";
import { recognizeChinese } from "@domain/lens/recognize";

const Reader=lazy(()=>import("@ui/components/reader/InteractiveReader").then(m=>({default:m.InteractiveReader})));
const MAX_TEXT=24000;

export function LensPage() {
  const {prefs}=useAppState();
  const [file,setFile]=useState<File>(), [draft,setDraft]=useState(""), [note,setNote]=useState(""), [working,setWorking]=useState(false);
  const [reading,setReading]=useState<{id:string;passages:{id:string;zh:string}[]}>();
  const [percent,setPercent]=useState<number>();
  const job=useRef<AbortController|null>(null);
  const fileInput=useRef<HTMLInputElement>(null);
  const edit=useRef<HTMLTextAreaElement>(null);
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;job.current?.abort();};},[]);
  function cancel() { job.current?.abort();job.current=null;setWorking(false);setPercent(undefined);setNote("Đã hủy nhận diện."); }
  async function run() {
    if(!file || job.current) return;
    const controller=new AbortController();job.current=controller;
    setWorking(true);setPercent(undefined);setNote("");setReading(undefined);
    try {
      const text=await recognizeChinese(file,controller.signal,v=>{if(job.current===controller)setPercent(Math.round(v*100));});
      if(job.current!==controller || !mounted.current) return;
      if(!text) setNote("Không thấy chữ rõ trong ảnh. Bạn có thể chọn ảnh khác hoặc nhập chữ bên dưới.");
      else {setDraft(text.slice(0,MAX_TEXT));setNote(text.length>MAX_TEXT?"Đã nhận diện phần đầu. Hãy chia ảnh dài thành từng đoạn.":"Đã nhận diện. Hãy đối chiếu với ảnh và sửa chữ trước khi đọc.");edit.current?.focus();}
    } catch(e) {
      if(mounted.current && job.current===controller) setNote(e instanceof Error && /^(Ảnh|Chọn|Không đọc|Trình duyệt)/.test(e.message)?e.message:"Chưa thể nhận diện. Lần đầu cần mạng để tải bộ nhận diện. Bạn vẫn có thể nhập chữ bên dưới.");
    } finally { if(job.current===controller){job.current=null;if(mounted.current)setWorking(false);} }
  }
  async function openReader(){
    const text=draft.trim();if(!text)return;
    const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
    const id=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,"0")).join("");
    if(mounted.current)setReading({id:"local-text:"+id,passages:text.split(/\r?\n+/).map(s=>s.trim()).filter(Boolean).map((zh,i)=>({id:String(i+1),zh}))});
  }
  return <div className="space-y-6"><PageHeader title="Đọc chữ trong ảnh" subtitle="Đưa một tấm biển, thực đơn hoặc trang sách vào bàn đọc tiếng Trung của bạn." />
    <section aria-label="Chọn ảnh" className="max-w-prose space-y-3">
      <p>Chọn ảnh chữ giản thể rõ nét. HanPath đọc ảnh ngay trên thiết bị, không tải ảnh lên máy chủ. Lần đầu nhận diện cần tải khoảng 6,5 MB công cụ và dữ liệu.</p>
      <label className="block font-semibold">Chụp hoặc chọn ảnh PNG, JPEG
        <input ref={fileInput} className="mt-2 block max-w-full text-sm" type="file" accept="image/png,image/jpeg" onChange={e=>{const next=e.currentTarget.files?.[0];if(job.current)cancel();setFile(next);setReading(undefined);setNote("");}}/>
      </label>
      {file && <p className="text-sm">Đã chọn một ảnh ({Math.ceil(file.size/1024)} KiB). Chỉ phần chữ bạn kiểm tra mới được đưa vào Reader.</p>}
      <div className="flex flex-wrap gap-2"><Button disabled={!file || working} onClick={()=>{void run();}}>Nhận diện chữ</Button>
      {working && <Button variant="secondary" onClick={cancel}>Hủy nhận diện</Button>}</div>
      <p role="status" aria-live="polite">{working?(percent===undefined?"Đang chuẩn bị bộ nhận diện trên thiết bị.":"Đang đọc chữ: "+percent+"%"):note}</p>
    </section>
    <section className="max-w-prose space-y-3 border-t border-[var(--border-subtle)] pt-4" aria-label="Văn bản đã kiểm tra">
      <label className="block font-semibold" htmlFor="lens-text">Sửa kết quả hoặc tự nhập chữ</label>
      <textarea id="lens-text" ref={edit} className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xl" lang="zh-Hans" rows={4} maxLength={MAX_TEXT} value={draft} onChange={e=>{setDraft(e.target.value);setReading(undefined);}} />
      <p className="text-sm">Tên riêng, chữ viết tay và ảnh mờ dễ bị đọc nhầm. Trong Reader, bạn có thể nghe, tra từ và lưu riêng những mục cần ôn.</p>
      <div className="flex flex-wrap gap-2"><Button disabled={!draft.trim() || working} onClick={()=>{void openReader().catch(()=>setNote("Chưa mở được đoạn đọc. Hãy thử lại trên HTTPS hoặc localhost."));}}>Mở đoạn đã kiểm tra</Button>
      {(draft || file) && <Button variant="secondary" onClick={()=>{if(job.current)cancel();setDraft("");setReading(undefined);setFile(undefined);setNote("");if(fileInput.current)fileInput.current.value="";}}>Bỏ ảnh và bản nháp</Button>}</div>
    </section>
    {reading && <Suspense fallback={<p role="status">Đang mở đoạn đã kiểm tra.</p>}><Reader key={reading.id} sourceId={reading.id} sourceTitle="Đoạn chữ của tôi" level={prefs.currentEstimatedLevel} passages={reading.passages}/></Suspense>}
  </div>;
}
