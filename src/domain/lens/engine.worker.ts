import {createWorker, OEM, PSM} from "tesseract.js";

self.onmessage=async(e:MessageEvent<ArrayBuffer>)=>{
  const base=new URL("/ocr/v1/",self.location.origin).href;
  let worker:Awaited<ReturnType<typeof createWorker>>|undefined;
  try {
    worker=await createWorker("chi_sim",OEM.LSTM_ONLY,{
      workerPath:base+"worker.min.js",corePath:base+"tesseract-core-lstm.wasm.js",langPath:base,
      gzip:false,workerBlobURL:false,cachePath:"hanpath-lens-chi-sim-v1",
      errorHandler:()=>self.postMessage({type:"error"}),
      logger:m=>{if(m.status==="recognizing text")self.postMessage({type:"progress",value:m.progress});}
    });
    await worker.setParameters({tessedit_pageseg_mode:PSM.SPARSE_TEXT,user_defined_dpi:"250"});
    const result=await worker.recognize(new Blob([e.data],{type:"image/png"}));
    self.postMessage({type:"done",text:result.data.text.trim()});
  } catch {self.postMessage({type:"error"});}
  finally {if(worker)await worker.terminate();}
};
