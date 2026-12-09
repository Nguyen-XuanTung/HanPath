import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { hsk2ContextOdd } from '../../src/domain/visualLearning/hsk2ContextOdd';
import inventory from '../../public/data/vocab/hsk2.json';
test('odd HSK2 learning scenes match canonical entries and standalone accessible images', () => {
  expect(new Set(hsk2ContextOdd.map(x => x.id)).size).toBe(40);
  for (const row of hsk2ContextOdd) {
    const word = inventory.find(w => w.id === row.id);
    expect(Number(row.id.slice(2)) % 2).toBe(1);
    expect([row.zh, row.pinyin, row.level]).toEqual([word?.simplified, word?.pinyinDisplay, 2]);
    expect(row.path).toBe('/data/visual-learning/hsk2-context-odd/' + row.id + '.svg');
    const svg = readFileSync('public' + row.path, 'utf8');
    expect(svg).toContain('<title id="title">' + row.vi + '</title>');
    expect(svg).toContain('<desc id="desc">' + row.note + '</desc>');
    expect(svg).not.toMatch(/<(?:script|image|foreignObject)|href=/i);
  }
});