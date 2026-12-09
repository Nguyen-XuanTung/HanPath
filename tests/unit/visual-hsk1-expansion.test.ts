import { describe,it,expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { hsk1Expansion } from '../../src/domain/visualLearning/hsk1Expansion';
import vocab from '../../public/data/vocab/hsk1.json';
import coverage from '../../public/data/visual-learning/hsk1/coverage.json';
import { beginnerSupplement } from '../../src/domain/visualLearning/beginnerSupplement';
describe('HSK1 expansion',()=>{
  it('keeps distinct, previously pending canonical senses',()=>{
    expect(new Set(hsk1Expansion.map(w=>w.id)).size).toBe(hsk1Expansion.length);
    for(const w of hsk1Expansion){
      const v=vocab.find(x=>x.id===w.id);
      expect([w.zh,w.vi,w.pinyin]).toEqual([v?.simplified,v?.viMeaning,v?.pinyinDisplay]);
      expect(coverage.find(x=>x.id===w.id)?.status).toBe('pending');
      expect(beginnerSupplement.some(x=>x.id===w.id)).toBe(false);
    }
  });
  it('links local drawings with matching Vietnamese descriptions and provenance',()=>{
    for(const w of hsk1Expansion){
      expect(w.path).toBe('/data/visual-learning/hsk1-expansion/'+w.id+'.svg');
      const svg=readFileSync('public'+w.path,'utf8');
      expect(svg).toContain('<title>'+w.note+'</title>');
      expect(svg).not.toMatch(/<script|<image|foreignObject|href=/i);
      expect(w.author).toBe('HanPath'); expect(w.license).toBeTruthy();
    }
  });
});
