import './customer-journey.css'
import WarmupGuide from './WarmupGuide.jsx'
import {compositeSamspelConfig} from '../lib/compositeWod.js'
import {samspelConfig,samspelRoles,samspelRoundInstruction,samspelStationLabels} from '../lib/samspel.js'
import {preparationItems,equipmentItemsForSamspel} from '../lib/equipmentPreparation.js'
import Lastmeister,{hasBarbellWork} from './Lastmeister.jsx'
import EquipmentPreparation from './EquipmentPreparation.jsx'
import {useInventoryCapacity,InventoryNotes} from './SharedInventory.jsx'
import React,{useEffect,useState} from 'react'
import {supabase} from '../lib/supabase.js'
import {priorPtSummary,priorPtLoadEvidence} from '../lib/ptPreparationHistory.js'
import {ptPreparation} from '../lib/ptFlow.js'
import {ptSkillParts} from '../lib/ptSkillPlan.js'
import {makeSkillPart} from '../lib/skillProgressions.js'
export default function PTPreparation({session,references=[],onReview,expanded=false,coachLoad=false}){
 const [opened,setOpened]=useState(expanded)
 const referenceKey=references.map(r=>r.kind+':'+r.id+':'+r.log).join('|')
 const p=ptPreparation(session)
 const samspel=samspelConfig(session?.workout_snapshot?.timer_settings?.workout_schema)
 const schema=session?.workout_snapshot?.timer_settings?.workout_schema||{}
 const samspelParts=(schema.wod_engine?.blocks||[]).flatMap(block=>{const config=compositeSamspelConfig(block);return config?[{id:block.id,title:block.title,config}]:[]})
 const items=equipmentItemsForSamspel(preparationItems(session?.workout_snapshot||{}),schema.samspel).concat(samspelParts.flatMap((part,i)=>equipmentItemsForSamspel([],part.config).map(x=>({...x,key:x.key+'-'+i}))))
 if(!p.format&&!p.minutes&&!p.focus&&!p.note&&!p.preparation&&!p.materials&&!items.length&&!referenceKey&&!coachLoad)return null
 return <details className="customer-plan-details gg-preparation-action" open={expanded||opened||undefined} onToggle={e=>setOpened(e.currentTarget.open)}>
  <summary><span>Førebu økta</span><small>{referenceKey?'Utstyr, oppvarming og tidlegare resultat':'Utstyr, oppvarming og øktinfo'}</small></summary>
  {(opened||expanded)&&<PreparationDetails coachLoad={coachLoad} session={session} references={references} onReview={onReview} p={p} schema={schema} samspel={samspel} samspelParts={samspelParts} items={items}/>}
 </details>
}
function PreparationDetails({coachLoad,session,references,onReview,p,schema,samspel,samspelParts,items}){
 const [history,setHistory]=useState({key:'',status:'idle',summary:null,ref:null})
 const referenceKey=references.map(r=>r.kind+':'+r.id+':'+r.log).join('|')
 useEffect(()=>{let live=true;setHistory({key:referenceKey,status:referenceKey?'loading':'idle',summary:null,ref:null});if(!referenceKey)return()=>{live=false};(async()=>{for(const ref of references){const {data,error}=await supabase.rpc('get_pt_wod_result',{p_assignment_id:ref.kind==='assignment'?ref.id:null,p_program_session_id:ref.kind==='program'?ref.id:null});if(!live)return;if(!error&&data?.id===ref.log){setHistory({key:referenceKey,status:'ready',summary:priorPtSummary(data),load:priorPtLoadEvidence(data,ref),ref});return}}if(live)setHistory({key:referenceKey,status:'unavailable',summary:null,ref:null})})().catch(()=>{if(live)setHistory({key:referenceKey,status:'unavailable',summary:null,ref:null})});return()=>{live=false}},[referenceKey])
 const prior=history.key===referenceKey?history:null
 let skills=[],skillError=false
 try{skills=ptSkillParts(session?.workout_snapshot)}catch{skillError=true}
 const {status:inventoryStatus,values:capacityValues,rows:inventoryRows}=useInventoryCapacity(items,session?.workout_snapshot?.timer_settings?.workout_schema?.equipment_plan||{})
 return (
  <div style={{display:'grid',gap:4,padding:'8px 0'}}>
   {(p.format||p.minutes)&&<small>{[p.format,p.minutes?p.minutes+' min':null].filter(Boolean).join(' · ')}</small>}
   {samspel&&<section aria-label="Samspel-førebuing"><strong>Samspel · {samspel.participant_count||2} utøvarar</strong><div className="gg-samspel-roles">{samspelStationLabels(samspel,samspelRoles(samspel,0)).map((role,i)=><small key={i}>P{i+1} · {role}</small>)}</div><small>{samspelRoundInstruction(samspel)}</small></section>}
   {samspelParts.map(part=><section key={part.id} aria-label={'Samspel-førebuing · '+part.title}><strong>{part.title} · {part.config.participant_count} utøvarar</strong><div className="gg-samspel-roles">{samspelStationLabels(part.config,samspelRoles(part.config,0)).map((role,i)=><small key={i}>P{i+1} · {role}</small>)}</div><small>{samspelRoundInstruction(part.config)}</small></section>)}
   {skillError&&<p role="alert">Progresjonsdelen kunne ikkje lesast. Oppdater planen.</p>}
   {skills.map(part=>{const skill=makeSkillPart(part.conceptId,part.stage,part.minutes);return <section key={part.conceptId}><strong>{skill.name} · {skill.skill.title}</strong><small>{part.minutes} min · {part.placement==='finish'?'Til slutt':'Etter oppvarming / før hovuddel'}</small><p>{skill.skill.description}</p><ul>{skill.skill.drills.map((d,i)=><li key={i}>{d}</li>)}</ul><small>Godkjenn når: {skill.skill.criterion}</small></section>})}
   {p.focus&&<div><strong>Fokus:</strong> {p.focus}</div>}
   {p.preparation&&<div><strong>Førebuing:</strong> {p.preparation}</div>}
   {!p.preparation&&<WarmupGuide schema={schema} items={preparationItems(session?.workout_snapshot||{})}/>}
   {p.materials&&<div><strong>Utstyr og materiell:</strong> {p.materials}</div>}
   {items.length>0&&inventoryStatus==='unavailable'&&<small>! Felles utstyrsliste ikkje stadfesta.</small>}
   <InventoryNotes items={items} rows={inventoryRows}/><EquipmentPreparation items={items} values={capacityValues}/>{inventoryStatus==='ready'&&hasBarbellWork(items)&&<Lastmeister rows={inventoryRows} items={items} level={session?.workout_snapshot?.timer_settings?.workout_schema?.prescription||'rx'}/>}
   {coachLoad&&<section className="gg-prep-history" aria-label="Belastningsgrunnlag">
    <strong>Belastningsgrunnlag</strong>
    {referenceKey&&prior?.status!=='ready'&&prior?.status!=='unavailable'?<small role="status">Hentar stadfesta PT-resultat …</small>:prior?.load?.state==='recorded'?<>
     <small>Sist registrert · {prior.load.date}. Dette er historikk, ikkje eit vektforslag.</small>
     {prior.load.rows.map(row=><div key={row.name}><b>{row.name}</b><small>{row.sets.map(({reps,kg})=>reps+' reps · '+kg.toLocaleString('nn-NO')+' kg').join(' / ')}{row.more?' · +'+row.more+' sett':''}</small></div>)}
    </>:<small>Ingen stadfesta, samanliknbar vekt. Avtal startbelastninga med kunden etter oppvarming og teknikk.</small>}
    {prior?.ref&&onReview&&<button type="button" className="secondary-button" onClick={()=>onReview(prior.ref.kind+':'+prior.ref.id)}>Opna førre resultat</button>}
   </section>}
   {!coachLoad&&referenceKey&&<section className="gg-prep-history"><strong>Sist gjennomførte tilsvarande WOD</strong>{prior?.status==='ready'&&prior.summary?<><small>{prior.summary.date||'Dato ikkje registrert'}</small>{prior.summary.unverified?<small>Individuell dosering kan ikkje stadfestast frå dette resultatet.</small>:prior.summary.rows.length?prior.summary.rows.map((row,i)=><div key={i}><b>{row.name}</b><small>{row.entries.join(' · ')}{row.more?' · +'+row.more+' sett':''}</small></div>):<small>Ingen individuelle sett registrerte.</small>}{onReview&&<button type="button" className="secondary-button" onClick={()=>onReview(prior.ref.kind+':'+prior.ref.id)}>Opna førre resultat</button>}</>:<small>{prior?.status==='unavailable'?'Kunne ikkje henta eit godkjent PT-resultat.':'Hentar PT-resultat …'}</small>}</section>}
   {p.note&&<div><strong>PT-notat:</strong> {p.note}</div>}
  </div>
 )
}
