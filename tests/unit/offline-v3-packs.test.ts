import { expect,it } from "vitest";
import { createHash } from "node:crypto";
import { buildOfflineManifest } from "../../src/infrastructure/data/offlineV3Manifest";
import { fetchPack,priorCacheNames,readyIds,type OfflineManifest,type OfflinePack } from "../../src/infrastructure/data/offlineV3";
const ok="{}";
const pack:OfflinePack={packId:"fixture@a",titleVi:"fixture",kind:"grammar",urls:["/a","/b"],bytes:4};
const asset={bytes:2,integrity:"sha256-"+createHash("sha256").update(ok).digest("base64")};
const manifest:OfflineManifest={version:"a",cacheName:"test-a",assets:{"/a":asset,"/b":asset},packs:[pack]};
const cache=()=>{const map=new Map<string,Response>();return {map,match:async(key:RequestInfo|URL)=>map.get(String(key))?.clone(),put:async(key:RequestInfo|URL,r:Response)=>{map.set(String(key),r.clone());}}};
it("checks every file and counts only verified bytes",async()=>{const c=cache();expect(await fetchPack(pack,manifest,c,async()=>new Response(ok))).toBe(4);expect(await fetchPack(pack,manifest,c,async()=>{throw Error("network");})).toBe(4);});
it.each([new Response("!!"),new Response("<html>fallback</html>"),new Response("",{status:404})])("rejects missing or corrupted files without returning completion",async(bad)=>{const c=cache();await expect(fetchPack(pack,manifest,c,async(url)=>String(url).startsWith("/a?")?new Response(ok):bad)).rejects.toThrow();expect([...c.map.keys()]).toEqual(["/a"]);});
it("restored metadata without cache is never installed",async()=>{expect((await readyIds([{...pack,downloadedAt:"now"}],manifest,undefined)).size).toBe(0);});
it("pins six curricula, legacy aliases and all current story shards",()=>{const m=buildOfflineManifest(process.cwd());expect(m.packs.filter(p=>p.packId.startsWith("curriculum-"))).toHaveLength(6);const stories=m.packs.find(p=>p.kind==="stories")!;expect(stories.urls.length).toBeGreaterThan(2);expect(stories.urls.every(u=>u.startsWith("/data/stories-v3/"))).toBe(true);for(const p of m.packs){expect(p.packId.endsWith("@"+m.version)).toBe(true);expect(p.bytes).toBe(p.urls.reduce((n,u)=>n+m.assets[u]!.bytes,0));}});

it("reuses only identical bytes on N+1 and never licenses changed old content offline",async()=>{
  const oldVersion="a".repeat(24),newVersion="b".repeat(24);
  const current={...pack,packId:"fixture@"+newVersion},oldPack={...pack,packId:"fixture@"+oldVersion};
  const old={...manifest,version:oldVersion,packs:[oldPack]};
  const changed="[]",next={...manifest,version:newVersion,packs:[current],assets:{"/a":asset,"/b":{bytes:2,integrity:"sha256-"+createHash("sha256").update(changed).digest("base64")}}};
  const oldCache=cache(),newCache=cache();
  await fetchPack(oldPack,old,oldCache,async()=>new Response(ok));
  expect(priorCacheNames(current,[oldPack,current])).toEqual(["hanpath-optin-v3-"+oldVersion]);
  const requested:string[]=[];
  await expect(fetchPack(current,next,newCache,async url=>{requested.push(String(url));throw Error("offline");},[oldCache])).rejects.toThrow("offline");
  expect(requested).toEqual(["/b?hanpack="+newVersion]);expect([...newCache.map.keys()]).toEqual(["/a"]);
  expect(await fetchPack(current,next,newCache,async()=>new Response(changed),[oldCache])).toBe(4);
  expect(await (await oldCache.match("/b"))!.text()).toBe(ok);
  expect(await (await newCache.match("/b"))!.text()).toBe(changed);
});
