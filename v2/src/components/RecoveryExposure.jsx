import {useMemo} from 'react'
import {recoveryExposure} from '../lib/recoveryExposure.js'
function Rows({rows,limit=3}){
 return <div className="gg-exposure-rows">{rows.slice(0,limit).map(row=><div className="gg-exposure-row" key={row.key}><div><strong>{row.label}</strong><small>{row.names.slice(0,3).join(' · ')}{row.names.length>3?' …':''}</small></div><span><b>{row.days3}/3</b><small>{row.days7}/7 dagar</small></span></div>)}</div>
}
export default function RecoveryExposure({history,today}){
 const result=useMemo(()=>recoveryExposure(history?.logs??null,{today,partial:history?.partial===true}),[history,today])
 if(result.status==='unavailable')return <section className="gg-life-exposure"><h4>Belastning siste veka</h4><p>Treningsdata ikkje tilgjengelege enno.</p></section>
 const {patterns,muscles,recordedDays,eligibleDays,partial,repeated}=result
 return <section className="gg-life-exposure" aria-label="Registrert treningsbelastning">
  <div className="gg-life-heading"><h4>Belastning siste veka</h4><small>{recordedDays}/7 treningsdagar</small></div>
  {repeated.length>0&&<div className="gg-life-advice" data-level="adapt"><strong>Gjenteken eksponering</strong><p>{repeated.join(' · ')}. Vurder variasjon og avlasting i neste økt.</p></div>}
  {patterns.length||muscles.length?<><div className="gg-exposure-heading"><b>Rørslemønster</b><small>3 / 7 dagar</small></div><Rows rows={patterns}/>
    <details><summary>Muskelgrupper og fleire rørslemønster</summary>{patterns.length>3&&<Rows rows={patterns.slice(3)} limit={patterns.length}/>}<div className="gg-exposure-heading"><b>Muskelgrupper</b><small>3 / 7 dagar</small></div><Rows rows={muscles} limit={muscles.length}/></details></>:<p>{recordedDays?'Ingen tilstrekkeleg dokumenterte øvingar i perioden.':'Ingen registrerte treningsdagar i perioden.'}</p>}
  <small>{eligibleDays} av {recordedDays} registrerte dagar med personleg øvingsevidens. {partial?'Datagrunnlaget er ufullstendig; eksponering kan vere undervurdert. ':''}Dette er registrert øvingsfrekvens, ikkje måling av ledd, sener, muskelrestitusjon eller risiko.</small>
 </section>
}
