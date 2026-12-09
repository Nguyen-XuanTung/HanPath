import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../public/data/", import.meta.url));
const out = path.join(root, "stories-v3");
const check = process.argv.includes("--check");
const read = (p) => JSON.parse(fs.readFileSync(path.join(root,p), "utf8"));
const short = read("discovery/stories-short.json");
const serial = read("discovery/stories-serial.json");
const ids = new Set(), entries = [], packs = [];
let sum = 0;
const write = (name, text) => {
  const dest = path.join(out,name);
  if (check) {
    if (fs.readFileSync(dest,"utf8") !== text) throw new Error("Stale story data: "+name);
  } else {
    fs.mkdirSync(out,{recursive:true});
    fs.writeFileSync(dest,text,"utf8");
  }
};
function pack(list) {
  if (!list.length) throw new Error("Empty pack");
  const text = JSON.stringify(list);
  const key = createHash("sha256").update(text).digest("hex").slice(0,16);
  const filename = "pack-"+key+".json";
  write(filename,text);
  const packIndex = packs.length;
  packs.push(filename);
  sum += Buffer.byteLength(text);
  for (const s of list) {
    if (ids.has(s.id) || !Array.isArray(s.sentences) || !s.sentences.length) throw new Error("Invalid story: "+s.id);
    ids.add(s.id);
    entries.push({id:s.id,hskLevel:s.hskLevel,genre:s.genre,titleZh:s.titleZh,titleVi:s.titleVi,seriesId:s.seriesId,chapterNumber:s.chapterNumber,graded:Boolean(s.gradedEditions?.length),pack:packIndex});
  }
}
for(let i=0;i<short.length;i+=10) pack(short.slice(i,i+10));
const byId = new Map(serial.chapters.map(c=>[c.id,c]));
const bibles=serial.seriesBibles.map(b=>{
  const ordered = b.chapterIds.map(id=>byId.get(id));
  if(ordered.some(c=>!c||c.seriesId!==b.seriesId)||ordered.length!==b.totalChapters) throw new Error("Series membership: "+b.seriesId);
  pack(ordered);
  return {seriesId:b.seriesId,titleZh:b.titleZh,titlePinyin:b.titlePinyin,titleVi:b.titleVi,primaryHskLevel:b.primaryHskLevel,totalChapters:b.totalChapters,premiseVi:b.premiseVi,chapterIds:b.chapterIds};
});
if(ids.size!==short.length+serial.chapters.length) throw new Error("Story inventory mismatch");
const manifest=JSON.stringify({version:1,entries,seriesBibles:bibles,packs});
write("catalogue-v1.json",manifest);
console.log(JSON.stringify({short:short.length,series:bibles.length,chapters:serial.chapters.length,packs:packs.length,manifestBytes:Buffer.byteLength(manifest),packBytes:sum}));
