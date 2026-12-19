import {it,expect} from 'vitest';
import {HanPathDatabase} from '@db/hanpathDb';
import {exportBackup,importBackup} from '@db/backup';
import {cityMissionState,cityResume,encounterCityObject,missionKey,visitCityPlace,writeCityMission} from '@domain/immersion/progress';
it('backs up the actual place and mission branch without turning a visit into mastery',async()=>{
 const id=crypto.randomUUID();const a=new HanPathDatabase('city_a_'+id),b=new HanPathDatabase('city_b_'+id);
 try{
 await visitCityPlace('restaurant',a);await encounterCityObject('restaurant','menu',a);
 expect(await a.fsrsCards.count()).toBe(0);
 await writeCityMission('restaurant','city:restaurant:noodles',1,2,false,a);
 expect(await cityMissionState('restaurant',a)).toEqual({id:'city:restaurant:noodles',turn:2,done:false});
 await importBackup(JSON.parse(JSON.stringify(await exportBackup(a))),b);
 expect(await cityResume(b)).toBe('restaurant');
 expect(await cityMissionState('restaurant',b)).toEqual({id:'city:restaurant:noodles',turn:2,done:false});
 await writeCityMission('restaurant','city:restaurant:noodles',1,2,true,b);
 expect((await cityMissionState('restaurant',b))?.done).toBe(true);
 await writeCityMission('restaurant','city:restaurant:noodles',1,0,false,b);
 expect((await cityMissionState('restaurant',b))?.done).toBe(false);
 expect((await b.contentStates.get(missionKey('city:restaurant:noodles')))?.practiceStatus).toBe('practiced');
 expect(await b.fsrsCards.count()).toBe(0);
 }finally{await a.delete();await b.delete()}
});

