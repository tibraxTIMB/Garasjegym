// Result-triggered two-team rotation. Independent of timed circuit formats.
export function battlePlan(schema){
 const p=schema?.group_calorie_battle;
 if(p?.version!==1||p.mode!=='partner_rep_triggered'||![2,4].includes(p.participant_count)||p.floor_turns_per_person!==2||p.turns_per_team!==4||![2,p.participant_count/2].includes(p.teams?.length)||p.teams[0]?.slots?.join()!=='A,B'||p.teams.length===2&&p.teams[1]?.slots?.join()!=='C,D'||p.teams[0]?.machines?.join()!=='bike,row'||p.teams.length===2&&p.teams[1]?.machines?.join()!=='row,bike')return null;
 if(!Number.isInteger(p.floor_rounds_per_turn)||p.floor_rounds_per_turn<1||p.floor_rounds_per_turn>10||!Number.isInteger(p.cap_seconds)||p.cap_seconds<60||p.cap_seconds>7200)return null;
 const items=schema.items||[];
 const floor=items.filter(x=>Number.isInteger(x.reps)&&x.reps>0);
 const erg=items.filter(x=>x.reps==null);
 if(!floor.length||erg.length!==2||!erg.some(x=>/bike|sykkel/i.test(x.exercise_name))||!erg.some(x=>/^row$/i.test(x.exercise_name)))return null;
 const unit=p.unit==='m'?'m':'cal'
 if(items.length!==floor.length+2||erg.some(x=>x.erg_max&&x.erg_max!==unit))return null
 return {...p,floor,erg,unit};
}
export function battleProgress(plan,events=[]){
 const counts=plan.participant_count===2?[0]:[0,0],times=counts.map(()=>[]),n=plan.floor_rounds_per_turn,half=2*n,total=4*n;
 for(const event of events){
  const i=event.team;
  if(!Number.isInteger(i)||i<0||i>=counts.length||!Number.isInteger(event.seconds)||event.seconds<0||event.seconds>plan.cap_seconds)continue;
  const barrier=counts.every(v=>v>=half)?total:half;
  if(counts[i]>=barrier)continue;
  counts[i]++;
  if(counts[i]%n===0)times[i].push(event.seconds);
 }
 const phase=counts.every(v=>v>=half)?1:0,done=counts.every(v=>v>=total);
 const teams=counts.map((count,i)=>{
  const stage=Math.min(3,Math.floor(count/n)),waiting=count>=(phase?total:half);
  // During a barrier, preserve the last machine occupant instead of rotating early.
  const turn=waiting?Math.max(0,stage-(count===half||count===total?1:0)):stage;
  const actualTurn=waiting?phase*2+1:turn;
  return {count,stage,waiting,machine:plan.teams[i].machines[phase],floor:plan.teams[i].slots[actualTurn%2],erg:plan.teams[i].slots[1-actualTurn%2],within:count%n,splitSeconds:times[i]};
 });
 return {counts,phase,done,teams,half,total};
}
export function personalFloorRounds(plan,events,slot){
 const i=slot==='A'||slot==='B'?0:1;
 const count=battleProgress(plan,events).counts[i],n=plan.floor_rounds_per_turn;
 if(count==null)return 0;
 const parity=plan.teams[i].slots.indexOf(slot);
 if(parity<0)return 0;
 let result=0;
 for(let j=0;j<4;j++)if(j%2===parity)result+=Math.max(0,Math.min(n,count-j*n));
 return result;
}
export function calValue(v){return String(v??'').trim()!==''&&Number.isInteger(Number(v))&&Number(v)>=0&&Number(v)<=100000?Number(v):null}
export function battleTotals(scores){
 const clean=scores.map(calValue);
 if(clean.length===2&&clean.every(v=>v!==null))return {totals:[clean[0]+clean[1]],winner:null};
 if(clean.length!==4||clean.some(v=>v===null))return null;
 const totals=[clean[0]+clean[1],clean[2]+clean[3]];
 return {totals,winner:totals[0]===totals[1]?null:totals[0]>totals[1]?1:2};
}
export function battleExercises(plan,rounds,personal){
 const blank={load_kg:null,time_text:null,time_seconds:null,height_cm:null};
 const floor=plan.floor.filter(()=>rounds>0).map(x=>({exercise_id:x.exercise_id,exercise_name:x.exercise_name,sets:Array.from({length:rounds},()=>({...blank,reps:x.reps}))}));
 const ergs=plan.erg.flatMap(x=>{
  const value=calValue(personal[/^row$/i.test(x.exercise_name)?'row':'bike']);
  return value===null?[]:[{exercise_id:x.exercise_id,exercise_name:x.exercise_name,row_value:value,...(plan.unit==='m'?{row_unit:'m',meters:value}:{row_unit:'cal',calories:value}),sets:[{...blank,reps:null}]}];
 });
 return [...floor,...ergs].map((x,i)=>({...x,sort_order:i+1}));
}

// Partner identity is relative to the signed-in athlete, not a fixed starting slot.
export function battleParticipantName(slot,ownSlot,names={}){
 if(slot===ownSlot)return 'Deg';
 if(slot==='A'||slot==='B')return String(names.partner||'').trim()||'Partnar';
 return String(names[slot]||'').trim()||('Gjest '+(slot==='C'?1:2));
}

// Keep an absolute start time so running drafts survive reloads. A paused
// draft freezes at pausedAt, including fractions of a second on resume.
export function battleClock(state,cap,now){
 const {start,end,pausedAt}=state
 const left=start==null||end!=null?0:Math.max(0,Math.ceil((start-now)/1000))
 const elapsed=end??(start==null?0:Math.min(cap,Math.max(0,Math.floor(((pausedAt??now)-start)/1000))))
 return {left,elapsed,remaining:cap-elapsed}
}
export function changeBattleClock(state,action,now,cap){
 if(state.end!=null||state.submitted||state.retrospective)return state
 if(action==='reset')return {...state,start:null,pausedAt:null,prepared:true,events:[],swapped:false,scores:['','','',''],personal:{row:'',bike:''}}
 if(state.start==null){
  if(action==='prepare')return {...state,prepared:true}
  if(action==='back')return {...state,prepared:false}
  if(state.prepared&&(action==='start'||action==='countdown'))return {...state,start:now+(action==='countdown'?10000:0),pausedAt:null}
  return state
 }
 const {left,elapsed}=battleClock(state,cap,now)
 if(left)return action==='cancel'?{...state,start:null,prepared:true}:state
 if(elapsed>=cap)return {...state,end:cap}
 if(action==='pause'&&state.pausedAt==null)return {...state,pausedAt:now}
 if(action==='resume'&&state.pausedAt!=null)return {...state,start:state.start+Math.max(0,now-state.pausedAt),pausedAt:null}
 if(action==='finish')return {...state,end:elapsed}
 return state
}
