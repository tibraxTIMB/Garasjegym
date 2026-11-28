import {useEffect,useState} from 'react'
import {ArrowLeft,ArrowUp,ArrowDown,Flame,List,Plus,Play,Search,X,Check} from 'lucide-react'
import {sessionWarmup,sessionWodSeconds,moveSessionWod,buildTrainingSession} from '../lib/sessionComposer.js'
import {SKILL_CONCEPTS,isSkillPart,makeSkillPart,suggestedSkillStage} from '../lib/skillProgressions.js'
import {supabase} from '../lib/supabase.js'
import ExerciseMark from './ExerciseMark.jsx'
import './session-composer.css'
const minutes=s=>s>0?Math.ceil(s/60)+' min':'Open tid'
export default function SessionComposer({wods=[],memberId='',initialSkill=null,onStart,onCancel}){
 const [ids,setIds]=useState(()=>isSkillPart(initialSkill)?[initialSkill.id]:[]),[category,setCategory]=useState('all'),[query,setQuery]=useState(''),[error,setError]=useState('')
 const [skills,setSkills]=useState(()=>isSkillPart(initialSkill)?{[initialSkill.id]:initialSkill}:{}),[skillChoice,setSkillChoice]=useState(null)
 const [assessment,setAssessment]=useState({memberId:'',status:'idle',rows:[]})
 useEffect(()=>{
  if(category!=='skill'||!memberId||isSkillPart(initialSkill))return
  let live=true;setAssessment({memberId,status:'loading',rows:[]})
  supabase.from('pt_skill_progress').select('member_id,concept_id,concept_version,assessed_level').eq('member_id',memberId).eq('concept_version',1).then(({data,error})=>{if(live)setAssessment({memberId,status:error?'unavailable':'ready',rows:error?[]:data||[]})}).catch(()=>{if(live)setAssessment({memberId,status:'unavailable',rows:[]})})
  return()=>{live=false}
 },[category,memberId,initialSkill])
 const assessmentPending=!isSkillPart(initialSkill)&&Boolean(memberId)&&(assessment.memberId!==memberId||assessment.status==='loading'||assessment.status==='idle')
 const assessmentRows=!isSkillPart(initialSkill)&&assessment.memberId===memberId&&assessment.status==='ready'?assessment.rows:[]
 const recommendation=id=>suggestedSkillStage(id,assessmentRows,memberId)
 const selected=ids.map(id=>skills[id]||wods.find(w=>w.id===id)).filter(Boolean)
 const wodCount=selected.filter(w=>!isSkillPart(w)).length
 function addSkill(concept,stage,duration){const part=makeSkillPart(concept,stage,duration);setSkills(old=>({...old,[part.id]:part}));setIds(old=>old.includes(part.id)?old:[...old,part.id]);setSkillChoice(null);setError('')}
 const rows=wods.filter(w=>!w.is_archived&&(category==='all'||(category==='warmup'?sessionWarmup(w):!sessionWarmup(w)))&&[w.name,w.format,w.movements].some(v=>String(v||'').toLowerCase().includes(query.trim().toLowerCase())))
 function toggle(w){setError('');setIds(old=>old.includes(w.id)?old.filter(id=>id!==w.id):[...old,w.id])}
 function start(){try{if(selected.length!==ids.length)throw Error('Ein vald WOD er ikkje lenger tilgjengeleg.');onStart(buildTrainingSession(selected))}catch(e){setError(e.message||'Kunne ikkje klargjera økta.')}}
 return <section className="gg-session-composer" aria-label="Set saman økt">
  <header><button type="button" aria-label="Tilbake til ØKT" onClick={onCancel}><ArrowLeft size={20}/></button><div><h3>Set saman økta</h3><small>Vel WOD-ar og eventuell progresjonstrening. Køyr dei i rekkjefølgje.</small></div></header>
  {isSkillPart(initialSkill)&&<small role="status">Steg frå PT-kunden er lagt til. Dette er di lokale økt; resultat blir ikkje lagra på kunden.</small>}
  <div className="gg-session-selected" aria-label="Rekkjefølgje i økta">
   <strong>Mi økt <small>{ids.length} delar</small></strong>
   {selected.length===0?<p>Vel ein WOD eller progresjonsdel.</p>:selected.map((w,i)=><div className={"gg-session-selected-row"+(isSkillPart(w)?" gg-session-selected-skill":"")} key={w.id}>
    <b>{i+1}</b><div><strong>{w.name}</strong><small>{isSkillPart(w)?'Progresjon · steg '+w.skill.stage+'/'+w.skill.total:sessionWarmup(w)?'Oppvarming':w.format} · {minutes(sessionWodSeconds(w))}</small></div>
    {isSkillPart(w)&&<button type="button" onClick={()=>{setCategory("skill");setSkillChoice({id:w.skill.concept_id,stage:w.skill.stage,minutes:w.skill.minutes})}} aria-label={'Endra nivå for '+w.name}>Steg</button>}
    <button type="button" disabled={i===0} onClick={()=>setIds(old=>moveSessionWod(old,i,-1))} aria-label={'Flytt '+w.name+' opp'}><ArrowUp size={18}/></button>
    <button type="button" disabled={i===selected.length-1} onClick={()=>setIds(old=>moveSessionWod(old,i,1))} aria-label={'Flytt '+w.name+' ned'}><ArrowDown size={18}/></button>
    <button type="button" onClick={()=>toggle(w)} aria-label={'Fjern '+w.name}><X size={18}/></button>
   </div>)}
  </div>
  <div className="gg-session-filters" role="group" aria-label="Type øktdel">
   {[['all','Alle'],['warmup','Oppvarming'],['main','Hovud-WOD'],['skill','Progresjon']].map(([key,label])=><button type="button" key={key} aria-pressed={category===key} onClick={()=>{setCategory(key);setSkillChoice(null)}}>{key==='warmup'&&<Flame size={15}/>} {label}</button>)}
  </div>
  {category==='skill'||skillChoice?<div className="gg-session-wods" aria-label="Vel progresjon">{assessmentPending&&<small role="status">Hentar PT-nivå …</small>}{assessment.memberId===memberId&&assessment.status==='unavailable'&&<small role="status">PT-nivå ikkje tilgjengeleg. Vel steg manuelt.</small>}{skillChoice?(()=>{const concept=SKILL_CONCEPTS.find(x=>x.id===skillChoice.id),step=concept.steps[skillChoice.stage-1];return <section className="gg-session-skill-choice"><strong>{concept.label}</strong><div role="group" aria-label="Nivå">{concept.steps.map((s,i)=><button type="button" key={i} aria-pressed={skillChoice.stage===i+1} onClick={()=>setSkillChoice(v=>({...v,stage:i+1}))}>{i+1}</button>)}</div><strong>{step[0]}</strong><small>{step[3]}</small>{recommendation(concept.id)?.assessed!==null&&<small>PT har stadfesta nivå {recommendation(concept.id).assessed}. Du kan velja eit anna steg for øving.</small>}<div role="group" aria-label="Planlagd øvingstid">{[5,10,15].map(m=><button type="button" key={m} aria-pressed={skillChoice.minutes===m} onClick={()=>setSkillChoice(v=>({...v,minutes:m}))}>{m} min</button>)}</div><button type="button" className="primary-button" onClick={()=>addSkill(skillChoice.id,skillChoice.stage,skillChoice.minutes)}>Bruk dette steget</button><button type="button" className="text-button" onClick={()=>setSkillChoice(null)}>Tilbake</button></section>})():SKILL_CONCEPTS.map(s=><button type="button" key={s.id} className="gg-session-wod" disabled={assessmentPending} onClick={()=>setSkillChoice({id:s.id,stage:skills['skill:'+s.id]?.skill.stage||recommendation(s.id)?.stage||1,minutes:skills['skill:'+s.id]?.skill.minutes||10})}><ExerciseMark exercise={{name:s.label}} size={28}/><span><strong>{s.label}</strong><small>{recommendation(s.id)?.complete?'Alle nivå stadfesta · øv vidare':recommendation(s.id)?.assessed!==null?'Neste steg '+recommendation(s.id).stage+'/'+s.steps.length:s.steps.length+' nivå · teknikk'}</small></span><Plus size={20}/></button>)}</div>:<>
  <label className="gg-session-search"><Search size={17}/><input aria-label="Søk etter WOD" placeholder="Søk etter WOD" value={query} onChange={e=>setQuery(e.target.value)}/></label>
  <div className="gg-session-wods" aria-label="Tilgjengelege WOD-ar">
   {rows.length?rows.map(w=><button type="button" className="gg-session-wod" key={w.id} aria-pressed={ids.includes(w.id)} aria-label={(ids.includes(w.id)?'Fjern ':'Legg til ')+w.name} onClick={()=>toggle(w)}>
    {sessionWarmup(w)?<Flame size={18}/>:<List size={18}/>}<span><strong>{w.name}</strong><small>{sessionWarmup(w)?'Oppvarming':w.format} · {minutes(sessionWodSeconds(w))}</small></span>{ids.includes(w.id)?<Check size={20}/>:<Plus size={20}/>}
   </button>):<p>Ingen WOD-ar i dette utvalet.</p>}
  </div>
  </>}
  {error&&<p role="alert" className="auth-error">{error}</p>}
  <footer><span>{selected.length} delar{selected.some(w=>sessionWodSeconds(w)>0)?' · '+minutes(selected.reduce((n,w)=>n+sessionWodSeconds(w),0)):''}{selected.some(w=>!sessionWodSeconds(w))?' + open tid':''}</span><button type="button" className="primary-button" disabled={!wodCount||Boolean(skillChoice)} onClick={start}><Play size={19}/> Gjer klar økta</button></footer>
 </section>
}
