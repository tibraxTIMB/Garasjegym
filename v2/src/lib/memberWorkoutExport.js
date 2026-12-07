import {readableMemberTables} from './memberWorkoutSummary.js'
import {historyTables} from './memberWodHistory.js'
// PC-only admin export. Existing authenticated RLS remains authoritative.
import {exportAllowed,validateExportRange} from './exportwerk.js'
import {isIndividualPerformance,isUsablePerformedSet,recordedSetsWithStatus,performanceSnapshot} from './performanceEvidence.js'
export async function assertMemberExportAdmin(client,actor){
 const {data,error}=await client.auth.getUser()
 if(error||!actor?.id||data?.user?.id!==actor.id||!exportAllowed(actor))throw Error('Eksport krev aktiv administrator.')
 const [p,r]=await Promise.all([client.from('profiles').select('id,role,active,membership_status').eq('id',actor.id).single(),client.rpc('is_admin')])
 if(p.error||p.data?.id!==actor.id||!exportAllowed(p.data)||r.error||r.data!==true)throw Error('Administratortilgangen er endra.')
}
async function exactPages(build,max){
 const rows=[],seen=new Set();let total=null
 for(let i=0;;i+=200){
  const r=await build().order('id',{ascending:true}).range(i,i+199)
  if(r.error)throw r.error
  if(!Number.isInteger(r.count)||r.count<0||!Array.isArray(r.data)||r.data.length>200)throw Error('Kunne ikkje stadfesta fullstendig utval.')
  if(total===null)total=r.count
  if(total!==r.count||total>max)throw Error('Utvalet er endra eller for stort. Vel kortare tidsrom og hent på nytt.')
  for(const row of r.data){if(!row.id||seen.has(row.id))throw Error('Utvalet er endra. Hent på nytt.');seen.add(row.id);rows.push(row)}
  if(rows.length===total)return rows
  if(rows.length>total||r.data.length!==200)throw Error('Ufullstendig eksport. Ingen fil er laga.')
 }
}
const chunks=xs=>Array.from({length:Math.ceil(xs.length/50)},(_,i)=>xs.slice(i*50,i*50+50))
export async function listExportMembers(client,actor){
 await assertMemberExportAdmin(client,actor)
 const rows=await exactPages(()=>client.from('profiles').select('id,display_name,active,membership_status',{count:'exact'}),5000)
 await assertMemberExportAdmin(client,actor)
 return rows.sort((a,b)=>String(a.display_name||'').localeCompare(String(b.display_name||''),'nn-NO'))
}
export async function loadMemberWorkoutExport(client,actor,{member='all',from=null,to=null}={}){
 if((from===null)!==(to===null))throw Error('Vel heile historikken eller begge datoane.')
 if(from!==null)validateExportRange(from,to)
 await assertMemberExportAdmin(client,actor)
 const members=await listExportMembers(client,actor)
 const selected=member==='all'?members:members.filter(m=>m.id===member)
 if(!selected.length)throw Error('Vel ein registrert brukar.')
 const ids=new Set(selected.map(m=>m.id))
 const logs=await exactPages(()=>{let q=client.from('workout_logs').select('id,member_id,source_wod_id,title,workout_date,format,score_rounds,score_reps,score_time_seconds,score_load_kg,score_calories,score_distance,score_unit,result_data',{count:'exact'});if(member!=='all')q=q.eq('member_id',member);if(from!==null)q=q.gte('workout_date',from).lte('workout_date',to);return q},10000)
 if(logs.some(l=>!ids.has(l.member_id)))throw Error('Økt utan stadfesta medlemskopling. Eksport stoppa.')
 const exercises=[],sets=[]
 for(const batch of chunks(logs.map(l=>l.id))){exercises.push(...await exactPages(()=>client.from('workout_exercises').select('id,workout_log_id,exercise_name,sort_order,row_value,row_unit,meters,calories,work_seconds',{count:'exact'}).in('workout_log_id',batch),50000));if(exercises.length>50000)throw Error('Vel kortare periode.')}
 for(const batch of chunks(exercises.map(e=>e.id))){sets.push(...await exactPages(()=>client.from('workout_sets').select('id,workout_exercise_id,set_number,reps,load_kg,height_cm,time_seconds,time_text',{count:'exact'}).in('workout_exercise_id',batch),100000));if(sets.length>100000)throw Error('Vel kortare periode.')}
 await assertMemberExportAdmin(client,actor)
 return makeMemberExport(selected,logs,exercises,sets)
}
export function makeMemberExport(members,logs,exercises,sets){
 const mm=new Map(members.map(m=>[m.id,m])),lm=new Map(logs.map(l=>[l.id,l])),em=new Map(exercises.map(e=>[e.id,e]))
 if(mm.size!==members.length||lm.size!==logs.length||em.size!==exercises.length||new Set(sets.map(s=>s.id)).size!==sets.length||logs.some(l=>!mm.has(l.member_id))||exercises.some(e=>!lm.has(e.workout_log_id))||sets.some(s=>!em.has(s.workout_exercise_id)))throw Error('Ufullstendig medlems- eller øktkopling.')
 const by=(rows,k)=>{const map=new Map();for(const row of rows){const a=map.get(row[k])||[];a.push(row);map.set(row[k],a)}return map},ls=by(logs,'member_id'),es=by(exercises,'workout_log_id'),ss=by(sets,'workout_exercise_id')
 const name=id=>mm.get(id)?.display_name||'Utan namn'
 const n=v=>v==null||v===''||!Number.isFinite(Number(v))?null:Number(v)
 const sheets=[['Medlemmer',[['Brukar-ID','Brukar','Status','Økter','Øvingar','Sett']], [38,28,18,12,12,12]],['Økter',[['Brukar-ID','Brukar','Økt-ID','Dato','Økt','Format','Status','Individuell','Rundar','Ekstra reps','Resultattid sek','Registrert varigheit sek','Resultatvekt kg','Kaloriar','Distanse','Eining']], [38,24,38,15,34,18,19,14,12,12,17,22,18,12,12,12]],['Øvingar',[['Brukar-ID','Brukar','Økt-ID','Dato','Økt','Øving-ID','Nr','Øving','Sett','Reps','Registrert reps × kg','Datastatus']], [38,24,38,15,32,38,8,32,10,10,23,25]],['Sett',[['Brukar-ID','Brukar','Økt-ID','Dato','Økt','Øving-ID','Øving','Sett-ID','Sett','Reps','Kg','Cm','Sek','Tidsnotat','Status','Reps × kg']], [38,24,38,15,32,38,30,38,8,10,10,10,10,25,18,18]],['Delresultat',[['Brukar-ID','Brukar','Økt-ID','Dato','Økt','Del-ID','Del','Format','Fullført','Tid sek','Rundar','Ekstra reps','Kaloriar','Distanse','Hovudresultat','Eining']], [38,24,38,15,32,24,24,18,14,12,12,12,12,12,20,12]],['Les meg',[['Felt','Forklaring'],['Omfang','Alle tilgjengelege loggar i valt utval. Ingen tomme målingar blir gjetta.'],['Individuell','Nei tyder lagresultat eller ikkje stadfesta individuell prestasjon.'],['Belastning','Reps × kg er registrert ytre vektvolum, ikkje muskelkraft.'],['Personvern','Lokal fil med medlemsdata. Oppbevar forsvarleg. Private øktnotat og Garmin-nøklar er ikkje med.'],['Datakjelde','Registrerte økter, øvingar, sett og lagra delresultat. Ikkje planlagde doseringar.']], [24,95]]]
 for(const m of members){
  const own=ls.get(m.id)||[],ex=own.flatMap(l=>es.get(l.id)||[]),st=ex.flatMap(e=>ss.get(e.id)||[])
  sheets[0][1].push([m.id,name(m.id),m.active?'Aktiv':m.membership_status||'Inaktiv',own.length,ex.length,st.length])
 }
 for(const l of [...logs].sort((a,b)=>String(a.workout_date).localeCompare(String(b.workout_date))||a.id.localeCompare(b.id))){
  const d=l.result_data||{},individual=isIndividualPerformance(l),prefix=[l.member_id,name(l.member_id),l.id,l.workout_date,l.title]
  sheets[1][1].push([...prefix,l.format,d.completed===true?'Fullført':d.completed===false?'Delvis':d.completion_status||'Ikkje registrert',individual?'Ja':'Nei',n(l.score_rounds),n(l.score_reps),n(l.score_time_seconds),d.manual_entry?null:n(d.elapsed_seconds),n(l.score_load_kg),n(l.score_calories),n(l.score_distance),l.score_unit])
  const group=[...(es.get(l.id)||[])].sort((a,b)=>(a.sort_order??0)-(b.sort_order??0))
  for(const [i,e] of group.entries()){
   const rows=recordedSetsWithStatus({...e,workout_sets:[...(ss.get(e.id)||[])].sort((a,b)=>(a.set_number??0)-(b.set_number??0))},performanceSnapshot(l,e,i))
   const performed=rows.filter(isUsablePerformedSet)
   const volumes=individual?performed.filter(s=>n(s.reps)!==null&&n(s.load_kg)!==null).map(s=>n(s.reps)*n(s.load_kg)):[]
   const reps=individual?performed.map(s=>n(s.reps)).filter(v=>v!==null):[]
   sheets[2][1].push([...prefix,e.id,n(e.sort_order),e.exercise_name,rows.length,reps.length?reps.reduce((a,b)=>a+b,0):null,volumes.length?volumes.reduce((a,b)=>a+b,0):null,rows.length?'Registrerte sett':'Ingen registrerte sett'])
   for(const s of rows){const ok=individual&&isUsablePerformedSet(s);sheets[3][1].push([...prefix,e.id,e.exercise_name,s.id,n(s.set_number),n(s.reps),n(s.load_kg),n(s.height_cm),n(s.time_seconds),s.time_text,s.flow_status||s.complex_status||'Registrert',ok&&n(s.reps)!==null&&n(s.load_kg)!==null?n(s.reps)*n(s.load_kg):null])}
  }
  for(const b of Array.isArray(d.block_summary)?d.block_summary:[]){const primary=(Array.isArray(d.block_primary_results)?d.block_primary_results:[]).find(p=>p.block_id===b.id);sheets[4][1].push([...prefix,b.id,b.title,b.format,b.completed===true?'Ja':b.completed===false?'Nei':null,n(b.elapsed),n(b.roundsCompleted),n(b.extra_reps),n(b.calories),n(b.distance),primary?.value??null,primary?.unit??null])}
 }
 sheets[5][1].push(['Historisk plan','WOD-arka brukar berre lagra programmering frå økta. Manglande historikk blir ikkje fylt med dagens WOD.'],['Plan mot faktisk','Berre eintydige øvingskoplingar; nivådose er ikkje nødvendigvis individuelt programmert sett. Ingen vektprofil blir gjetta.'],['WOD-planlagde sett','Den lagra settemalen kan gjelda standardnivået, ikkje vald utøvar. Sjå WOD-dosering for alle nivå.'],['WOD-programdata','Strukturerte programfelt i tekst eller JSON; lange felt er delte i nummererte bitar.'])
 sheets.push(...historyTables(members,logs,exercises,sets))
 return {members:members.length,logs:logs.length,exercises:exercises.length,sets:sets.length,sheets,readableSheets:readableMemberTables(members,logs,exercises,sets)}
}
