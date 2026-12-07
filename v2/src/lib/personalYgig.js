// Local timer preference only. Never changes the library prescription or writes for a partner.
export function personalYgigEligible(wod,{format=wod?.format,assignmentId=null,programSessionId=null,classSessionId=null}={}){
 const s=wod?.timer_settings?.workout_schema
 if(!wod?.id||format!=='AMRAP'||wod.format!=='AMRAP'||!s||assignmentId||programSessionId||classSessionId)return false
 if(wod.category==='warmup'||s.library_category==='warmup'||s.session_composed||s.session_contains_partner||s.samspel||s.composite_blocks?.length||s.wod_engine?.blocks?.length>1)return false
 if(s.wod_engine?.participation&&s.wod_engine.participation!=='individual')return false
 if(s.wod_engine?.blocks?.some(b=>b.samspel||b.participation&&b.participation!=='individual'||b.format&&b.format!=='AMRAP'))return false
 if(!Array.isArray(s.items)||!s.items.length||s.items.some(i=>i.is_rest)||['prep','build','recovery'].includes(s.flowPurpose)||s.flowReporting==='done')return false
 return Number(s.duration_seconds||Number(wod.duration_minutes)*60)>0
}
export function personalYgigSelected(wod,context){
 return wod?.personal_ygig===true&&personalYgigEligible(wod,context)
}
export function personalYgigResult(selected){
 return selected?{personal_ygig:true,participation_verified:'partner'}:{}
}
