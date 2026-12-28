import {canLeavePreparedWod} from './prestartExit.js'

// This beta only edits an untouched personal working copy. The ordinary
// result pipeline, linked PT sessions and saved library WODs are not changed.
const supported=new Set(['AMRAP','EMOM','For Time','Chipper','Strength','Stasjonssirkel','Intervall','Tabata','Row Intervals','Eigen økt','Samansett økt','Nedteljing','Stoppeklokke'])
export function canOpenTimerStudio({mode,source,items=[],snapshot={},manualEntry,finishOpen,classSessionId,assignmentId,programSessionId,appointmentId,offline}={}){
 if(offline||manualEntry||finishOpen||classSessionId||assignmentId||programSessionId||appointmentId)return false
 if(mode==='home')return true
 if(mode!=='active'||snapshot.countdownDeadline!=null||!canLeavePreparedWod(snapshot))return false
 if(!source)return !items.length
 const schema=source.timer_settings?.workout_schema
 if(!schema||!supported.has(source.format)||source.personal_synkron||source.personal_ygig||source.personal_free_split_level||schema.parallel_station_plan||schema.platform_studio||schema.group_calorie_battle||schema.vierkraft_rotation||schema.samspel||schema.wod_engine?.participation&&schema.wod_engine.participation!=='individual')return false
 if(source.session_wod_ids?.length||schema.wod_engine?.blocks?.some(b=>b.skill||b.samspel||b.source_wod_id||b.session_timer_settings||b.engine?.participation&&b.engine.participation!=='individual')||schema.composite_blocks?.some(b=>b.skill||b.samspel||b.source_wod_id||b.session_timer_settings))return false
 return true
}

export function makeTimerStudioSession(wod){
 const schema=wod?.timer_settings?.workout_schema
 if(!wod?.name?.trim()||!schema||!schema.items?.length||!schema.wod_engine?.blocks?.length)throw Error('WOD-oppsettet er ikkje validert.')
 // Reuse precisely the builder's validated schema, but never attribute
 // locally edited results to the original WOD, assignment or other member.
 return {...wod,id:null,is_published:false,session_wod_ids:[],timer_studio_beta:true}
}
