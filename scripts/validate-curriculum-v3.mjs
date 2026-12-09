import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../public/data/', import.meta.url);
const file = path => fileURLToPath(new URL(path, root));
const read = path => JSON.parse(readFileSync(file(path), 'utf8').replace(/^\uFEFF/, ''));
const sort = xs => [...new Set(xs)].sort();
const same = (a, b, label) => assert.deepEqual(sort(a), sort(b), label);
const distinct = (xs, label) => assert.equal(new Set(xs).size, xs.length, label);
const named = (s, label) => assert.ok(typeof s === 'string' && s.trim(), label);
const contains = (pool, xs, label) => {
  assert.ok(Array.isArray(xs), label);
  for (const id of xs) assert.ok(pool.has(id), label + ': ' + id);
};
const collectIds = (value, pool) => {
  if (!value || typeof value !== 'object') return;
  if (typeof value.id === 'string') pool.add(value.id);
  Object.values(value).forEach(child => collectIds(child, pool));
};
const levels = [1,2,3,4,5,6];
const kinds = ['vocabulary','grammar','speaking','readingListening','practice'];
const vc = read('lessons.json');
const legacy = read('lessons/id-mapping.json');
const hanzi = read('hanzi/hsk-all.json');
const grammar = read('grammar/hsk1-6.json');
assert.equal(vc.length,295); distinct(vc.map(x=>x.id),'duplicate VC ID');
assert.equal(Object.keys(legacy).length,300);
assert.equal(hanzi.length,1940); distinct(hanzi.map(x=>x.char),'duplicate character');
assert.equal(grammar.length,571); distinct(grammar.map(x=>x.id),'duplicate grammar');
const all = [];
const coverageErrors = [];
function coverage(a,b,label){const av=new Set(a),bv=new Set(b);const missing=[...bv].filter(x=>!av.has(x));const extra=[...av].filter(x=>!bv.has(x));if(missing.length||extra.length) coverageErrors.push(label+': missing '+JSON.stringify(missing)+', unexpected '+JSON.stringify(extra));}
const canonicalChars = new Set(hanzi.map(x=>x.char));
const counts = [300,200,500,1000,1600,1800];
for (const level of levels) {
  const words = read('vocab/hsk'+level+'.json');
  const sourceUnits = vc.filter(x=>x.hskLevel===level);
  const corpus = read('lessons/hsk'+level+'.json');
  const canon = new Set(words.map(x=>x.id));
  // Introductory VC placement can differ from the recognition level guide.
  const chars = new Set(sourceUnits.flatMap(x=>x.newHanziChars));
  const gs = new Set(sourceUnits.flatMap(x=>x.newGrammarIds));
  const ids = new Set(sourceUnits.map(x=>x.id));
  const refs = new Set([...canon,...canonicalChars,...gs,...ids]);
  collectIds(corpus, refs); collectIds(words, refs); collectIds(sourceUnits, refs);
  const shard = read('curriculum/v3/hsk'+level+'.json');
  assert.equal(shard.version,3); assert.equal(shard.level,level);
  assert.equal(shard.lessons.length,level===6?20:15);
  assert.equal(canon.size,counts[level-1]);
  for (const [i,l] of shard.lessons.entries()) {
    assert.equal(l.id,'hp3-h'+level+'-'+String(i+1).padStart(2,'0'));
    assert.equal(l.level,level); assert.equal(l.ordinal,i+1);
    for(const k of ['titleZh','titleVi','goalVi']) named(l[k],l.id+' '+k);
    for(const [field,pool] of [['newVocabIds',canon],['grammarIds',gs],['hanziIds',canonicalChars],['sourceUnitIds',ids]]) {
      contains(pool,l[field],l.id+' '+field); distinct(l[field],l.id+' duplicate '+field);
    }
    assert.ok(l.newVocabIds.length && l.sourceUnitIds.length,l.id+' has no source');
    assert.deepEqual(l.sections.map(s=>s.kind),kinds);
    distinct(l.sections.map(s=>s.id),l.id+' duplicate section ID');
    for(const s of l.sections) {
      named(s.id,l.id); named(s.titleVi,s.id);
      assert.ok(s.references?.length,s.id+' has no reference');
      contains(refs,s.references,s.id+' unresolved reference');
      const p=s.content??s;
      switch (s.kind) {
        case 'grammar': named(p.explanationVi,s.id); break;
        case 'speaking': assert.ok((p.dialogue??p.turns)?.length>=2,s.id); break;
        case 'readingListening': assert.ok(p.zh??p.textZh??p.passage?.zh??p.paragraphs?.[0]?.zh??p.passages?.[0]?.zh,s.id); break;
        case 'practice': assert.ok(p.answerZh??p.items?.length??p.tasks?.length??p.activities?.length,s.id); break;
      }
    }
    if(level>=4) {
      const groups=l.sessions??l.sections[0].content?.sessions;
      assert.ok(groups?.length,l.id+' missing sessions');
      for(const g of groups){named(g.id,l.id); assert.ok(g.vocabIds.length>=10 && g.vocabIds.length<=15,g.id);}
      distinct(groups.map(g=>g.id),l.id+' duplicate session ID');
      const stream=groups.flatMap(g=>g.vocabIds); distinct(stream,l.id+' duplicate session word'); same(stream,l.newVocabIds,l.id+' session coverage');
    }
  }
  const flat=key=>shard.lessons.flatMap(l=>l[key]);
  distinct(flat('newVocabIds'),'duplicate introduction at HSK '+level);
  same(flat('newVocabIds'),canon,'vocabulary coverage HSK '+level);
  coverage(flat('hanziIds'),chars,'character coverage HSK '+level);
  same(flat('grammarIds'),gs,'grammar coverage HSK '+level);
  all.push(...shard.lessons);
}
const flat=key=>all.flatMap(x=>x[key]);
assert.equal(all.length,95); assert.equal(flat('newVocabIds').length,5400);
distinct(flat('newVocabIds'),'duplicate cross-level word');
coverage(flat('hanziIds'),hanzi.map(x=>x.char),'global character coverage');
same(flat('grammarIds'),grammar.map(x=>x.id),'global grammar coverage');

