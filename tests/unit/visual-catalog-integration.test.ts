import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadVisualLevel, visualCatalog, visuals } from '../../src/domain/visualLearning';
import { PicturePractice, VocabularyVisual } from '../../src/ui/components/visualLearning';

import { photos } from '../../src/domain/visualLearning/photos';
import { beginnerCoverageVisuals } from '../../src/domain/visualLearning/beginnerCoverage';
import { beginnerSupplement } from '../../src/domain/visualLearning/beginnerSupplement';
import { upperCoverage } from '../../src/domain/visualLearning/upperCoverage';
import { hsk1Expansion } from '../../src/domain/visualLearning/hsk1Expansion';
import { hsk2Expansion } from '../../src/domain/visualLearning/hsk2Expansion';

it('retains the previous 198 entries unchanged and appends the two expansions', () => {
  const earlier = [...visuals, ...photos, ...beginnerCoverageVisuals, ...beginnerSupplement, ...upperCoverage];
  expect(earlier).toHaveLength(198);
  expect([hsk1Expansion.length,hsk2Expansion.length]).toEqual([23,14]);
  expect(visualCatalog.slice(0,235)).toEqual([...earlier,...hsk1Expansion,...hsk2Expansion]);
});

it('exposes one curated illustration per canonical word and level', async () => {
  const levels = await Promise.all([1,2,3,4,5,6].map(loadVisualLevel));
  expect(levels.map(level => level.length)).toEqual([258,183,16,12,13,14]);
  expect(new Set(levels.flat().map(w => w.id)).size).toBe(levels.flat().length);
});

it('renders local SVG and WebP with the correct source and license', () => {
  const render=(level:number,vocabId:string)=>renderToStaticMarkup(createElement(VocabularyVisual,{level,vocabId}));
  expect(render(1,'v-90')).toContain('https://creativecommons.org/publicdomain/zero/1.0/');
  expect(render(1,'v-107')).toContain('US Department of Education');
  expect(render(1,'v-107')).toContain('https://creativecommons.org/licenses/by/2.0/');
  const svg=render(1,'v-194');
  expect(svg).toContain('/assets/vocab/om_v-194.svg');
  expect(svg).toContain('OpenMoji');
  expect(svg).not.toContain('Wikimedia Commons');
  expect(render(2,'v-377')).toContain('https://creativecommons.org/licenses/by-sa/2.0/');
  expect(render(3,'v-717')).toContain('/data/visual-learning/hsk3/v-717.svg');
});

it('maps every live image to canonical vocabulary and keeps external credits intact', () => {
  const canonical: {id:string;simplified:string;hskLevel:number}[] = JSON.parse(readFileSync('public/data/vocab/hsk-all.json','utf8'));
  const byId = new Map(canonical.map(w => [w.id,w]));
  for (const w of visualCatalog) {
    expect(byId.get(w.id)).toMatchObject({simplified:w.zh,hskLevel:w.level});
    const asset=w.assetPath ?? (w.path.startsWith('/') ? w.path : undefined);
    if (asset) {
      expect(asset).toMatch(/^\/(?:assets\/vocab|data\/visual-learning)\/[\w/-]+\.(?:webp|svg)$/);
      expect(existsSync('public'+asset)).toBe(true);
    }
    if (w.sourceUrl) {
      const url = new URL(w.sourceUrl);
      expect(url.protocol).toBe('https:');
      expect(['commons.wikimedia.org','openmoji.org']).toContain(url.hostname);
      expect(w.author && w.attribution).toBeTruthy();
      expect(['CC0','Public domain','CC BY 2.0','CC BY 4.0','CC BY-SA 2.0','CC BY-SA 3.0','CC BY-SA 4.0']).toContain(w.license);
    }
  }
});

it('retains audited gap scenes for captioned lookup only, never standalone practice', () => {
  const approved=visualCatalog.filter(w=>w.captionRequired);
  expect(approved.filter(w=>w.level===1)).toHaveLength(70);
  expect(approved.filter(w=>w.level===2)).toHaveLength(30);
  expect(visualCatalog.filter(w=>!w.captionRequired)).toHaveLength(396);
  for(const w of approved) {
    expect(w.note).toBeTruthy();
    expect(renderToStaticMarkup(createElement(VocabularyVisual,{level:w.level,vocabId:w.id}))).toContain('<figure');
    expect(renderToStaticMarkup(createElement(PicturePractice,{level:w.level,vocabIds:[w.id]}))).not.toContain('<button');
  }
});
