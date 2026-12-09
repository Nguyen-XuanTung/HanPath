import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { beginnerSupplement } from '../../src/domain/visualLearning/beginnerSupplement';
import { beginnerCoverageVisuals } from '../../src/domain/visualLearning/beginnerCoverage';
type Asset = {path:string;sha256:string;author:string;license:string;sourceUrl:string};
type Word = {id:string;simplified:string;pinyinDisplay:string};
const read = (p:string) => JSON.parse(readFileSync('public/data/'+p,'utf8'));
const words:Word[] = [...read('vocab/hsk1.json'),...read('vocab/hsk2.json')];
const assets:Asset[] = read('asset-manifest.json');
describe('beginner supplement',()=>{
 it('maps each illustration to a distinct canonical word at its level',()=>{
   const ids=new Set(beginnerCoverageVisuals.map(v=>v.id));
   for(const e of beginnerSupplement){expect(ids.has(e.id)).toBe(false);ids.add(e.id);const v=words.find(x=>x.id===e.id);expect(v?.simplified).toBe(e.zh);expect(v?.pinyinDisplay).toBe(e.pinyin);expect(Boolean(e.note?.trim())).toBe(true);}
   expect(beginnerSupplement.filter(v=>v.level===1)).toHaveLength(57);
   expect(beginnerSupplement.filter(v=>v.level===2)).toHaveLength(38);
 });
 it('keeps the original credit and byte digest for each local licensed asset',()=>{
   const linked=beginnerSupplement.filter(e=>e.path.startsWith('/'));
   expect(linked).toHaveLength(19);
   for(const e of linked){const a=assets.find(x=>x.path===e.path);expect(a).toBeDefined();expect(e.author).toBe(a?.author);expect(e.license).toBe(a?.license);expect(e.sourceUrl).toBe(a?.sourceUrl);expect(createHash('sha256').update(readFileSync('public'+e.path)).digest('hex')).toBe(a?.sha256);}
   for(const e of beginnerSupplement.filter(x=>!x.path.startsWith('/')))expect(e.path).toMatch(/^M[\d .,-]/);
 });
});