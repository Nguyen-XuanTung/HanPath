import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "@db/hanpathDb";
import { createCoverageAnalyzer, loadLearningProfile, type VocabularyCoverage } from "@domain/learningProfile";
import { loadReaderLexicon } from "@domain/reader/model";
import { loadStoryById, type StoryCatalogue } from "@infra/data/storyV3";
import { bowlSeriesId, estimatedStoryMinutes, flagshipIds, marketPaths } from "@infra/data/storyFlagships";
import { InteractiveReader } from "@ui/components/reader/InteractiveReader";

const primers:Record<string,string> = {
  [bowlSeriesId]:"Ai để bát nước trước cửa nhà mới? Nếu đang học HSK 1, bạn có thể bắt đầu với bản kể ngắn. Bản đầy đủ có chú giải và dùng cả từ, cấu trúc ngoài HSK 1.",
  "ser-07":"Ba người bạn muốn sửa bức tranh trên tường trước ngày lễ. Lời nhờ giúp đỡ mở ra câu chuyện của cả ngõ.",
  "ser-13":"Trần Minh nghe tiếng đàn lúc năm giờ. Một chiếc hộp cũ dưới mái hiên có thể giải thích âm thanh đó.",
  "ser-27":"Một lá thư không ký tên nằm trong hộp thư đêm. Người dẫn chương trình nên đọc thế nào để bảo vệ người viết?",
  "ser-22":"Từ một nửa bản đồ và lá thư ố màu, Thanh Hòa lần theo con đường buôn trà của cha.",
  "ser-30":"Trong buồng kính, một người phiên dịch phải quyết định giữ chữ hay giữ ý, mà vẫn kịp câu kế tiếp."
};
async function toolsForChapter() {
  const [profile,lexicon]=await Promise.all([loadLearningProfile(db),loadReaderLexicon()]);
  return {profile,analyze:createCoverageAnalyzer(lexicon),hasReviews:[...profile.vocabulary.values()].some(v=>v==="known")};
}
export function AdaptiveChapterNotes({sentences}:{sentences:readonly {zh:string}[]}) {
  const [coverage,setCoverage]=useState<{value:VocabularyCoverage;known:boolean}|null>(null);
  const [unavailable,setUnavailable]=useState(false);
  useEffect(()=>{
    let live=true;
    void toolsForChapter().then(({profile,analyze,hasReviews})=>{
      if(live)setCoverage({value:analyze(sentences.map(s=>s.zh),profile),known:hasReviews});
    }).catch(()=>{if(live)setUnavailable(true);});
    return ()=>{live=false;};
  },[sentences]);
  const length=sentences.map(s=>s.zh);
  return <details className="story-contents story-fit"><summary>Vốn từ và thời gian đọc</summary>
    <p>Khoảng {estimatedStoryMinutes(length)} phút đọc lượt đầu, ước tính theo 60 chữ Hán/phút, chưa tính lúc tra từ.</p>
    {unavailable ? <p>Chưa truy cập được lịch sử ôn trên thiết bị.</p> : coverage ? <>
      <p>{coverage.known ? coverage.value.knownOccurrences+" / "+coverage.value.totalOccurrences+" lượt từ có bằng chứng đã nhớ ("+coverage.value.knownPercent+"%)." : "Chưa có đủ bằng chứng ôn tập để kết luận bạn biết bao nhiêu từ trong chương này."}</p>
      <p>{coverage.value.unfamiliarForms.length} dạng từ chưa được xác nhận. Đếm trên câu tiếng Trung của bản đang mở, bỏ dấu câu. Một lượt tra hoặc mở bài không được tính là đã thuộc.</p>
      {coverage.value.unfamiliarForms.length>0 && <p lang="zh-Hans">{coverage.value.unfamiliarForms.slice(0,12).join(" · ")}</p>}
      {(coverage.value.ambiguousOccurrences>0 || coverage.value.unmappedOccurrences>0) && <small>{coverage.value.ambiguousOccurrences} lượt đa nghĩa, {coverage.value.unmappedOccurrences} lượt chưa có mục từ. Các lượt này không được tính là đã biết.</small>}
    </>:<p>Đang đối chiếu lịch sử ôn trên thiết bị.</p>}
  </details>;
}

