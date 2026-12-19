import {db,type ContentStateRecord,type HanPathDatabase} from '@db/hanpathDb';
import type {HskLevel} from '@domain/schemas';
import {cityPlaces} from './cityPlaces';
// Separate rows for presentation cursor, witnessed objects and completed tasks, never claims of mastery.
export const placeKey=(id:string)=>'immersion:'+id;
export const missionKey=(id:string)=>'immersion-mission:'+id;
function row(key:string,contentId:string,level:HskLevel):ContentStateRecord{return {key,contentId,hskLevel:level,contentType:'playbook',collection:'immersion',consumptionStatus:'reading',practiceStatus:'none',wantRevisit:false,bookmarked:false,lastPosition:{},updatedAt:new Date().toISOString()}}
export async function visitCityPlace(id:string,database:HanPathDatabase=db){
 const key=placeKey(id);
 await database.transaction('rw',database.contentStates,async()=>{const old=await database.contentStates.get(key);await database.contentStates.put({...row(key,id,1),...old,updatedAt:new Date().toISOString()})});
}
export async function encounterCityObject(place:string,object:string,database:HanPathDatabase=db){
 const key='immersion-seen:'+place+':'+object;
 await database.contentStates.put(row(key,object,1));
}
export async function cityResume(database:HanPathDatabase=db){const rows=await database.contentStates.bulkGet(cityPlaces.map(p=>placeKey(p.id)));return rows.filter((r):r is ContentStateRecord=>!!r).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))[0]?.key.slice('immersion:'.length)}
export async function cityMissionState(place:string,database:HanPathDatabase=db){
 const current=await database.contentStates.get(placeKey(place));
 const id=current?.contentId;
 if(!id||!id.startsWith('city:'+place+':'))return;
 const progress=await database.contentStates.get(missionKey(id));return progress&&{id,turn:progress.lastPosition.sentenceIndex??0,done:progress.consumptionStatus==='read'};
}
export async function writeCityMission(place:string,id:string,level:HskLevel,turn:number,complete:boolean,database:HanPathDatabase=db){
 const key=missionKey(id);
 await database.transaction('rw',database.contentStates,async()=>{
  const old=await database.contentStates.get(key);
  await database.contentStates.put({...row(key,id,level),...old,lastPosition:{sentenceIndex:turn},consumptionStatus:complete?'read':'reading',practiceStatus:complete||old?.practiceStatus==='practiced'?'practiced':'none',updatedAt:new Date().toISOString()});
  await database.contentStates.put(row(placeKey(place),id,level));
 });
}

