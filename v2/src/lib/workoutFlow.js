// FLOW: purpose is independent of timer format. Legacy templates remain readable.
export const FLOW_PURPOSES=[['prep','Felles oppvarming'],['build','Teknikk / finn arbeidsvekt'],['perform','Hovudøkt'],['recovery','Nedtrapping']]
export const FLOW_REPORTING=[['auto','Automatisk etter føremål og format'],['done','Berre utført'],['sets','Settvis resultat'],['score','Hovudresultat']]
export function flowPurpose(block={},schema={}){
 if(FLOW_PURPOSES.some(([key])=>key===block.flowPurpose))return block.flowPurpose
 if(['warmup','flow_prep'].includes(schema.library_category))return 'prep'
 if(schema.library_category==='flow_build')return 'build'
 if(schema.library_category==='flow_recovery')return 'recovery'
 const title=String(block.title||'').replace(/^Del\s+[A-H0-9]+\s*[–—:-]\s*/i,'').trim()
 if(/^(felles )?(oppvarming|warm[ -]?up)\b/i.test(title))return 'prep'
 if(/^(fri teknisk innøving|teknisk førebuing|finn arbeidsvekt|finn vekt|build to (a )?working weight)\b/i.test(title))return 'build'
 if(/^(nedtrapping|cool[ -]?down)\b/i.test(title))return 'recovery'
 return 'perform'
}
export function flowReporting(block={},schema={}){
 if(FLOW_REPORTING.some(([key])=>key===block.flowReporting&&key!=='auto'))return block.flowReporting
 if(['completion','none'].includes(block.scoreMode))return 'done'
 if(block.scoreMode==='load')return 'sets'
 if(block.scoreMode&&block.scoreMode!=='auto')return 'score'
 if(flowPurpose(block,schema)!=='perform')return 'done'
 if(/^(AMRAP|For Time|Chipper|Death By|Ladder)$/i.test(block.format||'')||['Couplet','Triplet'].includes(block.format)&&['AMRAP','For Time'].includes(block.combinationMode||block.combination_mode))return 'score'
 return 'sets'
}
export function flowBlockForItem(item,schema={},format=''){
 const blocks=schema.wod_engine?.blocks?.length>1?schema.wod_engine.blocks:schema.composite_blocks||[]
 return blocks.find(b=>b.id===item.block_id)||{id:'main',title:format,format,combination_mode:schema.combination_mode,flowPurpose:schema.flowPurpose,flowReporting:schema.flowReporting}
}
export function flowItemGroup(item,schema={},format=''){
 const block=flowBlockForItem(item,schema,format)
 if(block.samspel||block.warmup_group)return {id:block.id,title:block.title||format,reporting:'done',purpose:flowPurpose(block,schema)}
 if(schema.library_category==='warmup')return {id:item.warmup_phase==='movement_rehearsal'?'warmup-build':'warmup-prep',title:item.warmup_phase==='movement_rehearsal'?'Teknikk / finn arbeidsvekt':'Felles oppvarming',reporting:'done'}
 return {id:block.id,title:block.title||format,reporting:flowReporting(block,schema),purpose:flowPurpose(block,schema)}
}
export function emptyFlowSet(set={}){return {...set,planned_fields:[],flow_status:'',reps:'',load_kg:'',height_cm:'',time_text:'',time_seconds:'',rir:'',complex_status:''}}
export function clearFlowItem(item){return {...item,prescribed_sets_prefilled:false,rowValue:'',workSeconds:'',sets:(item.sets||[]).map(emptyFlowSet)}}

export function flowCompletionRows(scores={}){return Object.entries(scores).filter(([key,v])=>key.startsWith('flow:')&&['done','partial','skipped'].includes(v?.status)).map(([key,v])=>({id:key.slice(5),title:v.title||key.slice(5),status:v.status}))}

export function hasMeasuredFlowSet(set={},prefilled=false){const entered=v=>v!=null&&String(v).trim()!=='';return [set.load_kg,set.height_cm,set.time_seconds,set.time_text,set.rir,set.complex_status].some(entered)||!prefilled&&entered(set.reps)}

// Warmup is quality practice, not a measured result. Timer records are retained separately.
export function isWarmupResultBlock(block={},schema={}){return Boolean(block.warmup_group)||flowPurpose(block,schema)==='prep'||schema.library_category==='warmup'}
export function isWarmupResultItem(item,schema={},format=''){return isWarmupResultBlock(flowBlockForItem(item,schema,format),schema)}

// An explicit early exit is not a completed workout, even if earlier parts
// were completed or capped. Preserve the existing standalone cap semantics.
export function workoutCompletionFields(snapshot={}, {incomplete=false,manualEntry=false}={}){
 const endedEarly=!manualEntry&&(snapshot.session_ended_early===true||snapshot.standalone_for_time_partial===true&&snapshot.phase==='AVBROTEN')
 return {completion_status:endedEarly?'incomplete':snapshot.phase==='TIDSGRENSE'?'time_cap':incomplete?'incomplete':'completed',completed:!endedEarly&&!incomplete}
}

// Older timer records can say completed=true to mean the attempt was saved.
// Prefer a recorded partial outcome or cap when displaying goal completion.
export function workoutCompletionLabel(result={}){
 const status=result?.completion_status
 if(['incomplete','partial','aborted'].includes(status))return 'Delvis gjennomført'
 if(status==='time_cap'||result?.time_cap_reached===true)return 'Tidsgrense'
 if(result?.completed===false)return 'Delvis gjennomført'
 if(status==='completed'||result?.completed===true)return 'Fullført'
 return null
}

// Only copy an explicitly entered, valid weight from a measured or editable
// set. Never write values into skipped, completion-only or failed rows.
const enteredWeight=v=>v!=null&&String(v).trim()!==''
const editableWeightSet=s=>!!s&&[null,undefined,''].includes(s.flow_status)&&[null,undefined,'','complete'].includes(s.complex_status)
export function missingResultWeight(set){return editableWeightSet(set)&&enteredWeight(set.reps)&&Number.isFinite(Number(set.reps))&&Number(set.reps)>0&&!enteredWeight(set.load_kg)}
export function canCopyFirstResultWeight(sets=[]){
 const first=sets[0],value=first?.load_kg
 return editableWeightSet(first)&&enteredWeight(value)&&Number.isFinite(Number(value))&&Number(value)>=0&&sets.slice(1).some(s=>editableWeightSet(s)&&!enteredWeight(s.load_kg))
}
export function copyFirstResultWeight(sets=[]){
 if(!canCopyFirstResultWeight(sets))return sets
 return sets.map((s,i)=>i>0&&editableWeightSet(s)&&!enteredWeight(s.load_kg)?{...s,load_kg:sets[0].load_kg}:s)
}

 // Explicitly copy reps only into empty, editable result rows. Never fill a
 // skipped/failed row or overwrite a manually adjusted repetition count.
export function canCopyFirstResultReps(sets=[]){
 const first=sets[0],value=first?.reps
 return editableWeightSet(first)&&enteredWeight(value)&&Number.isInteger(Number(value))&&Number(value)>=0&&sets.slice(1).some(s=>editableWeightSet(s)&&!enteredWeight(s.reps))
}
export function copyFirstResultReps(sets=[]){
 if(!canCopyFirstResultReps(sets))return sets
 return sets.map((s,i)=>i>0&&editableWeightSet(s)&&!enteredWeight(s.reps)?{...s,reps:sets[0].reps,planned_fields:(s.planned_fields||[]).filter(k=>k!=='reps')}:s)
}
