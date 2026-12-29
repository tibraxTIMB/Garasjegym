import RankCrest from './RankCrest.jsx'
import {personalWods,PersonalList} from './PersonalWods.jsx'
import LifePerformance from './LifePerformance.jsx'
import {lazy,Suspense,cloneElement,isValidElement,useEffect,useLayoutEffect,useRef,useState} from 'react'
import {supabase} from '../lib/supabase.js'
import {metricsTimeLabel} from '../lib/trainingActivity.js'
import {rankForCount} from './Overview.jsx'
import ImpulsButton from './ImpulsButton.jsx'
import {Settings,Library,Activity,BarChart3,BookOpen,CalendarDays,ChevronRight,ClipboardList,Coffee,GraduationCap,TrendingUp,Trophy,Users,SquarePen,Play,Folders,Target,ChevronDown,FilePenLine} from 'lucide-react'
import './customer-journey.css'
import './formwerk-home.css'
import './formwerk-reference-dashboard.css'
import './home-zones.css'

const sessionCount=n=>n===1?'1 økt':n+' økter'
const weekdays=['M','T','O','T','F','L','S']

function DeckCard({metric,tone='slate',photo,icon:Icon,label,headline,detail,onClick,children}){
 const Tag=onClick?'button':'article'
 return <Tag {...(onClick?{type:'button',onClick}:{})} className="gg-dash-card" data-metric={metric} data-tone={tone} data-photo={photo}>
  <span className="gg-dash-label"><Icon aria-hidden="true"/><span>{label}</span></span>
  {headline!=null&&<strong className="gg-dash-value">{headline}</strong>}
  {detail&&<small className="gg-dash-detail">{detail}</small>}
  {children}
  {onClick&&<ChevronRight className="gg-dash-chevron" aria-hidden="true"/>}
 </Tag>
}

function WeekDays({days}){
 if(!days)return null
 return <span className="gg-dash-weekdays" role="img" aria-label={'Stadfesta fullførte økter, måndag til søndag: '+days.map(count=>count==null?'framtidig dag':sessionCount(count)).join(', ')}>
  {days.map((count,i)=><span key={i} data-activity={count>0?'yes':undefined} data-future={count==null?'yes':undefined}><i/>{weekdays[i]}</span>)}
 </span>
}

function WeekTrend({weeks}){
 const peak=Math.max(1,...weeks)
 return <span className="gg-dash-bars gg-dash-trend" role="img" aria-label={'Stadfesta fullførte økter per veke, eldste fyrst: '+weeks.join(', ')}>
  {weeks.map((count,i)=><span key={i} data-activity={i===3?'yes':undefined} style={{height:(3+count/peak*16)+'px'}}/>)}
 </span>
}

