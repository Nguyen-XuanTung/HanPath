import type {VisualWord} from './index';
export const photos:VisualWord[]=[
['v-119','猫','māo','mèo','Ngoài trời','Cat_November_2010-1a.jpg','Alvesgaspar','CC BY-SA 3.0'],
['v-151','牛奶','niúnǎi','sữa bò','Bàn ăn',"Fresh_cow%27s_milk.jpg",'Endee n','CC BY-SA 4.0'],
['v-17','茶','chá','trà','Bàn ăn','Lipton-mug-tea.jpg','Evan-Amos','Public domain'],
['v-269','月','yuè','mặt trăng','Ngoài trời','FullMoon2010.jpg','Gregory H. Revera','CC BY-SA 3.0']
].map(([id,zh,pinyin,vi,topic,file,author,license])=>({id:id!,zh:zh!,pinyin:pinyin!,vi:vi!,topic:topic!,level:1,path:'/assets/vocab/wp_'+id+'.webp',sourceUrl:'https://commons.wikimedia.org/wiki/File:'+file,author,license,attribution:author+' ('+license+', Wikimedia Commons)'}));