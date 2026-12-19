// Local editorial tool; no network, scheduling, or deployment.
import { readFile, realpath, writeFile, rename, unlink } from 'node:fs/promises';
import { resolve, relative, isAbsolute, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const store = 'public/data/discovery/field-notes-v4.json';
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
function ok(v, m) { if (!v) throw new Error(m); }
function words(o, ks) { for (const k of ks.split(' ')) ok(typeof o?.[k] === 'string' && o[k].trim(), 'Missing text: ' + k); }
function unique(xs, m) { ok(new Set(xs).size === xs.length, m); }
async function inside(name) {
  ok(!isAbsolute(name), 'Use a project-relative path');
  const path = await realpath(resolve(root, name));
  const rel = relative(await realpath(root), path);
  ok(rel !== '..' && !rel.startsWith('..' + sep) && !isAbsolute(rel), 'Path outside project');
  return path;
}
export async function validateIssue(i) {
  words(i, 'id zh vi topic cap url source art'); ok(slug.test(i.id), 'Invalid issue id');
  const u = new URL(i.url); ok(u.protocol === 'https:' && !u.username && !u.password, 'Expected HTTPS source without credentials');
  ok(/^\/assets\/what-if-original\/[a-z0-9-]+\.svg$/.test(i.art), 'Expected an original project figure'); await inside('public' + i.art);
  ok(Array.isArray(i.glossary) && i.glossary.length, 'Missing glossary'); i.glossary.forEach(x => words(x, 'zh vi pinyin'));
  ok(Array.isArray(i.editions) && i.editions.map(e => e.level).sort().join(',') === '2,4,6', 'Expected levels 2, 4, 6');
  const bodies = [];
  for (const e of i.editions) {
    ok([2,4,6].includes(e.level), 'Numeric level required'); words(e, 'note question answer');
    ok(Array.isArray(e.passages) && e.passages.length >= 2, 'Each level needs at least two passages');
    for (const p of e.passages) { words(p, 'id zh pinyin vi'); ok(slug.test(p.id) && /\p{Script=Han}/u.test(p.zh), 'Invalid passage id or Chinese'); }
    unique(e.passages.map(p => p.id), 'Duplicate passage id');
    bodies.push(e.passages.map(p => p.zh.replace(/[\p{P}\s]/gu, '')).join(''));
  }
  unique(bodies, 'Duplicate reading text across levels');
}
export async function plan(catalog, issue) {
  ok(Array.isArray(catalog), 'Expected catalog array'); unique(catalog.map(i => i.id), 'Duplicate catalog id');
  for (const i of catalog) await validateIssue(i);
  if (!issue) return catalog;
  await validateIssue(issue); ok(!catalog.some(i => i.id === issue.id), 'Issue id already exists'); return [...catalog, issue];
}
async function main(args) {
  if (args.includes('--help')) { console.log('node scripts/publish-discovery-issue.mjs [candidate.json] [--append]\nDefault: validate only. Before --append, review facts, source rights, artwork and all three reading levels. No deploy.'); return; }
  const append = args.includes('--append'); const files = args.filter(x => x !== '--append');
  ok(files.length <= 1 && !files.some(x => x.startsWith('-') || !x.endsWith('.json')) && (!append || files.length === 1), 'Expected a project-local candidate.json; see --help');
  const path = await inside(store); const original = await readFile(path, 'utf8');
  const candidate = files.length ? JSON.parse(await readFile(await inside(files[0]), 'utf8')) : undefined;
  if (files.length) ok(candidate && typeof candidate === 'object' && !Array.isArray(candidate), 'Candidate must be one issue object');
  const next = await plan(JSON.parse(original), candidate);
  if (!append) { console.log('Validation passed; no writes. Issues:', next.length); return; }
  const tmp = path + '.publish.tmp'; let owned = false;
  try {
    await writeFile(tmp, JSON.stringify(next, null, 2) + '\n', { flag: 'wx' }); owned = true;
    ok(await readFile(path, 'utf8') === original, 'Catalog changed; retry after reviewing new version');
    await rename(tmp, path); owned = false;
  } finally { if (owned) await unlink(tmp); }
  console.log('Appended locally:', candidate.id);
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2)).catch(e => { console.error(e.message); process.exitCode = 1; });
