import {useEffect,useState} from 'react'
import {supabase} from '../lib/supabase.js'
import {rankForCount} from './Overview.jsx'
import { Activity, BookOpen, CalendarCheck2, ChevronRight, ClipboardList, Coffee, Dumbbell, History, MessageSquareText, Users, Trophy } from 'lucide-react'
import './customer-journey.css'

export default function SimpleCustomerHome({ memberId, refreshToken=0, nextTraining, onPlan, onFree, onWod, onManual, onSchedule, onHistory, onPR, onCoffee, onCommunity, onContactPT, onHelp = () => {}, newPtWodCount = 0, coach = false, dailyAvailable = false, sessionOpen = false }) {
  const [rankData,setRankData]=useState(null)
  useEffect(()=>{let live=true;setRankData(null);if(memberId)supabase.from('workout_logs').select('id',{count:'exact',head:true}).eq('member_id',memberId).then(({count,error})=>{if(live&&!error&&Number.isFinite(count))setRankData({memberId,count})}).catch(()=>{});return()=>{live=false}},[memberId,refreshToken])
  const rank=rankData?.memberId===memberId&&rankData?rankForCount(rankData.count):null
  return <div className="simple-home customer-home">
    {nextTraining}
    <button type="button" className={"customer-plan-hero"+(dailyAvailable||sessionOpen?" gg-home-plan-secondary":"")} onClick={onPlan}>
      <span className="customer-plan-hero-icon"><CalendarCheck2 size={29} /></span>
      <span className="customer-plan-hero-copy"><strong>Min treningsplan</strong><small>Heile planen og avtalar</small></span>
      {newPtWodCount > 0 ? <span className="customer-plan-new">{newPtWodCount} ny{newPtWodCount === 1 ? '' : 'e'}</span> : <ChevronRight size={22} />}
    </button>
    <div className="simple-home-grid customer-home-grid" aria-label="Trening og resultat">
      <button type="button" className="simple-home-action" onClick={onFree}><Dumbbell /><span><strong>Fri trening</strong><small>Start trening</small></span></button>
      <button type="button" className="simple-home-action" onClick={onWod}><Activity /><span><strong>Vel ein WOD</strong><small>Vel treningsøkt</small></span></button>
      <button type="button" className="simple-home-action" onClick={onSchedule}><Users /><span><strong>Gruppetimar</strong><small>Sjå timar og meld deg på</small></span></button>
      <button type="button" className="simple-home-action" onClick={onHistory}><History /><span><strong>Treningslogg</strong><small>Øktene du har gjort</small></span></button><button type="button" className="simple-home-action gg-home-pr" onClick={onPR}><Trophy/><span><strong>PR-senter</strong><small>Rekordar og framgang</small></span></button>
    </div>
    {rank&&<div className="gg-simple-rank" aria-label={'Din rang: '+rank.title}><div><strong>{rank.title}</strong><small>Rang {rank.level} · {rankData.count} økter</small></div><span role="img" aria-label={rank.stars+' av 3 stjerner'}>{'★'.repeat(rank.stars)+'☆'.repeat(3-rank.stars)}</span></div>}
    {!coach&&<button type="button" className="customer-pt-invite" onClick={onContactPT}><MessageSquareText size={23}/><span><strong>Mi PT-oversikt</strong><small>Meldingar og oppfølging</small></span><ChevronRight size={20}/></button>}
    <div className="customer-home-quick-actions" aria-label="Andre snarvegar">
      <button type="button" onClick={onManual}><ClipboardList size={17} /> Etterregistrer</button>
      <button type="button" onClick={onCoffee}><Coffee size={17} /> Bestill kaffi</button>{onCommunity&&<button type="button" onClick={onCommunity}><Users size={17}/> Garasjeprat</button>}
      <button type="button" onClick={onHelp}><BookOpen size={17} /> Hjelp</button>

    </div>
  </div>
}
