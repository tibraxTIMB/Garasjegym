// MINIMALWERK: conservative watch projection of GG's persisted WOD schema.
// Never modify the source plan. Unsupported features are explicit, not silently flattened.
import {getWodSchemaItems,sortWodItems} from '../../v2/src/lib/wodOrdering.js';
import {isEmomFormat,emomIntervalSeconds} from '../../v2/src/lib/wodEngine.js';
import {compositeBlockForTimer,compositeTimerConfig} from '../../v2/src/lib/compositeWod.js';
import {validateSplits} from './ghost.mjs';
import {cardDose} from '../../v2/src/lib/wodCard.js';
import {prescribedKg} from '../../v2/src/lib/doseProfile.js';
import {previousExerciseResult} from '../../v2/src/lib/previousResult.js';
const fail=m=>{throw new Error(m)};
const whole=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const number=v=>v==null||String(v).trim()===''?null:Number(v);
const text=(v,n=120)=>String(v??'').trim().slice(0,n);
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const solo=x=>!x?.samspel&&!x?.session_contains_partner&&(!x?.participation||x.participation==='individual')&&(!x?.participant_count||Number(x.participant_count)===1)&&(!x?.collaboration||x.collaboration==='solo');
const immutable=x=>JSON.parse(JSON.stringify(x));
const roundReps=v=>{const raw=String(v??'').trim();if(!/^\d+(?:\s*[-–—/,]\s*\d+){1,59}$/.test(raw))return [];const seq=raw.split(/\s*[-–—/,]\s*/).map(Number);return seq.every(n=>whole(n,1,2000))?seq:[];};
// Capability-gated subset: two local partner blocks, one total distance confirmation, fixed-rep AMRAP.
// Other partner runtimes remain rejected, and no partner's individual performance is inferred.
function sharedPartnerCap(blocks){
 if(!Array.isArray(blocks)||blocks.length!==2)return 0;
 const [a,b]=blocks,cap=a.shared_cap_seconds;
 const valid=x=>x.participation==='partner'&&Number(x.participant_count)===2&&!x.samspel&&!x.warmup_group&&!x.session_timer_settings&&!x.platform_plan&&!x.vierkraft_rotation&&x.flowPurpose!=='prep'&&x.flowReporting!=='done';
 return whole(cap,1,10800)&&valid(a)&&valid(b)&&a.format==='For Time'&&a.collaboration==='you_go_i_go'&&Number(a.rounds)===1&&b.format==='AMRAP'&&b.collaboration==='free_split'&&a.transitionMode!=='timed'&&!Number(a.transitionSeconds||0)&&!b.shared_cap_seconds&&Math.round(Number(a.minutes)*60)===cap&&Math.round(Number(b.minutes)*60)===cap?cap:0;
}
export function compileWatchPlan(wod,{level='rx',variant='common',previousLogs=[],sharedBuyInV1=false}={}){
 if(!uuid(wod?.id)||wod.is_archived||!['rx','scaled','foundation'].includes(level)||!['common','men','women'].includes(variant))fail('Invalid WOD or prescription');
 const s=wod.timer_settings?.workout_schema;
 if(!s||!solo(s)||!solo(s.wod_engine)||!solo(wod))fail('Only individual saved WODs');
 const all=sortWodItems(getWodSchemaItems(s)), stored=s.wod_engine?.blocks;
 const composite=wod.format==='Samansett økt';
 const blocks=composite?(stored?.length?stored:s.composite_blocks):[{id:'main',title:wod.name,format:wod.format,items:all}];
 if(!Array.isArray(blocks)||!whole(blocks.length,1,8)||(!composite&&stored?.length>1))fail('Unsupported block structure');
 const cap=composite&&sharedBuyInV1===true?sharedPartnerCap(blocks):0;
 if(blocks.some(b=>b.shared_cap_seconds)&&!cap)fail('Shared Buy-in requires updated watch and exact supported partner plan');
 const ids=new Set();let count=0;
 const parts=blocks.map((b,bi)=>{
   if((!cap&&!solo(b))||!solo(b.session_timer_settings?.workout_schema)||!solo(b.session_timer_settings?.workout_schema?.wod_engine)||!b.id||ids.has(b.id))fail('Nonindividual or invalid block');
   ids.add(b.id);
   const items=sortWodItems(composite?all.filter(x=>(x.block_id||x.blockId)===b.id):all);
   if(!items.length||items.length>12||items.some(x=>x.is_rest||!uuid(x.exercise_id)))fail('Unresolved exercise or embedded rest');
   count+=items.length;
   const settings=composite?compositeTimerConfig(compositeBlockForTimer({...b,items},bi)).timerSettings:wod.timer_settings;
   const bs=settings.workout_schema||{}, warm=!!b.warmup_group||b.flowPurpose==='prep'||b.flowReporting==='done'||bs.prep_only===true||wod.category==='warmup'||s.library_category==='warmup';
   const f=b.format;let mode,seconds=0,every=0,work=0,rest=0,slots=0,includeFinalRest=false;
   const duration=number(bs.duration_seconds??settings.duration_seconds??(composite?b.duration_seconds:null)??(number(wod.duration_minutes)==null?null:Number(wod.duration_minutes)*60));
   if(f==='AMRAP'){mode=0;seconds=duration;if(!whole(seconds,1,10800))fail('AMRAP duration required');}
   else if(isEmomFormat(f)){mode=1;every=emomIntervalSeconds(f,bs.interval||{});seconds=duration;
     if(!whole(seconds,1,10800)||!whole(every,5,3600)||seconds%every!==0)fail('Exact EMOM duration required');slots=seconds/every;}
   else if(['Tabata','Intervall','Row Intervals','Stasjonssirkel'].includes(f)){
     const station=f==='Stasjonssirkel';
     const circuit=bs.station_circuit;
     if(station&&(!circuit||circuit.rotation!=='all_rotate_together'||number(circuit.station_count)!==items.length||!whole(items.length,2,8)))fail('Station circuit requires explicit individual rotation');
     mode=f==='Tabata'?2:3;
     work=number(station?circuit.work_seconds:bs.interval?.work_seconds??settings.work_seconds);
     rest=number(station?circuit.transition_seconds:bs.interval?.rest_seconds??settings.rest_seconds);
     const rounds=number(station?circuit.rounds:bs.rounds??settings.rounds);
     includeFinalRest=!station&&bs.include_final_rest===true;
     if(!whole(work,1,600)||!whole(rest,0,600)||!whole(rounds,1,60))fail('Explicit interval timing required');
     slots=rounds*items.length;if(slots>180)fail('Too many intervals');
     seconds=work*slots+rest*(slots-(includeFinalRest?0:1));if(duration!=null&&duration!==seconds)fail('Ambiguous interval duration');
   }else if(f==='For Time'||f==='Chipper'){mode=4;seconds=number(bs.time_cap_seconds)??0;if(!whole(seconds,0,10800))fail('Invalid cap');}
   else if(f==='Strength'){mode=6;seconds=0;}
   else if(warm&&f==='Eigen økt'){mode=5;seconds=duration??0;if(!whole(seconds,0,10800))fail('Invalid preparation duration');}
   else fail('Unsupported watch format: '+f);
   const rows=items.map((x,i)=>{
     const stationOpen=f==='Stasjonssirkel'&&x.reps_mode==='amrap';
     if(x.is_complex||x.side_mode&&x.side_mode!=='both'&&x.side_mode!=='none'||x.load_per_implement||x.reps_mode&&x.reps_mode!=='fixed'&&!stationOpen)fail('Complex, side-specific or variable dosage not yet supported');
     const d=x.levels?.[level];if(x.levels&&!d)fail('Missing chosen level');
     const reps=number(d?.reps??x.reps);
     const openStrengthReps=mode===6&&!warm&&d?.maxReps===true&&reps===null;
     const openStationReps=stationOpen&&!warm;
     if(d?.maxReps===true&&reps===null&&!openStrengthReps&&!openStationReps)fail('Open reps require an explicit strength set or station');
     const seq=mode===4&&f==='For Time'?roundReps(d?.reps??x.reps):[];
     const sets=number(d?.sets??x.sets);
     const durationSeconds=number(d?.durationSeconds??x.work_seconds);
     const distanceMeters=number(d?.distanceMeters??x.meters);
     const calories=number(d?.calories??x.calories);
     const dose=cardDose(x,level,false,variant);
     if(!text(x.exercise_name||x.name)||!dose)fail('Missing exercise display');
     // Only explicitly unambiguous single kg value is a suggestion. Percent/RIR/sex variants stay textual.
     const load=d?.loadMode==='kg'?number(prescribedKg(d,variant)):!d?number(x.load_kg):null;
     const previous=previousExerciseResult(previousLogs,x);
     return {key:bi+'-'+i,id:x.exercise_id,name:text(x.exercise_name||x.name),dose:text(dose,240),
       reps:!openStationReps&&whole(reps,1,2000)?reps:null,...(openStrengthReps||openStationReps?{maxReps:true}:{}),...(seq.length?{roundReps:seq}:{}),sets:whole(sets,1,60)?sets:null,
       durationSeconds:whole(durationSeconds,1,86400)?durationSeconds:null,
       distanceMeters:distanceMeters>0&&Number.isFinite(distanceMeters)?distanceMeters:null,
       calories:calories>0&&Number.isFinite(calories)?calories:null,
       kg:load!=null&&Number.isFinite(load)&&load>=0?load:null,
       slot:text(x.minute_slot,100),previous:previous?text(previous.summary,120):null};
   });
   if(cap&&bi===0){if(rows.length!==1||rows[0].distanceMeters==null||rows[0].reps!=null||rows[0].calories!=null||rows[0].durationSeconds!=null)fail('Buy-in needs one total distance target');rows[0].dose=text(rows[0].dose+' | '+text(b.instruction,150),240);}
   if(cap&&(warm||seconds!==cap))fail('Shared cap must match both parts');
   if(mode===6&&!warm&&rows.some(x=>x.sets==null||x.reps==null&&x.maxReps!==true))fail('Strength requires fixed sets and fixed or explicit open reps');
   if(mode===0&&!warm&&rows.some(x=>x.reps==null||x.distanceMeters!=null||x.calories!=null||x.durationSeconds!=null))fail('AMRAP requires fixed rep sequence');
   // A rep ladder may vary on only one movement; fixed-rep rows repeat every round.
   const seqs=rows.map(r=>r.roundReps||[]);
   const sequenceLength=seqs.find(seq=>seq.length)?.length||0;
   const explicitRounds=number(bs.planned_for_time_rounds??bs.rounds??settings.rounds??b.rounds);
   const candidateRoundGoal=sequenceLength||(whole(explicitRounds,1,60)?explicitRounds:0);
   const fixedRoundGoal=mode===4&&f==='For Time'&&candidateRoundGoal&&rows.every((r,i)=>
     (seqs[i].length===candidateRoundGoal||(!seqs[i].length&&whole(r.reps,1,2000)))&&
     r.durationSeconds==null&&r.distanceMeters==null&&r.calories==null)&&
     (explicitRounds==null||explicitRounds===candidateRoundGoal)?candidateRoundGoal:0;
   if(mode===4&&f==='For Time'&&sequenceLength&&!fixedRoundGoal)fail('Incompatible explicit For Time round prescriptions');
   const transition=b.transitionMode==='timed'?number(b.transitionSeconds):0;
   if(!whole(transition,0,3600))fail('Invalid transition');
   return {id:String(b.id),title:text(b.title||f),format:f,mode,seconds,every,work,rest,slots,includeFinalRest,warm,transition,...(cap&&bi===0?{roundGoal:1,sharedBuyIn:true}:fixedRoundGoal?{roundGoal:fixedRoundGoal}:{}),items:rows};
 });
 if(count>32||(composite&&count!==all.length))fail('Plan exceeds watch limit or has unassigned exercises');
 return immutable({version:1,wodId:wod.id,title:text(wod.name),format:wod.format,level,variant,parts,...(cap?{sharedCapSeconds:cap}:{}),engine:s.wod_engine??null});
}
// Optional native Garmin session metrics. They are not performance scores.
export function validateActivityMetrics(raw){
 if(raw==null)return null;
 if(typeof raw!=='object'||Array.isArray(raw))fail('Invalid activity metrics');
 const result={source:'garmin_activity_info'};
 const fields=[['calories','calories_kcal',0,100000,true],['timerMillis','timer_milliseconds',0,86400000*7,true],['averageHeartRate','average_heart_rate',1,254,true],['maxHeartRate','max_heart_rate',1,254,true],['trainingEffect','training_effect',0,5,false],['pulseSamples','pulse_samples',0,604800,true]];
 for(const [from,to,low,high,integer] of fields){const n=raw[from];if(n==null)continue;if(!Number.isFinite(n)||n<low||n>high||(integer&&!Number.isInteger(n)))fail('Invalid '+from);result[to]=n;}
 if(raw.zoneSamples!=null){if(!Array.isArray(raw.zoneSamples)||raw.zoneSamples.length!==7||raw.zoneSamples.some(n=>!whole(n,0,604800)))fail('Invalid zone samples');result.zone_samples=raw.zoneSamples.slice();}
 return result;
}
export function makeWatchPayload(plan,result,{saveToken,workoutDate}){
 if(!uuid(saveToken)||!/^\d{4}-\d{2}-\d{2}$/.test(workoutDate)||!plan?.parts?.length||result?.planId!==plan.planId||!Array.isArray(result.parts)||result.parts.length>plan.parts.length)fail('Invalid result identity');
 const activityMetrics=validateActivityMetrics(result.activityMetrics);
 let nativeRecording=null;
 if(result.nativeRecording!=null){
  const n=result.nativeRecording;
  if(n.saved!==true||!whole(n.startEpoch,946684800,4102444800)||typeof result.attemptId!=='string'||result.attemptId.split('-')[0]!==String(n.startEpoch))fail('Invalid native recording identity');
  nativeRecording={start_epoch:n.startEpoch,saved:true};
 }
 const exercises=[],summary=[],snapshots=[];let elapsed=0,measured=false,lastTimedEnd=0;
 for(const [i,part] of plan.parts.entries()){
   const r=result.parts[i];if(!r)break;
   if(r.id!==part.id||!whole(r.elapsed,0,86400)||!['completed','time_cap','incomplete'].includes(r.status)||!Array.isArray(r.sets)||r.sets.length>120)fail('Invalid part result');
   if(part.seconds&&r.elapsed>part.seconds)fail('Part exceeds time limit');
   if(plan.sharedCapSeconds){
    if(r.sets.length||elapsed+r.elapsed>plan.sharedCapSeconds)fail('Shared team score only, within total cap');
    if(i===0){
     if(r.status==='completed'&&(r.elapsed<=0||r.elapsed>=plan.sharedCapSeconds||r.rounds!==1||r.splits?.length!==1))fail('Buy-in completion needs one confirmed lap');
     if(r.status!=='completed'&&result.parts.length>1)fail('AMRAP requires completed buy-in');
     if(r.status==='time_cap'&&r.elapsed!==plan.sharedCapSeconds)fail('Invalid shared timeout');
     if(r.elapsed>0)measured=true;
    }else if(result.parts[0].status!=='completed'||(r.status==='completed'||r.status==='time_cap')&&elapsed+r.elapsed!==plan.sharedCapSeconds)fail('AMRAP must use exact remaining time');
   }
   elapsed+=r.elapsed;
   if(part.warm&&r.sets.length)fail('Warmup cannot produce performance sets');
   const actual=new Map(part.items.map(x=>[x.key,[]]));
   for(const set of r.sets){
     if(!actual.has(set.key)||set.confirmed!==true||!whole(set.reps,1,2000))fail('Only confirmed planned-exercise sets');
     const kg=set.kg;if(kg!==null&&(!Number.isFinite(kg)||kg<0||kg>1000))fail('Invalid load');
     const evidence={reps:set.reps,load_kg:kg??null};
     if(set.timing!=null&&nativeRecording){
      const t=set.timing;
      if(part.mode!==6||part.items.length!==1||!whole(t.offsetSeconds,0,86400)||!whole(t.durationSeconds,1,3600)||t.offsetSeconds<lastTimedEnd||t.offsetSeconds+t.durationSeconds>86400)fail('Invalid measured strength set timing');
      evidence.garmin_timing={offset_seconds:t.offsetSeconds,duration_seconds:t.durationSeconds};lastTimedEnd=t.offsetSeconds+t.durationSeconds;
     }
     actual.get(set.key).push(evidence);measured=true;
   }
   let rounds=null,extra=null;
   if(part.mode===0&&!part.warm){
     const perRound=part.items.reduce((a,x)=>a+x.reps,0);
     if(!whole(r.rounds,0,10000)||!whole(r.extra,0,perRound-1))fail('AMRAP score must be confirmed');rounds=r.rounds;extra=r.extra;measured=true;
   }
   if(part.mode===4&&!part.warm&&r.status==='completed'&&r.elapsed>0)measured=true;
   // Row intervals and stations can preserve measured timer duration even when no
   // distance, calories, weight or reps were entered. Never infer performance.
   if(!part.warm&&['Row Intervals','Stasjonssirkel'].includes(part.format)&&r.elapsed>0)measured=true;
   if(part.mode===4&&whole(part.roundGoal,1,60)){
     // Count only athlete-confirmed complete rounds, never scheduled work.
     if(!whole(r.rounds,0,part.roundGoal)||r.rounds>(r.splits??[]).length)fail('Unconfirmed For Time rounds');
     if(r.status==='completed'&&r.rounds!==part.roundGoal)fail('Incomplete prescribed For Time rounds');
     rounds=r.rounds;if(rounds>0)measured=true;
   }
   const splits=validateSplits(r.splits??[],r.elapsed);
   summary.push({laps:splits,id:part.id,title:part.title,format:part.format,elapsed:r.elapsed,completed:r.status==='completed',roundsCompleted:rounds,extra_reps:extra});
   if(!part.warm)for(const item of part.items){
     const sets=actual.get(item.key);
     exercises.push({exercise_id:item.id,exercise_name:item.name,sort_order:exercises.length+1,sets:sets.map(({garmin_timing,...s})=>s)});
     snapshots.push({block_id:part.id,exercise_name:item.name,sets});
   }
 }
 if(!measured||!exercises.length)fail('No measured individual results');
 const allDone=result.parts.length===plan.parts.length&&result.parts.every((r,i)=>{const p=plan.parts[i];if(r.status==='incomplete'||r.status==='time_cap'&&p.mode===4)return false;if(p.mode===6&&!p.warm){return p.items.every(x=>r.sets.filter(s=>s.key===x.key).length>=x.sets);}if(p.mode===1&&!p.warm&&p.items.length===1){return r.sets.filter(s=>s.key===p.items[0].key).length>=p.slots;}if((p.mode===1||p.mode===2||p.mode===3)&&!p.warm){return false;}return r.status==='completed'||r.status==='time_cap';});
 const lastAmrap=[...summary].reverse().find(x=>x.format==='AMRAP'&&x.roundsCompleted!==null);
 // Match the web receipt: the LAP confirms team distance, not individual metres.
 const buyIn=plan.sharedCapSeconds?{block_id:plan.parts[0].id,planned_team_meters:plan.parts[0].items[0].distanceMeters,team_meters:summary[0]?.completed===true?plan.parts[0].items[0].distanceMeters:null,personal_meters:null}:null;
 const soloTime=plan.parts.length===1&&plan.parts[0].mode===4&&summary[0]?.completed?summary[0].elapsed:null;
 return {save_token:saveToken,title:plan.title,source_wod_id:plan.wodId,workout_date:workoutDate,format:plan.format,rounds:Math.max(1,lastAmrap?.roundsCompleted??1),
   score_rounds:lastAmrap?.roundsCompleted??null,score_reps:lastAmrap?.extra_reps??null,score_time_seconds:soloTime,
   result_data:{...(nativeRecording?{native_recording:nativeRecording}:{}),...(activityMetrics?{activity_metrics:activityMetrics}:{}),version:3,source:'handgelenk',participation_verified:plan.sharedCapSeconds?'partner':'individual',...(plan.sharedCapSeconds?{team_score:true,score_scope:'team',shared_cap_seconds:plan.sharedCapSeconds,buy_in:buyIn}:{}),prescription_level:plan.level,format:plan.format,elapsed_seconds:elapsed,completed:allDone,completion_status:allDone?'completed':'incomplete',block_summary:summary,exercise_results:snapshots,wod_engine:plan.engine,wod_ids:[plan.wodId],wod_names:[plan.title]},exercises};
}
