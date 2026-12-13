import {useState} from 'react'
import FloatingLabelInput from './FloatingLabelInput.jsx'
import {doseKeyAllowed} from '../lib/compactDoseRows.js'
import {COMPOSITE_INTERVAL_FORMATS} from '../lib/compositeWod.js'
import {isEmomFormat,emomIntervalSeconds} from '../lib/wodEngine.js'
import {compositeAuthoringEmomIssue} from '../lib/builderEmomTiming.js'
import './wod-exercise-notes.css'

export function PartNumberField({label,value,min=0,max=600,presets,decimal=false,allowEmpty=false,onChange}){
 const [draft,setDraft]=useState(null)
 const shown=draft??String(value??'')
 const normalize=v=>String(v).replace(',','.')
 const valid=v=>v===''?allowEmpty:doseKeyAllowed(v,{id:'part-number',max,decimal})&&Number(v)>=min
 const commit=v=>{const normalized=normalize(v);if(valid(normalized))onChange(normalized);setDraft(null)}
 return <div className="gg-part-number-field">
  <FloatingLabelInput label={label} type="text" inputMode={decimal?'decimal':'numeric'} value={shown} aria-invalid={draft!==null&&shown!==''&&!valid(normalize(shown))?true:undefined} onFocus={e=>e.target.select()} onChange={e=>setDraft(e.target.value)} onBlur={()=>{if(draft!==null)commit(draft)}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}}}/>
  {!!presets?.length&&<details className="gg-part-number-presets"><summary aria-label={'Hurtigval · '+label}>Hurtigval</summary><div role="group" aria-label={'Hurtigval '+label}>{presets.map(String).filter(valid).map(v=><button key={v} type="button" onClick={e=>{commit(v);e.currentTarget.closest('details').open=false}}>{v}</button>)}</div></details>}
 </div>
}

// Preserve the existing minute-based storage and whole-second EMOM validation.
export default function WodPartTiming({block,onChange,section='all'}){
 if(!block?.format)return null
 const interval=COMPOSITE_INTERVAL_FORMATS.includes(block.format)||block.format==='Stasjonssirkel'
 const emom=isEmomFormat(block.format)
 const total=Math.round(Number(block.minutes||0)*60)
 const every=Number(block.emomIntervalSeconds??block.interval?.work_every_seconds??emomIntervalSeconds(block.format,block.interval))
 const issue=emom?compositeAuthoringEmomIssue(block):''
 if(interval)return <div className="gg-part-timing-grid" role="group" aria-label="Arbeid, pause og rundar">
  <PartNumberField label="Arbeid (sek)" value={block.workSeconds??(block.format==='Tabata'?20:45)} min={1} presets={[20,30,40,45,60,90]} onChange={v=>onChange({workSeconds:v})}/>
  <PartNumberField label="Pause (sek)" value={block.restSeconds??(block.format==='Tabata'?10:15)} presets={[0,10,15,20,30,60]} onChange={v=>onChange({restSeconds:v})}/>
  <PartNumberField label="Rundar" value={block.rounds??(block.format==='Tabata'?8:3)} min={1} max={30} presets={[2,3,4,5,6,8,10]} onChange={v=>onChange({rounds:v})}/>
 </div>
 if(emom)return <div className="gg-part-timing">
  {section!=='every'&&<div className="gg-part-timing-grid" role="group" aria-label="Total øktlengd">
   <PartNumberField label="Øktlengd (min)" value={Math.floor(total/60)} max={180} presets={[3,4,5,8,10,12,15,20,30]} onChange={v=>onChange({minutes:(Number(v)*60+total%60)/60})}/>
   <PartNumberField label="Ekstra sekund" value={total%60} max={59} presets={[0,15,30,45]} onChange={v=>onChange({minutes:(Math.floor(total/60)*60+Number(v))/60})}/>
  </div>}
  {section!=='total'&&<><div className="gg-part-timing-grid" role="group" aria-label="Nytt intervall kvart">
   <PartNumberField label="Intervall (sek)" value={every} min={5} max={3600} presets={[60,90,120,150,180,240,300,360,420]} onChange={v=>onChange({emomIntervalSeconds:Number(v)})}/>
  </div>{issue?<small role="status">{issue}</small>:!block.session_timer_settings&&<small>{total/every} intervall · kvart {Math.floor(every/60)}:{String(every%60).padStart(2,'0')}</small>}</>}
 </div>
 return <div className="gg-part-timing-grid"><PartNumberField label={['For Time','Chipper'].includes(block.format)?'Tidsgrense (min)':'Planlagd tid (min)'} value={block.minutes} max={180} decimal presets={[0,4,5,8,10,12,15,20,30,45]} onChange={v=>onChange({minutes:v})}/></div>
}
