// A separate, versioned group-station contract. Never reinterpret legacy circuits.
export const GROUP_STATION_MODES=[
 ['continuous','Samanhengande'],['interval','Intervall'],['emom','EMOM'],
 ['amrap','AMRAP'],['strength','Styrke'],['technique','Teknikk']
];
const modes=new Set(GROUP_STATION_MODES.map(([id])=>id));
const integer=(v,min,max)=>String(v??'').trim()!==''&&Number.isInteger(Number(v))&&Number(v)>=min&&Number(v)<=max;
const optionalNumber=(v,min,max)=>v===''||v==null||Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=max;
const trim=v=>String(v??'').trim();
const copy=x=>JSON.parse(JSON.stringify(x));
export function newGroupStation(index=0){return {title:'Stasjon '+(index+1),mode:'interval',items:[]}}
export function newGroupStationPlan(){return {version:1,station_seconds:240,transition_seconds:30,rounds:2,round_pause_seconds:120,work_seconds:40,rest_seconds:20,stations:Array.from({length:4},(_,i)=>newGroupStation(i)),warmup:null,finisher:null}}
export function groupStationIssue(plan){
 if(plan?.version!==1)return 'Ukjend stasjonsplan.';
 if(!Array.isArray(plan.stations)||!integer(plan.stations.length,2,4))return 'Vel 2–4 stasjonar.';
 if(!integer(plan.station_seconds,15,600)||!integer(plan.transition_seconds,0,120)||!integer(plan.rounds,1,6)||!integer(plan.round_pause_seconds,0,600))return 'Kontroller stasjonstid (15–600 s), bytetid (0–120 s), rundar (1–6) og rundepause (0–600 s).';
 if(plan.stations.some(s=>!s||typeof s!=='object'))return 'Ugyldig stasjon.';
 const hasInterval=plan.stations.some(s=>s.mode==='interval'),hasEmom=plan.stations.some(s=>s.mode==='emom');
 if(hasInterval&&(!integer(plan.work_seconds,5,600)||!integer(plan.rest_seconds,0,600)))return 'Kontroller arbeid og kvile.';
 const period=hasInterval?Number(plan.work_seconds)+Number(plan.rest_seconds):60;
 if(hasEmom&&period!==60)return 'EMOM saman med intervall krev eit felles minutt (arbeid + kvile = 60 s).';
 if((hasInterval||hasEmom)&&(Number(plan.station_seconds)%period!==0||Number(plan.station_seconds)/period>12))return 'Stasjonstida må gå opp i heile intervall (maks 12 per stasjon).';
 for(const [i,s] of plan.stations.entries()){
  const prefix='Stasjon '+(i+1)+': ';
  if(!trim(s.title)||trim(s.title).length>48||!modes.has(s.mode))return prefix+'vel namn og format.';
  if(!Array.isArray(s.items)||s.items.length<1||s.items.length>12)return prefix+'vel 1–12 øvingar.';
  if(s.mode==='continuous'&&s.items.length!==1)return prefix+'samanhengande arbeid krev éi øving.';
  if(['interval','emom'].includes(s.mode)&&(Number(plan.station_seconds)/period)%s.items.length!==0)return prefix+'øvingsrekkja må gå opp i talet på intervall.';
  for(const x of s.items){
   if(!x||!trim(x.exercise_id)||!trim(x.name))return prefix+'vel øving frå katalogen.';
   if(!optionalNumber(x.load_kg,0,999)||!optionalNumber(x.height_cm,1,200)||!optionalNumber(x.reps,1,999)||!optionalNumber(x.sets,1,30))return prefix+'kontroller dosering.';
   if(x.reps!==''&&x.reps!=null&&!integer(x.reps,1,999)||x.sets!==''&&x.sets!=null&&!integer(x.sets,1,30))return prefix+'reps og sett må vera heile tal.';
   if(['emom','amrap','strength'].includes(s.mode)&&!integer(x.reps,1,999))return prefix+'oppgi repetisjonar.';
   if(s.mode==='strength'&&!integer(x.sets,1,30))return prefix+'oppgi tal sett.';
  }
 }
 for(const [key,label] of [['warmup','Oppvarming'],['finisher','Avslutning']]){
  const p=plan[key];if(p!=null&&(!integer(p.seconds,15,600)||!trim(p.exercise_id)||!trim(p.name)))return label+': vel øving og tid (15–600 s).';
 }
 return '';
}
export function groupStationTotals(plan){
 const round=plan.stations.length*(Number(plan.station_seconds)+Number(plan.transition_seconds));
 const rounds=Number(plan.rounds),pause=Number(plan.round_pause_seconds);
 return {round_seconds:round,station_total_seconds:round*rounds,break_seconds:Math.max(0,rounds-1)*pause,total_seconds:round*rounds+Math.max(0,rounds-1)*pause+Number(plan.warmup?.seconds||0)+Number(plan.finisher?.seconds||0)};
}
const numberOrNull=v=>v===''||v==null?null:Number(v);
export function normalizeGroupStationPlan(input){
 const issue=groupStationIssue(input);if(issue)throw Error(issue);
 const plan=copy(input);for(const k of ['station_seconds','transition_seconds','rounds','round_pause_seconds','work_seconds','rest_seconds'])plan[k]=Number(plan[k]);
 const hasInterval=plan.stations.some(s=>s.mode==='interval');
 if(!hasInterval){plan.work_seconds=60;plan.rest_seconds=0}
 plan.stations=plan.stations.map(s=>({title:trim(s.title),mode:s.mode,items:s.items.map(x=>({exercise_id:trim(x.exercise_id),name:trim(x.name),equipment:trim(x.equipment),category:trim(x.category),body_area:trim(x.body_area),reps:numberOrNull(x.reps),sets:numberOrNull(x.sets),load_kg:numberOrNull(x.load_kg),height_cm:numberOrNull(x.height_cm)}))}));
 for(const k of ['warmup','finisher'])if(plan[k])plan[k]={exercise_id:trim(plan[k].exercise_id),name:trim(plan[k].name),equipment:trim(plan[k].equipment),category:trim(plan[k].category),body_area:trim(plan[k].body_area),seconds:Number(plan[k].seconds)};
 return plan;
}
// Read only; all slots rotate in the same direction. Timing is independent of exercise names.
export function groupStationFrame(round,elapsed){
 if(round?.version!==1||!round.plan||groupStationIssue(round.plan)||!integer(round.index,1,round.plan.rounds))return null;
 const p=round.plan,n=p.stations.length,work=Number(p.station_seconds),change=Number(p.transition_seconds),span=work+change,total=n*span;
 const t=Math.max(0,Math.min(total,Math.floor(Number(elapsed)||0))),finished=t===total;
 const slot=Math.min(n-1,Math.floor(t/span)),offset=t-slot*span,swap=!finished&&offset>=work;
 const hasInterval=p.stations.some(s=>s.mode==='interval'),hasTimed=hasInterval||p.stations.some(s=>s.mode==='emom');
 const period=hasInterval?Number(p.work_seconds)+Number(p.rest_seconds):60,workPhase=hasInterval?Number(p.work_seconds):period;
 const cycle=Math.min(Math.floor((work-1)/period),Math.floor(offset/period)),second=offset%period,rest=hasInterval&&second>=workPhase;
 const phase=finished?'FERDIG':swap?'BYTE STASJON':hasTimed&&rest?'KVILE':'ARBEID';
 const remaining=finished?0:swap?span-offset:hasTimed?Math.min(work-offset,rest?period-second:workPhase-second):work-offset;
 const next=(slot+1)%n;
 const cards=p.stations.map((s,i)=>{
  const timed=['interval','emom'].includes(s.mode),stationRest=s.mode==='interval'&&rest;
  return {title:s.title,station:i+1,mode:s.mode,athlete:String.fromCharCode(65+(i-slot+n)%n),nextAthlete:String.fromCharCode(65+(i-next+n)%n),items:s.items.map(x=>x.name),doses:s.items.map(x=>[x.sets!=null?x.sets+' sett':null,x.reps!=null?x.reps+' reps':null,x.load_kg!=null?x.load_kg+' kg':null,x.height_cm!=null?x.height_cm+' cm':null].filter(Boolean).join(' · ')),activeIndex:timed?cycle%s.items.length:null,phase:finished?'done':swap?'swap':stationRest?'rest':'work',remaining:finished||swap?null:work-offset,workSeconds:p.work_seconds};
 });
 const boundary=!finished&&t>0&&(offset===0||swap&&offset===work||!swap&&hasTimed&&(second===0||hasInterval&&second===workPhase));
 return {generic:true,round:Number(round.index),roundTotal:Number(p.rounds),stationTotal:n,slot:slot+1,phase,remaining,swap,finished,minute:cycle+1,cycleTotal:hasTimed?work/period:1,cards,boundary,signal:swap?'station':rest?'rest':'round'};
}
const individual={version:2,participation:'individual',participant_count:1,collaboration:'solo',scoring:{type:'time',fields:['time']}};
const levelsFor=x=>Object.fromEntries(['rx','scaled','foundation'].map(k=>[k,{reps:x.reps==null?'':String(x.reps),sets:x.sets==null?'':String(x.sets),loadMode:x.load_kg==null?'none':'kg',loadKg:x.load_kg==null?'':String(x.load_kg),heightCm:x.height_cm==null?'':String(x.height_cm),durationSeconds:x.duration_seconds==null?'':String(x.duration_seconds)}]));
export function compileGroupStationWod(input,name,{published=false}={}){
 const p=normalizeGroupStationPlan(input),title=trim(name);if(!title||title.length>120)throw Error('Gi gruppetimen eit namn.');
 const totals=groupStationTotals(p),blocks=[],items=[];let order=0;
 const addItem=(x,id,options={})=>{const row={exercise_id:x.exercise_id,exercise_name:x.name,equipment:x.equipment||'',category:x.category||'',body_area:x.body_area||'',sort_order:++order,block_id:id,reps:x.reps??null,sets:x.sets??null,load_kg:x.load_kg??null,height_cm:x.height_cm??null,load_mode:x.load_kg==null?'none':'kg',reps_mode:x.reps==null?'amrap':'fixed',side_mode:'none',superset_group:'A',levels:levelsFor(x),...options};items.push(row);return row};
 const addSimple=(x,id,label,warm)=>{const rows=[addItem(x,id,{reps_mode:'amrap'})];const seconds=x.seconds;const format=warm?'AMRAP':'For Time';const schema={format,duration_seconds:seconds,time_cap_seconds:seconds,items:rows,wod_engine:{...individual,blocks:[]},...(warm?{prep_countdown:true,flowPurpose:'prep',flowReporting:'done'}:{})};blocks.push({id,title:label,type:'workout',format,minutes:seconds/60,duration_seconds:seconds,session_duration_seconds:seconds,items:rows,itemsCount:rows.length,flowPurpose:warm?'prep':'perform',flowReporting:warm?'done':'sets',scoreMode:'none',transitionMode:'manual',scoring:individual.scoring,...(warm?{prep_countdown:true}:{}),session_timer_settings:{duration_seconds:seconds,workout_schema:schema}})};
 if(p.warmup)addSimple(p.warmup,'group-warmup','Felles oppvarming',true);
 const period=p.stations.some(s=>s.mode==='interval')?p.work_seconds+p.rest_seconds:60;
 for(let r=1;r<=p.rounds;r++){
  const id='group-round-'+r,round={version:1,index:r,plan:p},rows=[];
  for(const [i,s] of p.stations.entries()){
   const count=['interval','emom'].includes(s.mode)?p.station_seconds/period:s.items.length;
   for(let j=0;j<count;j++){
    const x=s.items[j%s.items.length];
    rows.push(addItem(x,id,{station_number:i+1,station_mode:s.mode,station_item_index:j+1,coach_note:s.title+' · '+(j+1),...(s.mode==='continuous'?{work_seconds:p.station_seconds,levels:levelsFor({...x,duration_seconds:p.station_seconds})}:{}),...(s.mode==='interval'?{work_seconds:p.work_seconds,rest_seconds:p.rest_seconds}:{}),minute_slot:'1'}));
   }
  }
  const seconds=totals.round_seconds,interval={work_every_seconds:p.station_seconds+p.transition_seconds,work_every_minutes:(p.station_seconds+p.transition_seconds)/60,work_seconds:p.station_seconds,rest_seconds:p.transition_seconds};
  const schema={format:'EMOM',duration_seconds:seconds,time_cap_seconds:seconds,interval,items:rows,parallel_station_round:round,wod_engine:{...individual,blocks:[]}};
  blocks.push({id,title:'Stasjonssirkel · runde '+r,type:'workout',format:'EMOM',minutes:seconds/60,duration_seconds:seconds,session_duration_seconds:seconds,emomIntervalSeconds:interval.work_every_seconds,interval,items:rows,itemsCount:rows.length,flowPurpose:'perform',flowReporting:'sets',scoreMode:'none',scoring:individual.scoring,transitionMode:r<p.rounds&&p.round_pause_seconds>0?'timed':'manual',transitionSeconds:r<p.rounds?p.round_pause_seconds:0,parallel_station_round:round,session_preserve_items:true,session_timer_settings:{duration_seconds:seconds,work_seconds:p.station_seconds,rest_seconds:p.transition_seconds,rounds:p.stations.length,workout_schema:schema}});
 }
 if(p.finisher)addSimple(p.finisher,'group-finisher','Felles avslutning',false);
 const format='Samansett økt',schema={version:6,format,library_category:'standard',duration_seconds:totals.total_seconds,parallel_station_plan:p,items,composite_blocks:blocks,wod_engine:{...individual,blocks}};
 const movements=p.stations.map((s,i)=>(i+1)+'. '+s.title+': '+s.items.map(x=>x.name).join(' · ')).join('\n');
 return {name:title,format,category:'main',duration_minutes:Math.ceil(totals.total_seconds/60),movements,notes:'Gruppetime · '+p.stations.length+' parallelle stasjonar · '+p.rounds+' rundar.',is_published:!!published,timer_settings:{duration_seconds:totals.total_seconds,workout_schema:schema}};
}
