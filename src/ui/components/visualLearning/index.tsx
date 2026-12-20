import { editorialPlates, editorialPlatePath } from '../../../domain/visualLearning/editorialScenes';
import './editorial.css';
import {DeskScene} from './DeskScene';
import {useEffect,useState} from 'react';
import {visualCatalog as words,choicesFor,type VisualWord} from '../../../domain/visualLearning';
const licenseLinks: Readonly<Record<string, string>> = {
  "CC BY-SA 2.0": "https://creativecommons.org/licenses/by-sa/2.0/",
  "CC0": "https://creativecommons.org/publicdomain/zero/1.0/",
  "CC BY 2.0": "https://creativecommons.org/licenses/by/2.0/",
  "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
  "CC BY-SA 3.0": "https://creativecommons.org/licenses/by-sa/3.0/",
  "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
};

function trustedSource(raw?: string) {
  if (!raw) return;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' || u.username || u.password || u.port) return;
    if (u.hostname === 'commons.wikimedia.org' && u.pathname.startsWith('/wiki/File:')) return { href: u.href, name: 'Wikimedia Commons' };
    if (u.hostname === 'openmoji.org' && u.pathname.startsWith('/library/emoji-')) return { href: u.href, name: 'OpenMoji' };
  } catch { return; }
}

