import {useEffect,useRef,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {cityArtCredit,cityPlaces,cityPlaceById,type CityObject,type CityPlace} from '@domain/immersion/cityPlaces';
import {cityMissionState,cityResume,encounterCityObject,visitCityPlace,writeCityMission} from '@domain/immersion/progress';
import {cityMissions,type CityMission} from '@domain/immersion/cityMissions';
import {loadReaderLexicon,type ReaderLexicon,type ReaderSense} from '@domain/reader/model';
import {saveReadingEncounter} from '@domain/reader/save';
import {InteractiveReader} from '@ui/components/reader/InteractiveReader';
import {AudioButton} from '@ui/components/Primitives';
import {CityAtlas,PlaceScene} from './ImmersionArt';
import './immersion.css';
const meanings:Readonly<Record<string,string>>={sofa:'ghế sofa',lamp:'đèn',window:'cửa sổ',fridge:'tủ lạnh',cup:'cốc',sticks:'đũa',bowl:'bát',knife:'dao',kettle:'ấm nước',menu:'thực đơn',plate:'đĩa',coffee:'cà phê',milk:'sữa',spoon:'thìa',apple:'táo',banana:'chuối',eggs:'trứng gà',board:'bảng đen',table:'bàn',bag:'cặp sách',shelf:'kệ sách',newspaper:'báo',book:'sách',train:'tàu hỏa',ticket:'vé',map:'bản đồ',plane:'máy bay',passport:'hộ chiếu',suitcase:'hành lý',bed:'giường',key:'chìa khóa',towel:'khăn',chair:'ghế',medicine:'thuốc',phone:'điện thoại',tree:'cây',flower:'hoa',computer:'máy tính',file:'tài liệu',card:'thẻ ngân hàng',cash:'tiền mặt',pen:'bút',dictionary:'từ điển',novel:'tiểu thuyết',magazine:'tạp chí',shirt:'quần áo',hat:'mũ',shoe:'giày'};
function ObjectNote({obj,place,lexicon}:{obj:CityObject;place:CityPlace;lexicon:ReaderLexicon|null}){
 const sense=lexicon?.get(obj.word)?.find(s=>s.id===obj.vocabId);
 const py=sense?.pinyin??(obj.id==='kettle'?'shuǐhú':'');
 const [msg,setMsg]=useState('');const [busy,setBusy]=useState(false);
 const source='world:city-'+place.id+'-'+obj.id;
 const passage={id:obj.id,zh:obj.zh,vi:obj.vi};
 const save=async()=>{
  if(busy||(!sense&&obj.vocabId))return;setBusy(true);
  try{await saveReadingEncounter({sourceId:source,sourceTitle:place.title,passage,text:obj.word,meaning:meanings[obj.id],pinyin:py,sense:sense as ReaderSense|undefined,level:sense?.level??3,reviewEvidence:'glossary',includeListening:false});setMsg('Đã lưu vào sổ tay và danh sách ôn.')}catch{setMsg('Chưa lưu được. Bạn có thể thử lại.')}finally{setBusy(false)}
 };
 return <section className="imm-note" aria-label={'Học từ '+obj.word} data-vocab-id={obj.vocabId||undefined}><div><h3 lang="zh-CN">{obj.word}</h3><p>{py} · {meanings[obj.id]}</p></div>
 <div className="imm-actions"><AudioButton textZh={obj.word}/><button type="button" disabled={busy||(!sense&&!!obj.vocabId)} onClick={()=>void save()}>Lưu để ôn</button>
 <Link to={'/dictionary?word='+encodeURIComponent(obj.vocabId)+'&q='+encodeURIComponent(obj.word)}>Tra từ điển</Link>{obj.vocabId&&<Link to={'/knowledge-map?word='+encodeURIComponent(obj.vocabId)}>Xem từ liên quan</Link>}</div>
 <InteractiveReader sourceId={source} sourceTitle={place.title} level={sense?.level??3} passages={[passage]} glossary={[{zh:obj.word,vi:meanings[obj.id]!,pinyin:py}]}/>
 <p role="status">{msg||(!lexicon?'Đang mở từ điển…':'')}</p></section>;
}
function MissionPanel({place}:{place:CityPlace}){
 const choices=cityMissions.filter(m=>m.placeId===place.id);
 const [active,setActive]=useState<CityMission|undefined>();const [turn,setTurn]=useState(0);const [feedback,setFeedback]=useState('');const [done,setDone]=useState(false);const [loading,setLoading]=useState(true);const [busy,setBusy]=useState(false);const locked=useRef(false);
 const query=new URLSearchParams(window.location.search).get('mission');
 useEffect(()=>{let live=true;void cityMissionState(place.id).then(r=>{if(!live)return;const m=cityMissions.find(m=>m.placeId===place.id&&m.id===(query??r?.id));if(m){setActive(m);setTurn(m.id===r?.id&&m.turns[r.turn]?r.turn:0);setDone(r?.id===m.id&&r.done)}}).catch(()=>{if(live)setFeedback('Không đọc được vị trí cũ. Bạn vẫn có thể bắt đầu một tình huống.')}).finally(()=>{if(live)setLoading(false)});return()=>{live=false}},[place.id,query]);
 const persist=async(m:CityMission,next:number,complete:boolean,after:()=>void)=>{
  if(locked.current)return;locked.current=true;setBusy(true);
  try{await writeCityMission(place.id,m.id,m.level,next,complete);after()}catch{setFeedback('Chưa lưu được bước này. Hãy thử lại.')}finally{locked.current=false;setBusy(false)}
 };
 const select=(m:CityMission)=>void persist(m,0,false,()=>{setActive(m);setTurn(0);setDone(false);setFeedback('')});
 const node=active?.turns[turn];
 return <section className="imm-mission"><h2>Thử sức trong tình huống</h2><div className="imm-mission-list">{choices.map(m=><button type="button" key={m.id} disabled={loading||busy} aria-pressed={active?.id===m.id} onClick={()=>select(m)}><small>HSK {m.level}</small> {m.titleVi}</button>)}</div>
 {active&&<><h3>{active.titleVi}</h3><p>{active.goalVi}</p>{!done&&node&&<><p className="imm-speaker">{node.speakerVi}</p><InteractiveReader key={active.id+turn} sourceId={'world:city-'+place.id+'-'+active.id.split(':').pop()+'-'+turn} sourceTitle={active.titleVi} level={active.level} passages={[{id:'turn-'+turn,zh:node.prompt.zh,pinyin:node.prompt.py,vi:node.prompt.vi}]}/>
 <p>Bạn sẽ nói gì?</p><div className="imm-options">{node.choices.map((c,i)=><button type="button" key={i} disabled={busy} onClick={()=>{
 if(c.next==='retry'){setFeedback(c.feedbackVi);return}
 const finish=c.next==='complete',next=typeof c.next==='number'?c.next:turn;void persist(active,next,finish,()=>{setFeedback(c.feedbackVi);setDone(finish);setTurn(next)});
 }}><span lang="zh-CN">{c.zh}</span><small>{c.py}</small><span>{c.vi}</span></button>)}</div></>}{done&&<p><strong>Đã hoàn thành tình huống.</strong> Bạn có thể chọn lại để thử một cách nói khác.</p>}</>}<p role="status">{feedback}</p></section>
}
function PlaceBook({place,onBack}:{place:CityPlace;onBack:()=>void}){
 const [object,setObject]=useState<CityObject>();const [lex,setLex]=useState<ReaderLexicon|null>(null);const [error,setError]=useState('');
 useEffect(()=>{let live=true;void loadReaderLexicon().then(v=>{if(live)setLex(v)}).catch(()=>{if(live)setError('Không tải được từ điển. Hãy mở lại trang khi có mạng.')});void visitCityPlace(place.id).catch(()=>{if(live)setError('Chưa lưu được địa điểm vừa mở.')});return()=>{live=false}},[place.id]);
 const pick=(id:string)=>{const obj=place.objects.find(o=>o.id===id);if(!obj)return;setObject(obj);void encounterCityObject(place.id,id).catch(()=>setError('Chưa lưu được lịch sử chạm đồ vật.'))};
 return <><button className="imm-back" type="button" onClick={onBack}>Về bản đồ thành phố</button><p className="imm-kicker">Nhật ký thành phố</p><h1>{place.title} <span lang="zh-CN">{place.hanzi}</span></h1><p>{place.description}</p>
 <figure><PlaceScene place={place} selected={object?.id??''} onPick={pick}/><figcaption>Chạm vào đồ vật trong tranh hoặc chọn theo số bên dưới.</figcaption></figure><div className="imm-object-list">{place.objects.map((o,i)=><button key={o.id} type="button" aria-pressed={object?.id===o.id} onClick={()=>pick(o.id)}>{i+1}. <span lang="zh-CN">{o.word}</span></button>)}</div>
 {object&&<ObjectNote key={object.id} obj={object} place={place} lexicon={lex}/>}<p role="status">{error}</p><MissionPanel place={place}/></>;
}
export function ImmersionPage(){
 const [params,setParams]=useSearchParams(), place=cityPlaceById(params.get('place'));const [resume,setResume]=useState<CityPlace>();
 useEffect(()=>{let live=true;if(!place)void cityResume().then(id=>{if(live)setResume(cityPlaceById(id??null))}).catch(()=>{});return()=>{live=false}},[place]);
 const visit=(id:string)=>setParams({place:id});
 return <article className="imm-book">{place?<PlaceBook key={place.id} place={place} onBack={()=>setParams({})}/>:<><p className="imm-kicker">Khám phá · Tiếng Trung trong đời sống</p><h1>Thành phố bên sông</h1><p>Tìm một nơi trên bản đồ, gọi tên đồ vật rồi thử trò chuyện với người ở đó.</p>
 {resume&&<button type="button" className="imm-resume" onClick={()=>visit(resume.id)}>Trở lại {resume.title.toLocaleLowerCase('vi')}</button>}
 <figure><CityAtlas onVisit={visit}/><figcaption>{cityArtCredit}</figcaption></figure><h2>Chọn địa điểm</h2><div className="imm-atlas-list">{cityPlaces.map((p,i)=><button type="button" key={p.id} onClick={()=>visit(p.id)}><small>{String(i+1).padStart(2,'0')}</small><span>{p.title}</span><span lang="zh-CN">{p.hanzi}</span></button>)}</div></>}</article>
}

