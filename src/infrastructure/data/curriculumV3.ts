export type CurriculumV3SectionKind = 'vocabulary' | 'grammar' | 'speaking' | 'readingListening' | 'practice';
export interface CurriculumV3Summary {
  id: string; level: number; ordinal: number; titleZh: string; titleVi: string; goalVi: string; vocabCount: number;
}
export interface CurriculumV3Session { id: string; vocabIds: string[] }
export interface CurriculumV3Line { zh: string; vi?: string; pinyin?: string; speaker?: string }
export interface CurriculumV3Exercise {
  prompt: string; answer: string; explanationVi?: string; pieces?: string[];
  /** Multiple choice: the options and the index of the right one. */
  options?: string[]; correct?: number;
  answerPinyin?: string; answerVi?: string;
}
export interface CurriculumV3Section {
  id: string; kind: CurriculumV3SectionKind; titleVi: string; references: string[];
  /** Original authored fields, without the wrapper used by some shards. */
  content: Record<string, unknown>;
  lines: CurriculumV3Line[];
  exercises: CurriculumV3Exercise[];
}
export interface CurriculumV3Lesson extends CurriculumV3Summary {
  newVocabIds: string[]; hanziIds: string[]; grammarIds: string[]; sourceUnitIds: string[];
  sections: CurriculumV3Section[]; sessions: CurriculumV3Session[];
  /** Lessons of 新HSK教程3 only: what the book itself has (scripts/textbook2026/build_hsk3.py). */
  book?: TextbookLessonBook;
}
/** A word of the book's word list: kind new = HSK 3 syllabus word, ext = above HSK 3 or outside the syllabus,
 * old = HSK 1-2 word with a new use, bridge = HSK 1-2 word missing from the HSK 2.0 lists, add = entry HanPath wrote. */
export interface TextbookWord { id: string; w: string; py: string; kind: 'new'|'ext'|'old'|'bridge'|'add'; src: string; sense?: string; noteVi?: string }
export interface TextbookPoint { n: number; nameZh: string; nameVi: string; pattern: string; grammarIds: string[]; comparisonIds: string[] }
export interface TextbookLessonBook {
  lesson: number; page: number; titleEn: string;
  words: TextbookWord[]; names: Array<{ w: string; py: string; vi: string }>; points: TextbookPoint[];
  verification: { title: string; points: string; patterns: string; words: string };
}
export interface TextbookSource { labelVi: string; url: string; checked: string }
export interface TextbookCoverageRow {
  lesson: number; words: number; names: number; points: number; pointsMapped: number;
  new: number; ext: number; old: number; bridge: number; add: number; wordsVerified: 'official'|'secondary'; conflicts: string[];
}
export interface TextbookCourse {
  version: 1;
  book: { titleZh: string; titleEn: string; publisher: string; year: number; editor: string; isbn: string; printing: string; pages: number; lessons: number; points: number };
  /** O: official sample pages, H and C: secondary word lists, P: publisher, S: HSK syllabus. */
  sources: Record<string, TextbookSource>;
  verificationAbout: { official: string; secondary: string };
  coverage: { bookWords: number; bookNames: number; mapped: number; added: number; bookPoints: number; pointsMapped: number;
    syllabusLevel3: number; syllabusLevel3InBook: number; syllabusLevel3NotInBook: string[]; aboutCounts: string; lessons: TextbookCoverageRow[] };
  lessons: CurriculumV3Lesson[];
}
export interface CurriculumV3Target { lessonId: string; vocabIds: string[]; hanziIds: string[]; grammarIds: string[] }
export interface CurriculumV3Source { level: number; targets: CurriculumV3Target[] }
export interface CurriculumV3LegacyMap { version: 3; entries: Record<string, CurriculumV3Source> }
export interface CurriculumV3Index { version: 3; lessons: CurriculumV3Summary[] }
export interface CurriculumV3Level { version: 3; level: number; lessons: CurriculumV3Lesson[] }
type Obj = Record<string, unknown>;
const kinds: CurriculumV3SectionKind[] = ['vocabulary', 'grammar', 'speaking', 'readingListening', 'practice'];
const object = (v: unknown): v is Obj => v !== null && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown): string => typeof v === 'string' ? v : '';
const fail = (context: string): never => { throw new Error('Invalid curriculum v3: '+context); };
const required = (v: unknown, label: string) => str(v).trim() ? str(v) : fail(label);
const strings = (v: unknown): string[] => Array.isArray(v) && v.every(x=>typeof x==='string') ? v : fail('ID list');
const records = (v: unknown): Obj[] => Array.isArray(v) ? v.filter(object) : object(v) ? [v] : [];
const validLevel = (v: unknown): v is number => Number.isInteger(v) && Number(v)>=1 && Number(v)<=6;

