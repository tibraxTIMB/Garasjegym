import {createWodEngineConfig,buildLegacyCompatibleBlock} from './wodEngine.js'
export const PLATFORM_FORMATS=['Nedteljing','EMOM','Intervall','AMRAP','Chipper','For Time','Styrke','Counter','Teknikkøving']
export const PLATFORM_EQUIPMENT=['Golv','Romaskin','Sykkel','Hengestong','Vektskiver','Manualar','Benk']
const integer=(n,min,max)=>Number.isInteger(Number(n))&&String(n).trim()!==''&&Number(n)>=min&&Number(n)<=max
export const phaseSeconds=p=>Number(p.rotations)*Number(p.seconds)+(Number(p.rotations)-1)*Number(p.transition)
export const platformSeconds=p=>p.phases.reduce((sum,x,i)=>sum+phaseSeconds(x)+(i<p.phases.length-1?Number(x.after||0):0),0)
export function platformIssue(p){
 if(!p||p.version!==1||!['individual','teams'].includes(p.mode||'individual')||p.mode==='teams'&&Number(p.people)!==4||!String(p.name||'').trim()||!Array.isArray(p.phases)||p.phases.length<1||p.phases.length>8||!integer(p.people,2,8))return 'Gje økta namn, 2–8 deltakarar og 1–8 delar.'
 for(const [i,x] of p.phases.entries()){
  if(!integer(x.seconds,5,3600)||!integer(x.transition,0,300)||!integer(x.after||0,0,600)||!integer(x.rotations,1,16)||!Array.isArray(x.stations)||x.stations.length!==Number(p.people))return 'Del '+(i+1)+': kontroller tid, rotasjonar og ein stasjon per deltakar.'
  for(const s of x.stations){
   if(!String(s.name||'').trim()||!PLATFORM_FORMATS.includes(s.format)||!PLATFORM_EQUIPMENT.includes(s.equipment)||!Array.isArray(s.items)||!s.items.length||s.items.length>12)return 'Alle stasjonar må ha namn, format og øvingar.'
   if(['EMOM','Intervall'].includes(s.format)&&(!integer(s.work,1,600)||!integer(s.rest,0,600)||Number(s.work)+Number(s.rest)>Number(x.seconds)||Number(x.seconds)%(Number(s.work)+Number(s.rest))!==0))return s.name+': stasjonstida må gå opp i heile arbeids-/kvileintervall.'
   for(const item of s.items)if(!item.exercise_id||!item.exercise_name||!['reps','s','cal','m'].includes(item.unit)||!integer(item.target,1,10000)||item.kg!==''&&item.kg!=null&&(!Number.isFinite(Number(item.kg))||Number(item.kg)<0||Number(item.kg)>500))return s.name+': vel ei katalogøving og gyldig dosering.'
  }
 }
 if(platformSeconds(p)>14400)return 'Maks fire timar.'
 return ''
}
export function platformFrame(p,elapsed){
 if(!p||p.version!==1)return null
 let t=Math.max(0,Math.floor(Number(elapsed)||0)),base=0
 for(let i=0;i<p.phases.length;i++){
  const x=p.phases[i],duration=phaseSeconds(x),after=i<p.phases.length-1?Number(x.after||0):0
  if(t>=base+duration+after&&i<p.phases.length-1){base+=duration+after;continue}
  const local=Math.max(0,t-base),finished=i===p.phases.length-1&&local>=duration,between=!finished&&local>=duration,cycle=Number(x.seconds)+Number(x.transition),turn=Math.min(Number(x.rotations)-1,Math.floor(local/cycle)),offset=local-turn*cycle,swap=!finished&&!between&&offset>=Number(x.seconds)
  const remaining=finished?0:between?duration+after-local:swap?cycle-offset:Number(x.seconds)-offset
  const cards=x.stations.map((s,j)=>{
   const interval=['EMOM','Intervall'].includes(s.format),period=Number(s.work)+Number(s.rest),index=interval?Math.floor(offset/period)%s.items.length:0,rest=interval&&offset%period>=Number(s.work)
   return {...s,index,station:j,athlete:p.mode==='teams'?((Math.floor(j/2)+turn)%2)*2+j%2:(j-turn+x.stations.length*32)%x.stations.length,nextAthlete:p.mode==='teams'?((Math.floor(j/2)+turn+1)%2)*2+j%2:(j-turn-1+x.stations.length*32)%x.stations.length,rest,remaining:finished||between||swap?0:interval?(rest?period-offset%period:Number(s.work)-offset%period):remaining}
  })
  const edge=offset===0||offset===Number(x.seconds)||cards.some(c=>['EMOM','Intervall'].includes(c.format)&&(offset%(Number(c.work)+Number(c.rest))===0||offset%(Number(c.work)+Number(c.rest))===Number(c.work)))
  return {mode:p.mode||'individual',phaseIndex:i,phaseName:x.name,turn,turns:Number(x.rotations),remaining,cards,swap,between,finished,phase:finished?'FERDIG':between?'NESTE DEL':swap?'BYTE STASJON':'ARBEID',boundary:t>0&&!finished&&(between?local===duration:swap?offset===Number(x.seconds):edge),signal:between||swap||offset===0?'station':cards.some(c=>c.rest)?'rest':'round'}
 }
 return null
}
export function counterKey(frame,station,item){return [frame.phaseIndex,frame.turn,station,item].join(':')}
export function updatePlatformCounter(old,key,delta,max=10000){return {...old,[key]:Math.max(0,Math.min(max,(Number(old[key])||0)+delta))}}
export function buildPlatformWod(plan,catalogue){
 const issue=platformIssue(plan);if(issue)throw Error(issue)
 const byId=new Map(catalogue.filter(x=>x.is_active!==false).map(x=>[x.id,x]))
 const p=JSON.parse(JSON.stringify(plan))
 p.mode=p.mode||'individual'
 const items=[]
 p.phases.forEach((phase,pi)=>phase.stations.forEach((station,si)=>station.items.forEach((item,ii)=>{
  const ex=byId.get(item.exercise_id);if(!ex)throw Error('Øvinga er ikkje lenger aktiv: '+item.exercise_name)
  item.exercise_name=ex.name
  const amount=Number(item.target),kg=item.kg===''||item.kg==null?null:Number(item.kg)
  const dose={reps:item.unit==='reps'?String(amount):'',sets:'',durationSeconds:item.unit==='s'?String(amount):'',distanceMeters:item.unit==='m'?String(amount):'',calories:item.unit==='cal'?String(amount):'',loadMode:kg===null?'none':'kg',loadKg:kg===null?'':String(kg),loadKgMen:kg===null?'':String(kg),loadKgWomen:kg===null?'':String(kg)}
  items.push({sort_order:items.length+1,exercise_id:ex.id,exercise_name:ex.name,category:ex.category,equipment:ex.equipment,body_area:ex.body_area,platform_station:[pi,si,ii],reps:item.unit==='reps'?amount:null,work_seconds:item.unit==='s'?amount:null,meters:item.unit==='m'?amount:null,calories:item.unit==='cal'?amount:null,load_mode:dose.loadMode,load_kg:kg,levels:Object.fromEntries(['rx','scaled','foundation'].map(l=>[l,{...dose}]))})
 })))
 const total=platformSeconds(p),format='Eigen økt',engine=createWodEngineConfig({participation:Number(p.people)===2?'partner':'team',collaboration:'parallel',partnerCount:Number(p.people),scoreType:'multi',scoreFields:['reps','load','time','distance','calories']})
 const schema={version:6,format,structure:'custom',library_category:'standard',duration_seconds:total,time_cap_seconds:total,time_cap_minutes:total/60,flowReporting:'sets',prescription:'rx',items,platform_studio:p,wod_engine:{...engine,blocks:[buildLegacyCompatibleBlock({format,items,durationSeconds:total,engine})]}}
 return {name:p.name.trim(),category:'main',format,duration_minutes:Math.ceil(total/60),movements:items.map(x=>x.exercise_name).join('\n'),notes:'Plattformøkt · '+p.people+' deltakarar. Felles tidsstyrt rotasjon. Registrer berre eige arbeid i treningsloggen.',is_published:false,timer_settings:{duration_seconds:total,workout_schema:schema}}
}