function Illustration({word,credit=true,practice=false}:{word:VisualWord;credit?:boolean;practice?:boolean}){
  const [broken,setBroken]=useState(false);
  const source=trustedSource(word.sourceUrl);
  const image=word.assetPath ?? (word.path.startsWith('/') ? word.path : undefined);
  const alt=word.note ?? word.vi;
  const creditLine=word.sourceUrl ? <>{word.author} · {source && <a href={source.href} target="_blank" rel="noreferrer">{source.name}</a>}{' · '}
    {word.license && licenseLinks[word.license] ? <a href={licenseLinks[word.license]} target="_blank" rel="noreferrer">{word.license}</a> : word.license}</> : (word.attribution ?? 'Hình nét do HanPath vẽ');
  const accessibleLabel=practice?'Hình để nhận diện. Có thể mở gợi ý bằng chữ bên dưới.':alt;
  return <figure className="word-plate word-plate--catalog" data-vocab-id={word.id} data-visual-kind={word.captionRequired?'context':image?'asset':'line'}>
    {image ? (broken ? <p>Không tải được hình{practice?'.':': '+alt+'.'}</p> :
      <img src={image} loading="lazy" alt={accessibleLabel} width={240} height={160} onError={()=>setBroken(true)}/>) :
      <svg viewBox="0 0 64 64" role="img" aria-label={accessibleLabel} width="120" height="120"><path d={word.path} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"/></svg>}
    {credit && <figcaption>{!practice && word.note && <span>{word.note} </span>}
      {practice?<details><summary>Nguồn hình</summary>{creditLine}</details>:<small>{creditLine}</small>}</figcaption>}
  </figure>;
}
/** Pictures checked against the meaning for HSK 3-6 words (content/v4/word-images.txt), loaded only when needed. */
let checkedPictures: Promise<readonly VisualWord[]> | undefined;
function useCheckedPicture(level:number,vocabId:string,wanted:boolean){
  const [found,setFound]=useState<VisualWord|undefined>();
  useEffect(()=>{
    if(!wanted||level<3)return;
    let live=true;
    checkedPictures??=import('../../../domain/visualLearning/wordImages').then(m=>m.wordImages).catch(()=>{checkedPictures=undefined;return [];});
    void checkedPictures.then(list=>{if(live)setFound(list.find(x=>x.id===vocabId&&x.level===level));});
    return ()=>{live=false;setFound(undefined);};
  },[level,vocabId,wanted]);
  return found;
}
export function VocabularyVisual({level,vocabId}:{level:number;vocabId:string}){
  const own=words.find(x=>x.level===level&&x.id===vocabId);
  const plate=editorialPlates[vocabId];
  const checked=useCheckedPicture(level,vocabId,!own&&!(plate&&plate.level===level));
  const w=own??checked;
  if(!plate || plate.level!==level)return w?<Illustration key={w.id} word={w}/>:null;
  return <div><figure className="word-plate" data-vocab-id={vocabId} data-visual-kind={plate.kind}>
    <img src={editorialPlatePath(plate)} alt={plate.altVi} width={640} height={360}/>
    <figcaption>{plate.captionVi}<small>Tranh nguyên bản · HanPath</small></figcaption>
  </figure>{w&&<details><summary>Xem minh họa đối chiếu</summary><Illustration key={w.id} word={w}/></details>}</div>
}
export function PictureDictionary(){const [topic,setTopic]=useState('Bàn ăn');const [active,setActive]=useState('');const group=words.filter(w=>w.topic===topic);const chosen=group.find(w=>w.id===active);return <section aria-label="Từ điển hình ảnh"><h2>Từ điển hình ảnh</h2><DeskScene/><label>Chủ đề <select value={topic} onChange={e=>{setTopic(e.target.value);setActive('')}}>{Array.from(new Set(words.map(w=>w.topic))).map(t=><option key={t}>{t}</option>)}</select></label><p>Chọn một hình để xem từ và cách đọc.</p><div style={{display:'flex',flexWrap:'wrap',gap:12}}>{group.map(w=><div key={w.id}><Illustration word={w}/><button type="button" aria-pressed={chosen===w} onClick={()=>setActive(w.id)}>Tra từ: {w.vi}</button></div>)}</div><p aria-live="polite">{chosen&&<><strong lang="zh-Hans">{chosen.zh}</strong> · {chosen.pinyin} · {chosen.vi}</>}</p></section>}
export function PicturePractice({level,vocabIds}:{level:number;vocabIds?:readonly string[]}){
  const [n,next]=useState(0),[guess,setGuess]=useState(''),[hint,setHint]=useState(false);
  const pool=words.filter(w=>w.level===level&&!w.captionRequired);
  const targets=pool.filter(w=>!vocabIds||vocabIds.includes(w.id));const w=targets[n%targets.length];
  if(!w||pool.length<3)return <p>Bài này chưa đủ hình đã chọn lọc để luyện nhận diện.</p>;
  const choices=choicesFor(w,pool);
  return <section aria-label="Nhận diện hình"><h3>Hình này ứng với từ nào?</h3><Illustration key={w.id} word={w} practice/>
    <button type="button" aria-expanded={hint} onClick={()=>setHint(!hint)}>Gợi ý bằng chữ</button>
    {hint&&<p>{w.note??w.vi}</p>}
    {choices.map(opt=><button type="button" key={opt.id} onClick={()=>setGuess(opt.id)} lang="zh-Hans">{opt.zh}</button>)}
    <p aria-live="polite">{guess&&(guess===w.id?'Đúng: '+w.zh+' · '+w.pinyin+' · '+w.vi:'Chưa đúng. Hãy nhìn lại hình.')}</p>
    {guess===w.id&&targets.length>1&&<button type="button" onClick={()=>{next(n+1);setGuess('');setHint(false)}}>Hình tiếp theo</button>}</section>
}
type HanziEntry={char:string;structureType?:string;components?:readonly {char:string;role?:string;meaningVi?:string}[]};
export function HanziComponents({entry}:{entry:HanziEntry}){const parts=entry.components?.filter(c=>c.char&&c.char!==entry.char)??[];if(!parts.length)return null;return <section aria-label="Thành phần chữ"><h3>Các phần của <span lang="zh-Hans">{entry.char}</span></h3><div style={{display:'flex',flexWrap:'wrap',gap:12}}>{parts.map((p,i)=><div key={i} style={{border:'1px solid currentColor',padding:8}}><strong lang="zh-Hans" style={{fontSize:'2rem'}}>{p.char}</strong><div>{p.role==='phonetic'?'Gợi âm':p.role==='semantic'?'Gợi nghĩa':p.role==='radical'?'Bộ thủ':'Thành phần'}</div>{p.meaningVi}</div>)}</div><small>Sơ đồ dựa trên các thành phần trong mục chữ Hán; không phải diễn giải từ nguyên.</small></section>}
