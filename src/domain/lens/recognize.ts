import { imageCanvas } from "./image";

type Reply = { type: "progress"; value: number } | { type: "done"; text: string } | { type: "error" };

export async function recognizeChinese(file: File, signal: AbortSignal, progress: (fraction: number) => void): Promise<string> {
  const canvas=await imageCanvas(file);
  let bytes: ArrayBuffer;
  try {
    signal.throwIfAborted();
    const png=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("Không chuyển được ảnh.")),"image/png"));
    bytes=await png.arrayBuffer();
  } finally {canvas.width=0;canvas.height=0;}
  signal.throwIfAborted();
  // The outer worker owns Tesseract and its nested worker, even while the model is loading.
  const runner=new Worker(new URL("./engine.worker.ts",import.meta.url),{type:"module",name:"hanpath-lens"});
  try {
    return await new Promise<string>((resolve,reject)=>{
      const stop=()=>finish(()=>reject(new DOMException("Cancelled","AbortError")));
      const timeout=setTimeout(()=>finish(()=>reject(new Error("OCR timed out"))),90000);
      function finish(fn:()=>void){clearTimeout(timeout);signal.removeEventListener("abort",stop);fn();}
      signal.addEventListener("abort",stop,{once:true});
      runner.onerror=()=>finish(()=>reject(new Error("OCR unavailable")));
      runner.onmessage=(e:MessageEvent<Reply>)=>{
        if(e.data.type==="progress")progress(e.data.value);
        else if(e.data.type==="done"){const text=e.data.text;finish(()=>resolve(text));}
        else finish(()=>reject(new Error("OCR unavailable")));
      };
      try {runner.postMessage(bytes,[bytes]);} catch {finish(()=>reject(new Error("OCR unavailable")));}
    });
  } finally {runner.terminate();}
}
