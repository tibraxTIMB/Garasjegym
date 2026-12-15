import {cloneElement,isValidElement,useEffect,useState} from 'react'
import {supabase} from '../lib/supabase.js'
import {rankForCount} from './Overview.jsx'
import {Activity,BarChart3,BookOpen,CalendarDays,ChevronRight,ClipboardList,Coffee,GraduationCap,TrendingUp,Trophy,Users,Plus,Play} from 'lucide-react'
import './customer-journey.css'
import './formwerk-home.css'
import './formwerk-reference-dashboard.css'
import './home-zones.css'

const sessionCount=n=>n===1?'1 økt':n+' økter'
const weekdays=['M','T','O','T','F','L','S']

function DeckCard({tone='slate',photo,icon:Icon,label,headline,detail,onClick,children}){
 const Tag=onClick?'button':'article'
 return <Tag {...(onClick?{type:'button',onClick}:{})} className="gg-dash-card" data-tone={tone} data-photo={photo}>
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

export function ReferenceDashboard({dashboard,onPlan,onProgress,onPR,onWeek,onTrend,part='all'}){
 const {courses=[],activeSkills=[],week,latestRecord}=dashboard||{}
 const focusCount=courses.length+activeSkills.length
 const trend=week?.previousWeeks
 return <div className="gg-reference-dashboard" aria-label="Di treningsoversikt">
  {part!=='status'&&focusCount>0&&<div className="gg-dash-focus" data-single={focusCount===1?'yes':undefined}>
   {courses.map(course=><DeckCard key={course.id} tone="amber" photo="rings" icon={GraduationCap} label={course.type==='intro'?'Introkurs':'Kurs'} headline={course.title} detail={course.next?'Neste: steg '+course.next.ordinal:course.completed+' av '+course.total+' ferdige'} onClick={onPlan}>
    <progress className="gg-dash-progress" max={course.total} value={course.completed} aria-label={course.completed+' av '+course.total+' steg ferdige'}/>
   </DeckCard>)}
   {activeSkills.map(skill=>{const progressLabel=skill.level+' av '+skill.total+' steg godkjende';return <DeckCard key={skill.id} tone="green" photo={/handstand/.test(skill.id)?'handstand':undefined} icon={BarChart3} label="Progresjon" headline={skill.title} detail={progressLabel} onClick={onProgress}>
    <progress className="gg-dash-progress" max={skill.total} value={skill.level} aria-label={progressLabel}/>
   </DeckCard>})}
  </div>}
  {part!=='plan'&&<div className="gg-dash-metrics" data-has-trend={onTrend?'yes':'no'}>
   <DeckCard icon={CalendarDays} label="Denne veka" headline={Number.isInteger(week?.completed)?sessionCount(week.completed):undefined} detail={Number.isInteger(week?.completed)?'Stadfesta fullførte':'Sjå treningsloggen'} onClick={onWeek}>
    <WeekDays days={week?.days}/>
   </DeckCard>
   <DeckCard icon={Trophy} tone="gold" label={latestRecord?'Siste rekord':'Rekordar'} headline={latestRecord?latestRecord.result+' '+latestRecord.unit:undefined} detail={latestRecord?latestRecord.exercise+' · '+Number(latestRecord.day.slice(8))+'.'+Number(latestRecord.day.slice(5,7)):'Sjå rekordar'} onClick={onPR}/>
   {onTrend&&<DeckCard icon={TrendingUp} label="Utvikling" headline={trend?'Økter':undefined} detail="Førre 4 heile veker" onClick={onTrend}>{trend&&<WeekTrend weeks={trend}/>}</DeckCard>}
  </div>}
 </div>
}

export default function SimpleCustomerHome({memberId,refreshToken=0,nextTraining,dailyCard,staffSection,onPlan,onManual,onPR,onCoffee,onCommunity,onWeek,onTrend,onProgress,onHelp=()=>{},onFree,onNewWod,onDrafts,onSchedule}){
 const [rankData,setRankData]=useState(null)
 useEffect(()=>{let live=true;setRankData(null);if(memberId)supabase.from('workout_logs').select('id',{count:'exact',head:true}).eq('member_id',memberId).then(({count,error})=>{if(live&&!error&&Number.isFinite(count))setRankData({memberId,count})}).catch(()=>{});return()=>{live=false}},[memberId,refreshToken])
 const rank=rankData?.memberId===memberId&&rankData?rankForCount(rankData.count):null
 const deck=(dashboard,part='all')=><ReferenceDashboard dashboard={dashboard} part={part} onPlan={onPlan} onProgress={onProgress} onPR={onPR} onWeek={onWeek} onTrend={onTrend}/>
 const compact=isValidElement(nextTraining)&&nextTraining.props.compactHome===true
 const layout=(workouts,dashboard)=> <div className="gg-home-zones">
   <section className="gg-home-zone gg-home-zone-now" aria-label="Trening">
    <header className="gg-zone-heading"><h2>Trening</h2><time>{new Intl.DateTimeFormat('nn-NO',{weekday:'long',day:'numeric',month:'long'}).format(new Date())}</time></header>
    {workouts||<p className="gg-home-empty">Ingen økt å vise akkurat no.</p>}
    <div className="gg-home-action-row">{onFree&&<button type="button" className="secondary-button" onClick={onFree}><Play size={17}/> Fri trening</button>}<button type="button" className="secondary-button gg-dash-manual" onClick={onManual}><ClipboardList size={17}/> Etterregistrer</button></div>
   </section>
   {(staffSection||onNewWod||onDrafts||dashboard?.courses?.length>0||dashboard?.activeSkills?.length>0)&&<section className="gg-home-zone gg-home-zone-plan" aria-label="Planlegging"><header className="gg-zone-heading"><h2>Planlegging</h2></header>
    {(onNewWod||onDrafts||onSchedule&&staffSection)&&<div className="gg-home-plan-actions">{onNewWod&&<button type="button" onClick={onNewWod}><Plus size={19}/><strong>Ny WOD</strong><small>Bygg ei økt</small></button>}{onDrafts&&<button type="button" onClick={onDrafts}><ClipboardList size={19}/><strong>Kladdar</strong><small>Hald fram</small></button>}{onSchedule&&staffSection&&<button type="button" onClick={onSchedule}><CalendarDays size={19}/><strong>Gruppetimar</strong><small>Planlegg og gjennomfør</small></button>}</div>}
    {staffSection}{(dashboard?.courses?.length>0||dashboard?.activeSkills?.length>0)&&deck(dashboard,'plan')}
   </section>}
   <section className="gg-home-zone gg-home-zone-status" aria-label="Treningsstatus"><header className="gg-zone-heading"><h2>Mi trening</h2></header>{deck(dashboard,'status')}
    {rank&&<div className="gg-simple-rank gg-formwerk-rank" aria-label={'Din rang: '+rank.title}><span><strong>{rank.title}</strong><small> · {rankData.count} økter</small></span><span className="gg-formwerk-stars" role="img" aria-label={rank.stars+' av 3 stjerner'}>{'★'.repeat(rank.stars)+'☆'.repeat(3-rank.stars)}</span></div>}
   </section>
   <details className="gg-dash-shortcuts"><summary><Activity size={17} aria-hidden="true"/> Garasjen <ChevronRight size={16} aria-hidden="true"/></summary><div className="gg-formwerk-actions" aria-label="Garasjen"><button type="button" onClick={onCoffee}><Coffee size={19} aria-hidden="true"/> Bestill kaffi</button>{onCommunity&&<button type="button" onClick={onCommunity}><Users size={19} aria-hidden="true"/> Garasjeprat</button>}<button type="button" onClick={onHelp}><BookOpen size={19} aria-hidden="true"/> Hjelp</button></div></details>
 </div>
 return <div className="simple-home customer-home gg-formwerk-home">{compact?cloneElement(nextTraining,{renderDashboard:deck,renderDailyWorkout:dailyCard,renderHomeLayout:layout}):layout(<>{dailyCard?.(false)}{nextTraining}</>,null)}</div>
}
