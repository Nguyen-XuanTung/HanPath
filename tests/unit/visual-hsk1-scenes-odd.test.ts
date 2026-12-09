import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { hsk1ScenesOdd } from '../../src/domain/visualLearning/hsk1ScenesOdd';
import vocab from '../../public/data/vocab/hsk1.json';
import coverage from '../../public/data/visual-learning/hsk1/coverage.json';

it('keeps canonical senses and odd IDs from the original pending pool', () => {
  const ids = hsk1ScenesOdd.map(word => word.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const word of hsk1ScenesOdd) {
    const source = vocab.find(x => x.id === word.id);
    expect(Number(word.id.slice(2)) % 2).toBe(1);
    expect(coverage.find(x => x.id === word.id)?.status).toBe('pending');
    expect([word.zh, word.pinyin, word.vi]).toEqual([source?.simplified, source?.pinyinDisplay, source?.viMeaning]);
  }
});

it('provides an accessible standalone offline vector for every sense', () => {
  for (const word of hsk1ScenesOdd) {
    expect(word.path).toBe('/data/visual-learning/hsk1-scenes-odd/' + word.id + '.svg');
    const svg = readFileSync('public' + word.path, 'utf8');
    expect(svg).toContain('<title id="t">' + word.note + '</title>');
    expect(svg).toContain('aria-labelledby="t"');
    expect(svg).not.toMatch(/<image|<script|href=|foreignObject/i);
    expect(word.author).toBe('HanPath');
  }
});
