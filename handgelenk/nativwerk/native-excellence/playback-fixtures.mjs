// PRÜFWERK P06 — deterministic synthetic FIT Activity files, never real user data.
// Only for simulator sensor playback. No upload, no native SET claims.
import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
const require=createRequire(new URL('../../../v2/package.json',import.meta.url))
const {Encoder,Profile}=await import(require.resolve('@garmin/fitsdk'))
const start=Date.UTC(2026,0,1,12)
export const scenarios=['strength','interval']
export function expectedSamples(kind){
 if(!scenarios.includes(kind))throw Error('Unknown synthetic scenario')
 return Array.from({length:120},(_,i)=>{
  // Deliberate absence, not zero bpm. Test how playback and the app handle gaps;
  // the simulator might retain its previous sensor state, so verify independently.
  const heartRate=i>=45&&i<55?null:kind==='strength'?i<20?90+i:i<45?110+Math.floor((i-20)/2):i<85?135-Math.floor((i-55)/2):100: i%30<20?115+(i%30):135-(i%30-20)*2
  return {second:i,heartRate}
 })
}
export function makePlayback(kind){
 const samples=expectedSamples(kind),enc=new Encoder(),N=Profile.MesgNum
 const stamp=i=>new Date(start+i*1000)
 const end=stamp(120),sport='training',subSport=kind==='strength'?'strengthTraining':'cardioTraining'
 const put=(n,d)=>enc.onMesg(n,d)
 put(N.FILE_ID,{type:'activity',manufacturer:'development',product:1,timeCreated:stamp(0)})
 put(N.EVENT,{timestamp:stamp(0),event:'timer',eventType:'start',eventGroup:0})
 for(const s of samples){
  const r={timestamp:stamp(s.second)}
  if(s.heartRate!==null)r.heartRate=s.heartRate
  put(N.RECORD,r)
 }
 put(N.EVENT,{timestamp:end,event:'timer',eventType:'stopAll',eventGroup:0})
 const valid=samples.filter(s=>s.heartRate!==null).map(s=>s.heartRate)
 const summary={timestamp:end,startTime:stamp(0),totalElapsedTime:120,totalTimerTime:120,sport,subSport,avgHeartRate:Math.round(valid.reduce((a,b)=>a+b,0)/valid.length),maxHeartRate:Math.max(...valid)}
 put(N.LAP,{...summary,messageIndex:0,event:'lap',eventType:'stop'})
 put(N.SESSION,{...summary,messageIndex:0,event:'session',eventType:'stop',firstLapIndex:0,numLaps:1})
 put(N.ACTIVITY,{timestamp:end,totalTimerTime:120,numSessions:1,type:'manual',event:'activity',eventType:'stop'})
 return enc.close()
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const out=process.argv[2]
 if(!out)throw Error('Specify a local test output directory')
 mkdirSync(out,{recursive:true})
 for(const kind of scenarios){
  writeFileSync(join(out,kind+'.fit'),makePlayback(kind))
  writeFileSync(join(out,kind+'.json'),JSON.stringify({synthetic:true,kind,start:new Date(start).toISOString(),expected:expectedSamples(kind)},null,2))
 }
}
