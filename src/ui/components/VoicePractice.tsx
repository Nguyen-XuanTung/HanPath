import { useEffect, useRef, useState } from "react";
import { CLIP_SECONDS, WAV_BYTES, describeVoice, readVoiceWav, type VoiceTrace } from "@domain/audio/voicePractice";

function sourceSentence() {
  const value = new URLSearchParams(window.location.hash.slice(1)).get("say")?.trim();
  return value && value.length <= 180 ? value : "请问，去车站怎么走？";
}

export function VoicePractice() {
  const [sentence,setSentence] = useState(sourceSentence);
  const [voices,setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [phase,setPhase] = useState<"idle"|"requesting"|"recording"|"analyzing">("idle");
  const [message,setMessage] = useState("");
  const [problem,setProblem] = useState("");
  const [trace,setTrace] = useState<VoiceTrace | null>(null);
  const [url,setUrl] = useState("");
  const [loop,setLoop] = useState(false);
  const alive=useRef(false), busy=useRef(false), audioUrl=useRef("");
  const recorder=useRef<MediaRecorder|null>(null), stream=useRef<MediaStream|null>(null), timer=useRef<number | undefined>(undefined);
  const stop = () => { if(recorder.current?.state === "recording") recorder.current.stop(); };
  const release = () => { window.clearTimeout(timer.current); stream.current?.getTracks().forEach(t=>t.stop()); stream.current=null; recorder.current=null; };
  const forget = () => { if(audioUrl.current) URL.revokeObjectURL(audioUrl.current); audioUrl.current=""; setUrl("");setTrace(null);setMessage(""); };
  const install = (blob: Blob) => { if(audioUrl.current) URL.revokeObjectURL(audioUrl.current); audioUrl.current=URL.createObjectURL(blob);setUrl(audioUrl.current); };
  useEffect(()=>{
    alive.current=true;
    const syn=window.speechSynthesis;
    const refresh=()=>setVoices(syn?.getVoices().filter(v=>v.localService && /^(zh($|[-_](cn|sg|hans|tw|hant)([-_]|$))|cmn($|[-_]))/i.test(v.lang)) ?? []);
    refresh();syn?.addEventListener("voiceschanged",refresh);
    const hide=()=>{ if(document.hidden) stop(); };
    document.addEventListener("visibilitychange",hide);
    const linked=()=>setSentence(sourceSentence());window.addEventListener("hashchange",linked);
    return ()=>{alive.current=false;stop();release(); if(audioUrl.current) URL.revokeObjectURL(audioUrl.current);
      document.removeEventListener("visibilitychange",hide); window.removeEventListener("hashchange",linked);syn?.removeEventListener("voiceschanged",refresh);syn?.cancel();};
  },[]);
  const finish=()=>{busy.current=false;if(alive.current)setPhase("idle");};
  async function capture() {
    if(busy.current)return;
    if(!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder==="undefined") {setMessage("Trình duyệt chưa hỗ trợ ghi âm tại đây. Bạn có thể chọn tệp WAV.");return;}
    busy.current=true;setPhase("requesting");setMessage("");setProblem("");window.speechSynthesis?.cancel();
    try {
      const mic=await navigator.mediaDevices.getUserMedia({audio:true});
      if(!alive.current || document.hidden){mic.getTracks().forEach(t=>t.stop());finish();return;}
      stream.current=mic;const r=new MediaRecorder(mic);recorder.current=r;const chunks:Blob[]=[];
      r.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      let failed=false;
      r.onerror=()=>{failed=true;release();if(alive.current)setMessage("Không ghi được âm thanh. Bạn có thể thử tệp WAV.");finish();};
      r.onstop=async()=>{
        if(failed)return;
        release();if(!alive.current)return;
        setPhase("analyzing");setTrace(null);
        let ctx:AudioContext|undefined;
        try {
          const b=new Blob(chunks,{type:r.mimeType || chunks[0]?.type || ""});if(!b.size)throw new Error();
          install(b);
          ctx=new AudioContext();const decoded=await ctx.decodeAudioData(await b.arrayBuffer());
          if(!alive.current)return;
          setTrace(describeVoice(decoded.getChannelData(0),decoded.sampleRate));
        }catch{if(alive.current)setMessage("Chưa phân tích được cao độ của bản ghi này.");}
        finally{if(ctx && ctx.state!=="closed")await ctx.close().catch(()=>{});finish();}
      };
      r.start();setPhase("recording");timer.current=window.setTimeout(stop,CLIP_SECONDS*1000);
    }catch(e){release();if(alive.current)setProblem(e instanceof DOMException && (e.name==="NotAllowedError"||e.name==="SecurityError")
      ?"Quyền micro đang bị từ chối. Hãy cho phép micro trong cài đặt trình duyệt, hoặc chọn một tệp WAV."
      :"Không mở được micro. Hãy kiểm tra thiết bị ghi âm hoặc dùng một tệp WAV.");finish();}
  }
  async function openWav(file?: File) {
    if(!file||busy.current)return;busy.current=true;setPhase("analyzing");setMessage("");
    try{if(file.size>WAV_BYTES)throw new Error("Tệp quá lớn. Hãy chọn một đoạn WAV không quá 15 giây.");
      const {samples,rate}=readVoiceWav(await file.arrayBuffer());
      if(alive.current){setTrace(describeVoice(samples,rate));install(file);}
    }catch(e){if(alive.current)setMessage(e instanceof Error?e.message:"Không đọc được tệp.");}finally{finish();}
  }
  const points=trace?.relative??[], span=Math.max(3,...points.map(x=>Math.abs(x??0)));
  let prev=false;
  const shape=points.map((y,i)=>{if(y===null){prev=false;return "";}const pen=prev?"L":"M";prev=true;return pen+(5+590*i/Math.max(1,points.length-1)).toFixed(1)+" "+(56-50*y/span).toFixed(1);}).join(" ");
  const control="min-h-11 px-3 font-semibold underline underline-offset-4 disabled:opacity-50";
  return <section aria-label="Ghi âm và luyện nhắc lại" className="space-y-3">
    <h2 className="text-xl font-semibold">Nghe một câu, thử nói lại</h2>
    <p className="text-sm">Chọn một câu ngắn. Nghe cách ngắt nhịp, đọc lại rồi tự đối chiếu. Bản ghi chỉ nằm trong bộ nhớ của trang, không được gửi đi.</p>
    <label className="block">Câu luyện nói<input className="mt-1 block w-full bg-transparent p-2 font-hanzi text-xl" value={sentence} maxLength={180} onChange={e=>setSentence(e.target.value)} /></label>
    <div className="flex flex-wrap items-center gap-2"><button className={control} disabled={!voices.length||!sentence.trim()||phase!=="idle"} onClick={()=>{const s=new SpeechSynthesisUtterance(sentence); s.voice=voices[0]!;s.lang=s.voice.lang;s.rate=.86;window.speechSynthesis.cancel();window.speechSynthesis.speak(s);}}>Nghe câu bằng giọng thiết bị</button>
    {phase==="recording"?<button className={control} onClick={stop}>Dừng ghi âm</button>:<button className={control} disabled={phase!=="idle"} onClick={()=>void capture()}>Ghi âm thử</button>}</div>
    {!voices.length && <p className="text-sm">Chưa tìm thấy giọng Quan thoại trên thiết bị này. Bạn vẫn có thể tự đọc và nghe lại.</p>}
    <label className="block text-sm">Hoặc chọn tệp WAV PCM 16 bit, tối đa 15 giây<input className="mt-1 block max-w-full" type="file" accept=".wav,audio/wav,audio/x-wav" disabled={phase!=="idle"} onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value="";void openWav(f);}} /></label>
    {problem && <p role="alert" className="text-sm font-semibold text-[var(--brand-red,#b42318)]">{problem}</p>}
    <p role="status" className="text-sm">{message || (phase==="requesting"?"Đang chờ quyền micro.":phase==="recording"?"Đang ghi, tối đa 15 giây.":phase==="analyzing"?"Đang đọc tín hiệu âm thanh trên thiết bị.":"")}</p>
    {url && <div className="space-y-2"><audio aria-label="Nghe lại bản thu" controls loop={loop} src={url} className="max-w-full" /><label><input type="checkbox" checked={loop} onChange={e=>setLoop(e.target.checked)}/> Lặp lại đoạn này</label><button className={control} onClick={forget} disabled={busy.current}>Bỏ bản thu</button></div>}
    {trace && <figure><figcaption>Cao độ tương đối của bản thu</figcaption>
    {trace.medianHz!==null && <svg role="img" aria-label="Đường cao độ so với trung vị giọng trong bản thu" viewBox="0 0 600 112" className="block w-full max-w-xl text-[var(--brand-jade)]"><path d="M5 56 H595" stroke="currentColor" opacity=".3" /><path d={shape} stroke="currentColor" strokeWidth="2.5" fill="none" /></svg>}
    <p className="text-sm">{trace.seconds.toFixed(1)} giây. {trace.medianHz===null?"Không đủ đoạn hữu thanh để vẽ đường cao độ.":`Đường giữa là trung vị ${Math.round(trace.medianHz)} Hz của bản thu; trục ngang là thời gian. Đường đi lên hoặc đi xuống cho biết giọng cao hoặc thấp hơn mốc này. Khoảng ngắt là phần chưa đo được.`} Đây không phải nhận dạng từ hay chấm điểm phát âm.</p></figure>}
  </section>;
}
