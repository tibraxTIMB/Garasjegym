import {useState,useRef} from 'react'
import {Search,Star,History,Keyboard,SlidersHorizontal,X,Delete,Check} from 'lucide-react'
import {PICKER_EQUIPMENT} from '../lib/exercisePicker.js'
import './exercise-picker-compact.css'
export default function CompactExerciseControls({query,onQuery,equipment='all',onEquipment,view='all',onView,filterOpen=false,onFilter,filterActive=false,children,inputRef,onReset}){
 const [keys,setKeys]=useState(false),[equipmentOpen,setEquipmentOpen]=useState(false),localRef=useRef(null),ref=inputRef||localRef
 const activeEquipment=PICKER_EQUIPMENT.find(([id])=>id===equipment)?.[1]||'Utstyr'
 const closeFilters=()=>{setEquipmentOpen(false);if(filterOpen)onFilter?.()}
 function closeKeys(){setKeys(false);ref.current?.blur()}
 function key(k){onQuery(query+k)}
 return <div className="gg-compact-exercise-controls">
 <div className="gg-ce-search"><Search size={18} aria-hidden="true"/><input ref={ref} type="search" value={query} onChange={e=>onQuery(e.target.value)} placeholder="Finn øving …" aria-label="Finn øving" autoComplete="off" autoCorrect="off" enterKeyHint="search" inputMode={keys?'none':'search'} onFocus={closeFilters} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();closeKeys()}}}/>
 {query&&<button type="button" aria-label="Tøm søk" onClick={()=>onQuery('')}><X size={18}/></button>}
 <button type="button" aria-label="Lite søkjetastatur" title="Lite søkjetastatur" aria-pressed={keys} onClick={()=>{ref.current?.blur();closeFilters();setKeys(v=>!v)}}><Keyboard size={19}/></button>
 <button type="button" aria-label="Lukk tastatur" onClick={closeKeys}><Check size={18}/></button></div>
 {keys&&<div className="gg-ce-keyboard" aria-label="Kompakt søkjetastatur">{['qwertyuiopå','asdfghjkløæ','zxcvbnm'].map(row=><div key={row}>{[...row].map(k=><button type="button" key={k} onClick={()=>key(k)}>{k}</button>)}{row.startsWith('z')&&<button type="button" aria-label="Slett teikn" onClick={()=>onQuery(query.slice(0,-1))}><Delete size={16}/></button>}</div>)}<div><button type="button" onClick={()=>key(' ')}>Mellomrom</button><button type="button" onClick={closeKeys}>Vis treff</button></div></div>}
 {!keys&&<><div className="gg-ce-tabs" role="group" aria-label="Øvingsliste">
 <button type="button" aria-pressed={view==='all'} onClick={()=>{onView('all');closeFilters()}}>Alle</button>
 <button type="button" aria-label="Favorittar" title="Favorittar" aria-pressed={view==='favorites'} onClick={()=>{onView('favorites');closeFilters()}}><Star size={16}/></button>
 <button type="button" aria-label="Nyleg valde" title="Nyleg valde" aria-pressed={view==='recent'} onClick={()=>{onView('recent');closeFilters()}}><History size={16}/></button>
 <button type="button" className="gg-ce-equipment-toggle" aria-expanded={equipmentOpen} aria-pressed={equipment!=='all'} onClick={()=>{if(filterOpen)onFilter?.();setEquipmentOpen(v=>!v)}}>{equipment==='all'?'Utstyr':activeEquipment} <span aria-hidden="true">⌄</span></button>
 {onFilter&&<button type="button" aria-label="Fleire filter" title="Fleire filter" aria-expanded={filterOpen} aria-pressed={filterActive} onClick={()=>{setEquipmentOpen(false);onFilter()}}><SlidersHorizontal size={16}/></button>}
 {onReset&&(query||equipment!=='all'||view!=='all'||filterActive)&&<button type="button" aria-label="Nullstill alle filter og søk" title="Nullstill" onClick={()=>{closeKeys();closeFilters();onReset()}}><X size={16}/></button>}
 </div>
 {equipmentOpen&&<div className="gg-ce-equipment-panel"><div className="gg-ce-equipment" role="group" aria-label="Vel utstyr">{PICKER_EQUIPMENT.map(([id,label])=><button key={id} type="button" aria-pressed={equipment===id} onClick={()=>{onEquipment(id===equipment?'all':id);setEquipmentOpen(false);closeKeys()}}>{label}</button>)}</div></div>}
 {filterOpen&&<div className="gg-ce-advanced-panel">{children}</div>}</>}

 </div>
}
