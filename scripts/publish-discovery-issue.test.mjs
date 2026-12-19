import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { plan } from './publish-discovery-issue.mjs';
const current = JSON.parse(await readFile(new URL('../public/data/discovery/field-notes-v4.json', import.meta.url), 'utf8'));
test('append plan preserves originals and rejects duplicate ids', async () => {
  const item = {...current[0], id: 'new-fixture'};
  const next = await plan(current, item);
  assert.deepEqual(next.slice(0,-1), current); assert.equal(next.at(-1), item);
  await assert.rejects(plan(current, current[0]), /already exists/);
});
test('duplicate levels, missing translations and unsafe figure paths fail', async () => {
  for (const mutate of [i => { i.editions[1].passages = i.editions[0].passages; }, i => { i.glossary[0].vi = ''; }, i => { i.art = '/../bad.svg'; }]) {
    const i = structuredClone(current[0]); i.id = 'new-fixture'; mutate(i); await assert.rejects(plan(current, i));
  }
});
