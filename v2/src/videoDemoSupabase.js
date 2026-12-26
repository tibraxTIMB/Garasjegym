// Video recording only. Resolved through vite.video-demo.config.js and never
// imported by the production app. No requests to Supabase are made here.
import {daysBefore,osloDay} from './lib/lifePerformance.js'
import {qualityRowConfig,pairedEmomConfig,teamChipperConfig} from './lib/samspel.js'
import {buildZuendung} from './lib/zuendung.js'
import {warmupLibraryPayload} from './lib/warmupLibrary49.js'
import {compositeBlockForTimer,compositeTotalSeconds} from './lib/compositeWod.js'
import catalogueManifest from '../supabase/catalog/exercise_catalogue_manifest_sturmKopf_feuer_1_1.json'
const now = new Date()
const future = new Date(now.getTime() + 86400000 * 3).toISOString()
const scenario = () => new URLSearchParams(location.search).get('scenario') || ''
const groupAmrapAudit=()=>scenario()==='audit-class-amrap'
const groupClassClock=()=>({id:'amrap-class',title:'Fire gonger fire',type:'Gruppetime',starts_at:new Date(now.getTime()-300000).toISOString(),duration_minutes:20,capacity:6,published:true,cancelled_at:null,wod_ids:['amrap-four']})
const groupAmrapWod=()=>({id:'amrap-four',name:'Fire AMRAP på fire minutt',category:'main',format:'Samansett økt',duration_minutes:16,is_archived:false,is_published:true,timer_settings:{duration_seconds:960,workout_schema:{duration_seconds:960,composite_blocks:['A','B','C','D'].map(id=>({id,format:id==='B'&&new URLSearchParams(location.search).get('mixed')==='1'?'For Time':'AMRAP',minutes:4,duration_seconds:240,transitionMode:'manual'}))}}})
const isAudit = () => scenario().startsWith('audit')
const copyAssignmentAudit=()=>scenario()==='audit-builder-warmup'&&new URLSearchParams(location.search).has('copy-assignment')
const copyAssignmentRole=()=>new URLSearchParams(location.search).get('copy-assignment')
const currentDemoId = () => copyAssignmentAudit()&&copyAssignmentRole()==='other'?'demo-other':copyAssignmentAudit()&&copyAssignmentRole()==='member'?'demo-member':groupAmrapAudit()&&new URLSearchParams(location.search).get('role')==='member'?'demo-member':['maintenance','audit-admin','audit-pt-plan','audit-pt-schedule','audit-builder-warmup','audit-direct-edit','audit-library-entry','audit-class-amrap'].includes(scenario()) ? 'demo-admin' : 'demo-member'

let maintenanceLogs = []
let requests = []
let bookings = []
const scheduleAudit=()=>scenario()==='audit-pt-schedule'
const memberCalendarAudit=()=>scenario()==='audit-member-calendar'
const scheduleStart=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Oslo',year:'numeric',month:'2-digit',day:'2-digit'}).format(now)
const scheduleRows=[]
const scheduleAssignments=[]
const calendarPlanRows=()=>[1,2].map(n=>({id:'calendar-plan-'+n,program_id:'audit-plan',sequence_no:n,week_no:1,day_no:1,title:n===1?'Klar programøkt':'Låst programøkt',status:'planned',session_kind:'training',estimated_minutes:20,scheduled_date:scheduleStart(),wod_id:'demo-wod',workout_snapshot:{schedule_time:n===1?'17:15':'18:30'},workout_log_id:null,archived_at:null,flow_requires_approval:true,flow_approved:false,flow_override:false}))
const calendarAssignment=()=>({id:'calendar-assignment',member_id:'demo-member',wod_id:'demo-wod',status:'assigned',scheduled_date:scheduleStart(),scheduled_time:'16:30:00',due_date:null,linked_session_id:null,wods:{id:'demo-wod',name:'Tildelt kalender-WOD',format:'AMRAP',duration_minutes:12}})

const demoWods = [{
  id: 'demo-wod', name: 'Stålsnakke · 12 min', format: 'AMRAP', duration_minutes: 12,
  movements: '8 Wall Ball Shot · 12 cal Row · 3 Snatch Complex',
  notes: 'Demodata: tren i ditt eige tempo.',
  is_published: true, is_archived: false, category: 'standard', created_by: 'demo-admin', created_at: now.toISOString(),
  timer_settings: {workout_schema: {library_category: 'standard', items: [
    {id:'a',exercise_name:'Wall Ball Shot',levels:{rx:{reps:8,loadMode:'kg',loadKgMen:9,loadKgWomen:6}}},
    {id:'b',exercise_name:'Row',levels:{rx:{calories:12}}},
    {id:'c',exercise_name:'Snatch Complex',levels:{rx:{reps:3}}},
  ]}},
}]

