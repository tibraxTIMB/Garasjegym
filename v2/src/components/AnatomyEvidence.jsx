import './muscle-map.css'
import {synchronAnatomyRows} from '../lib/synchronAnatomy.js'
import React,{useMemo,useState} from 'react'
import {documentedExerciseRows,plannedAnatomyRows,muscleExerciseEvidence,summarizeMuscleExposure,MUSCLE_LABELS,muscleWorkSummary} from '../lib/anatomicalIntelligence.js'
import {exerciseAnatomyEvidence,ANATOMY_SOURCES,canonicalMuscleName} from '../lib/exerciseMuscleProfiles.js'
import {BODY_REGIONS,BODY_OUTLINE,muscleMapRole} from '../lib/anatomyMap.js'

const roleLabels={primary:'Primær',secondary:'Sekundær',stabilizing:'Stabilisering',mobility:'Mobilitetsområde'}
const colors={primary:'#35b787',secondary:'#e0ad50',stabilizing:'#78a5dc',mobility:'#b79ae8',none:'#9299a4'}
const mapLabels={...roleLabels,none:'Ingen dokumentert aktivitet'}
function BodyMap({side,roles,selected,onSelect,planned=false}){
 return <figure style={{margin:0,minWidth:0,textAlign:'center'}}>
  <figcaption>{side==='front'?'Framside':'Bakside'}</figcaption>
  <svg viewBox="0 0 120 240" width="100%" style={{maxWidth:205,display:'block',margin:'0 auto'}} role="group" aria-label={'Skjematisk muskelkart · '+(side==='front'?'framside':'bakside')}>
   <path d={BODY_OUTLINE} fill="currentColor" fillOpacity=".09" stroke="currentColor" strokeOpacity=".4" strokeWidth="1"/>
   {BODY_REGIONS[side].map(([muscle,d])=>{const role=muscleMapRole(roles[muscle]);return <path key={muscle} d={d} fill={colors[role]} fillOpacity={role==='none'?.22:.85} stroke={selected===muscle?'currentColor':'#202833'} strokeWidth={selected===muscle?2.5:.65} role="button" tabIndex={0} aria-pressed={selected===muscle} aria-label={MUSCLE_LABELS[muscle]+', '+(planned&&role==='none'?'Ikkje markert':mapLabels[role])} style={{cursor:'pointer'}} onClick={()=>onSelect(muscle)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(muscle)}}}><title>{MUSCLE_LABELS[muscle]} · {(planned&&role==='none'?'Ikkje markert':mapLabels[role])}</title></path>})}
  </svg>
 </figure>
}
export default function AnatomyEvidence({exercises=[],scope='Registrerte øvingar',planned=false,expanded=false,observedSegments=null,compact=false,visualOnly=false}){
 const [selected,setSelected]=useState(null)
 const observed=observedSegments!==null
 const rows=useMemo(()=>observed?synchronAnatomyRows(observedSegments):planned?plannedAnatomyRows(exercises):documentedExerciseRows(exercises),[observed,observedSegments,planned,exercises])
 const unit=observed?'observerte arbeidsbolkar':planned?'rørsler':'registreringar'
 const result=useMemo(()=>summarizeMuscleExposure(rows),[rows])
 const evidence=useMemo(()=>muscleExerciseEvidence(rows),[rows])
 const confirmed=rows.filter(r=>r.evidenceKind==='confirmed').length
 const fromScore=rows.filter(r=>r.evidenceKind==='score').length
 const complex=rows.filter(r=>r.evidenceKind==='complex').length
 const selectedEvidence=evidence.get(selected)
 const dose=useMemo(()=>!planned&&!observed&&!visualOnly?muscleWorkSummary(exercises):null,[planned,observed,visualOnly,exercises])
 const names=useMemo(()=>[...new Map(rows.map(r=>[canonicalMuscleName(r.exerciseName),r.exerciseName])).values()],[rows])
 const sourceLinked=useMemo(()=>names.filter(n=>exerciseAnatomyEvidence(n)?.status==='source-linked-qualitative'),[names])
 const related=useMemo(()=>names.filter(n=>exerciseAnatomyEvidence(n)?.status==='related-variant-evidence'),[names])
 const select=muscle=>setSelected(old=>old===muscle?null:muscle)
 const Wrapper=compact||visualOnly?'section':'details'
 return <Wrapper className={visualOnly?'gg-muscle-visual':compact?'gg-pt-muscle-compact':'engine-section gg-anatomy-card'} {...(compact||visualOnly?{'aria-label':'Muskelkart · '+scope}:{open:expanded||undefined})}>
  {visualOnly?null:compact?<><h4>Muskelkart</h4><small>{scope}{planned?' · ikkje personleg belastning':''}</small></>:<summary>{planned?'Muskelkart':'Muskelgrupper · '+scope}</summary>}
  {!compact&&!visualOnly&&<p>{observed?'Berre uavhengig observerte arbeidsbolkar som samsvarar med godkjende resultat. Øvingsklassifiseringa viser sannsynleg anatomisk rolle.':planned?'Planlagd anatomisk involvering. Ikkje dokumentert gjennomføring.':'Basert på registrert arbeid og stadfesta øvingar.'} Ikkje målt belastning eller restitusjon.</p>}
  {!compact&&!visualOnly&&<small>{result.classifiedSets} klassifiserte {unit} · {result.unclassifiedSets} uklassifiserte {unit}{!planned&&confirmed>0?' · '+confirmed+' stadfesta utan måling':''}{!planned&&complex>0?' · '+complex+' kompleksrørsler':''}</small>}
  {compact&&!planned&&!observed&&<small role="status">{rows.length?result.classifiedSets+' klassifiserte registreringar'+(fromScore?' · '+fromScore+' øvingar frå stadfesta rundeskår':''):'Ingen personlege øvingsresultat registrerte enno.'}</small>}
  {!compact&&!visualOnly&&fromScore>0&&<small>{fromScore} øvingar identifiserte frå lagra individuell rundeskår. Ikkje utrekna sett eller belastning.</small>}
  <div className="gg-fw-anatomy-map" style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:8,maxWidth:compact||visualOnly?280:360,margin:'8px auto'}}>
   <BodyMap side="front" roles={result.roles} selected={selected} onSelect={select} planned={planned}/>
   <BodyMap side="back" roles={result.roles} selected={selected} onSelect={select} planned={planned}/>
  </div>
  <div style={{display:'flex',flexWrap:'wrap',gap:'6px 12px',fontSize:'0.8rem'}} aria-label="Fargeforklaring, ikkje filter">{Object.entries(colors).filter(([key])=>key!=='mobility'||Object.values(result.roles).some(r=>r.mobility>0)).map(([key,color])=><span key={key}><span aria-hidden="true" style={{display:'inline-block',width:10,height:10,borderRadius:3,background:color,marginRight:5}}/>{planned&&key==='none'?'Ikkje markert':mapLabels[key]}</span>)}</div>
  {!visualOnly&&<small>{compact?'Anatomiske roller, ikkje målt muskelkraft.':'Skjematiske regionar. Fargen viser anatomisk rolle, ikkje intensitet. Rotatormansjett, hoftebøyarar og hofteabduktorar kan veljast i lista. Begge sider vert viste likt når side ikkje er dokumentert.'}</small>}
  {!compact&&!visualOnly&&(observed?<small>Tal viser observerte bolkar, ikkje effektiv arbeidstid, repetisjonar, sett eller muskelbelastning. Ikkje innlemma i ordinær individuell muskelstatistikk.</small>:!planned&&<small>Tal viser registrerte rørsleførekomstar, ikkje samla reps, settvolum eller belastning.</small>)}
  {!visualOnly&&evidence.size>0&&<div className="gg-muscle-chip-list" role="group" aria-label="Muskelgrupper med dokumenterte øvingar">{[...evidence.keys()].map(muscle=><button type="button" key={muscle} className="secondary-button" aria-pressed={selected===muscle} onClick={()=>select(muscle)}>{MUSCLE_LABELS[muscle]}</button>)}</div>}
  <details className="gg-muscle-all-groups"><summary>Alle muskelgrupper</summary><label style={{display:'block',marginTop:6}}>Vel muskelgruppe <select value={selected||''} onChange={e=>setSelected(e.target.value||null)} style={{display:'block',maxWidth:'100%'}}><option value="">Alle muskelgrupper</option>{Object.entries(MUSCLE_LABELS).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label></details>
  {selected&&<section aria-live="polite"><h4>{MUSCLE_LABELS[selected]}</h4>{selectedEvidence?Object.entries(selectedEvidence).filter(([,names])=>names.size).map(([role,names])=><p key={role}><strong>{roleLabels[role]} · {result.roles[selected][role]} {unit}</strong> · {[...names].join(', ')}</p>):<p>Ingen oppføringar for denne gruppa i utvalet.</p>}</section>}
  {!compact&&!visualOnly&&!selected&&(evidence.size?<details className="gg-anatomy-evidence-list"><summary>Øvingar per muskelgruppe</summary>{[...evidence].map(([muscle,roles])=><details key={muscle}>
    <summary>{MUSCLE_LABELS[muscle]}</summary>
    {Object.entries(roles).filter(([,names])=>names.size).map(([role,names])=><p key={role}><strong>{roleLabels[role]}</strong> · {[...names].join(', ')}</p>)}
  </details>)}</details>:<p>Ingen klassifiserte øvingar med slike resultat.</p>)}
  {!visualOnly&&<details className="gg-edel-anatomy-evidence"><summary>Faggrunnlag · {sourceLinked.length}/{names.length} med direkte kjelde{related.length?' · '+related.length+' nærskylde':''}</summary><small>Førebels kvalitativ modell. Kjeldene under støttar rørsleanalysen, men dokumenterer ikkje individuelt målt muskelaktivitet.</small>{names.map(name=>{const entry=exerciseAnatomyEvidence(name);return <div key={name}><strong>{name}</strong><small>{entry?.status==='related-variant-evidence'?'Kjelde for nærskyld variant · ':''}{entry?.work||'Individuell kjelderevisjon står att.'}</small>{entry?.actions?.length>0&&<small>{entry.actions.join(' · ')}</small>}{entry?.note&&<small>{entry.note}</small>}{(entry?.references||[]).map(ref=><a key={ref.url} href={ref.url} target="_blank" rel="noreferrer">{ref.title}</a>)}</div>})}<a href={ANATOMY_SOURCES.emg.url} target="_blank" rel="noreferrer">Kvifor aktivering ikkje er det same som kraft eller muskelvekst</a></details>}
  {dose?.exerciseRows.length>0&&<details className="gg-edel-anatomy-evidence"><summary>Dokumentert treningsarbeid</summary><small>Faktiske registreringar, ikkje estimert muskelkraft. Styrkesett, kondisjon og statisk arbeid har ulike einingar.</small>{dose.exerciseRows.map(row=><div key={row.name}><strong>{row.name}</strong><small>{[row.sets?row.sets+' registrerte sett/bolkar':null,row.reps?row.reps+' reps':null,row.loadedSets?Math.round(row.loggedKgReps*10)/10+' kg×reps (registrert vekt)':null,row.seconds?Math.round(row.seconds)+' sek':null,row.meters?row.meters+' m':null,row.calories?row.calories+' cal':null,row.rirCount?'RIR '+(row.rirSum/row.rirCount).toFixed(1)+' ('+row.rirCount+' sett)':null,row.confirmedOnly?row.confirmedOnly+' stadfesta utan måling':null,row.complexOccurrences?row.complexOccurrences+' fullførte kompleksførekomstar':null].filter(Boolean).join(' · ')}</small></div>)}{Object.values(dose.primarySets).some(Boolean)&&<div><strong>Registrerte repetisjonssett i styrke- og kraftøvingar</strong><small>Eitt sett kan involvere fleire musklar. Reine tidsbolkar er ikkje med. Primær og sekundær er ulike roller, ikkje vekta eller ekvivalente hypertrofisett.</small>{Object.entries(dose.primarySets).filter(([key,n])=>n||dose.secondarySets[key]).sort((a,b)=>b[1]-a[1]).map(([key,n])=><small key={key}>{MUSCLE_LABELS[key]} · {n} primære / {dose.secondarySets[key]} sekundære sett</small>)}</div>}<small>Vekt×reps er den loggførte øvingsvekta, ikkje individuell muskelbelastning. Ingen automatisk dobling av manualvekt eller fordeling på musklar.</small><a href={ANATOMY_SOURCES.dose.url} target="_blank" rel="noreferrer">ACSM · treningsdosering</a></details>}
  {result.unclassified.length>0&&<p>Uklassifiserte øvingar: {result.unclassified.join(', ')}</p>}
 </Wrapper>
}
