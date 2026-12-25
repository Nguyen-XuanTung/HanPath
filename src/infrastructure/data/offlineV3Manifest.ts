import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { OfflineManifest, OfflinePack } from "./offlineV3";

import { visualCatalog } from "../../domain/visualLearning";
import { editorialPlates, editorialPlatePath } from "../../domain/visualLearning/editorialScenes";

export function buildOfflineManifest(root: string): OfflineManifest {
  const read = (url: string) => readFileSync(join(root, "public", url.slice(1)));
  const directory = (name: string) => readdirSync(join(root,"public/data",name)).filter(f=>f.endsWith(".json")).sort().map(f=>"/data/"+name+"/"+f);
  const packs: OfflinePack[] = [];
  const assets: OfflineManifest["assets"] = {};
  function pack(id: string,titleVi: string,kind: OfflinePack["kind"],urls: string[]) {
    urls = [...new Set(urls)];
    for (const url of urls) if (!assets[url]) {
      const body = read(url);
      if (!body.length) throw new Error("Empty offline asset: "+url);
      if (url.endsWith(".json")) JSON.parse(body.toString("utf8"));
      assets[url] = {bytes:body.length, integrity:"sha256-"+createHash("sha256").update(body).digest("base64")};
    }
    packs.push({packId:id,titleVi,kind,urls,bytes:urls.reduce((n,u)=>n+assets[u]!.bytes,0)});
  }
  // 4.0: sentence files per lesson, lesson overlays, word notes and character cards.
  const sentenceIndex: { lessons: Record<string, string[]>; textbook2026?: Record<string, string[]> } = JSON.parse(read("/data/curriculum/lesson-words.json").toString("utf8"));
  // 新HSK教程3: the course manifest, the lessons HanPath wrote for it and their practice files, their own sentence and word files, and the
  // words the course added (vocab/extra.json). They travel with HSK 3.
  const textbookIndex: { lessons: string[] } = JSON.parse(read("/data/curriculum/textbook-2026/lessons/index.json").toString("utf8"));
  const practiceIndex: { lessons: string[] } = JSON.parse(read("/data/curriculum/textbook-2026/practice/index.json").toString("utf8"));
  const textbookFiles = [
    "/data/curriculum/textbook-2026/hsk3.json", "/data/curriculum/textbook-2026/lessons/index.json", "/data/vocab/extra.json",
    ...textbookIndex.lessons.map(id => "/data/curriculum/textbook-2026/lessons/" + id + ".json"),
    "/data/curriculum/textbook-2026/practice/index.json",
    ...practiceIndex.lessons.map(id => "/data/curriculum/textbook-2026/practice/" + id + ".json"),
    ...Object.keys(sentenceIndex.textbook2026 ?? {}).flatMap(id => ["/data/sentences/lessons/" + id + ".json", "/data/vocab/lessons/" + id + ".json"])
  ];
  const overlayIndex: { lessons: string[] } = JSON.parse(read("/data/curriculum/v4/index.json").toString("utf8"));
  // Practice (two-person scenes and guides) of the HSK 3.0 lessons, with their level.
  const v4PracticeIndex: { lessons: string[] } = JSON.parse(read("/data/curriculum/v4/practice/index.json").toString("utf8"));
  const v4ForLevel = (level: number) => [
    "/data/curriculum/lesson-words.json", "/data/curriculum/v4/index.json", "/data/curriculum/v4/word-notes.json", "/data/curriculum/v4/word-sets.json", "/data/curriculum/v4/background-hsk2.json",
    ...Array.from({ length: 16 }, (_, k) => "/data/hanzi/slim/" + k.toString(16) + ".json"),
    ...Array.from({ length: 16 }, (_, k) => "/data/vocab/families/" + k.toString(16) + ".json"),
    ...Object.keys(sentenceIndex.lessons).filter(id => id.startsWith("hp3-h" + level + "-")).flatMap(id => ["/data/sentences/lessons/" + id + ".json", "/data/vocab/lessons/" + id + ".json"]),
    ...overlayIndex.lessons.filter(id => id.startsWith("hp3-h" + level + "-")).map(id => "/data/curriculum/v4/lessons/" + id + ".json"),
    "/data/curriculum/v4/practice/index.json",
    ...v4PracticeIndex.lessons.filter(id => id.startsWith("hp3-h" + level + "-")).map(id => "/data/curriculum/v4/practice/" + id + ".json"),
    ...(level === 3 ? textbookFiles : [])
  ];
  for(let level=1;level<=6;level++) pack("curriculum-"+level,"Giáo trình và từ vựng HSK "+level,"grammar",[
    ...v4ForLevel(level),
    "/data/curriculum/v3/index.json","/data/curriculum/v3/legacy-map.json","/data/curriculum/v3/hsk"+level+".json",
    "/data/vocab/hsk"+level+".json","/data/vocab/hsk-all.json","/data/hanzi/hsk-all.json","/data/hanzi/component-families.json","/data/vocab/word-families.json",
    "/data/lessons/id-mapping.json","/data/lessons/hsk"+level+".json",
    ...visualCatalog.filter(word => word.level === level).flatMap(word => {
      const url = word.assetPath ?? word.path;
      return url.startsWith("/assets/") || url.startsWith("/data/visual-learning/") ? [url] : [];
    }),
    ...Object.values(editorialPlates).filter(plate => plate.level === level).map(editorialPlatePath)
  ]);
  pack("grammar","Cẩm nang ngữ pháp HSK 1 đến 6","grammar",directory("grammar"));
  pack("playbook","Playbook giao tiếp và viết","playbook",directory("playbook"));
  const catalog="/data/stories-v3/catalogue-v1.json";
  const shards: unknown=JSON.parse(read(catalog).toString("utf8")).packs;
  if (!Array.isArray(shards)||!shards.length||!shards.every(s=>typeof s==="string"&&/^pack-[0-9a-f]{16}\.json$/.test(s))) throw new Error("Invalid story catalogue");
  pack("stories","Thư viện truyện HanPath 3.0","stories",[catalog,...shards.map(s=>"/data/stories-v3/"+s),
    "/assets/stories/editorial/mural.svg", "/assets/stories/editorial/booth.svg", "/assets/stories/editorial/blue-bowl.svg"]);
  const whatIf: { assetPath?: string }[] = JSON.parse(read("/data/discovery/what-if.json").toString("utf8"));
  const fieldNotesUrl = "/data/discovery/field-notes-v4.json";
  const fieldNotes: { art: string }[] = JSON.parse(read(fieldNotesUrl).toString("utf8"));
  const figures = [...whatIf.flatMap(article => article.assetPath ? [article.assetPath] : []), ...fieldNotes.map(note => note.art)];
  if (figures.some(url => !/^\/assets\/[a-zA-Z0-9_/-]+\.(?:svg|webp|png|jpg)$/.test(url))) throw new Error("Invalid offline illustration path");
  pack("world","Kiến thức, văn hóa và What If?","world",[...["world-articles","what-if","culture-discovery","think-in-chinese"].map(s=>"/data/discovery/"+s+".json"), "/data/search/index-media.json", fieldNotesUrl, ...figures]);
  const version=createHash("sha256").update(JSON.stringify({assets,packs})).digest("hex").slice(0,24);
  return {version,cacheName:"hanpath-optin-v3-"+version,assets,packs:packs.map(p=>({...p,packId:p.packId+"@"+version}))};
}
