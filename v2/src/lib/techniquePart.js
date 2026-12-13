// Technique is an authoring preset of the existing open, completion-only timer.
export const TECHNIQUE_FORMAT='Teknikkøving'
export const isTechniquePart=block=>block?.format==='Eigen økt'&&block.technique_practice===true
export const partFormatValue=block=>isTechniquePart(block)?TECHNIQUE_FORMAT:block?.format||''
export const techniquePatch={format:'Eigen økt',technique_practice:true,flowPurpose:'build',flowReporting:'done',scoreMode:'none',participation:'individual',participant_count:1,collaboration:'solo',samspel:null,minutes:5,transitionMode:'manual',transitionSeconds:0,session_timer_settings:null}
export function freeTechniqueItem(item){
 if(item.is_rest)return item
 const levels=Object.fromEntries(Object.entries(item.levels||{}).map(([k,d])=>[k,{reps:'',sets:'',loadMode:'none',loadKg:'',loadKgMen:'',loadKgWomen:'',percent1rm:'',rir:'',rirRange:'',durationSeconds:'',distanceMeters:'',calories:'',heightCm:'',heightCmMen:'',heightCmWomen:'',tempo:d.tempo||'',variant:d.variant||'',instruction:d.instruction||''}]))
 return {...item,technique_practice:true,reps:null,reps_mode:null,sets:null,load_mode:'none',load_kg:null,percent_1rm:null,rir:null,rpe:null,row_value:null,row_unit:null,meters:null,calories:null,work_seconds:null,rest_seconds:null,height_cm:null,minute_slot:null,prescription:null,levels}
}