const auditActaWod={id:'audit-acta-score',name:'Audit ACTA',format:'AMRAP',duration_minutes:5,category:'standard',is_published:true,is_archived:false,created_by:'demo-admin',notes:'Coach-instruksjon, ikkje treningsnotat',timer_settings:{workout_schema:{format:'AMRAP',duration_seconds:300,library_category:'standard',prescription:'rx',items:[{exercise_name:'Air squat',equipment:'Kroppsvekt',reps:5,levels:{rx:{reps:'5',loadMode:'none'}}},{exercise_name:'Kettlebell Swing',equipment:'Kettlebell',reps:10,levels:{rx:{reps:'10',loadMode:'kg',loadKg:'16'}}},{exercise_name:'Box Elevated Mountain Climber',equipment:'Plyoboks',reps:8,levels:{rx:{reps:'8',loadMode:'none'}}}]}}}
const auditPairedItems=['Bench press','Dips','Air Squat'].map((exercise_name,i)=>({exercise_name,equipment:i===0?'Barbell':'Kroppsvekt',reps:6,levels:{rx:{reps:6,loadMode:i===0?'kg':'bodyweight',loadKgMen:i===0?30:undefined,loadKgWomen:i===0?20:undefined},scaled:{reps:4,loadMode:'bodyweight'},foundation:{reps:2,loadMode:'bodyweight'}}}))
const auditPairedWod={id:'audit-paired',name:'Audit YGIG EMOM',format:'EMOM',duration_minutes:18,movements:'Bench press, Dips, Air Squat',notes:'Isolert test',category:'main',is_published:true,is_archived:false,created_by:'demo-admin',created_at:now.toISOString(),timer_settings:{workout_schema:{format:'EMOM',duration_seconds:1080,interval:{work_every_seconds:60},prescription:'rx',samspel:{...pairedEmomConfig(60,1080),tracks:auditPairedItems.map(x=>x.exercise_name)},items:auditPairedItems,wod_engine:{version:2,participation:'partner',collaboration:'you_go_i_go',participant_count:2}}}}
const sharedAuditItems=[{exercise_name:'Wall Ball Shot',equipment:'Medisinball',reps:80,levels:{rx:{reps:80,loadMode:'none'}}},{exercise_name:'Row',equipment:'Romaskin',meters:2000,row_unit:'m',row_value:2000,levels:{rx:{distanceMeters:2000,loadMode:'none'}}}];
const auditSharedChipper={id:'audit-shared-chipper',name:'Audit Svart Motor',format:'Chipper',duration_minutes:20,category:'main',is_published:true,is_archived:false,created_by:'demo-admin',timer_settings:{workout_schema:{format:'Chipper',time_cap_seconds:1200,time_cap_minutes:20,prescription:'rx',items:sharedAuditItems,samspel:{...teamChipperConfig(),team_totals_only:true,targets:[{exercise_name:'Wall Ball Shot',target_reps:80,unit:'reps'},{exercise_name:'Row',target_reps:2000,unit:'m'}]},wod_engine:{version:2,participation:'partner',participant_count:2,collaboration:'free_split',scoring:{type:'time',fields:['time']},blocks:[]}}}};
const auditFreeSplit={...auditSharedChipper,id:'audit-free-split',name:'Audit Chipper for partnar',timer_settings:{workout_schema:{format:'Chipper',time_cap_seconds:1200,time_cap_minutes:20,prescription:'rx',items:sharedAuditItems}}};
const auditFreeSplitUndo={...auditFreeSplit,id:'audit-free-split-undo',name:'Audit Chipper · tre mål',timer_settings:{workout_schema:{...auditFreeSplit.timer_settings.workout_schema,items:[...sharedAuditItems,{exercise_name:'Air Squat',equipment:'Kroppsvekt',reps:40,levels:{rx:{reps:40,loadMode:'none'}}}]}}};

