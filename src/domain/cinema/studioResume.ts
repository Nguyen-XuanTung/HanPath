import { db } from "@db/hanpathDb";
import { studioChapters } from "./studio";
const shelf = "serial:hanpath-studio:last";
const key = (id: string) => "serial:hanpath-studio:cue:" + id;
const chapter = (id?: string) => studioChapters.find(c => c.id === id);
// Stable backup slots, independent of editorial display order. Append new IDs; never recycle.
const originals = ["line-1","line-2","line-3","line-4","line-5"];
const positions: Record<string, string[]> = {
  "studio-map":[...originals,"photo-back"], "studio-bus":[...originals,"ticket-stub"],
  "studio-ticket":[...originals,"three-windows"], "studio-photo":[...originals,"bridge-name"],
  "studio-detour":[...originals,"stone-arch"], "studio-postcard":[...originals,"home-address"]
};
export async function readStudioShelf(database=db) {
  return chapter((await database.contentStates.get(shelf))?.contentId)?.id;
}
export async function readStudioCue(id:string,database=db) {
  if (!chapter(id)) return undefined;
  const row=await database.contentStates.get(key(id)), slot=row?.lastPosition.sentenceIndex;
  return row?.contentId===id && slot!==undefined ? positions[id]?.[slot] : undefined;
}
export async function saveStudioPlace(id:string,cue?:string,database=db) {
  const c=chapter(id), slot=cue ? positions[id]?.indexOf(cue) : undefined;
  if (!c || (cue!==undefined && (slot===undefined || slot<0 || !c.cues.some(q=>q.id===cue)))) return;
  const base={ contentType:"serial", contentId:id, hskLevel:2, consumptionStatus:"reading", practiceStatus:"none", bookmarked:false,
    wantRevisit:false, collection:"",updatedAt:new Date().toISOString() } as const;
  await database.transaction("rw",database.contentStates,async()=>{
    await database.contentStates.put({...base,key:shelf,lastPosition:{}});
    if(slot!==undefined) await database.contentStates.put({...base,key:key(id),lastPosition:{sentenceIndex:slot}});
  });
}