const index={version:3,lessons:all.map(({id,level,ordinal,titleZh,titleVi,goalVi,newVocabIds})=>({id,level,ordinal,titleZh,titleVi,goalVi,vocabCount:newVocabIds.length}))};
const entries={};
function mapSource(id,level,words,chars,points) {
  const overlap=(items,set)=>items.filter(key=>set.has(key));
  const w=new Set(words),h=new Set(chars),g=new Set(points);
  const targets=all.filter(l=>l.level===level).map(l=>({lessonId:l.id,vocabIds:overlap(l.newVocabIds,w),hanziIds:overlap(l.hanziIds,h),grammarIds:overlap(l.grammarIds,g)})).filter(t=>t.vocabIds.length+t.hanziIds.length+t.grammarIds.length)
    .sort((a,b)=>b.vocabIds.length-a.vocabIds.length || (b.hanziIds.length+b.grammarIds.length)-(a.hanziIds.length+a.grammarIds.length) || a.lessonId.localeCompare(b.lessonId));
  assert.ok(targets.length,'no evidence for '+id);
  entries[id]={level,targets};
}
for(const x of vc) mapSource(x.id,x.hskLevel,[...x.newVocabIds,...x.reviewVocabIds],x.newHanziChars,x.newGrammarIds);
for(const [id,x] of Object.entries(legacy))mapSource(id,x.legacyHskLevel,x.legacyVocabIds,[],[]);
const legacyMap={version:3,entries};
assert.equal(Object.keys(entries).length,595);
const artifacts=[['index.json',index],['legacy-map.json',legacyMap]];
if(process.argv.slice(2).some(x=>x!=='--write')) throw Error('Usage: node scripts/validate-curriculum-v3.mjs [--write]');
for(const [name,data] of artifacts){
  const path='curriculum/v3/'+name;
  if(process.argv.includes('--write'))writeFileSync(file(path),JSON.stringify(data)+'\n','utf8');
  else assert.deepEqual(read(path),data,'Stale generated artifact: '+name);
}
if(coverageErrors.length) throw new Error('Curriculum coverage gate failed:\n'+coverageErrors.join('\n'));
console.log('95 lessons; 5400 vocabulary IDs; 1940 characters; 571 grammar IDs; 475 sections; 300 legacy + 295 VC mappings.');