const auditQualityWod={id:'audit-quality',name:'Audit Quality & Row',format:'Eigen økt',duration_minutes:10,movements:'Bird dog',notes:'Isolert test',category:'flow_prep',is_published:true,is_archived:false,created_by:'demo-admin',created_at:now.toISOString(),timer_settings:{workout_schema:{format:'Eigen økt',duration_seconds:600,library_category:'flow_prep',flowReporting:'done',flowPurpose:'prep',samspel:qualityRowConfig(),items:[{exercise_name:'Bird dog',equipment:'Kroppsvekt',reps:6,levels:{rx:{reps:6,loadMode:'none'}}}],wod_engine:{participation:'partner',collaboration:'parallel',participant_count:2}}}}
const auditCatalogue=catalogueManifest.exercises.map((e,i)=>({...e,id:'audit-ex-'+i,is_active:true}))
function auditWarmupWod(){
 const draft=buildZuendung('eisenkette','partner',auditCatalogue,()=> 'audit-prep')
 const main={id:'audit-main',title:'Hovudøkt',format:'AMRAP',minutes:2,flowPurpose:'perform',transitionMode:'manual'}
 const items=[...draft.items.map(({exercise,blockId,phase,move})=>({exercise_id:exercise.id,exercise_name:exercise.name,equipment:exercise.equipment,block_id:blockId,warmup_phase:phase,reps:Number(move.reps)||null,side_mode:move.side,minute_slot:move.minuteSlot||null,coach_note:move.note,levels:{rx:{reps:move.reps,durationSeconds:move.seconds||'',loadMode:'none'}}})),{exercise_name:'Air Squat',block_id:main.id,reps:5,levels:{rx:{reps:5,loadMode:'none'}}}]
 const untimed=new URLSearchParams(location.search).get('untimedPrep')==='1'
 const manual={id:'audit-manual',title:'Oppvarming i eige tempo',format:'Eigen økt',flowPurpose:'prep',flowReporting:'done',transitionMode:'manual'}
 if(untimed)items.splice(0,items.length-1,{exercise_name:'Bird dog',block_id:manual.id,reps:5,levels:{rx:{reps:5,loadMode:'none'}}})
 const blocks=[...(untimed?[manual]:draft.blocks),main].map((b,i)=>compositeBlockForTimer({...b,items:items.filter(x=>x.block_id===b.id)},i))
 const duration=compositeTotalSeconds(blocks)
 return {id:'audit-zuendung',name:'Audit ZÜNDUNG',format:'Samansett økt',category:'main',duration_minutes:Math.ceil(duration/60),movements:'Oppvarming og hovudøkt',is_published:true,is_archived:false,created_by:'demo-admin',timer_settings:{workout_schema:{format:'Samansett økt',duration_seconds:duration,library_category:'standard',items,composite_blocks:blocks,wod_engine:{version:2,participation:'individual',participant_count:1,collaboration:'solo',blocks}}}}
}
function auditDirectEditWod(){
 if(new URLSearchParams(location.search).get('legacy-row')==='1'){
  const saved=sessionStorage.getItem('gg.audit.legacy-row')
  if(saved)return JSON.parse(saved)
  const blocks=[{id:'a',title:'Del A',format:'AMRAP',minutes:4,transitionMode:'manual'},{id:'b',title:'Del B',format:'AMRAP',minutes:4,transitionMode:'manual'}]
  const items=[{exercise_id:'audit-legacy-squat',exercise_name:'Air Squat',block_id:'a',sort_order:1,reps:10},{exercise_id:'audit-legacy-row',exercise_name:'Row',equipment:'Romaskin',block_id:'b',sort_order:2,row_unit:'m',row_value:500,meters:500,levels:Object.fromEntries(['rx','scaled','foundation'].map(level=>[level,{distanceMeters:'500'}]))}]
  return {id:'audit-direct-edit',name:'Testøkt med gammal 500 meter',format:'Samansett økt',category:'main',duration_minutes:8,movements:'Air Squat; Row – 500 m',is_published:false,is_archived:false,created_by:'demo-admin',timer_settings:{workout_schema:{format:'Samansett økt',duration_seconds:480,library_category:'standard',items,composite_blocks:blocks}}}
 }
 const names=['Row','Shoulder pass-through','Thread the needle','Front squat','Air Squat']
 const dose=[{durationSeconds:'240',distanceMeters:'500'},{reps:'6',durationSeconds:'45'},{reps:'6',durationSeconds:'45'},{reps:'5'},{reps:'10'}]
 const catalog=names.map((name,i)=>({id:'audit-direct-ex-'+i,name,equipment:i===0?'Romaskin':i===3?'Vektstong':'Kroppsvekt',category:i===0?'Kondisjon':i===1||i===2?'Mobilitet':'Styrke'}))
 const items=catalog.map((e,i)=>({exercise_id:e.id,exercise_name:e.name,equipment:e.equipment,category:e.category,block_id:i<4?'prep':'main',sort_order:i+1,side_mode:i===2?'alternating':null,...(i===0?{row_unit:'min',row_value:4,meters:500}:{}),levels:Object.fromEntries(['rx','scaled','foundation'].map(k=>[k,{reps:'',sets:'',durationSeconds:'',distanceMeters:'',calories:'',loadMode:'none',...dose[i]}]))}))
 items.push({exercise_id:null,exercise_name:'Clean & Jerk Complex',category:'Complex',equipment:'Vektstong',block_id:'main',sort_order:items.length+1,is_complex:true,complex_family:'barbell',complex_steps:[{name:'Clean pull',reps:1},{name:'Hang power clean',reps:1},{name:'Front squat',reps:1},{name:'Split jerk',reps:1}],levels:Object.fromEntries(['rx','scaled','foundation'].map(k=>[k,{reps:'2',loadMode:'kg',loadKgMen:'50',loadKgWomen:'40'}]))})
 const blocks=[{id:'prep',title:'Oppvarming · 10 min',format:'Eigen økt',minutes:10,flowPurpose:'prep',flowReporting:'done',transitionMode:'manual'},{id:'main',title:'Del A',format:'AMRAP',minutes:8,flowPurpose:'perform',transitionMode:'manual'}].map((b,i)=>compositeBlockForTimer({...b,items:items.filter(x=>x.block_id===b.id)},i))
 return {id:'audit-direct-edit',name:'Introkurs 4 · redigeringsprøve',format:'Samansett økt',category:'main',duration_minutes:18,movements:'Row, Front squat, Air Squat',is_published:true,is_archived:false,created_by:'demo-admin',created_at:now.toISOString(),timer_settings:{workout_schema:{format:'Samansett økt',duration_seconds:1080,library_category:'standard',prescription:'rx',items,composite_blocks:blocks,wod_engine:{version:2,participation:'individual',participant_count:1,collaboration:'solo',blocks}}}}
}
function rowsFor(table) {
  switch (table) {
    case 'garage_maintenance_schedule': return [{id:true,started_at:new Date(now.getTime()-1000*60*60*24*8).toISOString()}]
    case 'garage_maintenance_log': return maintenanceLogs
    case 'pt_coaches': return [{id:'coach-demo',user_id:'demo-coach',public_name:'Garasje PT (døme)',bio:'Hjelp med teknikk, styrke og treningsglede.',specialties:['Styrke','Kom i gang'],is_active:true}]
    case 'pt_services': return [{id:'service-demo',title:'Uforpliktande prat',description:'Finn ut om PT passar for deg.',duration_label:'Etter avtale',price_label:'0 kr i denne demoen',is_active:true}]
    case 'pt_service_requests': return requests
    case 'wods': return groupAmrapAudit()?[groupAmrapWod()]:scenario()==='audit-direct-edit'?[...demoWods,auditDirectEditWod()]:scenario()==='audit-builder-warmup'?[...demoWods,{...warmupLibraryPayload('Blitz Herz',[...auditCatalogue,{id:'audit-warmup-ityw',name:'ITYW + rygghev',category:'Mobilitet',equipment:'Kroppsvekt',body_area:'Rygg',is_active:true},{id:'audit-warmup-thread',name:'Thread the needle',category:'Mobilitet',equipment:'Kroppsvekt',body_area:'Rygg',is_active:true}]),id:'audit-saved-warmup',created_by:'demo-admin',created_at:now.toISOString()}]:scenario()==='audit-frontdienst'?[...demoWods,auditQualityWod,auditPairedWod,auditWarmupWod(),auditSharedChipper,auditFreeSplit,auditFreeSplitUndo,auditActaWod]:scenario()==='audit-folders'?[...demoWods,{...demoWods[0],id:'folder-wod-1',name:'Z – Første økt'},{...demoWods[0],id:'folder-wod-2',name:'A – Andre økt'},{...demoWods[0],id:'folder-custom-test',name:'Sünde Böse',is_published:true,is_archived:false,timer_settings:{...demoWods[0].timer_settings,workout_schema:{...demoWods[0].timer_settings.workout_schema,library_category:'Test WODs'}}}]:demoWods
    case 'wod_favorites': case 'wod_daily_schedules': case 'exercise_favorites': return []
    case 'classes': return groupAmrapAudit()?[groupClassClock()]:[{id:'demo-class',title:'Garasjesirkel (døme)',type:'Gruppetime',starts_at:future,duration_minutes:45,capacity:6,published:true,cancelled_at:null,description:'Ei fellesøkt med roing, styrke og mobilitet.',workout_text:'45 min trening',wod_ids:[]}]
    case 'class_bookings': return bookings
    case 'profiles': return [{id:'demo-admin',display_name:'Demo-eigar',role:'admin',active:true,membership_status:'approved'},...(isAudit()?[{id:'demo-member',display_name:'Demomedlem med eit langt visningsnamn',role:'member',active:true,membership_status:'approved'}]:[])]
    case 'pt_programs': return memberCalendarAudit()?[{id:'audit-plan',client_id:'demo-member',title:'Kalenderplan',status:'active',weeks:6,start_date:scheduleStart(),archived_at:null,flow_unlock_mode:'sequence'}]:scheduleAudit()?[{id:'audit-plan',client_id:'demo-member',title:'Kalenderprøve',status:'active',weeks:6,start_date:scheduleStart(),archived_at:null,flow_unlock_mode:'open'}]:scenario()==='audit-folders'?[{id:'folder-plan',title:'Introkurs',archived_at:null},{id:'empty-plan',title:'Ny treningsplan',archived_at:null}]:isAudit()?[{id:'audit-plan',client_id:'demo-member',title:'Introkurs med eit ekstra langt programnamn',description:'Seks veker med styrke og teknikk.',status:'active',weeks:6,archived_at:null,flow_unlock_mode:'sequence'}]:[]
    case 'pt_wod_assignments': return memberCalendarAudit()?[calendarAssignment()]:scheduleAudit()?scheduleAssignments:scenario()==='audit-pt-plan'?[{id:'audit-assignment',member_id:'demo-member',wod_id:'demo-wod',status:'completed',completed_at:'2026-11-23T19:00:00Z',workout_log_id:'audit-log',wods:{id:'demo-wod',name:'Mancave Paincave med eit ekstra langt namn'}}]:[]
    case 'pt_program_sessions': return memberCalendarAudit()?calendarPlanRows():scheduleAudit()?scheduleRows:scenario()==='audit-folders'?[{program_id:'folder-plan',wod_id:'folder-wod-2',sequence_no:2,archived_at:null},{program_id:'folder-plan',wod_id:'folder-wod-1',sequence_no:1,archived_at:null}]:isAudit()?[1,2,3,4,5,6].map(n=>({id:'audit-session-'+n,program_id:'audit-plan',sequence_no:n,week_no:n,day_no:1,title:'Økt '+n+' – Alternating Dumbbell Push Jerk og grunnrørsler',status:'planned',session_kind:'training',estimated_minutes:35,focus_area:'Teknikk og styrke',coach_note:'Lett belastning.',wod_id:'demo-wod',archived_at:null,flow_requires_approval:true,flow_approved:false,flow_override:false})):[]
    case 'workout_logs': return scenario()==='audit-life'?[['Bench Press',0],['Row',1],['Back Squat',2]].map(([exercise_name,offset])=>({id:'audit-life-'+offset,member_id:'demo-member',workout_date:daysBefore(osloDay(),offset),result_data:{},workout_exercises:[{exercise_name,workout_sets:[{reps:5,load_kg:20}]}]})):scenario()==='audit-folders'?[{member_id:'demo-member',source_wod_id:'folder-wod-1',workout_date:'2026-11-24',created_at:'2026-11-24T12:00:00Z'},{member_id:'demo-member',source_wod_id:'demo-wod',workout_date:'2026-11-25',created_at:'2026-11-25T12:00:00Z'},{member_id:'other',source_wod_id:'folder-wod-2',workout_date:'2026-11-25',created_at:'2026-11-25T13:00:00Z'}]:[]
    case 'exercises': return scenario()==='audit-direct-edit'?[...auditCatalogue,...auditDirectEditWod().timer_settings.workout_schema.items.map(i=>({id:i.exercise_id,name:i.exercise_name,category:i.category,equipment:i.equipment,is_active:true}))]:['audit-admin','audit-frontdienst','audit-builder-warmup'].includes(scenario())?auditCatalogue:[]
    case 'personal_records': case 'class_live_sessions': return []
    default: return []
  }
}