function linesFrom(p: Obj, kind: CurriculumV3SectionKind): CurriculumV3Line[] {
  const src = kind === 'speaking' ? (p.turns ?? p.dialogue)
    : kind === 'readingListening' ? (p.passages ?? p.paragraphs ?? p.passage ?? p)
    : kind === 'grammar' ? (p.example ?? p)
    : kind === 'vocabulary' ? (p.examples ?? p.cards ?? p.focus ?? p.focusTerms) : undefined;
  return records(src).flatMap(v=>{
    const example = object(v.example) ? v.example : v;
    const zh = str(example.zh) || str(example.textZh) || str(example.exampleZh) || str(example.word);
    if (!zh) return [];
    return [{zh, vi: str(example.vi) || str(example.translationVi) || str(example.exampleVi) || undefined,
      pinyin:str(example.pinyin)||undefined,speaker:str(v.speaker)||undefined}];
  });
}
function exercisesFrom(p: Obj) {
  return records(p.items ?? p.tasks ?? p.activities ?? p).flatMap(v=>{
    const prompt = str(v.promptZh) || str(v.promptVi) || str(v.prompt) || str(v.questionZh);
    const answer = str(v.answerZh) || str(v.answer) || str(v.modelAnswerZh) || str(v.sampleAnswerZh);
    const pieces = v.kind === 'sentenceReorder' ? strings(v.pieces) : undefined;
    if (pieces && (pieces.length < 2 || pieces.some(piece => !piece.trim()))) return fail('sentence reorder pieces');
    return prompt && answer ? [{prompt,answer,pieces,explanationVi:str(v.explanationVi)||str(v.feedbackVi)||undefined}] : [];
  });
}
function section(value: unknown): CurriculumV3Section {
  if (!object(value)) return fail('section object');
  const {id,kind,titleVi,references,content,...rest} = value;
  if (!kinds.includes(kind as CurriculumV3SectionKind)) return fail('section kind');
  const data = content === undefined ? rest : object(content) ? {...rest,...content} : fail('section content');
  const k = kind as CurriculumV3SectionKind;
  return {id:required(id,'section ID'),kind:k,titleVi:required(titleVi,'section title'),references:strings(references),
    content:data,lines:linesFrom(data,k),exercises:exercisesFrom(data)};
}
/** Lesson ids: hp3-h3-01 for HanPath 3.0 lessons, nhsk2026-h3-01 for the lessons of 新HSK教程3 (2026). */
export const TEXTBOOK_PREFIX = 'nhsk2026-h';
export const isTextbookLesson = (id: string) => /^nhsk2026-h3-\d{2}$/.test(id);
const hp3Id = (level: number, ordinal: number) => 'hp3-h'+level+'-'+String(ordinal).padStart(2,'0');
const textbookId = (level: number, ordinal: number) => TEXTBOOK_PREFIX+level+'-'+String(ordinal).padStart(2,'0');
function summary(v: unknown, idOf: (level: number, ordinal: number) => string = hp3Id): CurriculumV3Summary {
  if (!object(v) || !validLevel(v.level) || !Number.isInteger(v.ordinal) || Number(v.ordinal)<1) return fail('lesson metadata');
  const id = idOf(v.level, Number(v.ordinal));
  if(v.id!==id) return fail('lesson ID');
  const vocabCount = Array.isArray(v.newVocabIds) ? v.newVocabIds.length : v.vocabCount;
  if(typeof vocabCount!=='number'||!Number.isInteger(vocabCount)||vocabCount<1) return fail('vocab count');
  return {id,level:v.level,ordinal:Number(v.ordinal),titleZh:required(v.titleZh,id),titleVi:required(v.titleVi,id),goalVi:required(v.goalVi,id),vocabCount};
}
export function normalizeCurriculumV3Lesson(v: unknown, idOf: (level: number, ordinal: number) => string = hp3Id): CurriculumV3Lesson {
  const meta=summary(v, idOf);
  if (!object(v)||!Array.isArray(v.sections)) return fail('sections');
  const sections=v.sections.map(section);
  if(sections.length!==kinds.length||sections.some((s,i)=>s.kind!==kinds[i])) return fail(meta.id+' section order');
  const newVocabIds=strings(v.newVocabIds);
  const raw=v.sessions??v.studyGroups??sections[0]?.content.sessions;
  const sessions: CurriculumV3Session[] = raw===undefined ? [{id:meta.id+'-v01',vocabIds:newVocabIds}]
    : records(raw).map(g=>({id:required(g.id,'session ID'),vocabIds:strings(g.vocabIds)}));
  const members=sessions.flatMap(g=>g.vocabIds);
  if(members.length!==newVocabIds.length || new Set(members).size!==members.length ||
    members.some(id=>!newVocabIds.includes(id))) return fail(meta.id+' session coverage');
  const lesson: CurriculumV3Lesson = {...meta,newVocabIds,hanziIds:strings(v.hanziIds),grammarIds:strings(v.grammarIds),sourceUnitIds:strings(v.sourceUnitIds),sections,sessions};
  if (object(v.book)) lesson.book = v.book as unknown as TextbookLessonBook;
  return lesson;
}

