import { useState } from 'react';
import { visuals } from '../../../domain/visualLearning';

const spots = [
  { id: 'v-295', x: 0, y: 49, width: 100, height: 48, example: '这是我的桌子。', meaning: 'Đây là bàn của tôi.' },
  { id: 'v-190', x: 38, y: 32, width: 31, height: 23, example: '书在桌子上。', meaning: 'Sách ở trên bàn.' },
  { id: 'v-9', x: 15, y: 26, width: 22, height: 29, example: '杯子在书的左边。', meaning: 'Cốc ở bên trái quyển sách.' },
  { id: 'v-159', x: 71, y: 30, width: 20, height: 24, example: '苹果在书的右边。', meaning: 'Quả táo ở bên phải quyển sách.' },
];

export function DeskScene() {
  const [selected,setSelected]=useState('');
  const chosen=visuals.find(w=>w.id===selected);
  const detail=spots.find(s=>s.id===selected);
  return <section aria-label="Tranh tương tác: bàn học">
    <h3>Trên bàn học có gì?</h3><p>Chạm vào vật trong tranh hoặc dùng phím Tab rồi Enter để tra từ.</p>
    <div style={{position:'relative',maxWidth:540,aspectRatio:'16 / 10',border:'1px solid currentColor',borderRadius:12,overflow:'hidden',background:'linear-gradient(#f2f1e9 0 72%,#ded7c5 72%)',color:'#243831'}}>
      {spots.map(s=>{const w=visuals.find(v=>v.id===s.id)!;return <button key={w.id} type="button" title={w.vi} aria-label={'Tra từ: '+w.vi} aria-pressed={selected===w.id} onClick={()=>setSelected(w.id)} style={{position:'absolute',left:s.x+'%',top:s.y+'%',width:s.width+'%',height:s.height+'%',padding:0,border:0,background:'transparent',color:selected===w.id?'#893913':'inherit',cursor:'pointer'}}>
        <svg aria-hidden="true" viewBox={s.id==='v-295'?'5 24 54 31':'5 5 54 54'} width="100%" height="100%" preserveAspectRatio={s.id==='v-295'?'none':'xMidYMid meet'}><path d={w.path} stroke="currentColor" fill="none" strokeWidth={s.id==='v-295'?1:2.5} strokeLinejoin="round" strokeLinecap="round"/></svg>
      </button>})}
    </div>
    <p aria-live="polite">{chosen&&detail?<><strong lang="zh-Hans">{chosen.zh}</strong> · {chosen.pinyin} · {chosen.vi}<br/><span lang="zh-Hans">{detail.example}</span> · {detail.meaning}</>:'Chưa chọn đồ vật.'}</p>
  </section>
}