function query(table) {
  let operation = 'select'
  let input = null
  let filters = []
  let exactHead=false
  const self = {
    select(columns,options) {exactHead=options?.head===true&&options?.count==='exact';return self },
    eq(column,value) { filters.push(row=>row[column]===value); return self },
    not(column,operator,value) { if(operator==='is')filters.push(row=>row[column]!==value&&row[column]!==undefined);return self },
    neq(column,value) { filters.push(row=>row[column]!==value); return self },
    lte(column,value) { filters.push(row=>row[column]<=value); return self },
    range() { return self },
    is(column,value) { filters.push(row=>row[column]===value); return self },
    in(column,values) { filters.push(row=>values.includes(row[column])); return self },
    gte(column,value) { filters.push(row=>row[column]>=value); return self },
    lt(column,value) { filters.push(row=>row[column]<value); return self },
    contains() { return self },
    order() { return self },
    limit() { return self },
    abortSignal() { return self },
    insert(value) { operation='insert'; input=value; return self },
    update(value) { operation='update'; input=value; return self },
    delete() { operation='delete'; return self },
    async single() { const r=await execute(); return {...r,data:Array.isArray(r.data)?r.data[0]||null:r.data} },
    async maybeSingle() { return self.single() },
    then(ok,fail) { return execute().then(ok,fail) },
  }
  async function execute() {
    if(scenario()==='audit-pt-plan'&&operation==='select'&&new URLSearchParams(location.search).get('screen')==='pt-workbench'){
      if(table==='workout_logs')return {data:[],count:0,error:null}
      if(table==='wods'){
        const own={id:'demo-own',name:'Eiga testøkt',created_by:'demo-member',audience:'Personleg WOD',is_archived:false,is_published:false,format:'AMRAP',movements:'Air Squat'}
        const data=[...rowsFor(table),own].filter(row=>filters.every(fn=>fn(row)))
        return {data:exactHead?null:data,count:data.length,error:null}
      }
    }
    // The isolated life audit needs the same HEAD count contract as the real rank query.
    if(scenario()==='audit-life'&&table==='workout_logs'&&operation==='select'&&exactHead)return {data:null,error:null,count:rowsFor(table).filter(row=>filters.every(fn=>fn(row))).length}
    if(scenario()==='audit-admin'&&new URLSearchParams(location.search).get('member-access')==='1'&&table==='member_builder_access'){
      const role=new URLSearchParams(location.search).get('role')
      const key='gg.audit.builder-access',rows=JSON.parse(sessionStorage.getItem(key)||'[]')
      const matching=rows.filter(row=>filters.every(fn=>fn(row)))
      if(role==='manager')return {data:null,error:{message:'Ingen administratortilgang'}}
      if(operation==='select')return {data:matching,error:null}
      if(operation==='insert'&&input?.member_id==='demo-member'&&!rows.some(row=>row.member_id===input.member_id)){
        sessionStorage.setItem(key,JSON.stringify([...rows,input]))
        return {data:[input],error:null}
      }
      if(operation==='delete'&&matching.length===1){
        sessionStorage.setItem(key,JSON.stringify(rows.filter(row=>!matching.includes(row))))
        return {data:matching,error:null}
      }
      return {data:null,error:{message:'Ugyldig isolert WOD-tilgang'}}
    }
    if(copyAssignmentAudit()&&table==='pt_wod_assignments'){
      const key='gg.audit.copy-assignment',rows=JSON.parse(sessionStorage.getItem(key)||'[]')
      const copies=JSON.parse(sessionStorage.getItem('gg.audit.wod-copies')||'[]').flat()
      const actor=currentDemoId()
      if(operation==='select')return {data:rows.filter(row=>(actor==='demo-admin'||row.member_id===actor)&&filters.every(fn=>fn(row))).map(row=>({...row,wods:copies.find(w=>w.id===row.wod_id)})),error:null}
      if(operation==='insert'&&actor==='demo-admin'&&input?.assigned_by===actor&&input.member_id==='demo-member'&&copies.some(w=>w.id===input.wod_id)&&!rows.some(row=>row.id===input.id)){
        sessionStorage.setItem(key,JSON.stringify([...rows,input]))
        return {data:{id:'audit-unrelated-receipt'},error:null}
      }
      return {data:null,error:{message:'Ugyldig eller duplisert isolert tildeling'}}
    }
    if(scenario()==='audit-admin'&&new URLSearchParams(location.search).get('screen')==='admin-calendar'&&table==='calendar_events'){
      const key='gg.audit.admin-calendar.rows',rows=JSON.parse(sessionStorage.getItem(key)||'[]')
      const matches=row=>filters.every(fn=>fn(row))
      if(operation==='select')return {data:rows.filter(matches),error:null}
      if(operation==='insert'){
        const row={...input,id:crypto.randomUUID()}
        sessionStorage.setItem(key,JSON.stringify([...rows,row]));return {data:[row],error:null}
      }
      const found=rows.filter(matches)
      if(found.length!==1)return {data:null,error:{message:'Isolert avtale ikkje funnen'}}
      if(operation==='update'){const next=rows.map(row=>matches(row)?{...row,...input}:row);sessionStorage.setItem(key,JSON.stringify(next));return {data:next.filter(matches),error:null}}
      if(operation==='delete'){sessionStorage.setItem(key,JSON.stringify(rows.filter(row=>!matches(row))));return {data:found,error:null}}
    }

    if(scenario()==='audit-intake-matrix'&&table==='pt_intakes'){
      const key='gg.audit.intake.rows',rows=JSON.parse(sessionStorage.getItem(key)||'[]')
      if(operation==='select')return {data:rows.filter(row=>filters.every(fn=>fn(row))),error:null}
      if(operation==='insert'){
        if(input?.member_id!=='demo-member'||!Array.isArray(input.goals)||!input.goals.length||input.primary_goal&&!input.goals.includes(input.primary_goal))return {data:null,error:{message:'Ugyldig isolert kartlegging'}}
        const row={...input,id:'intake-'+(rows.length+1)}
        sessionStorage.setItem(key,JSON.stringify([...rows,row]))
        await new Promise(resolve=>setTimeout(resolve,150))
        return {data:row,error:null}
      }
      return {data:null,error:{message:'Ikkje støtta testoperasjon'}}
    }
    if(scenario()==='audit-admin'&&new URLSearchParams(location.search).get('screen')==='admin-calendar'&&table==='pt_sessions'){
      const key='gg.audit.admin-calendar.pt',rows=JSON.parse(sessionStorage.getItem(key)||'[]')
      const lost=new URLSearchParams(location.search).get('lostPtReceipt')==='1'
      const readFailure=key+'.read-failure',attempts=key+'.inserts'
      if(operation==='select'){
        if(sessionStorage.getItem(readFailure)==='1'){sessionStorage.removeItem(readFailure);return {data:null,error:{message:'Isolert kvitteringsfeil'}}}
        return {data:rows.filter(row=>filters.every(fn=>fn(row))),error:null}
      }
      if(operation==='insert'){
        sessionStorage.setItem(attempts,String(Number(sessionStorage.getItem(attempts)||0)+1))
        const row={...input,id:input.id||crypto.randomUUID()}
        if(rows.some(x=>x.id===row.id))return {data:null,error:{message:'ID finst frå før'}}
        sessionStorage.setItem(key,JSON.stringify([...rows,row]))
        if(lost){sessionStorage.setItem(readFailure,'1');return {data:null,error:{message:'Kvittering mista'}}}
        return {data:row,error:null}
      }
    }
    if(scenario()==='audit-admin'&&new URLSearchParams(location.search).get('screen')==='admin-calendar'&&table==='pt_wod_assignments'){
      const key='gg.audit.admin-calendar.assignments',rows=JSON.parse(sessionStorage.getItem(key)||'[]')
      if(operation==='select')return {data:rows.filter(row=>filters.every(fn=>fn(row))),error:null}
      if(operation==='insert'){
        const appointments=JSON.parse(sessionStorage.getItem('gg.audit.admin-calendar.pt')||'[]')
        const next=(Array.isArray(input)?input:[input]).map(row=>({...row,id:crypto.randomUUID()}))
        if(next.some(row=>row.assigned_by!=='demo-admin'||!demoWods.some(w=>w.id===row.wod_id)||!appointments.some(a=>a.id===row.linked_session_id&&a.client_id===row.member_id&&['planned','published'].includes(a.status))))return {data:null,error:{message:'Ugyldig isolert PT-tildeling'}}
        sessionStorage.setItem(key,JSON.stringify([...rows,...next]))
        return {data:next,error:null}
      }
      return {data:null,error:{message:'Ikkje støtta testoperasjon'}}
    }
    if(scenario()==='audit-library-entry'&&table==='pt_sessions'){
      const key='gg.audit.library.appointments',rows=JSON.parse(sessionStorage.getItem(key)||'[]')
      if(operation==='select'){
        if(sessionStorage.getItem('gg.audit.library.read-failure')==='1'){sessionStorage.removeItem('gg.audit.library.read-failure');return {data:null,error:{message:'Isolert kvitteringsfeil'}}}
        return {data:rows.filter(row=>filters.every(fn=>fn(row))),error:null}
      }
      if(operation==='insert'){
        if(!input?.id||input.created_by!=='demo-admin'||input.client_id!=='demo-member'||input.wod_ids?.length!==1||rows.some(row=>row.id===input.id))return {data:null,error:{message:'Ugyldig eller duplisert testavtale'}}
        sessionStorage.setItem(key,JSON.stringify([...rows,input]));sessionStorage.setItem('gg.audit.library.read-failure','1');return {data:null,error:{message:'Isolert kvitteringsfeil'}}
      }
      return {data:null,error:{message:'Ikkje støtta testoperasjon'}}
    }
    if(scheduleAudit()&&['pt_program_sessions','pt_wod_assignments'].includes(table)&&['insert','update'].includes(operation)){
      const target=table==='pt_program_sessions'?scheduleRows:scheduleAssignments
      if(operation==='insert'){
        const rows=(Array.isArray(input)?input:[input]).map((row,i)=>({...row,id:'schedule-'+table+'-'+(target.length+i+1),archived_at:null,workout_log_id:null,updated_at:Date.now().toString(),...(table==='pt_wod_assignments'?{wods:demoWods.find(w=>w.id===row.wod_id)}:{})}))
        target.push(...rows);return {data:rows,error:null}
      }
      const rows=target.filter(row=>filters.every(fn=>fn(row)));rows.forEach(row=>Object.assign(row,input,{updated_at:Date.now().toString()}));return {data:rows,error:null}
    }
    if(scenario()==='audit-builder-warmup'&&table==='wods'){
      const key='gg.audit.wod-copies',calls=JSON.parse(sessionStorage.getItem(key)||'[]')
      if(operation==='select'){
        const seen=currentDemoId()==='demo-admin'?calls.flat():calls.flat().filter(w=>JSON.parse(sessionStorage.getItem('gg.audit.copy-assignment')||'[]').some(a=>a.wod_id===w.id&&a.member_id===currentDemoId()))
        return {data:[...rowsFor(table),...seen].filter(row=>filters.every(fn=>fn(row))),error:null}
      }
      if(operation==='update'&&new URLSearchParams(location.search).get('edit-copy')){
        const chosen=calls.flat().filter(row=>filters.every(fn=>fn(row)))
        if(chosen.length!==1)return {data:[],error:null}
        const row={...chosen[0],...input}
        sessionStorage.setItem(key,JSON.stringify(calls.map(batch=>batch.map(x=>x.id===row.id?row:x))))
        return {data:[row],error:null}
      }
      if(operation==='insert'&&Array.isArray(input)){
        const rows=input.map(row=>({...row,id:crypto.randomUUID(),is_archived:false}))
        sessionStorage.setItem(key,JSON.stringify([...calls,rows]));return {data:rows,error:null}
      }
      if(operation==='insert'&&new URLSearchParams(location.search).get('inline-row')==='1'){
        const row={...input,id:'audit-inline-row',is_archived:false}
        sessionStorage.setItem('gg.audit.inline-row',JSON.stringify(row));return {data:[row],error:null}
      }
    }
    if(groupAmrapAudit()&&table==='class_live_sessions'){
      const key='gg.audit.group-amrap.rows',rows=JSON.parse(sessionStorage.getItem(key)||'[]')
      const matching=rows.filter(r=>filters.every(fn=>fn(r)))
      if(operation==='select')return {data:matching,error:null}
      if(operation==='insert'){
        const row={...input,id:'audit-live-amrap'}
        sessionStorage.setItem(key,JSON.stringify([row]));return {data:[row],error:null}
      }
      if(operation==='update'){
        const next=rows.map(r=>matching.includes(r)?{...r,...input}:r)
        sessionStorage.setItem(key,JSON.stringify(next));return {data:next.filter(r=>matching.some(row=>row.id===r.id)),error:null}
      }
    }
    if(table==='wods'&&operation==='update'&&scenario()==='audit-direct-edit'&&new URLSearchParams(location.search).get('legacy-row')==='1'){
      const previous=auditDirectEditWod()
      if(!filters.every(fn=>fn(previous)))return {data:[],error:null}
      const row={...previous,...input}
      sessionStorage.setItem('gg.audit.legacy-row',JSON.stringify(row));return {data:[row],error:null}
    }
    if (operation === 'insert') {
      const data = {...input,id:'receipt-demo-'+(maintenanceLogs.length+1),completed_at:new Date().toISOString()}
      if(table==='garage_maintenance_log')maintenanceLogs=[data,...maintenanceLogs]
      if(table==='pt_service_requests')requests=[{...data,status:'pending',created_at:new Date().toISOString()},...requests]
      if(table==='class_bookings')bookings=[{...data,id:'booking-demo',status:'confirmed'},...bookings]
      return {data,error:null}
    }
    if (operation === 'update') return {data:[{id:'receipt-demo-1'}],error:null}
    if (operation === 'delete') return {data:[],error:null}
    return {data:rowsFor(table).filter(row=>filters.every(fn=>fn(row))),error:null}
  }
  return self
}

