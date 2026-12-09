import { hsk1GapScenes } from './hsk1GapScenes';
import { hsk2GapScenes } from './hsk2GapScenes';
import { hsk1ContextScenes } from './hsk1ContextScenes';
import { hsk2ContextEven } from './hsk2ContextEven';
import { hsk2ContextOdd } from './hsk2ContextOdd';
import { hsk1ScenesEven } from './hsk1ScenesEven';
import { hsk1ScenesOdd } from './hsk1ScenesOdd';
import { hsk2Scenes } from './hsk2Scenes';
import { upperScenes } from './upperScenes';
import { hsk1Expansion } from './hsk1Expansion';
import { hsk2Expansion } from './hsk2Expansion';
import { beginnerSupplement } from './beginnerSupplement';
import { beginnerCoverageVisuals } from './beginnerCoverage';
import { upperCoverage } from './upperCoverage';
import { beginnerDiagrams } from './beginnerDiagrams';
import { conceptDiagrams } from './conceptDiagrams';
import { photos } from './photos';
export interface VisualWord { id:string; zh:string; pinyin:string; vi:string; level:number; path:string; topic:string; captionRequired?:boolean; assetPath?:string; sourceUrl?:string; author?:string; license?:string; note?:string; attribution?:string }
// Original line drawings in a 64 x 64 viewport. No third-party drawing data.
const lines: [string,string,string,string,number,string,string][]=[
['v-308','本子','běnzi','quyển vở',2,'Góc học','M15 8 H50 V55 H15 Z M21 8 V55 M27 22 H43 M27 30 H43 M12 15 H18 M12 24 H18 M12 33 H18 M12 42 H18'],
['v-321','床','chuáng','giường',2,'Trong nhà','M7 13 V52 M7 39 H57 V52 M10 28 H25 Q28 18 39 24 L54 28 Q58 29 57 37 H7 M11 23 Q17 17 23 23 Q22 27 11 26 Z'],
['v-358','花','huā','bông hoa',2,'Ngoài trời','M32 53 V30 M31 45 Q18 45 16 36 Q25 35 31 43 M33 41 Q41 30 49 32 Q47 42 33 43 M27 22 Q15 18 20 12 Q24 8 28 13 Q30 1 36 8 L38 13 Q49 7 49 15 Q51 19 42 23 Q49 30 42 32 Q37 34 33 28 Q24 36 21 29 Q19 26 27 22 Z'],
['v-387','篮球','lánqiú','quả bóng rổ',2,'Ngoài trời','M8 32 A24 24 0 1 0 56 32 A24 24 0 1 0 8 32 M8 32 H56 M32 8 V56 M15 15 Q39 32 15 49 M49 15 Q25 32 49 49'],
['v-400','门','mén','cửa',2,'Trong nhà','M11 56 V7 H53 V56 M17 54 V13 H47 V54 Z M39 34 H43'],
['v-434','手表','shǒubiǎo','đồng hồ đeo tay',2,'Trong nhà','M22 18 L25 4 H39 L42 18 M22 46 L25 60 H39 L42 46 M16 32 A16 16 0 1 0 48 32 A16 16 0 1 0 16 32 M32 21 V32 L39 36'],
['v-435','书包','shūbāo','ba lô đi học',2,'Góc học','M24 13 Q24 2 32 4 Q40 3 40 13 M13 27 Q13 12 26 12 H38 Q51 13 51 27 V53 H13 Z M21 38 H43 V49 H21 Z M18 28 H46'],
['v-483','鱼','yú','con cá',2,'Ngoài trời','M9 33 Q25 9 46 29 L59 18 V45 L46 36 Q27 54 9 33 Z M20 28 L21 29 M36 23 Q28 13 25 16 L28 23'],
['v-9','杯子','bēizi','cốc',1,'Bàn ăn','M13 16 H43 V40 Q43 51 29 51 Q13 51 13 40 Z M44 22 H49 Q60 23 53 34 Q51 37 44 37 M9 55 H49'],
['v-295','桌子','zhuōzi','bàn',1,'Góc học','M6 25 H58 V32 H6 Z M12 33 V53 H17 V33 M48 33 V53 H53 V33'],
['v-159','苹果','píngguǒ','táo',1,'Bàn ăn','M32 23 Q15 11 10 30 Q7 46 21 54 Q26 57 32 53 Q41 58 48 51 Q62 34 52 23 Q44 15 32 23 Z M32 23 Q30 13 35 8 M35 17 Q39 6 50 8 Q47 17 35 17'],
['v-190','书','shū','sách',1,'Góc học','M6 13 Q20 10 32 18 Q44 10 58 13 V48 Q45 45 32 53 Q18 45 6 48 Z M32 18 V53'],
['v-741','筷子','kuàizi','đũa',3,'Bàn ăn','M11 53 L41 9 L44 11 L12 54 Z M22 55 L50 13 L53 15 L23 56 Z'],
['v-792','盘子','pánzi','đĩa',3,'Bàn ăn','M5 32 A27 13 0 1 0 59 32 A27 13 0 1 0 5 32 Z M14 32 A18 7 0 1 0 50 32 A18 7 0 1 0 14 32 Z'],
['v-869','碗','wǎn','bát',3,'Bàn ăn','M4 25 Q32 14 60 25 Q55 48 38 49 L38 53 H26 V49 Q8 45 4 25 Z M4 25 Q32 36 60 25'],
['v-842','树','shù','cây',3,'Ngoài trời','M29 55 V39 Q14 46 12 34 Q5 26 16 21 Q15 11 25 13 Q32 2 40 13 Q52 10 52 22 Q63 32 51 37 Q46 43 35 38 V55 Z'],
['v-823','山','shān','núi',3,'Ngoài trời','M3 51 L23 16 L36 37 L43 25 L61 51 Z M18 25 L23 28 L27 23'],
['v-849','太阳','tàiyáng','mặt trời',3,'Ngoài trời','M18 32 A14 14 0 1 0 46 32 A14 14 0 1 0 18 32 M32 4 V12 M32 52 V60 M4 32 H12 M52 32 H60 M12 12 L18 18 M46 46 L52 52 M12 52 L18 46 M46 18 L52 12']
];
export const visuals:VisualWord[]=lines.map(([id,zh,pinyin,vi,level,topic,path])=>({id,zh,pinyin,vi,level,topic,path})).concat(conceptDiagrams, beginnerDiagrams);
// These scenes were accepted only with their teaching captions, not as standalone quiz prompts.
const approvedGapIds = new Set([
  11,14,31,47,53,59,66,71,73,74,75,82,85,87,89,91,96,103,120,121,123,131,135,147,149,155,165,166,179,185,199,207,211,219,220,225,231,237,239,241,249,261,287,289,299,
  1,3,27,45,51,63,69,79,105,133,142,143,152,153,154,156,158,163,187,215,233,235,247,265,293,
  304,342,398,404,410,412,436,
  302,306,312,328,336,340,382,388,394,406,414,418,422,428,432,440,452,456,462,474,488,494,496,
].map(id => 'v-' + id));
const approvedGapScenes = [...hsk1GapScenes, ...hsk2GapScenes]
  .filter(w => approvedGapIds.has(w.id))
  .map(w => ({ ...w, captionRequired: true }));
export const visualCatalog: readonly VisualWord[] = [...visuals, ...photos, ...beginnerCoverageVisuals, ...beginnerSupplement, ...upperCoverage, ...hsk1Expansion, ...hsk2Expansion, ...hsk1ScenesEven, ...hsk1ScenesOdd, ...hsk2Scenes, ...upperScenes, ...hsk1ContextScenes, ...hsk2ContextEven, ...hsk2ContextOdd, ...approvedGapScenes];
export async function loadVisualLevel(level:number){return visualCatalog.filter(w=>w.level===level)}
export function choicesFor(word:VisualWord,pool:VisualWord[]){const unique=[word,...pool.filter(w=>w.id!==word.id)].filter((w,i,a)=>a.findIndex(x=>x.zh===w.zh)===i).slice(0,3);const n=Number(word.id.slice(2))%unique.length;return [...unique.slice(n),...unique.slice(0,n)]}