export function AdaptiveShelf({catalogue,chapterStart}:{catalogue:StoryCatalogue;chapterStart:(ids:string[])=>string|undefined}) {
  const [scores,setScores]=useState<Record<string,VocabularyCoverage>>({});
  const [state,setState]=useState<"idle"|"loading"|"ready"|"empty"|"error">("idle");
  const books=flagshipIds.flatMap(id=>catalogue.seriesBibles.filter(b=>b.seriesId===id));
  async function compare(){
    setState("loading");setScores({});
    try {
      const {profile,analyze,hasReviews}=await toolsForChapter();
      if(!hasReviews){setState("empty");return;}
      const pairs=await Promise.all(books.map(async b=>{
        const id=chapterStart(b.chapterIds);
        const story=id && await loadStoryById(id,catalogue);
        return story ? [b.seriesId,analyze(story.sentences.map(s=>s.zh),profile)] as const : null;
      }));
      setScores(Object.fromEntries(pairs.filter(p=>p!==null)));setState("ready");
    }catch{setState("error");}
  }
  const ranked=[...books].sort((a,b)=>(scores[b.seriesId]?.knownPercent??-1)-(scores[a.seriesId]?.knownPercent??-1));
  return <section className="adaptive-books" aria-labelledby="adaptive-books-heading"><h2 id="adaptive-books-heading">Sáu truyện để theo đến chương cuối</h2>
    <p>Mỗi cấp độ một câu chuyện dài mười chương. Chọn theo tình tiết, hoặc xem chương tiếp theo có bao nhiêu từ bạn đã ôn được.</p>
    <button type="button" disabled={state==="loading"} onClick={()=>void compare()}>So độ vừa sức theo vốn từ của tôi</button>
    <p role="status">{state==="loading"?"Đang đối chiếu sáu chương trên thiết bị.":state==="empty"?"Chưa đủ lịch sử ôn. Bạn vẫn có thể chọn sách theo sở thích.":state==="error"?"Chưa so được các chương. Kiểm tra gói ngoại tuyến hoặc kết nối rồi thử lại.":state==="ready"?"Xếp theo tỷ lệ lượt từ đã có bằng chứng ghi nhớ trong chương bạn sắp đọc.":""}</p>
    <ol>{ranked.map(b=><li key={b.seriesId}><small>HSK {b.primaryHskLevel}</small><div><Link to={"/stories/"+chapterStart(b.chapterIds)}>{b.titleVi}</Link><p>{primers[b.seriesId]}</p>
    {scores[b.seriesId] && <small>{scores[b.seriesId]!.knownPercent??0}% lượt từ đã có bằng chứng ghi nhớ; {scores[b.seriesId]!.unfamiliarForms.length} dạng từ chưa xác nhận.</small>}</div></li>)}</ol>
  </section>;
}

export function MarketChoice() {
  const [pick,setPick]=useState<number|null>(null);
  const path=pick===null?null:marketPaths[pick];
  return <section className="adaptive-books"><h2>Ở chợ, bạn sẽ hỏi ai?</h2><p>Đọc một cảnh ngắn theo lựa chọn của bạn. Hai đường đều dẫn tới cuộc gặp ở chương sau.</p>
    {marketPaths.map((p,i)=><button key={p.label} type="button" aria-pressed={pick===i} onClick={()=>setPick(i)}>{p.label}</button>)}
    {path && <InteractiveReader sourceId={"story:"+bowlSeriesId+"-6:market:"+pick} sourceTitle="Chiếc bát xanh ngoài cửa: ở chợ" level={1} passages={path.passages} />}
  </section>;
}
