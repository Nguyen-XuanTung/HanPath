import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {visualCatalog} from '../../src/domain/visualLearning';
import {hsk1ContextScenes as scenes} from '../../src/domain/visualLearning/hsk1ContextScenes';
const vocab=JSON.parse(readFileSync('public/data/vocab/hsk1.json','utf8')) as {id:string;simplified:string;pinyinDisplay:string;viMeaning:string}[];
describe('HSK1 contrasted contexts',()=>{
 it('keeps the nine canonical senses and no duplicate assignment',()=>{expect(new Set(scenes.map(x=>x.id)).size).toBe(9);for(const s of scenes){const w=vocab.find(x=>x.id===s.id)!;expect([s.zh,s.pinyin,s.vi]).toEqual([w.simplified,w.pinyinDisplay,w.viMeaning]);expect(visualCatalog.filter(x=>x.id===s.id && x.path!==s.path)).toHaveLength(0);}});
 it('ships nine distinct, original and accessible vector scenes',()=>{const imgs=scenes.map(x=>readFileSync('public'+x.path,'utf8'));expect(new Set(imgs).size).toBe(9);for(const img of imgs){expect(img).toMatch(/<title>.+?<\/title><desc>.+?<\/desc>/);expect(img).toContain('<path');expect(img).not.toMatch(/<script|<image|href=/);}});
});
