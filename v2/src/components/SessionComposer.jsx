import {useEffect,useMemo,useRef,useState} from 'react'
import {ArrowLeft,ArrowUp,ArrowDown,Flame,List,Plus,Play,Search,X,Check,Info} from 'lucide-react'
import {sessionWarmup,sessionWodSeconds,moveSessionWod,buildTrainingSession} from '../lib/sessionComposer.js'
import {cardParts} from '../lib/wodCard.js'
import {sessionQueueCheck} from '../lib/sessionQueueCheck.js'
import {SKILL_CONCEPTS,isSkillPart,makeSkillPart,suggestedSkillStage,skillAssessmentRows} from '../lib/skillProgressions.js'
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
  supabase.from('pt_skill_progress').select('member_id,concept_id,concept_version,assessed_level').eq('member_id',memberId).eq('concept_version',1).then(({data,error})=>{if(!live)return;const valid=skillAssessmentRows(data,memberId);const unavailable=Boolean(error)||!Array.isArray(data)||valid.length!==data.length;setAssessment({memberId,status:unavailable?'unavailable':'ready',rows:unavailable?[]:valid})}).catch(()=>{if(live)setAssessment({memberId,status:'unavailable',rows:[]})})
  return()=>{live=false}
 },[category,memberId,initialSkill])
 const assessmentPending=!isSkillPart(initialSkill)&&Boolean(memberId)&&(assessment.memberId!==memberId||assessment.status==='loading'||assessment.status==='idle')
 const assessmentRows=!isSkillPart(initialSkill)&&assessment.memberId===memberId&&assessment.status==='ready'?assessment.rows:[]
 const recommendation=id=>suggestedSkillStage(id,assessmentRows,memberId)
 function addSkill(concept,stage,duration){if(startLock.current)return;const part=makeSkillPart(concept,stage,duration);setSkills(old=>({...old,[part.id]:part}));setIds(old=>old.includes(part.id)?old:[...old,part.id]);setSkillChoice(null);setError('')}
 const [infoId,setInfoId]=useState(null),[starting,setStarting]=useState(false)
 const startLock=useRef(false)
 const queue=useMemo(()=>ids.map(id=>({id,wod:skills[id]||wods.find(w=>w.id===id&&!w.is_archived)||null})),[ids,wods,skills])
 const selected=useMemo(()=>queue.map(row=>row.wod).filter(Boolean),[queue])
 const checked=useMemo(()=>sessionQueueCheck(ids,selected,buildTrainingSession),[ids,selected])
 const infoWod=selected.find(w=>w.id===infoId)
 const firstWarmup=Boolean(queue[0]?.wod&&sessionWarmup(queue[0].wod))
 const partLabel=i=>firstWarmup&&i===0?'0':String.fromCharCode(65+i-(firstWarmup?1:0))
 const total=selected.reduce((n,w)=>n+sessionWodSeconds(w),0)
 const hasOpen=selected.some(w=>!sessionWodSeconds(w))
 const rows=wods.filter(w=>!w.is_archived&&(category==='all'||(category==='warmup'?sessionWarmup(w):!sessionWarmup(w)))&&[w.name,w.format,w.movements].some(v=>String(v||'').toLowerCase().includes(query.trim().toLowerCase())))
 function toggle(w){if(startLock.current)return;setError('');setIds(old=>old.includes(w.id)?old.filter(id=>id!==w.id):[...old,w.id]);if(isSkillPart(w)&&ids.includes(w.id)){setSkills(old=>{const next={...old};delete next[w.id];return next});if(skillChoice?.id===w.skill.concept_id)setSkillChoice(null)}if(infoId===w.id)setInfoId(null)}
 async function start(){if(startLock.current||!checked.ok||skillChoice)return;startLock.current=true;setStarting(true);setError('');try{await onStart(checked.session)}catch(e){setError(e.message||'Kunne ikkje klargjera økta.')}finally{startLock.current=false;setStarting(false)}}
 return <section className="gg-session-composer" aria-label="Set saman økt">
  <header><button type="button" aria-label="Tilbake til ØKT" disabled={starting} onClick={onCancel}><ArrowLeft size={20}/></button><div><small>ØKT · eksisterande WOD-ar</small><h3>Set saman økta</h3></div></header>
  {isSkillPart(initialSkill)&&<small role="status">Steg frå PT-kunden er lagt til. Dette er di lokale økt; resultat blir ikkje lagra på kunden.</small>}
  <div className="gg-session-workspace"><div className="gg-session-selected" aria-label="Rekkjefølgje i økta">
   <strong>Rekkjefølgje <small>{ids.length} delar{total>0?' · '+minutes(total):''}{hasOpen?' + open tid':''}</small></strong>
   {queue.length===0?<p>Vel ein WOD eller progresjonsdel.</p>:queue.map(({id,wod:w},i)=>!w?<div className="gg-session-selected-row gg-session-missing" key={id}><b>Del {partLabel(i)}</b><div><strong>WOD ikkje tilgjengeleg</strong><small>Fjern valet for å halda fram.</small></div><button type="button" onClick={()=>setIds(old=>old.filter(value=>value!==id))} aria-label={'Fjern utilgjengeleg WOD '+(i+1)}><X size={18}/></button></div>:<div className={"gg-session-selected-row"+(isSkillPart(w)?" gg-session-selected-skill":"")} key={w.id}>
    <b aria-label={'Del '+partLabel(i)}>{partLabel(i)}</b><div className="gg-session-row-name"><strong>{w.name}</strong><small>{isSkillPart(w)?'Progresjon · steg '+w.skill.stage+'/'+w.skill.total:sessionWarmup(w)?'Oppvarming':w.format} · {minutes(sessionWodSeconds(w))}</small></div>
    <div className="gg-session-row-actions">{isSkillPart(w)?<button type="button" aria-label={'Endra nivå for '+w.name} onClick={()=>{setCategory('skill');setInfoId(null);setSkillChoice({id:w.skill.concept_id,stage:w.skill.stage,minutes:w.skill.minutes})}}>Steg</button>:<button type="button" aria-label={'Øvingar i '+w.name} aria-expanded={infoId===w.id} aria-controls={infoId===w.id?'gg-session-wod-info':undefined} onClick={()=>setInfoId(old=>old===w.id?null:w.id)}><Info size={17}/></button>}
    <button type="button" disabled={starting||i===0} onClick={()=>setIds(old=>moveSessionWod(old,i,-1))} aria-label={'Flytt '+w.name+' opp'}><ArrowUp size={18}/></button>
    <button type="button" disabled={starting||i===queue.length-1} onClick={()=>setIds(old=>moveSessionWod(old,i,1))} aria-label={'Flytt '+w.name+' ned'}><ArrowDown size={18}/></button>
    <button type="button" disabled={starting} onClick={()=>toggle(w)} aria-label={'Fjern '+w.name}><X size={18}/></button></div>
   </div>)}
   {infoWod&&!isSkillPart(infoWod)&&<section id="gg-session-wod-info" className="gg-session-wod-info" aria-label={'Øvingar i '+infoWod.name}><header><strong>{infoWod.name}</strong><button type="button" aria-label="Lukk øvingsinfo" onClick={()=>setInfoId(null)}><X size={18}/></button></header>{cardParts(infoWod).map((part,i)=><div key={part.id||i}><small>{part.title||part.formatLabel}</small>{(part.items||[]).map((item,j)=><span className="gg-session-info-movement" key={j}><ExerciseMark exercise={item} size={28}/><span>{item.is_rest?'Pause':item.exercise_name||item.name||'Øving'}</span></span>)}</div>)}<small>Øvingsinnhald frå original WOD.</small></section>}
   {ids.length>0&&!checked.ok&&<p className="gg-session-compatibility" role="alert">{checked.issue}</p>}
  </div>
  <div className="gg-session-catalogue">
  <strong className="gg-session-catalogue-title">Vel frå biblioteket</strong>
  <div className="gg-session-filters" role="group" aria-label="WOD-kategori">
   {[['all','Alle'],['warmup','Oppvarming'],['main','Hovud-WOD'],['skill','Progresjon']].map(([key,label])=><button type="button" key={key} disabled={starting} aria-pressed={category===key} onClick={()=>{setCategory(key);setSkillChoice(null)}}>{key==='warmup'&&<Flame size={15}/>} {label}</button>)}
  </div>
  {category==='skill'||skillChoice?<div className="gg-session-wods" aria-label="Vel progresjon">{assessmentPending&&<small role="status">Hentar PT-nivå …</small>}{assessment.memberId===memberId&&assessment.status==='unavailable'&&<small role="status">PT-nivå ikkje tilgjengeleg. Vel steg manuelt.</small>}{skillChoice?(()=>{const concept=SKILL_CONCEPTS.find(x=>x.id===skillChoice.id),step=concept.steps[skillChoice.stage-1];return <section className="gg-session-skill-choice"><strong>{concept.label}</strong><div role="group" aria-label="Nivå">{concept.steps.map((s,i)=><button type="button" key={i} aria-pressed={skillChoice.stage===i+1} onClick={()=>setSkillChoice(v=>({...v,stage:i+1}))}>{i+1}</button>)}</div><strong>{step[0]}</strong><small>{step[1]}</small><ul className="gg-skill-drill-list">{step[2].split('\n').filter(Boolean).map((drill,i)=><li key={i}>{drill}</li>)}</ul><small><strong>Meistringskriterium:</strong> {step[3]}</small>{recommendation(concept.id)?.assessed!==null&&<small>PT har stadfesta nivå {recommendation(concept.id).assessed}. Du kan velja eit anna steg for øving.</small>}<div role="group" aria-label="Planlagd øvingstid">{[5,10,15].map(m=><button type="button" key={m} aria-pressed={skillChoice.minutes===m} onClick={()=>setSkillChoice(v=>({...v,minutes:m}))}>{m} min</button>)}</div><button type="button" className="primary-button" onClick={()=>addSkill(skillChoice.id,skillChoice.stage,skillChoice.minutes)}>Bruk dette steget</button><button type="button" className="text-button" onClick={()=>setSkillChoice(null)}>Tilbake</button></section>})():SKILL_CONCEPTS.map(s=><button type="button" key={s.id} className="gg-session-wod" disabled={starting||assessmentPending} onClick={()=>setSkillChoice({id:s.id,stage:skills['skill:'+s.id]?.skill.stage||recommendation(s.id)?.stage||1,minutes:skills['skill:'+s.id]?.skill.minutes||10})}><ExerciseMark exercise={{name:s.label}} size={28}/><span><strong>{s.label}</strong><small>{recommendation(s.id)?.complete?'Alle nivå stadfesta · øv vidare':recommendation(s.id)?.assessed!==null?'Neste steg '+recommendation(s.id).stage+'/'+s.steps.length:s.steps.length+' nivå · teknikk'}</small></span><Plus size={20}/></button>)}</div>:<>
  <label className="gg-session-search"><Search size={17}/><input aria-label="Søk etter WOD" placeholder="Søk etter WOD" value={query} onChange={e=>setQuery(e.target.value)}/></label>
  <div className="gg-session-wods" aria-label="Tilgjengelege WOD-ar">
   {rows.length?rows.map(w=><button type="button" className="gg-session-wod" key={w.id} disabled={starting} aria-pressed={ids.includes(w.id)} aria-label={(ids.includes(w.id)?'Fjern ':'Legg til ')+w.name} onClick={()=>toggle(w)}>
    {sessionWarmup(w)?<Flame size={18}/>:<List size={18}/>}<span><strong>{w.name}</strong><small>{sessionWarmup(w)?'Oppvarming':w.format} · {minutes(sessionWodSeconds(w))}</small></span>{ids.includes(w.id)?<Check size={20}/>:<Plus size={20}/>}
   </button>):<p>Ingen WOD-ar i dette utvalet.</p>}
  </div>
  </>}
  </div></div>
  {error&&<p role="alert" className="auth-error">{error}</p>}
  <footer><span>{selected.length} delar{total>0?' · '+minutes(total):''}{hasOpen?' + open tid':''}</span><button type="button" className="primary-button" disabled={!checked.ok||starting||Boolean(skillChoice)} onClick={start}><Play size={19}/> {starting?'Klargjer …':'Gjer klar økta'}</button></footer>
 </section>
}
