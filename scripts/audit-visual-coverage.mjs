// Read-only inventory. Run from the feature worktree: node scripts/audit-visual-coverage.mjs [--json]
import fs from 'node:fs';
import path from 'node:path';
const read = p => JSON.parse(fs.readFileSync(p,'utf8'));
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(dir+'/'+e.name):[dir+'/'+e.name]);}
const manifest=read('public/data/asset-manifest.json');
const byId=new Map(manifest.map(a=>[a.id,a])),byPath=new Map(manifest.map(a=>[a.path,a]));
const refs=new Map(manifest.map(a=>[a.id,new Set()]));
function visit(v,file){
  if(typeof v==='string'){const a=byId.get(v)||byPath.get(v);if(a)refs.get(a.id).add(file);}
  else if(v && typeof v==='object')for(const child of Object.values(v))visit(child,file);
}
for(const file of walk('public/data').filter(f=>f.endsWith('.json')&&!f.includes('asset-manifest')&&!f.includes('/visual-learning/')))visit(read(file),file);
const classes={hanzi:'hanzi-structure',vocab:'vocabulary-meaning-candidate',grammar:'grammar-diagram',context:'context-illustration',conversation_comic:'conversation-comic',conversation_scene:'conversation-scene',culture:'culture',reading:'reading',speaking:'speaking-prompt',writing:'writing-prompt'};
const rows=manifest.map(a=>({id:a.id,path:a.path,kind:classes[a.category]??'unknown',subCategory:a.subCategory,mime:a.mediaType,source:a.source,author:a.author,license:a.license,sourceUrl:a.sourceUrl,attribution:a.attribution,relatedIds:a.relatedIds,exists:fs.existsSync('public'+a.path),references:[...refs.get(a.id)].sort(),use:refs.get(a.id).size?'data-reference-only':'unknown-use'}));
const others=walk('public').filter(f=>/\.(webp|png|jpe?g|gif|svg|avif)$/i.test(f)&&!byPath.has(f.slice(6))).map(file=>({path:file.slice(6),kind:file.startsWith('public/icons/')?'ui-icon':'unclassified',use:'outside-manifest'}));
const strokeData=walk('public/data/strokes').filter(f=>f.endsWith('.json'));
const counts=(arr,key)=>arr.reduce((o,r)=>(o[r[key]]=(o[r[key]]??0)+1,o),{});
const levels=[1,2].map(l=>read('public/data/visual-learning/hsk'+l+'/coverage.json'));
const summary={manifest:rows.length,uniqueIds:byId.size,uniquePaths:byPath.size,missing:rows.filter(r=>!r.exists).length,byKind:counts(rows,'kind'),bySource:counts(rows,'source'),byMime:counts(rows,'mime'),referenceEvidence:counts(rows,'use'),outsideManifest:counts(others,'kind'),strokeDataFiles:strokeData.length,levels:levels.map(r=>({canonical:r.length,status:counts(r,'status'),approach:counts(r,'approach')}))};
console.log(JSON.stringify(process.argv.includes('--json')?{summary,rows,otherImages:others,strokeData}:summary,null,2));
if(summary.missing||summary.uniqueIds!==rows.length||levels.some((r,i)=>r.length!==[300,200][i]))process.exitCode=1;
