import {flowPurpose} from './workoutFlow.js'
// The overall minutes of an open prep block are an estimate, not a time cap.
// Only a leading timed ergometer row (or an explicitly timed warmup stage)
// gets a clock. Subsequent exercises remain ONE manual activation group.
export function warmupRuntimePlan(block={},schema={},level='rx',resumeStage=null){
 if(block.format!=='Eigen økt'||block.prep_countdown===true||schema.prep_countdown===true||block.samspel||schema.samspel)return null
 if(block.participation&&block.participation!=='individual'||schema.wod_engine?.participation&&schema.wod_engine.participation!=='individual')return null
 if(!block.warmup_group&&flowPurpose({...block,flowPurpose:block.flowPurpose||schema.flowPurpose},schema)!=='prep')return null
 const items=Array.isArray(block.items)?block.items:[]
 if(items.length<2||items[0].is_rest)return null
 const row=items[0],name=String(row.exercise_name||row.name||'').trim()
 const explicit=row.warmup_stage==='timed'
 const restoringMixed=resumeStage==='row'||resumeStage==='manual'
 // An explicitly open warmup treats row time as a dose, not a timer stage.
 // Preserve deliberate legacy stages, including snapshots already in progress.
 if((block.prep_countdown===false||schema.prep_countdown===false)&&!explicit&&!restoringMixed)return null
 const rowing=/^(row|rowing|roing|romaskin)$/i.test(name)||String(row.equipment||'').toLowerCase()==='romaskin'&&row.row_unit==='s'
 if(!explicit&&!rowing)return null
 const dose=row.levels?.[level]?.durationSeconds
 const seconds=Number(dose||row.work_seconds||(row.row_unit==='s'?row.row_value:0))
 if(!Number.isSafeInteger(seconds)||seconds<1||seconds>3600)return null
 // Do not reinterpret further explicitly staged work as untimed.
 if(items.slice(1).some(x=>x.warmup_stage==='timed'))return null
 return {seconds,row,manualItems:items.slice(1)}
}
export function warmupManualSnapshot(rowElapsed,startedAt,now=Date.now(),phase='PÅGÅR'){
 const elapsed=Math.max(0,Math.floor(Number(rowElapsed)||0))+Math.max(0,Math.floor((now-startedAt)/1000))
 return {elapsed,laps:[],roundsCompleted:0,phase,hasStarted:true,running:false,countdown:false,countdownDeadline:null,remaining:0,displayTime:elapsed,savedAt:now,warmup_stage:'manual',warmup_row_elapsed:rowElapsed,warmup_manual_started_at:startedAt}
}
