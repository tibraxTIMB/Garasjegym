import {useEffect,useState} from 'react'
import {supabase} from '../lib/supabase.js'
import {rankForCount} from './Overview.jsx'
import {BookOpen, CalendarCheck2, ChevronRight, ClipboardList, Coffee, Users, Trophy} from 'lucide-react'
import './customer-journey.css'
import './formwerk-home.css'

export default function SimpleCustomerHome({memberId,refreshToken=0,nextTraining,onPlan,onManual,onPR,onCoffee,onCommunity,onHelp=()=>{},newPtWodCount=0,dailyAvailable=false,sessionOpen=false}){
 const [rankData,setRankData]=useState(null)
 useEffect(()=>{let live=true;setRankData(null);if(memberId)supabase.from('workout_logs').select('id',{count:'exact',head:true}).eq('member_id',memberId).then(({count,error})=>{if(live&&!error&&Number.isFinite(count))setRankData({memberId,count})}).catch(()=>{});return()=>{live=false}},[memberId,refreshToken])
 const rank=rankData?.memberId===memberId&&rankData?rankForCount(rankData.count):null
 return <div className="simple-home customer-home gg-formwerk-home">
  {nextTraining}
  <button type="button" className={"customer-plan-hero gg-formwerk-plan"+(dailyAvailable||sessionOpen?" gg-home-plan-secondary":"")} onClick={onPlan}>
   <span className="customer-plan-hero-icon"><CalendarCheck2 size={23} aria-hidden="true"/></span>
   <span className="customer-plan-hero-copy"><strong>Min treningsplan</strong><small>Planar og tildelingar</small></span>
   {newPtWodCount>0?<span className="customer-plan-new">{newPtWodCount} ny{newPtWodCount===1?'':'e'}</span>:<ChevronRight size={19} aria-hidden="true"/>}
  </button>
  <div className="gg-formwerk-actions" aria-label="Snarvegar">
   <button type="button" onClick={onManual}><ClipboardList size={19} aria-hidden="true"/> Etterregistrer</button>
   <button type="button" onClick={onPR}><Trophy size={19} aria-hidden="true"/> PR-senter</button>
   <button type="button" onClick={onCoffee}><Coffee size={19} aria-hidden="true"/> Bestill kaffi</button>
   {onCommunity&&<button type="button" onClick={onCommunity}><Users size={19} aria-hidden="true"/> Garasjeprat</button>}
   <button type="button" onClick={onHelp}><BookOpen size={19} aria-hidden="true"/> Hjelp</button>
  </div>
  {rank&&<div className="gg-simple-rank gg-formwerk-rank" aria-label={'Din rang: '+rank.title}><span><strong>{rank.title}</strong><small> · {rankData.count} økter</small></span><span className="gg-formwerk-stars" role="img" aria-label={rank.stars+' av 3 stjerner'}>{'★'.repeat(rank.stars)+'☆'.repeat(3-rank.stars)}</span></div>}
 </div>
}