export function ReferenceDashboard({dashboard,onPlan,onProgress,onPR,onWeek,onTrend,part='all',goal='',recoveryTile=null}){
 const {courses=[],activeSkills=[],week,latestRecord}=dashboard||{}
 const focusCount=courses.length+activeSkills.length
 const trend=week?.previousWeeks
 const lastWeek=Array.isArray(trend)&&Number.isInteger(trend.at(-1))?trend.at(-1):null
 return <div className="gg-reference-dashboard" aria-label="Di treningsoversikt">
  {part!=='status'&&focusCount>0&&<div className="gg-dash-focus" data-single={focusCount===1?'yes':undefined}>
   {courses.map(course=><DeckCard key={course.id} tone="amber" photo="rings" icon={GraduationCap} label={course.type==='intro'?'Introkurs':'Kurs'} headline={course.title} detail={course.next?'Neste: steg '+course.next.ordinal:course.completed+' av '+course.total+' ferdige'} onClick={onPlan}>
    <progress className="gg-dash-progress" max={course.total} value={course.completed} aria-label={course.completed+' av '+course.total+' steg ferdige'}/>
   </DeckCard>)}
   {activeSkills.map(skill=>{const progressLabel=skill.level+' av '+skill.total+' steg godkjende';return <DeckCard key={skill.id} tone="green" photo="garage" icon={BarChart3} label="Progresjon" headline={skill.title} detail={progressLabel} onClick={onProgress}>
    <progress className="gg-dash-progress" max={skill.total} value={skill.level} aria-label={progressLabel}/>
   </DeckCard>})}
  </div>}
  {part!=='plan'&&<div className="gg-dash-metrics" data-has-trend={onTrend?'yes':'no'}>
   <DeckCard metric="week" icon={CalendarDays} label="Denne veka" headline={Number.isInteger(week?.completed)?(goal?week.completed+' / '+goal:sessionCount(week.completed)):undefined} detail={Number.isInteger(week?.completed)?(week.metrics?.durationCount?metricsTimeLabel(week.metrics):goal?'Økter fullførte':null):'Opne veka'} onClick={onWeek}>
    {goal&&Number.isInteger(week?.completed)&&<progress className="gg-dash-progress gg-week-goal-progress" max={Number(goal)} value={Math.min(week.completed,Number(goal))} aria-label={'Vekemål: '+week.completed+' av '+goal+' økter'}/>}
    <WeekDays days={week?.days}/>
   </DeckCard>
   {recoveryTile||<DeckCard icon={Trophy} tone="gold" label={latestRecord?'Siste rekord':'Rekordar'} headline={latestRecord?latestRecord.result+' '+latestRecord.unit:undefined} detail={latestRecord?latestRecord.exercise+' · '+Number(latestRecord.day.slice(8))+'.'+Number(latestRecord.day.slice(5,7)):'Sjå rekordar'} onClick={onPR}/>}
   {onTrend&&<DeckCard metric="trend" icon={TrendingUp} label="Utvikling" headline={lastWeek!==null?sessionCount(lastWeek):undefined} detail={lastWeek===null?'Sjå historikk':'Førre veke'} onClick={onTrend}>{trend&&<WeekTrend weeks={trend}/>}</DeckCard>}
  </div>}
 </div>
}

// Use the controls on screen rather than a guessed phone breakpoint.
// In simple desktop mode and in embedded views there may be no shell nav.
function useHomeNavigation(root,building,showMine){
 const [ids,setIds]=useState([])
 useLayoutEffect(()=>{
  const shell=root.current?.closest('.app-shell')
  if(!shell)return
  const bars=shell.querySelectorAll(':scope > .app-mobile-nav, :scope > .sidebar')
  const sync=()=>{
   const visible=[]
   for(const bar of bars){
    for(const button of bar.querySelectorAll('[data-gg-destination]')){
     if(button.getClientRects().length&&getComputedStyle(button).visibility==='visible'){
      visible.push(button.dataset.ggDestination)
     }
    }
   }
   setIds(previous=>previous.join(' ')===visible.join(' ')?previous:visible)
  }
  sync()
  const size=new ResizeObserver(sync)
  const routes=new MutationObserver(sync)
  for(const bar of bars){
   size.observe(bar)
   routes.observe(bar,{childList:true,subtree:true,attributes:true,attributeFilter:['data-gg-destination']})
  }
  return ()=>{size.disconnect();routes.disconnect()}
 },[root,building,showMine])
 return ids
}

