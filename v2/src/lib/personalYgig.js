// Each ladder score is derived from one athlete's own rounds.
function hasAmrapLadder(schema){
 const hasPlan=part=>Array.isArray(part?.items)&&part.items.some(item=>item?.amrap_ladder!=null)
 return hasPlan(schema)||schema.wod_engine?.blocks?.some(hasPlan)||schema.composite_blocks?.some(hasPlan)
}

// Local timer preference only. Never changes the library prescription or writes for a partner.
export function personalYgigEligible(wod,{format=wod?.format,assignmentId=null,programSessionId=null,classSessionId=null}={}){
 const s=wod?.timer_settings?.workout_schema
 if(!wod?.id||format!=='AMRAP'||wod.format!=='AMRAP'||!s||assignmentId||programSessionId||classSessionId)return false
 if(hasAmrapLadder(s)||wod.category==='warmup'||s.library_category==='warmup'||s.session_composed||s.session_contains_partner||s.samspel||s.composite_blocks?.length||s.wod_engine?.blocks?.length>1)return false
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

export const PERSONAL_PARTNER_MODES=['YGIG','Engine Swap','Double EMOM','Synkron','Free Split','Vanleg trening saman']
export function personalPartnerAllowed(wod,{assignmentId=null,programSessionId=null,classSessionId=null}={}){
 const s=wod?.timer_settings?.workout_schema||{}
 const engine=s.wod_engine||{}
 return !hasAmrapLadder(s)&&!assignmentId&&!programSessionId&&!classSessionId&&!s.samspel&&!s.session_contains_partner&&(!engine.participation||engine.participation==='individual')&&!engine.blocks?.some(b=>b.samspel||b.participation&&b.participation!=='individual')&&!s.composite_blocks?.some(b=>b.samspel||b.participation&&b.participation!=='individual')
}
export function personalPartnerResult(mode,name=''){
 if(!PERSONAL_PARTNER_MODES.includes(mode))return {}
 return {personal_partner:{mode,name:String(name||'').trim().slice(0,120)},participation_verified:'partner'}
}

export function personalPartnerReadbackMode(data,note){
 const mode=data?.personal_partner?.mode
 if(data?.participation_verified!=='partner'||!PERSONAL_PARTNER_MODES.includes(mode))return ''
 const lines=String(note??'').replace(/\\n/g,'\n').split(/\r\n?|\n/)
 const alreadyShown=lines.some(line=>{
  const partner=line.match(/^\s*(?:Partnar|Partnarformat):\s*(.+)$/i)
  return partner?.[1].split('·',1)[0].trim()===mode
 })
 return alreadyShown?'':mode
}

// One clock, with work performed simultaneously and only the signed-in
// athlete's result saved. This does not connect two devices.
export function personalSynkronEligible(wod,context){
 return personalYgigEligible(wod,context)&&wod.timer_settings.workout_schema.row_amrap_max_distance!==true
}
export function personalSynkronSelected(wod,context){
 return wod?.personal_synkron===true&&wod?.personal_ygig!==true&&personalSynkronEligible(wod,context)
}
