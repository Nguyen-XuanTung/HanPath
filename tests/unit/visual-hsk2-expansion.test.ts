import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { hsk2Expansion } from '../../src/domain/visualLearning/hsk2Expansion';
import { beginnerSupplement } from '../../src/domain/visualLearning/beginnerSupplement';
import { beginnerCoverageVisuals } from '../../src/domain/visualLearning/beginnerCoverage';
const vocab: {id:string;simplified:string;pinyinDisplay:string}[] = JSON.parse(readFileSync('public/data/vocab/hsk2.json','utf8'));
it('uses distinct canonical HSK2 senses, original offline artwork and descriptive titles', () => {
  const ids = new Set([...beginnerCoverageVisuals, ...beginnerSupplement].map(x=>x.id));
  for(const row of hsk2Expansion){
    expect(ids.has(row.id)).toBe(false); ids.add(row.id);
    const word = vocab.find(w=>w.id===row.id);
    expect([row.zh,row.pinyin,row.level]).toEqual([word?.simplified,word?.pinyinDisplay,2]);
    const svg = readFileSync('public'+row.path,'utf8');
    expect(svg).toContain('<title>'+row.note+'</title>');
    expect(svg).not.toMatch(/<image|<script|href=/);
  }
  expect(hsk2Expansion).toHaveLength(14);
});
