// Technique is an authoring preset of the existing open, completion-only timer.
export const TECHNIQUE_FORMAT='Teknikkøving'
export const isTechniquePart=block=>block?.format==='Eigen økt'&&block.technique_practice===true
export const FREE_FLOW_FORMATS=['Aktivering','Mobilitet','Styrkedrill',TECHNIQUE_FORMAT,'Progresjonsøving']
export const partFormatValue=block=>isTechniquePart(block)?(FREE_FLOW_FORMATS.includes(block.free_flow_kind)?block.free_flow_kind:TECHNIQUE_FORMAT):block?.format||''
export const techniquePatch={format:'Eigen økt',technique_practice:true,flowPurpose:'build',flowReporting:'done',scoreMode:'none',participation:'individual',participant_count:1,collaboration:'solo',samspel:null,minutes:5,transitionMode:'manual',transitionSeconds:0,session_timer_settings:null}
export function freeFlowPatch(kind){return {...techniquePatch,free_flow_kind:kind,prep_countdown:false}}
export function freeTechniqueItem(item,block){
 if(item.is_rest)return item
 const levels=Object.fromEntries(Object.entries(item.levels||{}).map(([k,d])=>[k,{reps:'',sets:'',loadMode:'none',loadKg:'',loadKgMen:'',loadKgWomen:'',percent1rm:'',rir:'',rirRange:'',durationSeconds:'',distanceMeters:'',calories:'',heightCm:'',heightCmMen:'',heightCmWomen:'',tempo:d.tempo||'',variant:d.variant||'',instruction:d.instruction||''}]))
 return {...item,technique_practice:true,free_flow_kind:partFormatValue(block)||TECHNIQUE_FORMAT,reps:null,reps_mode:null,sets:null,load_mode:'none',load_kg:null,percent_1rm:null,rir:null,rpe:null,row_value:null,row_unit:null,meters:null,calories:null,work_seconds:null,rest_seconds:null,height_cm:null,minute_slot:null,prescription:null,levels}
}

// Main parts are freely reorderable. Legacy grouped warmup keeps its leading
// contiguous position until it is explicitly converted; never split its IDs.
export function orderMainParts(blocks,items,partId,delta){
 const prep=blocks.filter(b=>b.warmup_group),main=blocks.filter(b=>!b.warmup_group)
 const i=main.findIndex(b=>b.id===partId),j=i+delta
 if(i<0||j<0||j>=main.length)return {blocks,items}
 const sorted=[...main];[sorted[i],sorted[j]]=[sorted[j],sorted[i]]
 const ordered=[...prep,...sorted.map((b,n)=>({...b,title:/^Del [A-H]$/.test(b.title||'')?'Del '+String.fromCharCode(65+n):b.title}))]
 const order=new Map(ordered.map((b,n)=>[b.id,n]))
 return {blocks:ordered,items:[...items].sort((a,b)=>(order.get(a.blockId)??0)-(order.get(b.blockId)??0))}
}
export function insertMainPart(blocks,block,beforeId=null){
 const index=beforeId?blocks.findIndex(b=>b.id===beforeId&&!b.warmup_group):-1
 const rows=index<0?[...blocks,block]:[...blocks.slice(0,index),block,...blocks.slice(index)]
 let n=0;return rows.map(b=>b.warmup_group?b:({...b,title:/^Del [A-H]$/.test(b.title||'')?'Del '+String.fromCharCode(65+n++):(n++,b.title)}))
}
