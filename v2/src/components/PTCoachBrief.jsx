import {ArrowRight,ClipboardList,MessageSquareText,Target} from 'lucide-react'
import './pt-coach-brief.css'

const BARRIER_QUESTION='Kva har vore mest utfordrande?'
const recordedDate=value=>{
 const date=new Date(value)
 return value&&Number.isFinite(date.getTime())?new Intl.DateTimeFormat('nn-NO',{timeZone:'Europe/Oslo',day:'numeric',month:'short'}).format(date):null
}

export default function PTCoachBrief({clientId,goals,checkins,review,next,hasLoadReference,loadContextReady,onAction,busy=false}){
 const activeGoal=goals.find(goal=>goal.member_id===clientId&&goal.status==='active')
 const ownCheckins=checkins.filter(checkin=>checkin.member_id===clientId)
 const submitted=ownCheckins.find(row=>row.status==='submitted')
 const waiting=ownCheckins.find(row=>row.status==='pending')
 const barrierIndex=Array.isArray(submitted?.questions)?submitted.questions.indexOf(BARRIER_QUESTION):-1
 const answer=barrierIndex>=0?submitted?.answers?.[barrierIndex]:null
 // Only quote a labelled reply from the chosen customer. Never infer the cause
 // of a training lapse from missing sessions or from a private training log.
 const barrier=typeof answer==='string'?answer.trim():null
 const excerpt=barrier?.length>180?barrier.slice(0,179).trimEnd()+'…':barrier
 const submittedDate=recordedDate(submitted?.submitted_at||submitted?.created_at)
 const nextStep=review
  ? {title:'Vurder steget som ventar',description:review.title,action:'plan',id:review.id,label:'Opna steget i planen',Icon:ClipboardList}
  : submitted
   ? {title:'Ta tak i statussvaret',description:'Vel saman éi endring kunden sjølv vil prøva. Avtal når ho skal prøvast og når de følgjer opp.',action:'status',id:submitted.id,label:'Les statussvaret',Icon:MessageSquareText}
   : next
    ? {title:'Førebu neste planøkt',description:next.title,Icon:ClipboardList}
    : waiting
     ? {title:'Avvent den opne statussjekken',description:'Kunden har ikkje svart enno. Det trengst ikkje eit nytt skjema.',action:'status',id:waiting.id,label:'Sjå statussjekken',Icon:MessageSquareText}
     : !activeGoal
      ? {title:'Avtal eit første mål',description:'Spør kva kunden vil få til. Vel eitt lite steg saman og avtal når de tek ein ny prat.',action:'mål',label:'Set første mål',Icon:Target}
      : {title:'Avklar neste vesle steg',description:'Det er ikkje registrert ei klar planøkt. Avtal kva kunden vil prøva, når og korleis de vurderer det.',action:'status',label:'Opna statussjekkar',Icon:MessageSquareText}
 return <section className="gg-pt-coach-brief" aria-label="Neste steg for kunden">
  <div className="gg-pt-coach-brief-head"><nextStep.Icon size={18} aria-hidden="true"/><div><span className="section-kicker">NESTE STEG</span><h4>{nextStep.title}</h4></div></div>
  <p>{nextStep.description}</p>
  {!review&&submitted&&excerpt&&<blockquote><small>Kunden sitt svar{submittedDate?' · '+submittedDate:''}</small><p>{excerpt}</p></blockquote>}
  {activeGoal&&<div className="gg-pt-coach-goal"><small>Aktivt mål</small><strong>{activeGoal.title}</strong>{activeGoal.target&&<small>Målverdi: {activeGoal.target}{activeGoal.unit?' '+activeGoal.unit:''}</small>}</div>}
  <small className="gg-pt-coach-load-note">{next?(hasLoadReference?'Sjå Førebu økta nedanfor for tidlegare registrerte sett. PT vurderer belastninga.':!loadContextReady?'Tidlegare PT-data er ikkje stadfesta enno.':'Ingen samanliknbar PT-økt er dokumentert her. Vurder belastninga saman med kunden.'):'Ingen klar planøkt å bruka som belastningsreferanse.'}</small>
  {nextStep.action&&<button type="button" className="secondary-button" disabled={busy} onClick={()=>onAction(nextStep.action,nextStep.id)}>{nextStep.label}<ArrowRight size={15} aria-hidden="true"/></button>}
 </section>
}
