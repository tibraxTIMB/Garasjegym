import './ordnungwerk.css'
import {useEffect,useRef,useState} from 'react'
import {CalendarDays,UserRound,Users} from 'lucide-react'
import Booking from './Booking.jsx'
import PT from './PT.jsx'
import CalendarAdmin from './CalendarAdmin.jsx'
import PersonalCalendar from './PersonalCalendar.jsx'
import MemberAppointmentDialog from './MemberAppointmentDialog.jsx'
import {isStaff} from '../lib/auth.js'

export default function ScheduleHub({profile,onLogResult,onLaunchWorkout,onOpenWod,onOpenAssignment,onOpenProgramSession,onOpenWorkout,workoutRevision,onContactPT=()=>{},focusRequestId,onFocusConsumed,initialClassId=null,initialTab='mine',onTabChange=()=>{},simpleMode=false,hidePTTab=false,onInitialClassConsumed=()=>{},onPrepareSynchron=null,officeMode=false,calendarContext,memberAppointmentRequest,onMemberAppointmentConsumed}){
 const personalContext=useRef(null),adminContext=useRef(null),calendarTabHistory=useRef([])
 const [tab,setTab]=useState(initialTab)
 const [calendarAction,setCalendarAction]=useState(null)
 const [focusClassId,setFocusClassId]=useState(initialClassId)
 const [focusPTClientId,setFocusPTClientId]=useState(null)
 const [focusPTSessionId,setFocusPTSessionId]=useState(null)
 useEffect(()=>{setTab(initialTab)},[initialTab,simpleMode])
 useEffect(()=>{setFocusClassId(initialClassId)},[initialClassId])
 const allowedTab=value=>(hidePTTab&&['pt','mine'].includes(value))?'booking':((!isStaff(profile)&&value==='calendar')||(simpleMode&&value==='pt'))?'mine':value
 const changeTab=value=>{const next=allowedTab(value);if(next!==tab)calendarTabHistory.current.push(tab);setTab(next);onTabChange(next)}
 const [memberAppointment,setMemberAppointment]=useState(null)
 const ownDetail=simpleMode&&!hidePTTab&&!isStaff(profile)
 const activeAppointment=ownDetail&&memberAppointment?.memberId===profile.id?memberAppointment.id:null
 useEffect(()=>{
  if(!memberAppointmentRequest)return
  if(ownDetail&&memberAppointmentRequest.memberId===profile.id&&memberAppointmentRequest.id){
   setMemberAppointment(memberAppointmentRequest)
  }
  onMemberAppointmentConsumed?.()
 },[memberAppointmentRequest,ownDetail,profile.id,onMemberAppointmentConsumed])
 useEffect(()=>{if(officeMode)return;const back=e=>{
  if(activeAppointment){setMemberAppointment(null);e.preventDefault();return}
  const previous=calendarTabHistory.current.pop()
  if(previous){setTab(previous);onTabChange(previous);e.preventDefault()}
 };window.addEventListener('gg:page-back',back);return()=>window.removeEventListener('gg:page-back',back)},[officeMode,onTabChange,activeAppointment])
 const activeTab=allowedTab(tab)
 return <div className={officeMode?'schedule-hub wk-schedule-office':simpleMode?'schedule-hub simple-schedule-hub':'schedule-hub'}>
  {!simpleMode&&!officeMode&&<div className="training-heading"><div><span className="section-kicker">TIMEPLAN OG BOOKING</span><h3>Timeplan</h3><p>Alt du skal på, i ein kalender.</p></div></div>}
  <div className="hub-tabs gg-ordnung-tabs" role="tablist" aria-label="Timeplan og booking">
   {!hidePTTab&&<button type="button" role="tab" aria-selected={activeTab==='mine'} className={activeTab==='mine'?'selected':''} onClick={()=>changeTab('mine')}><CalendarDays size={16}/> Min kalender</button>}
   <button type="button" role="tab" aria-selected={activeTab==='booking'} className={activeTab==='booking'?'selected':''} onClick={()=>changeTab('booking')}><Users size={16}/> Gruppetimar</button>
   {simpleMode&&!hidePTTab&&<button type="button" role="tab" aria-selected={false} onClick={onContactPT}><UserRound size={16}/> Spør om PT</button>}
   {!simpleMode&&!hidePTTab&&<button type="button" role="tab" aria-selected={activeTab==='pt'} className={activeTab==='pt'?'selected':''} onClick={()=>changeTab('pt')}><UserRound size={16}/> PT-timar</button>}
   {isStaff(profile)&&<button type="button" role="tab" aria-selected={activeTab==='calendar'} className={activeTab==='calendar'?'selected':''} onClick={()=>changeTab('calendar')}><CalendarDays size={16}/> Administrer</button>}
  </div>
  <div className="gg-ordnung-current" aria-label="Aktiv kalenderflate"><strong>{({mine:"Min kalender",booking:"Gruppetimar",pt:"PT-timar",calendar:"Administrer kalender"})[activeTab]}</strong><small>{({mine:"Vel dato eller opne aktivitet",booking:"Finn og meld deg på ein time",pt:"Sjå avtalar",calendar:"Planlegg aktivitetar"})[activeTab]}</small></div>
  {activeTab==='mine'?<PersonalCalendar onOpenWorkout={onOpenWorkout} workoutRevision={workoutRevision} contextRef={calendarContext||personalContext} profile={profile} onOpenClass={classId=>{setFocusClassId(classId);changeTab('booking')}} canOpenPT={event=>ownDetail?event.clientId===profile.id&&!!event.sessionId:allowedTab('pt')==='pt'}
   onOpenPT={(clientId,sessionId)=>{if(ownDetail&&clientId===profile.id&&sessionId){setMemberAppointment({memberId:profile.id,id:sessionId});return}setFocusPTClientId(clientId||null);setFocusPTSessionId(sessionId||null);changeTab('pt')}} onOpenAssignment={(wodId,assignmentId)=>onOpenAssignment?.(wodId,assignmentId)} onOpenProgramSession={onOpenProgramSession} onOpenClasses={()=>changeTab('booking')} onOpenDaily={onOpenWod} onPlanDay={(date,mode)=>{setCalendarAction({date,mode});changeTab('calendar')}}/>:activeTab==='booking'?<Booking profile={profile} onLogResult={onLogResult} onOpenWod={onOpenWod} initialClassId={focusClassId} onInitialClassConsumed={()=>{setFocusClassId(null);onInitialClassConsumed?.()}}/>:activeTab==='pt'?<PT profile={profile} focusSessionId={focusPTSessionId} onPrepareSynchron={onPrepareSynchron} controlledClientId={focusPTClientId} onClientChange={setFocusPTClientId} focusRequestId={focusRequestId} onFocusConsumed={onFocusConsumed} onLaunchWorkout={onLaunchWorkout}/>:<CalendarAdmin contextRef={adminContext} initialAction={calendarAction} onInitialActionConsumed={()=>setCalendarAction(null)} onNavigate={(target,classId,clientId)=>{changeTab(target==='pt'?'pt':'booking');if(target==='pt')setFocusPTClientId(clientId||null);else if(classId)setFocusClassId(classId)}}/>}
  {activeAppointment&&<MemberAppointmentDialog key={profile.id+':'+activeAppointment} memberId={profile.id} appointmentId={activeAppointment} onClose={()=>setMemberAppointment(null)}/>}
 </div>
}