const PersonalBuilder=lazy(()=>import('./WodBuilder.jsx'))
export default function SimpleCustomerHome({simpleCustomer=false,displayName='',showIdentity=true,onModeChange,modeBusy,modeMessage,onNextClass,onDailyResult,memberId,refreshToken=0,nextTraining,dailyCard,staffSection,onPlan,onManual,onPR,onCoffee,onCommunity,onWeek,onTrend,onProgress,onHelp=()=>{},onFree,onWod,onImpuls,onStudio,onAdmin,onNewWod,onDrafts,onSchedule,onOpenLog,customerNavigation=false}){
 const [showMine,setShowMine]=useState(false)
 const [building,setBuilding]=useState(false)
 const root=useRef(null)
 const homeNav=useHomeNavigation(root,building,showMine)
 const [personal,setPersonal]=useState(null)
 const [saved,setSaved]=useState(false)
 useEffect(()=>{
  if(!customerNavigation||!memberId||building)return
  let live=true
  let request=0
  async function refreshPersonal(){
   const current=++request
   try{
   const [access,own]=await Promise.all([
    supabase.from('member_builder_access').select('member_id').eq('member_id',memberId).maybeSingle(),
    personalWods(memberId)
   ])
   if(live&&request===current)setPersonal({id:memberId,allowed:!access.error&&access.data?.member_id===memberId,rows:own.data||[],error:own.error,accessError:!!access.error})
   }catch{
    if(live&&request===current)setPersonal({id:memberId,allowed:false,accessError:true,rows:[],error:true})
   }
  }
  refreshPersonal()
  window.addEventListener('focus',refreshPersonal)
  return()=>{live=false;window.removeEventListener('focus',refreshPersonal)}
 },[customerNavigation,memberId,building,refreshToken])
 const [nextClass,setNextClass]=useState(null)
 useEffect(()=>{
   if(!memberId||!onNextClass)return
   let live=true
   async function refresh(){
     try{
       const since=new Date(Date.now()-5*3600000).toISOString()
       const [bookings,teaching]=await Promise.allSettled([
         supabase.from('class_bookings').select('member_id,classes!inner(id,title,starts_at,duration_minutes,published,cancelled_at)').eq('member_id',memberId).eq('status','confirmed').gte('classes.starts_at',since),
         onStudio?supabase.from('classes').select('id,title,starts_at,duration_minutes,published,cancelled_at,instructor_id').eq('instructor_id',memberId).eq('published',true).is('cancelled_at',null).gte('starts_at',since).order('starts_at').limit(12):null
       ])
       if(!live)return
       const own=(teaching.value?.data||[]).filter(c=>c.instructor_id===memberId)
       const booked=(bookings.value?.data||[]).filter(b=>b.member_id===memberId).map(b=>b.classes)
       const row=[...own,...booked].filter(c=>c?.published&&!c.cancelled_at&&Date.parse(c.starts_at)+c.duration_minutes*60000>Date.now()).sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at))[0]
       setNextClass(row?{...row,owner:memberId}:null)
     }catch{if(live)setNextClass(null)}
   }
   refresh()
   const interval=setInterval(refresh,60000)
   return()=>{live=false;clearInterval(interval)}
 },[memberId,refreshToken,!!onNextClass,!!onStudio])
 const goalKey='gg.weekGoal.'+memberId
 const readGoal=()=>{try{return localStorage.getItem(goalKey)||''}catch{return ''}}
 const [goal,setGoal]=useState(readGoal)
 useEffect(()=>setGoal(readGoal()),[goalKey])
 function changeGoal(e){
   const value=e.target.value
   setGoal(value)
   try{localStorage.setItem(goalKey,value)}catch{}
 }
 // Stable hardware shortcuts, independent of language, icon and display mode.
 const commandFor=new Map([[onSchedule,'classes'],[onStudio,'studio'],[onOpenLog,'history'],[onWod,'library'],[onPlan,'plan']])
 const tile=(label,Icon,action)=>action&&<button type="button" data-gg-command={commandFor.get(action)} onClick={action}><Icon size={18} aria-hidden="true"/><span>{label}</span></button>
 const [rankData,setRankData]=useState(null)
 useEffect(()=>{let live=true;setRankData(null);if(memberId)supabase.from('workout_logs').select('id',{count:'exact',head:true}).eq('member_id',memberId).then(({count,error})=>{if(live&&!error&&Number.isFinite(count))setRankData({memberId,count})}).catch(()=>{});return()=>{live=false}},[memberId,refreshToken])
 const rank=rankData?.memberId===memberId&&rankData?rankForCount(rankData.count):null
 const name=displayName?.trim().split(/\s+/).slice(0,2).join(' ')||'GarasjeGym'
 const dateLabel=new Intl.DateTimeFormat('nn-NO',{timeZone:'Europe/Oslo',day:'numeric',month:'long',year:'numeric'}).format(new Date())
 const deck=(dashboard,part='all')=><ReferenceDashboard dashboard={dashboard} part={part} onPlan={onPlan} onProgress={onProgress} onPR={onPR} onWeek={onWeek} onTrend={onTrend} goal={goal} recoveryTile={<LifePerformance key={memberId} memberId={memberId} refreshToken={refreshToken} tile/>}/>

 const compact=isValidElement(nextTraining)&&nextTraining.props.compactHome===true
 const mine=personal?.id===memberId&&customerNavigation?personal:null
 const build=id=>{setSaved(false);setBuilding(id||true);window.scrollTo(0,0)}
 if(building&&mine?.allowed&&compact)return <Suspense fallback={<p>Opnar WOD-byggjaren …</p>}><PersonalBuilder key={memberId} personalBuilder editWodId={building===true?null:building} onLaunchWod={nextTraining.props.launchDisabled?undefined:id=>{setSaved(true);setBuilding(false);nextTraining.props.onOpenWod(id,null)}} onSaved={()=>{setShowMine(true);setSaved(true);setBuilding(false)}} onCancel={()=>setBuilding(false)}/></Suspense>
 const create=onNewWod||(mine?.allowed&&compact?()=>build():null)
 const buildButton=create&&<button className="gg-build" type="button" onClick={create}><SquarePen aria-hidden="true"/> Bygg WOD</button>
 if(showMine&&mine&&compact)return <section className="engine-section">
  <button className="secondary-button" type="button" onClick={()=>{setShowMine(false);setSaved(false)}}>‹ Heim</button>
  <h2>Mine WOD-ar</h2>
  {mine.accessError&&<p role="status">Fekk ikkje sjekka tilgangen til WOD-byggjaren. Prøv igjen når du har nett.</p>}
  {saved&&<p role="status">Økta er lagra.</p>}
  {mine.allowed&&<button className="primary-button" type="button" onClick={()=>build()}><SquarePen size={18}/> Bygg WOD</button>}
  <PersonalList rows={mine.rows} error={mine.error} onEdit={mine.allowed?build:null} disabled={nextTraining.props.launchDisabled} onStart={id=>nextTraining.props.onOpenWod(id,null)}/>
 </section>
 const modeSwitch=customerNavigation&&onModeChange&&<div className="gg-home-mode">
  <button type="button" disabled={modeBusy} onClick={()=>onModeChange(!simpleCustomer)}>{simpleCustomer?'Avansert vising':'Superenkel vising'} <ChevronRight size={14} aria-hidden="true"/></button>
  {modeMessage&&<small role="status">{modeMessage}</small>}
 </div>
 // Booking and the calendar are different views. The library, history,
 // administration and staff PT overview have direct navigation equivalents.
 const libraryHere=!homeNav.includes('wod')
 const logHere=onOpenLog&&!homeNav.includes('mi-historikk')
 const adminHere=onAdmin&&!homeNav.includes('admin')
 const studioHere=onStudio&&!homeNav.includes('pt-studio')
 const draftsFirst=!libraryHere&&onDrafts
 const layout=(workouts,dashboard)=> <div className="gg-home-zones gg-start gg-edel-front" data-simple={simpleCustomer?"yes":"no"}>
   {showIdentity&&<header className="gg-home-identity" aria-label="Heim">
    <div className="gg-home-identity-name">
     <h1>{name}</h1>
     {!dailyCard&&<time>{dateLabel}</time>}
     {rank&&onOpenLog&&rankData.count>0&&<button className="gg-home-total" type="button" onClick={onOpenLog}>
      <Trophy size={15} aria-hidden="true"/>{sessionCount(rankData.count)} i loggen<ChevronRight size={15} aria-hidden="true"/>
     </button>}
    </div>
    {rank?.title&&<div className="gg-rank-insignia-card" role="img" data-gold={rank.gold}
     title={rank.title+' · '+sessionCount(rankData.count)}
     aria-label={'Rang '+rank.title+' · nivå '+rank.level+' · '+rank.stars+' av 3 stjerner'}
     aria-description={sessionCount(rankData.count)}>
     <RankCrest rank={rank}/>
    </div>}
   </header>}
   <section className="gg-home-zone gg-home-zone-now" aria-label="Trening">
    {!dailyCard&&!showIdentity&&<header className="gg-zone-heading"><time>{dateLabel}</time></header>}
    {workouts||<p className="gg-home-empty">Vel ei økt frå biblioteket eller planen din.</p>}
    {onNextClass&&nextClass?.owner===memberId&&nextClass&&<button type="button" className="secondary-button gg-next-meeting" onClick={()=>onNextClass(nextClass.id)}><CalendarDays size={19} aria-hidden="true"/><span><small>{(nextClass.instructor_id===memberId?'Instruktør · ':'Påmeld · ')+new Date(nextClass.starts_at).toLocaleString('nn-NO',{timeZone:'Europe/Oslo',weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})}</small><strong>{nextClass.title}</strong></span><b>{nextClass.instructor_id===memberId?'Førebu':'Opne'} <ChevronRight size={15} aria-hidden="true"/></b></button>}
   </section>
   <div className="gg-action-row">
   <nav className="gg-direct gg-primary-training" aria-label="Start trening">
    {buildButton}
    {customerNavigation&&compact
     ?tile('Mine WOD-ar',Folders,mine?()=>{setShowMine(true);window.scrollTo(0,0)}:null)
     :libraryHere?tile('WOD-bibliotek',Library,onWod):draftsFirst&&tile('Kladdar',FilePenLine,draftsFirst)}
   </nav>
   <nav className="gg-direct gg-edel-tools" aria-label="Treningsval">
    {customerNavigation&&compact&&libraryHere&&tile(simpleCustomer?'Finn ei økt':'WOD-bibliotek',Library,onWod)}
    {tile('Treningsplan',CalendarDays,onPlan)}
    {tile('Gruppetimar',Users,onSchedule)}
    {!customerNavigation&&tile('Etterregistrer',ClipboardList,onManual)}
   </nav>
   </div>
   {(onDailyResult||logHere)&&<nav className="gg-start-links gg-home-tools" aria-label="Resultat">
    {tile('Logg dagens WOD',ClipboardList,onDailyResult)}
    {logHere&&tile('Treningslogg',BarChart3,onOpenLog)}
   </nav>}
   <div className="gg-visible-history" aria-label="Treningshistorikk">{deck(dashboard,'status')}</div>
   <div className="gg-home-secondary">
   <div className="gg-edel-goal gg-home-utility" data-measured={Number.isInteger(dashboard?.week?.completed)}>
    <label>
     <Target aria-hidden="true" size={17}/>
     <span>Vekemål{goal&&!Number.isInteger(dashboard?.week?.completed)?' · '+goal:''}</span>
     <select aria-label="Vekemål i økter på denne eininga" value={goal} onChange={changeGoal}><option value="">Vel mål</option>{Array.from({length:14},(_,i)=><option key={i} value={i+1}>{sessionCount(i+1)}</option>)}</select>
     <ChevronDown size={14} aria-hidden="true"/>
    </label>
    {tile('Rekordar',Trophy,onPR)}
   </div>
   {!simpleCustomer&&(studioHere||(onDrafts&&!draftsFirst)||adminHere)&&<nav className="gg-direct gg-team" aria-label="Oppfølging og drift">
    {studioHere&&tile('PT Studio',Users,onStudio)}{!draftsFirst&&tile('Kladdar',ClipboardList,onDrafts)}{adminHere&&tile('Administrasjon',Settings,onAdmin)}
   </nav>}
   </div>
   {!!(dashboard?.courses?.length||dashboard?.activeSkills?.length)&&deck(dashboard,'plan')}
   <details className="gg-extra"><summary>Fleire val <ChevronDown size={17} aria-hidden="true"/></summary>
    <div className="gg-start-links gg-quick-training">
     <ImpulsButton key={memberId} onUse={onImpuls}/>
     {tile('Fri trening',Play,onFree)}
    </div>
    {customerNavigation&&onManual&&<div className="gg-start-links">{tile('Etterregistrer',ClipboardList,onManual)}</div>}
    {modeSwitch}
    {staffSection}
   <div className="gg-start-links gg-home-shortcuts" aria-label="Snarvegar">
    {!dashboard?.activeSkills?.length&&tile('Progresjonsstigar',TrendingUp,onProgress)}
    {onCoffee&&!homeNav.includes('kaffi')&&<button type="button" onClick={onCoffee}><Coffee size={18} aria-hidden="true"/><span>{customerNavigation?'Bestill kaffi':'Kaffi'}</span></button>}
    {onCommunity&&!homeNav.includes('fellesskap')&&<button type="button" onClick={onCommunity}><Users size={18} aria-hidden="true"/><span>Garasjeprat</span></button>}
    <button type="button" onClick={onHelp}><BookOpen size={18} aria-hidden="true"/><span>Hjelp</span></button>
   </div>

   </details>
 </div>
 return <div ref={root} className="simple-home customer-home gg-formwerk-home">{compact?cloneElement(nextTraining,{renderDashboard:deck,renderDailyWorkout:dailyCard,renderHomeLayout:layout}):layout(<>{dailyCard?.(false)}{nextTraining}</>,null)}</div>
}
