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

export const PERSONAL_PARTNER_MODES=['YGIG','Engine Swap','Double EMOM','Synkron','Free Split','Vanleg trening saman']
export function personalPartnerAllowed(wod,{assignmentId=null,programSessionId=null,classSessionId=null}={}){
 const s=wod?.timer_settings?.workout_schema||{}
 const engine=s.wod_engine||{}
 return !assignmentId&&!programSessionId&&!classSessionId&&!s.samspel&&!s.session_contains_partner&&(!engine.participation||engine.participation==='individual')&&!engine.blocks?.some(b=>b.samspel||b.participation&&b.participation!=='individual')&&!s.composite_blocks?.some(b=>b.samspel||b.participation&&b.participation!=='individual')
}
export function personalPartnerResult(mode,name=''){
 if(!PERSONAL_PARTNER_MODES.includes(mode))return {}
 return {personal_partner:{mode,name:String(name||'').replace(/[\r\n]+/g,' ').trim().slice(0,120)},participation_verified:'partner'}
}

export function personalPartnerLabel(data={}){
 const p=data.personal_partner
 if(data.participation_verified!=='partner'||!PERSONAL_PARTNER_MODES.includes(p?.mode))return ''
 const name=String(p.name||'').replace(/[\r\n]+/g,' ').trim().slice(0,120)
 return 'Partnar: '+p.mode+(name?' · '+name:'')
}
// Remove only the generated annotation, not arbitrary user notes.
export function withoutPersonalPartnerNote(note,data={}){
 const label=personalPartnerLabel(data)
 if(!label)return String(note||'')
 const lines=String(note||'').replace(/\\n/g,'\n').replace(/\r\n?/g,'\n').split('\n')
 const i=lines.lastIndexOf(label)
 if(i>=0)lines.splice(i,1)
 return lines.join('\n').trim()
}
export function renamePersonalPartner(data,name){
 if(!personalPartnerLabel(data))return data
 const updated=personalPartnerResult(data.personal_partner.mode,name)
 return {...data,personal_partner:updated.personal_partner}
}
