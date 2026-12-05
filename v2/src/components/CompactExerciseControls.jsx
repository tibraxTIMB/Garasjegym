import {useState,useRef} from 'react'
import {Search,Star,History,Keyboard,SlidersHorizontal,X,Delete,Check} from 'lucide-react'
import {PICKER_EQUIPMENT} from '../lib/exercisePicker.js'
import './exercise-picker-compact.css'
export default function CompactExerciseControls({query,onQuery,equipment='all',onEquipment,view='all',onView,filterOpen=false,onFilter,filterActive=false,children,inputRef,onReset}){
 const [keys,setKeys]=useState(false),localRef=useRef(null),ref=inputRef||localRef
 function closeKeys(){setKeys(false);ref.current?.blur()}
 function key(k){onQuery(query+k)}
 return <div className="gg-compact-exercise-controls">
 <div className="gg-ce-search"><Search size={18} aria-hidden="true"/><input ref={ref} type="search" value={query} onChange={e=>onQuery(e.target.value)} placeholder="Finn øving …" aria-label="Finn øving" autoComplete="off" autoCorrect="off" enterKeyHint="search" inputMode={keys?'none':'search'} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();closeKeys()}}}/>
 {query&&<button type="button" aria-label="Tøm søk" onClick={()=>onQuery('')}><X size={18}/></button>}
 <button type="button" aria-label="Lite søkjetastatur" title="Lite søkjetastatur" aria-pressed={keys} onClick={()=>{ref.current?.blur();setKeys(v=>!v)}}><Keyboard size={19}/></button>
 <button type="button" aria-label="Lukk tastatur" onClick={closeKeys}><Check size={18}/></button></div>
 {keys&&<div className="gg-ce-keyboard" aria-label="Kompakt søkjetastatur">{['qwertyuiopå','asdfghjkløæ','zxcvbnm'].map(row=><div key={row}>{[...row].map(k=><button type="button" key={k} onClick={()=>key(k)}>{k}</button>)}{row.startsWith('z')&&<button type="button" aria-label="Slett teikn" onClick={()=>onQuery(query.slice(0,-1))}><Delete size={16}/></button>}</div>)}<div><button type="button" onClick={()=>key(' ')}>Mellomrom</button><button type="button" onClick={closeKeys}>Vis treff</button></div></div>}
 <div className="gg-ce-tabs" role="group" aria-label="Øvingsliste"><button type="button" aria-pressed={view==='all'} onClick={()=>onView('all')}>Alle</button><button type="button" aria-pressed={view==='favorites'} onClick={()=>onView('favorites')}><Star size={15}/> Favorittar</button><button type="button" aria-pressed={view==='recent'} onClick={()=>onView('recent')}><History size={15}/> Nyleg</button>{onFilter&&<button type="button" aria-expanded={filterOpen} aria-pressed={filterActive} onClick={onFilter}><SlidersHorizontal size={15}/> Filter</button>}</div>
 <div className="gg-ce-equipment" role="group" aria-label="Vel utstyr">{PICKER_EQUIPMENT.map(([id,label])=><button key={id} type="button" aria-pressed={equipment===id} onClick={()=>{onEquipment(id===equipment?'all':id);closeKeys()}}>{label}</button>)}</div>
 {filterOpen&&children}
 {onReset&&(query||equipment!=='all'||view!=='all'||filterActive)&&<button type="button" className="gg-ce-reset" onClick={()=>{closeKeys();onReset()}}>Nullstill filter og søk <X size={14}/></button>}
 </div>
}
