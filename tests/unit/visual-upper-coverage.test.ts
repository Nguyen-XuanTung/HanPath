import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { upperCoverage } from '../../src/domain/visualLearning/upperCoverage';

it('maps distinct upper-level diagrams to the real word, example and artwork', () => {
  for (const field of ['id','path','note'] as const) expect(new Set(upperCoverage.map(w => w[field])).size).toBe(upperCoverage.length);
  for (const w of upperCoverage) {
    const words = JSON.parse(readFileSync('public/data/vocab/hsk'+w.level+'.json','utf8'));
    expect(words.find((x: {id:string})=>x.id===w.id)?.simplified).toBe(w.zh);
    expect(w.note).toContain(w.zh);
    const svg=readFileSync('public'+w.assetPath,'utf8');
    expect(svg).toContain(w.path);
    expect(createHash('sha256').update(svg).digest('hex')).toBe(w.sha256);
  }
});
