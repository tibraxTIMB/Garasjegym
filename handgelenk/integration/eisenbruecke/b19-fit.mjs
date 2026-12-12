import {Buffer} from 'node:buffer'
// B19A-C: local, non-mutating FIT enrichment. No network upload or deletion.
// SET field 254 is timestamp in message 225 (unlike normal record 253).
// Profile: Garmin SetMesg, pinned catalogue E01. Reject unsupported encodings.
import catalogue from './e01-catalogue.json' with {type:'json'}
import {createHash} from 'node:crypto'
import {validateJob,matchActivity,fingerprint} from './e03-e06-sync.mjs'
const epoch=631065600
const fail=m=>{throw Error(m)}
const hash=b=>createHash('sha256').update(b).digest('hex')
export function fitCRC(b){let c=0;for(const v of b){c^=v;for(let j=0;j<8;j++)c=(c&1)?(c>>>1)^0xa001:c>>>1}return c}
function u(b,le=true){if(!b||![1,2,4].includes(b.length))fail('Missing or unsupported FIT field');return b.readUIntLE&&le?b.readUIntLE(0,b.length):b.readUIntBE(0,b.length)}
export function scanFit(p){return scanFitRecords(p,false)}
// Original-file inspection may read legacy headers. The enrichment path
// still requires the 14-byte header with CRC it is designed to rewrite.
export function scanOriginalFit(p){return scanFitRecords(p,true)}
function scanFitRecords(p,readOnly){
 if(!Buffer.isBuffer(p)||p.length<14||p.length>32*1024*1024)fail('Invalid FIT header or CRC')
 const headerSize=p[0]
 if((headerSize!==14&&(!readOnly||headerSize!==12))||p.length<headerSize+2||
  p.toString('ascii',8,12)!=='.FIT'||p.readUInt32LE(4)+headerSize+2!==p.length||
  fitCRC(p)!==0||
  (headerSize===14&&(!readOnly||p.readUInt16LE(12)!==0)&&fitCRC(p.subarray(0,14))!==0))fail('Invalid FIT header or CRC')
 let i=headerSize,end=p.length-2;const defs=new Map(),rows=[]
 const take=n=>{if(!Number.isInteger(n)||n<0||i+n>end)fail('Truncated FIT');const v=p.subarray(i,i+n);i+=n;return v}
 while(i<end){
  const pos=i,h=take(1)[0],local=h&15
  if(h&128||h&16||(!(h&64)&&(h&32)))fail('Unsupported FIT record header')
  if(h&64){
   const d=take(5),le=d[1]===0
   if(d[0]!==0||d[1]>1)fail('Unsupported FIT architecture')
   const global=u(d.subarray(2,4),le),fields=[],dev=[]
   for(let j=0;j<d[4];j++){const f=take(3);if(!f[1]||fields.some(x=>x[0]===f[0]))fail('Invalid field definition');fields.push([...f])}
   if(h&32){const n=take(1)[0];for(let j=0;j<n;j++){const f=take(3);if(!f[1])fail('Invalid developer field');dev.push([...f])}}
   const def={global,le,fields,dev,raw:p.subarray(pos,i)};defs.set(local,def);rows.push({pos,end:i,local,global,definition:true,raw:def.raw})
  }else{
   const d=defs.get(local);if(!d)fail('Undefined FIT local message')
   const fields=new Map(),dev=new Map()
   for(const [n,size] of d.fields)fields.set(n,take(size))
   for(const [n,size,k] of d.dev)dev.set(k+':'+n,take(size))
   rows.push({pos,end:i,local,global:d.global,fields,dev,le:d.le,raw:p.subarray(pos,i)})
  }
 }
 return rows
}
export function mapMeasuredSets(job){
 validateJob(job)
 if(job.identitySource!=='watch')fail('Measured watch identity required')
 const seen=new Set(),sets=job.sets.map(s=>{
  const m=catalogue.rows.find(r=>r.exerciseId===s.exerciseId&&r.status==='exact')
  if(!m||m.mapping.category!==s.fitCategory||m.mapping.subtype!==s.fitSubtype)fail('Exercise mapping requires review')
  const t=s.timing
  if(!Number.isInteger(t?.offset_seconds)||!Number.isInteger(t?.duration_seconds)||t.offset_seconds<0||t.duration_seconds<1||t.duration_seconds>3600)fail('Measured set timing required')
  if(s.kg!=null&&(!Number.isInteger(s.kg*16)||s.kg*16>=65535))fail('Weight not exactly representable in FIT')
  if(seen.has(s.setId))fail('Duplicate set');seen.add(s.setId)
  return {id:s.setId,name:m.name,reps:s.reps,kg:s.kg??null,category:m.mapping.categoryCode,subtype:m.mapping.subtypeCode,start:t.offset_seconds,duration:t.duration_seconds}
 }).sort((a,b)=>a.start-b.start)
 let last=0;for(const s of sets){if(s.start<last||s.start+s.duration>job.timerSeconds+1)fail('Overlapping or out-of-session set');last=s.start+s.duration}
 return sets
}
const layout=[[254,4,134],[0,4,134],[3,2,132],[4,2,132],[5,1,2],[6,4,134],[7,2,132],[8,2,132],[9,2,132],[10,2,132]]
function encodeSet(s,start,index){
 const def=Buffer.from([0x4f,0,0,225,0,layout.length,...layout.flat()])
 const data=Buffer.alloc(26);data[0]=15;data.writeUInt32LE(start+s.start+s.duration,1);data.writeUInt32LE(s.duration*1000,5);data.writeUInt16LE(s.reps??65535,9);data.writeUInt16LE(s.kg==null?65535:s.kg*16,11);data[13]=s.rest?0:1;data.writeUInt32LE(start+s.start,14);data.writeUInt16LE(s.category??65535,18);data.writeUInt16LE(s.subtype??65535,20);data.writeUInt16LE(s.kg==null?65535:1,22);data.writeUInt16LE(index,24)
 return Buffer.concat([def,data])
}
export function buildFitCandidate(original,job,{expectedOriginalSHA256}={}){
 if(!/^[a-f0-9]{64}$/.test(expectedOriginalSHA256??'')||hash(original)!==expectedOriginalSHA256)fail('Original FIT digest mismatch')
 const sets=mapMeasuredSets(job),rows=scanFit(original),data=rows.filter(r=>!r.definition)
 if(data.some(r=>r.global===225))fail('Original already contains native sets')
 const sessions=data.filter(r=>r.global===18),ids=data.filter(r=>r.global===0)
 if(sessions.length!==1||ids.length!==1||u(ids[0].fields.get(0),ids[0].le)!==4)fail('Expected single activity session')
 const ss=sessions[0],f=n=>u(ss.fields.get(n),ss.le),start=f(2)
 if(f(5)!==10||f(6)!==20||Math.abs(start+epoch-job.startedAtEpoch)>1||Math.abs(f(8)/1000-job.timerSeconds)>1)fail('FIT session identity mismatch')
 // Cross-check performed sets against the actual watch developer summary. Unknown or truncated summaries are blocked.
 const desc=data.filter(r=>r.global===206)
 const getText=b=>b?.toString('utf8').split('\0')[0].trim()
 const summaryDesc=desc.filter(r=>getText(r.fields.get(3))==='GG exercise sets')
 if(summaryDesc.length!==1)fail('Missing unique HANDGELENK set summary definition')
 const sd=summaryDesc[0],key=u(sd.fields.get(0),sd.le)+':'+u(sd.fields.get(1),sd.le)
 const summary=getText(ss.dev.get(key)),expected=sets.map(s=>s.name+' '+s.reps+'x'+(s.kg==null?'':s.kg.toFixed(2))+';').join(' ')
 if(summary!==expected)fail('Watch set summary differs from GG job; review required')
 const records=data.filter(r=>r.global===20)
 if(!records.length)fail('No original sensor records')
 let last=-1
 for(const r of records){r.timestamp=u(r.fields.get(253),r.le);if(r.timestamp<last||r.timestamp===0xffffffff)fail('Non-chronological sensor records');last=r.timestamp}
 const events=[];let prev=null
 for(const s of sets){if(prev!==null&&s.start>prev)events.push({rest:true,start:prev,duration:s.start-prev});events.push(s);prev=s.start+s.duration}
 const inserts=new Map()
 for(let n=0;n<events.length;n++){
  const s=events[n],target=start+s.start+s.duration
  const at=records.find(r=>r.timestamp>=target)
  if(!at||records[0].timestamp>target)fail('Set outside measured sensor coverage')
  const prior=rows.filter(r=>r.definition&&r.local===15&&r.pos<at.end).at(-1)
  const extra=Buffer.concat([encodeSet(s,start,n),...(prior?[prior.raw]:[])])
  inserts.set(at.end,[...(inserts.get(at.end)??[]),extra])
 }
 const payload=Buffer.concat(rows.flatMap(r=>[r.raw,...(inserts.get(r.end)??[])])),head=Buffer.from(original.subarray(0,14))
 head.writeUInt32LE(payload.length,4);head.writeUInt16LE(fitCRC(head.subarray(0,12)),12)
 const prefix=Buffer.concat([head,payload]),crc=Buffer.alloc(2);crc.writeUInt16LE(fitCRC(prefix));const fit=Buffer.concat([prefix,crc])
 const decoded=scanFit(fit).filter(r=>!r.definition)
 const preserved=decoded.filter(r=>r.global!==225)
 if(preserved.length!==data.length||preserved.some((r,i)=>!r.raw.equals(data[i].raw)||r.global!==data[i].global))fail('Original records changed')
 const native=decoded.filter(r=>r.global===225)
 if(native.length!==events.length||native.some((r,i)=>u(r.fields.get(10))!==i||u(r.fields.get(5))!==(events[i].rest?0:1)))fail('SET verification failed')
 return {fit,report:{originalSHA256:hash(original),candidateSHA256:hash(fit),jobDigest:fingerprint(job),originalDataRecords:data.length,activeSets:sets.length,restSets:events.length-sets.length,repetitions:sets.reduce((n,s)=>n+s.reps,0),mode:'local-candidate-only',uploadAllowed:false}}
}
// B19D: injected, authorized download adapter only. No guessed Garmin endpoint.
// B19E: deliberately does not upload, replace, shift or delete any activity.
export async function prepareFit({reader,downloadOriginal,job}){
 mapMeasuredSets(job)
 const match=matchActivity(job,await reader.list(job))
 if(match.status!=='matched')return {status:match.status}
 const detail=await reader.get(match.activityId)
 if(String(detail?.activityId)!==match.activityId||matchActivity(job,[detail]).status!=='matched')return {status:'activity-changed'}
 if(typeof downloadOriginal!=='function')return {status:'authorized-original-download-required',activityId:match.activityId}
 const original=await downloadOriginal(match.activityId)
 if(!Buffer.isBuffer(original))fail('Expected original FIT bytes')
 const result=buildFitCandidate(original,job,{expectedOriginalSHA256:hash(original)})
 return {status:'local-review-required',activityId:match.activityId,...result}
}