// Only successes are cached. A transient network error must be retryable.
const base='/data/curriculum/v3/';
function resource<T>(path: string, parse:(v:unknown)=>T) {
  let cached: Promise<T> | undefined;
  return () => cached ??= (async()=>{
    const response=await fetch(base+path);
    if(!response.ok) throw new Error('Cannot load '+path+' ('+response.status+')');
    return parse(await response.json());
  })().catch((error:unknown)=>{cached=undefined;throw error;});
}
export const loadCurriculumV3Index=resource<CurriculumV3Index>('index.json',v=>{
  if(!object(v)||v.version!==3||!Array.isArray(v.lessons)||v.lessons.length!==95) return fail('index');
  return {version:3,lessons:v.lessons.map(l=>summary(l))};
});
const levels=new Map<number,()=>Promise<CurriculumV3Level>>();
export function loadCurriculumV3Level(level: number):Promise<CurriculumV3Level> {
  if(!validLevel(level)) return Promise.reject(new RangeError('HSK level must be 1 to 6'));
  let get=levels.get(level);
  if(!get) {
    get=resource<CurriculumV3Level>('hsk'+level+'.json',v=>{
      if(!object(v)||v.version!==3||v.level!==level||!Array.isArray(v.lessons)||v.lessons.length!==(level===6?20:15)) return fail('level '+level);
      const lessons=v.lessons.map(l=>normalizeCurriculumV3Lesson(l));
      if(lessons.some((l,i)=>l.level!==level||l.ordinal!==i+1)) return fail('level sequence');
      return {version:3,level,lessons};
    });
    levels.set(level,get);
  }
  return get();
}
let textbookCache: Promise<TextbookCourse> | undefined;
/** The 18 lessons of 新HSK教程3 (public/data/curriculum/textbook-2026/hsk3.json), in the 3.0 lesson shape plus `book`. */
export function loadTextbookCourse(): Promise<TextbookCourse> {
  return textbookCache ??= (async()=>{
    const response=await fetch('/data/curriculum/textbook-2026/hsk3.json');
    if(!response.ok) throw new Error('Cannot load textbook course ('+response.status+')');
    const v: unknown = await response.json();
    if(!object(v)||v.version!==1||!Array.isArray(v.lessons)||v.lessons.length!==18) return fail('textbook course');
    const lessons=v.lessons.map(l=>normalizeCurriculumV3Lesson(l, textbookId));
    if(lessons.some((l,i)=>l.level!==3||l.ordinal!==i+1||!l.book)) return fail('textbook sequence');
    return {...(v as unknown as TextbookCourse), lessons};
  })().catch((error:unknown)=>{textbookCache=undefined;throw error;});
}
export async function loadCurriculumV3Lesson(id:string):Promise<CurriculumV3Lesson|null> {
  if(isTextbookLesson(id)) return (await loadTextbookCourse()).lessons.find(l=>l.id===id)??null;
  const match=/^hp3-h([1-6])-\d{2}$/.exec(id);
  if(!match) return null;
  return (await loadCurriculumV3Level(Number(match[1]))).lessons.find(l=>l.id===id)??null;
}
export const loadCurriculumV3LegacyMap=resource<CurriculumV3LegacyMap>('legacy-map.json',v=>{
  if(!object(v)||v.version!==3||!object(v.entries)) return fail('legacy map');
  const entries:Record<string,CurriculumV3Source>={};
  for(const [id,row] of Object.entries(v.entries)){
    if(!/^(?:l-[1-6]-\d+|c-[1-6]-(?:\d+|rev-\d+|bridge|capstone))$/.test(id)||!object(row)||!validLevel(row.level)||!Array.isArray(row.targets)||!row.targets.length) return fail('legacy entry '+id);
    entries[id]={level:row.level,targets:row.targets.map((t:unknown)=>{
      if(!object(t)||!/^hp3-h[1-6]-\d{2}$/.test(str(t.lessonId)))return fail('legacy target');
      return {lessonId:str(t.lessonId),vocabIds:strings(t.vocabIds),hanziIds:strings(t.hanziIds),grammarIds:strings(t.grammarIds)};
    })};
  }
  return {version:3,entries};
});
