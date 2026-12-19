import {describe,it,expect} from 'vitest';
import {cityPlaces} from '../../src/domain/immersion/cityPlaces';
import lexicon from '../../src/domain/reader/lexicon.json';
import {getCityMissions} from '../../src/domain/immersion/cityMissions';
describe('illustrated locations',()=>{
 it('links each place to its own activities and every curated word to the real sense',()=>{
  expect(new Set(cityPlaces.map(p=>p.id)).size).toBe(16);
  const rows=new Map(lexicon.map(row=>[row[0],row]));
  for(const p of cityPlaces){
   expect(getCityMissions(p.id).length).toBeGreaterThan(0);
   expect(p.objects.length).toBeGreaterThanOrEqual(3);
   for(const obj of p.objects){
    expect(obj.zh).toContain(obj.word);
    if(obj.vocabId)expect(rows.get(obj.vocabId)?.[1]).toBe(obj.word);
    else expect(obj.word).toBe('水壶');
    expect(obj.x).toBeGreaterThanOrEqual(0);expect(obj.y).toBeGreaterThanOrEqual(0);
    expect(obj.x+obj.w).toBeLessThanOrEqual(480);expect(obj.y+obj.h).toBeLessThanOrEqual(260);
   }
  }
 });
 it('keeps tappable art bounds apart inside each illustration',()=>{
 for(const p of cityPlaces)for(const [i,a] of p.objects.entries())for(const b of p.objects.slice(i+1)){
 const iw=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x),ih=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);
 expect(Math.max(0,iw)*Math.max(0,ih)/Math.min(a.w*a.h,b.w*b.h)).toBeLessThan(.09);
 }
 });
});

