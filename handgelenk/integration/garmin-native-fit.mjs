// GARMIN NATIV: non-destructive enrichment of an original single-session FIT activity.
// SDK injected by caller; use the pinned official Garmin SDK. All actual sensor
// records and original FIT messages are preserved byte-for-byte.
import {projectGarminSets} from './garmin-native-projection.mjs';
const fail = msg => {throw new Error(msg)};
export function fitCrc(bytes) {
 let crc=0;
 for(const b of bytes){crc^=b;for(let i=0;i<8;i++)crc=(crc&1)?(crc>>>1)^0xa001:crc>>>1;}
 return crc;
}
const asBytes = b => b instanceof Uint8Array ? b : new Uint8Array(b);
function decode(sdk,bytes) {
 const d=new sdk.Decoder(sdk.Stream.fromByteArray(Array.from(bytes)));
 if(!d.checkIntegrity())fail('FIT integrity failed');
 const {messages,errors}=d.read({convertTypesToStrings:false,convertDateTimesToDates:false});
 if(errors.length)fail('FIT decoder reported errors');
 return messages;
}
function scan(bytes) {
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength), h=bytes[0];
 if(![12,14].includes(h)||bytes.length<h+2||String.fromCharCode(...bytes.slice(8,12))!=='.FIT')fail('Unsupported FIT header');
 const end=h+v.getUint32(4,true);
 if(end+2!==bytes.length)fail('Truncated or chained FIT');
 if(fitCrc(bytes.subarray(0,end))!==v.getUint16(end,true))fail('Bad file CRC');
 if(h===14&&v.getUint16(12,true)!==0&&fitCrc(bytes.subarray(0,12))!==v.getUint16(12,true))fail('Bad header CRC');
 const defs=new Map(), used=new Set(), messages=[];
 let p=h;
 const need=n=>{if(p+n>end)fail('Truncated FIT record')};
 while(p<end){
  const start=p,header=bytes[p++], compressed=!!(header&128);
  const local=compressed?(header>>5)&3:header&15;
  used.add(local);
  if(!compressed&&(header&64)){
   need(5);const arch=bytes[p+1];if(arch>1)fail('Unknown FIT architecture');
   const global=v.getUint16(p+2,arch===0),n=bytes[p+4];p+=5;need(n*3);
   let size=0,first=null;
   for(let i=0;i<n;i++){const field=bytes[p],len=bytes[p+1];if(i===0)first={field,len};size+=len;p+=3;}
   if(header&32){need(1);const dev=bytes[p++];need(dev*3);for(let i=0;i<dev;i++){size+=bytes[p+1];p+=3;}}
   defs.set(local,{global,size,first});
  }else{
   const d=defs.get(local);if(!d)fail('Data without definition');
   let size=d.size;
   if(compressed){if(d.first?.field!==253||d.first?.len!==4)fail('Unsupported compressed timestamp definition');size-=4;}
   need(size);p+=size;messages.push({global:d.global,start,end:p,compressed});
  }
 }
 return {h,end,used,messages};
}
const uint=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
function encodeSets(sets,local,sdk,start,end) {
 const fields=[[254,4,0x86],[0,4,0x86],[3,2,0x84],[4,2,0x84],[5,1,0x02],[6,4,0x86],[7,2,0x84],[8,2,0x84],[10,2,0x84]];
 const size=fields.reduce((n,f)=>n+f[1],0), def=Uint8Array.from([64|local,0,0,225,0,fields.length,...fields.flat()]);
 const bytes=new Uint8Array(def.length+sets.length*(size+1));bytes.set(def);
 const view=new DataView(bytes.buffer);let p=def.length,lastEnd=start;
 for(const [i,{message:m}] of sets.entries()){
  const c=m.category?.[0],sub=m.categorySubtype?.[0], category=sdk.Profile.types.exerciseCategory[c];
  if(!uint(c,65533)||!uint(sub,65534)||!category||!Object.hasOwn(sdk.Profile.types[category+'ExerciseName']??{},sub))fail('Unknown native exercise code');
  const w=m.weight==null?65535:m.weight*16, duration=m.duration*1000;
  if(!uint(w,65535)||(m.weight!=null&&w===65535)||!uint(duration,4294967294)||duration===0||
     !uint(m.repetitions,65534)||m.repetitions===0||!uint(m.startTime,4294967294)||!uint(m.timestamp,4294967294)||
     m.startTime<lastEnd||m.timestamp<=m.startTime||m.timestamp>end||m.duration>m.timestamp-m.startTime+1)fail('Set timing, repetition or weight cannot be represented exactly');
  lastEnd=m.timestamp;bytes[p++]=local;
  for(const [value,len] of [[m.timestamp,4],[duration,4],[m.repetitions,2],[w,2],[1,1],[m.startTime,4],[c,2],[sub,2],[i,2]]){
   if(len===4)view.setUint32(p,value,true);else if(len===2)view.setUint16(p,value,true);else view.setUint8(p,value);p+=len;
  }
 }
 return bytes;
}
export function enrichActivityFit(original,log,{sdk,approvedByExerciseId,observedTiming,activityStartFit,activityEndFit,originalNotImported=false,allowPartial=false}={}) {
 if(!sdk?.Decoder||!sdk?.Profile)fail('Official Garmin SDK required');
 if(originalNotImported!==true)fail('Confirm original activity has not already been imported/synced');
 if(!log?.id)fail('Saved GG activity identity required');
 const src=asBytes(original), parsed=scan(src), before=decode(sdk,src);
 if(before.fileIdMesgs?.length!==1||before.fileIdMesgs[0].type!==4||before.sessionMesgs?.length!==1||before.activityMesgs?.length!==1)fail('Expected a single FIT activity');
 if(before.setMesgs?.length)fail('Activity already has native sets; do not duplicate');
 const session=before.sessionMesgs[0],start=session.startTime,end=session.timestamp;
 if(session.sport!==10||session.subSport!==20)fail('Original activity must use native strength classification');
 if(!uint(start,4294967294)||!uint(end,4294967294)||end<=start||activityStartFit!==start||activityEndFit!==end)fail('Original FIT activity does not match recorded GG session bounds');
 const {sets,issues}=projectGarminSets(log,{approvedByExerciseId,observedTiming});
 if(!sets.length||sets.length>65534)fail('No valid native sets');
 if(issues.length&&!allowPartial)fail('Review omitted sets before exporting a partial activity');
 const ids=new Set();for(const s of sets){if(!s.sourceSetId||ids.has(s.sourceSetId))fail('Missing or duplicate source set identity');ids.add(s.sourceSetId);}
 const local=Array.from({length:16},(_,i)=>i).find(i=>!parsed.used.has(i));
 if(local===undefined)fail('No unused local FIT message slot; original left intact');
 const summaries=parsed.messages.filter(m=>m.global===18);
 if(summaries.length!==1)fail('Expected one session summary');
 const insert=summaries[0].start;
 if(parsed.messages.some(m=>m.start>=insert&&(m.compressed||m.global===20||m.global===19)))fail('Unsupported summary order; original left intact');
 const extra=encodeSets(sets,local,sdk,start,end),out=new Uint8Array(src.length+extra.length);
 out.set(src.subarray(0,insert));out.set(extra,insert);out.set(src.subarray(insert,parsed.end),insert+extra.length);
 const view=new DataView(out.buffer);view.setUint32(4,parsed.end-parsed.h+extra.length,true);
 if(parsed.h===14)view.setUint16(12,fitCrc(out.subarray(0,12)),true);
 view.setUint16(out.length-2,fitCrc(out.subarray(0,-2)),true);
 const after=decode(sdk,out);
 if(after.setMesgs?.length!==sets.length)fail('Native set round-trip mismatch');
 for(const [i,m] of after.setMesgs.entries()){
  const expected=sets[i].message;
  if(m.repetitions!==expected.repetitions||m.category?.[0]!==expected.category[0]||m.categorySubtype?.[0]!==expected.categorySubtype[0]||
    m.weight!==expected.weight||m.startTime!==expected.startTime||m.timestamp!==expected.timestamp||m.duration!==expected.duration)fail('Native set round-trip value mismatch');
 }
 for(const [key,value] of Object.entries(before))if(key!=='setMesgs'&&JSON.stringify(value)!==JSON.stringify(after[key]))fail('Original activity data changed: '+key);
 return {bytes:out,issues,exportedSets:sets.length,sourceLogId:log.id};
}
