import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { beginnerCoverageVisuals } from '../../src/domain/visualLearning/beginnerCoverage';
type Row = {id:string;word:string;approach:string;reason:string;status:string};
function data<T>(path:string):T{return JSON.parse(fs.readFileSync(path,'utf8')) as T}
describe('beginner visual coverage',()=>{
  for(const level of [1,2])it('matches canonical words and separates teaching approach from actual review: HSK '+level,()=>{
    const words=data<{id:string;simplified:string}[]>('public/data/vocab/hsk'+level+'.json');
    const rows=data<Row[]>('public/data/visual-learning/hsk'+level+'/coverage.json');
    expect(rows.map(r=>[r.id,r.word])).toEqual(words.map(w=>[w.id,w.simplified]));
    expect(rows.every(r=>r.approach.length>0 && r.reason.length>15)).toBe(true);
    expect(rows.filter(r=>r.status==='reviewed-new').map(r=>r.id).sort()).toEqual(beginnerCoverageVisuals.filter(w=>w.level===level).map(w=>w.id).sort());
  });
  it('keeps mirrored contrast diagrams distinct, with no third-party asset without attribution',()=>{
    const byId=new Map(beginnerCoverageVisuals.map(w=>[w.id,w]));
    expect(byId.size).toBe(beginnerCoverageVisuals.length);
    for(const [left,right] of [['v-482','v-500'],['v-316','v-370'],['v-371','v-484'],['v-390','v-447']] as const){const l=byId.get(left),r=byId.get(right);if(!l||!r)throw Error('Missing contrast pair: '+left+' / '+right);expect(l.path).not.toBe(r.path);}
    for(const w of beginnerCoverageVisuals.filter(w=>w.sourceUrl)){expect(fs.existsSync('public'+w.path)).toBe(true);expect(w.license&&w.author&&w.attribution).toBeTruthy();}
  });
});
