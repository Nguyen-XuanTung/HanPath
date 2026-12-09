import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { loadCurriculumV3Index, loadCurriculumV3Level, loadCurriculumV3Lesson, loadCurriculumV3LegacyMap } from '../src/infrastructure/data/curriculumV3.ts';

test('index loads alone; rich lessons fetch once per level, not on every entry', async t=>{
  const urls=[];
  const base=new URL('../public',import.meta.url);
  const network=t.mock.method(globalThis,'fetch',async url=>{
    urls.push(url);
    const bytes=await readFile(new URL('.'+url,base.href+'/'));
    return new Response(bytes,{status:200,headers:{'Content-Type':'application/json'}});
  });
  const index=await loadCurriculumV3Index();
  assert.equal(index.lessons.length,95);
  assert.deepEqual(urls,['/data/curriculum/v3/index.json']);
  assert.equal(await loadCurriculumV3Lesson('not-a-lesson'),null);
  const a=await loadCurriculumV3Lesson('hp3-h2-01');
  assert.equal(a.id,'hp3-h2-01');
  assert.ok(a.sections[2].lines[0].zh && a.sections[2].lines[0].vi);
  assert.equal(a.sections[4].exercises.length,3);
  const same=await loadCurriculumV3Level(2);
  assert.equal(same.lessons[0],a);
  assert.equal(urls.length,2);
  const cacheBefore=urls.length;
  await assert.rejects(loadCurriculumV3Level(7),RangeError);
  assert.equal(urls.length,cacheBefore);
  for(const n of [1,3,4,5,6]){
    const data=await loadCurriculumV3Level(n);
    for(const lesson of data.lessons){
      assert.ok(lesson.sections[2].lines.length>=2);
      assert.ok(lesson.sections[3].lines[0].zh);
      assert.ok(lesson.sections[3].lines[0].vi);
      assert.ok(lesson.sections[4].exercises.length);
      assert.equal(lesson.sessions.flatMap(s=>s.vocabIds).length,lesson.newVocabIds.length);
    }
  }
  const targets=(await loadCurriculumV3LegacyMap()).entries;
  assert.equal(Object.keys(targets).length,595);
  assert.ok(targets['l-1-01'].targets.length>0);
  assert.ok(targets['c-1-01'].targets.length>0);
  assert.ok(!Object.hasOwn(targets['l-1-01'],'complete'));
  assert.equal(network.mock.callCount(),8);
});
