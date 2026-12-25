import type { OfflinePackRecord } from "../../db/hanpathDb";
export type OfflinePack=Pick<OfflinePackRecord,"packId"|"kind"|"urls"|"titleVi"|"bytes">;
export interface OfflineManifest { version:string; cacheName:string; assets:Record<string,{bytes:number;integrity:string}>; packs:OfflinePack[] }
declare const __HANPATH_OFFLINE__: OfflineManifest;
export const currentOfflineManifest=()=>__HANPATH_OFFLINE__;
type CacheAccess=Pick<Cache,"match"|"put">;
const oldIds:Record<string,string>={grammar:"pack-grammar-handbook",playbook:"pack-playbook-core",world:"pack-world-whatif",stories:"pack-stories-short-serial","curriculum-1":"pack-vocab-curriculum-hsk12","curriculum-2":"pack-vocab-curriculum-hsk12"};
export function priorCacheNames(current:OfflinePack,records:Pick<OfflinePackRecord,"packId">[]):string[] {
  const family=current.packId.split("@")[0]!;
  const names=new Set<string>();
  for(const {packId} of records){
    if(packId===current.packId) continue;
    if(packId===oldIds[family]) names.add("hanpath-offline-packs");
    const [id,version,...extra]=packId.split("@");
    if(id===family && version && /^[a-f0-9]{24}$/.test(version) && !extra.length) names.add("hanpath-optin-v3-"+version);
  }
  return [...names];
}
export async function fetchPack(pack:OfflinePack,manifest:OfflineManifest,cache:CacheAccess,request:typeof fetch=fetch, prior:ReadonlyArray<Pick<CacheAccess,"match">>=[]) {
  let bytes=0;
  for(const url of pack.urls){
    const asset=manifest.assets[url];
    if(!asset) throw new Error("Thiếu mục trong danh sách tải: "+url);
    const cached=await cache.match(url);
    const valid=async(res:Response)=>{
      if(!res.ok || res.type==="opaque") return 0;
      const content=await res.clone().arrayBuffer();
      if(content.byteLength!==asset.bytes) return 0;
      const digest=new Uint8Array(await crypto.subtle.digest("SHA-256",content));
      return "sha256-"+btoa(String.fromCharCode(...digest))===asset.integrity ? content.byteLength : 0;
    };
    const previous=cached && await valid(cached);
    if(previous){bytes+=previous;continue;}
    let copied=false;
    for(const source of prior){
      const candidate=await source.match(url);
      if(candidate && await valid(candidate)){
        await cache.put(url,candidate);
        bytes+=asset.bytes;
        copied=true;
        break;
      }
    }
    if(copied) continue;
    const response=await request(url+"?hanpack="+manifest.version,{cache:"no-store",credentials:"same-origin",integrity:asset.integrity});
    const verified=await valid(response);
    if(!verified) throw new Error("Tệp không khớp phiên bản: "+url);
    await cache.put(url,response);
    bytes+=verified;
  }
  return bytes;
}
/** After an update the service worker reads packs from this version's cache only, so a pack installed under an older
 *  version would stop working offline. Bring each installed pack to this version: identical files are copied from the
 *  older cache, changed ones are downloaded and verified. Older caches and records are left as they are. A pack that
 *  fails now keeps its old record and is tried again next time. */
export async function refreshOutdatedPacks(
  manifest:OfflineManifest, records:OfflinePackRecord[], storage:Pick<CacheStorage,"has"|"open">,
  request:typeof fetch, save:(record:OfflinePackRecord)=>Promise<unknown>, now:()=>string=()=>new Date().toISOString()
) {
  let updated=0, failed=0;
  for(const pack of manifest.packs){
    if(records.some(r=>r.packId===pack.packId)) continue;
    const names=priorCacheNames(pack,records);
    if(!names.length) continue;
    try {
      const prior:Cache[]=[];
      for(const name of names) if(await storage.has(name)) prior.push(await storage.open(name));
      const bytes=await fetchPack(pack,manifest,await storage.open(manifest.cacheName),request,prior);
      await save({...pack,bytes,downloadedAt:now()});
      updated++;
    } catch { failed++; /* offline or a file did not verify: the old record stays */ }
  }
  return {updated,failed};
}
export async function readyIds(records:OfflinePackRecord[],manifest:OfflineManifest,storage:CacheStorage|undefined) {
  if(!storage || !(await storage.has(manifest.cacheName))) return new Set<string>();
  const keys=new Set((await (await storage.open(manifest.cacheName)).keys()).map(r=>new URL(r.url).pathname));
  return new Set(manifest.packs.filter(p=>records.some(r=>r.packId===p.packId && r.bytes===p.bytes) && p.urls.every(u=>keys.has(u))).map(p=>p.packId));
}
