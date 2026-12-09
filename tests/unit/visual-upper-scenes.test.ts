import { it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { upperScenes } from '../../src/domain/visualLearning/upperScenes';
import { upperCoverage } from '../../src/domain/visualLearning/upperCoverage';

it('binds new scenes to distinct curriculum entries and verified drawings', () => {
  const all=[...upperScenes,...upperCoverage];
  for(const field of ['id','path'] as const) expect(new Set(all.map(w=>w[field])).size).toBe(all.length);
  for(const w of upperScenes){
    const words=JSON.parse(readFileSync('public/data/vocab/hsk'+w.level+'.json','utf8'));
    expect(words.find((x:{id:string})=>x.id===w.id)?.simplified).toBe(w.zh);
    expect(w.note).toContain(w.zh);
    const svg=readFileSync('public'+w.assetPath,'utf8');
    expect(svg).toContain(w.alt); expect(svg).toContain(w.path);
    expect(createHash('sha256').update(svg).digest('hex')).toBe(w.sha256);
  }
});