export const supabase = {
  from: query,
  rpc: async (name,args) => {
    if(scenario()==='audit-builder-warmup'&&name==='add_wod_to_class'){
      const saves=JSON.parse(sessionStorage.getItem('gg.audit.wod-copies')||'[]').flat()
      const key='gg.audit.copy-class', row=JSON.parse(sessionStorage.getItem(key)||'null')||{calls:[],ids:['original-class-wod']}
      const phase=sessionStorage.getItem(key+'.phase')||'unknown'
      row.calls.push(args)
      if(args.p_class_id!=='demo-class'||!saves.some(w=>w.id===args.p_wod_id))return {data:null,error:{message:'Feil klasse eller økt i isolert test'}}
      if(phase==='rejected'){
        sessionStorage.setItem(key,JSON.stringify(row))
        return {data:null,error:{message:'Gruppetimen er avlyst.'}}
      }
      if(!row.ids.includes(args.p_wod_id))row.ids.push(args.p_wod_id)
      sessionStorage.setItem(key,JSON.stringify(row))
      return {data:phase==='unknown'?null:phase==='wrong'?['original-class-wod']:row.ids,error:null}
    }
    if(groupAmrapAudit()&&name==='publish_class_session_results'){sessionStorage.setItem('gg.audit.group-amrap.publish',args.p_session_id);return {data:1,error:null}}
    if(memberCalendarAudit()&&name==='pt_flow_can_start'){
      const id=args?.p_session_id
      const calls=JSON.parse(sessionStorage.getItem('gg.audit.calendar.rpc')||'[]')
      sessionStorage.setItem('gg.audit.calendar.rpc',JSON.stringify([...calls,id]))
      return {data:id==='calendar-plan-1'&&sessionStorage.getItem('gg.audit.calendar.deny')!=='1',error:null}
    }
    if(scenario()==='audit-frontdienst'&&name==='save_workout_with_pt_links'){
      const payload=args?.p_workout
      if(payload?.member_id!=='demo-member'||!payload.save_token)return {data:null,error:{message:'Invalid synthetic save'}}
      const attempts='gg.audit.frontdienst.attempts'
      localStorage.setItem(attempts,String(Number(localStorage.getItem(attempts)||0)+1))
      const key='gg.audit.frontdienst.writes'
      const entries=JSON.parse(localStorage.getItem(key)||'[]')
      const prior=entries.find(row=>row.payload.save_token===payload.save_token)
      if(prior)return {data:prior.id,error:null}
      const id='audit-workout-'+(entries.length+1)
      localStorage.setItem(key,JSON.stringify([...entries,{id,payload}]))
      return {data:id,error:null}
    }
    return {data:name==='get_class_attendance_counts'?[{class_id:'demo-class',confirmed_count:2}]:[],error:null}
  },
  auth: {
    getUser: async () => ({data:{user:{id:currentDemoId(),email:'demo@example.invalid'}},error:null}),
    getSession: async () => ({data:{session:scenario()==='audit-life'?{user:{id:currentDemoId()},access_token:'synthetic-audit-owner-token'}:null},error:null}),
    onAuthStateChange: () => ({data:{subscription:{unsubscribe(){}}}}),
    signOut: async () => ({error:null}),
  },
  channel: () => ({on(){return this},subscribe(){return this}}),
  removeChannel: async () => {},
}

export const isSupabaseConfigured = true
