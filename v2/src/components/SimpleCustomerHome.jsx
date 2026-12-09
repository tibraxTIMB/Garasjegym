import {cloneElement,isValidElement,useEffect,useState} from 'react'
import {supabase} from '../lib/supabase.js'
import {rankForCount} from './Overview.jsx'
import {Activity,BarChart3,BookOpen,CalendarDays,ChevronRight,ClipboardList,Coffee,GraduationCap,TrendingUp,Trophy,UserCheck,Users} from 'lucide-react'
import './customer-journey.css'
import './formwerk-home.css'
import './formwerk-reference-dashboard.css'

const sessionCount=n=>n===1?'1 økt':n+' økter'
const countPlans=n=>n===1?'1 plan i gang':n+' planar i gang'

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

function WeekBars({days}){
 if(!days?.some(count=>count>0))return null
 const peak=Math.max(1,...days.map(count=>count||0))
 return <span className="gg-dash-bars" role="img" aria-label={'Stadfesta fullførte økter, måndag til søndag: '+days.map(count=>count==null?'framtidig dag':sessionCount(count)).join(', ')}>
  {days.map((count,index)=><span key={index} data-activity={count>0?'yes':undefined} style={{height:(4+count/peak*13)+'px'}} />)}
 </span>
}

export function ReferenceDashboard({dashboard,onPlan,onAssignments=onPlan,onProgress,onPR,onHistory}){
 const {intro,activePlans,latestSkill,skillsAvailable,assignments,week}=dashboard||{}
 const assignmentCount=assignments?.total
 const progressLabel=latestSkill&&(latestSkill.level+' av '+latestSkill.total+' steg godkjende')
 const trend=Number.isInteger(week?.delta)?week.delta:null
 const comparison=trend===null?null:trend===0?'Same tal':(trend>0?'+':'−')+sessionCount(Math.abs(trend))
 return <div className="gg-reference-dashboard" aria-label="Di treningsoversikt">
  <div className="gg-dash-focus">
   <DeckCard tone="amber" photo={intro?'rings':undefined} icon={GraduationCap} label="Introkurs" headline={intro?.title} detail={intro?(intro.next?'Neste: steg '+intro.next.ordinal:intro.completed+' av '+intro.total+' ferdige'):activePlans?.some(plan=>plan.type==='intro')?'Sjå øktene i planen':activePlans?'Ingen aktive introkurs':'Opne Min treningsplan'} onClick={onPlan}>
    {intro?.total>0&&<progress className="gg-dash-progress" max={intro.total} value={intro.completed} aria-label={intro.completed+' av '+intro.total+' steg ferdige'}/>}
   </DeckCard>
   <DeckCard tone="green" photo={latestSkill&&/handstand/.test(latestSkill.id)?'handstand':undefined} icon={BarChart3} label="Progresjon" headline={latestSkill?.title} detail={progressLabel|| (skillsAvailable?'Ingen stadfesta steg':'Ikkje tilgjengeleg')} onClick={onProgress}>
    {latestSkill?.total>0&&<progress className="gg-dash-progress" max={latestSkill.total} value={latestSkill.level} aria-label={progressLabel}/>}
   </DeckCard>
  </div>
  <div className="gg-dash-links">
   <DeckCard tone="amber" icon={CalendarDays} label="Aktive planar" detail={activePlans?countPlans(activePlans.length):'Opne treningsplanen'} onClick={onPlan}/>
   <DeckCard tone="green" icon={UserCheck} label="Tildelingar" detail={Number.isInteger(assignmentCount)?assignmentCount?sessionCount(assignmentCount)+' att':'Ingen opne tildelingar':'Sjå tildelte økter'} onClick={onAssignments}/>
  </div>
  <div className="gg-dash-metrics" data-has-trend={trend!==null?'yes':'no'}>
   <DeckCard icon={CalendarDays} label="Denne veka" headline={Number.isInteger(week?.completed)?sessionCount(week.completed):undefined} detail={Number.isInteger(week?.completed)?'Stadfesta fullførte':'Ingen sikre veketal'} onClick={onHistory}>
    <WeekBars days={week?.days}/>
   </DeckCard>
   <DeckCard icon={Trophy} tone="gold" label="PR-senter" detail="Sjå rekordar" onClick={onPR}/>
   {trend!==null&&<DeckCard icon={TrendingUp} label="Utvikling" headline={comparison} detail="Mot same dagar førre veke" onClick={onHistory}/>}
  </div>
 </div>
}

export default function SimpleCustomerHome({memberId,refreshToken=0,nextTraining,onPlan,onManual,onPR,onCoffee,onCommunity,onHistory,onProgress,onHelp=()=>{}}){
 const [rankData,setRankData]=useState(null)
 useEffect(()=>{let live=true;setRankData(null);if(memberId)supabase.from('workout_logs').select('id',{count:'exact',head:true}).eq('member_id',memberId).then(({count,error})=>{if(live&&!error&&Number.isFinite(count))setRankData({memberId,count})}).catch(()=>{});return()=>{live=false}},[memberId,refreshToken])
 const rank=rankData?.memberId===memberId&&rankData?rankForCount(rankData.count):null
 const deck=(dashboard,actions={})=><ReferenceDashboard dashboard={dashboard} onPlan={onPlan} onAssignments={actions.onAssignments} onProgress={onProgress} onPR={onPR} onHistory={onHistory}/>
 const compact=isValidElement(nextTraining)&&nextTraining.props.compactHome===true
 return <div className="simple-home customer-home gg-formwerk-home">
  {compact?cloneElement(nextTraining,{renderDashboard:deck}):<>{deck(null)}{nextTraining}</>}
  <details className="gg-dash-shortcuts">
   <summary><Activity size={17} aria-hidden="true"/> Snarvegar <ChevronRight size={16} aria-hidden="true"/></summary>
   <div className="gg-formwerk-actions" aria-label="Snarvegar">
    <button type="button" onClick={onManual}><ClipboardList size={19} aria-hidden="true"/> Etterregistrer</button>
    <button type="button" onClick={onCoffee}><Coffee size={19} aria-hidden="true"/> Bestill kaffi</button>
    {onCommunity&&<button type="button" onClick={onCommunity}><Users size={19} aria-hidden="true"/> Garasjeprat</button>}
    <button type="button" onClick={onHelp}><BookOpen size={19} aria-hidden="true"/> Hjelp</button>
   </div>
  </details>
  {rank&&<div className="gg-simple-rank gg-formwerk-rank" aria-label={'Din rang: '+rank.title}><span><strong>{rank.title}</strong><small> · {rankData.count} økter</small></span><span className="gg-formwerk-stars" role="img" aria-label={rank.stars+' av 3 stjerner'}>{'★'.repeat(rank.stars)+'☆'.repeat(3-rank.stars)}</span></div>}
 </div>
}
