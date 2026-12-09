import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hsk2GapScenes } from '../../src/domain/visualLearning/hsk2GapScenes';
const words = JSON.parse(readFileSync('public/data/vocab/hsk2.json','utf8')) as {id:string;simplified:string;pinyinDisplay:string}[];
describe('HSK2 visual gaps', () => {
  it('covers the 30 distinct reviewed pending IDs', () => {
    expect(hsk2GapScenes.map(s=>s.id)).toEqual(["v-302","v-304","v-306","v-312","v-328","v-336","v-340","v-342","v-382","v-388","v-394","v-398","v-404","v-406","v-410","v-412","v-414","v-418","v-422","v-428","v-432","v-436","v-440","v-452","v-456","v-462","v-474","v-488","v-494","v-496"]);
  });
  it.each(hsk2GapScenes)('$id uses canonical Hanzi, pinyin and a self-contained accessible scene', scene => {
    const word=words.find(w=>w.id===scene.id);
    expect([scene.zh,scene.pinyin]).toEqual([word?.simplified,word?.pinyinDisplay]);
    const svg=readFileSync('public'+scene.path,'utf8');
    expect(svg).toContain('<desc>'+scene.note+'</desc>');
    expect(svg).toMatch(/<title>[^<]+<\/title>/);
    expect(svg).not.toMatch(/<script|<image|<foreignObject|href=/i);
  });
});
