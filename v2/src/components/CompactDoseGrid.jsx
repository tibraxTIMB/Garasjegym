import {useState,useRef,useEffect} from 'react'
import {MoreHorizontal,Check} from 'lucide-react'
import {DnaKeyMatrix,DnaWeightSteps} from './DesignDNA.jsx'
import {flowKeyValue,flowHaptic,flowStepValue} from '../lib/flowKeypad.js'
import ExerciseMark from './ExerciseMark.jsx'
import {StudioExerciseRow} from './WodStudioSurface.jsx'
import {doseKeyAllowed} from '../lib/compactDoseRows.js'
const levels=[['rx','RX'],['scaled','Scaled'],['foundation','Foundation']]
export default function CompactDoseGrid({rows,level,onLevel,onEdit,onItemEdit,onDetails,activeDetails,rowIssue,unified=false,allLevelRows=null,onLevelEdit=null,onLoadMode=null}){
 const [active,setActive]=useState(null),[feedback,setFeedback]=useState(null),[draft,setDraft]=useState(null)
 const [matrix,setMatrix]=useState(false)
 const matrixActive=matrix&&Boolean(allLevelRows&&onLevelEdit)
 const displayRows=matrixActive?rows.map(row=>({...row,groups:levels.map(([id,label])=>({id,label,row:allLevelRows[id]?.find(x=>x.key===row.key)})).filter(g=>g.row).map(g=>({...g,cells:g.row.cells.filter(c=>c.kind!=='item'||g.id==='rx').map(c=>({...c,level:g.id}))}))})):rows
 const input=useRef(null),flash=useRef(null)
 useEffect(()=>()=>clearTimeout(flash.current),[])
 function respond(key,kind='tap'){flowHaptic(kind);clearTimeout(flash.current);setFeedback({key,kind});flash.current=setTimeout(()=>setFeedback(null),170)}
 function close(){respond('done','done');setActive(null);setDraft(null);input.current=null}
 const buttons=useRef(new Map())
 const cellKey=(row,cell)=>row.key+'::'+(cell.level?cell.level+'::':'')+cell.id
 const fields=displayRows.flatMap(row=>(matrixActive?row.groups.flatMap(g=>g.cells):row.cells).map(cell=>({...cell,key:cellKey(row,cell),row})))
 const field=fields.find(cell=>cell.key===active)
 function select(cell){input.current={key:cell.key,value:cell.value,fresh:true};setDraft(cell.value);setActive(cell.key);respond(cell.key,'next')}
 function move(delta){
  if(!field)return
  const next=fields[fields.indexOf(field)+delta]
  if(next){select(next);buttons.current.get(next.key)?.scrollIntoView({block:'nearest',behavior:'auto'})}
  else if(delta>0)close();else respond('previous','reject')
 }
 function moveSame(){const next=fields.slice(fields.indexOf(field)+1).find(cell=>cell.id===field.id&&cell.label===field.label);if(next){select(next);buttons.current.get(next.key)?.scrollIntoView({block:'nearest',behavior:'auto'})}else respond('same','reject')}
 function adjust(delta){if(!field||!['men','women'].includes(field.id))return;const current=input.current?.key===field.key?input.current.value:field.value;const value=flowStepValue(current,delta,0,field.max);if(value===current||!doseKeyAllowed(value,field)){respond(delta,'reject');return}commitValue(value,delta)}
 function commitValue(value,key){input.current={key:field.key,value,fresh:false};setDraft(value);respond(key);if(field.kind==='item')onItemEdit(field.row.key,field.patch(value));else if(field.kind==='row'){onItemEdit(field.row.key,{rowValue:value});(field.level&&onLevelEdit?onLevelEdit(field.row.key,field.level,field.patch(value)):onEdit(field.row.key,field.patch(value)))}else if(field.level&&onLevelEdit)onLevelEdit(field.row.key,field.level,field.patch(value));else onEdit(field.row.key,field.patch(value))}
 function write(key){
  if(!field)return
  const current=input.current?.key===field.key?input.current:{key:field.key,value:field.value,fresh:true}
  const value=flowKeyValue(current.value,key,{decimal:field.decimal,fresh:current.fresh})
  if(!doseKeyAllowed(value,field)||(key===','||key==='.')&&value===current.value){respond(key,'reject');return}
  commitValue(value,key)
 }
 function hardware(e){if(!field||e.target.closest('input,select,textarea'))return;if(e.key==='ArrowRight'){e.preventDefault();move(1)}else if(e.key==='ArrowLeft'){e.preventDefault();move(-1)}else if(e.key==='ArrowDown'){e.preventDefault();moveSame()}else if(e.key==='Escape'){e.preventDefault();close()}else if(/^[0-9.,]$/.test(e.key)||e.key==='Backspace'||e.key==='Delete'){e.preventDefault();write(e.key==='Backspace'?'backspace':e.key==='Delete'?'clear':e.key)}}
 return <section className={'gg-compact-dose-grid'+(matrixActive?' gg-leonardo-matrix':'')} aria-label="Mengde og vekt" onKeyDown={hardware}>
  <div className="gg-compact-dose-tabs" role="group" aria-label="Nivå">{levels.map(([id,label])=><button type="button" key={id} aria-pressed={!matrixActive&&level===id} onClick={()=>{setActive(null);setDraft(null);input.current=null;respond(id,'next');setMatrix(false);onLevel(id)}}>{label}</button>)}{allLevelRows&&<button type="button" aria-pressed={matrixActive} onClick={()=>{setActive(null);setDraft(null);input.current=null;setMatrix(value=>!value)}}>Alle nivå</button>}</div>
  {displayRows.map((row,index)=><StudioExerciseRow onSwipe={()=>{if(unified&&activeDetails!==row.key){close();onDetails(row.key)}}} className={'gg-compact-dose-row'+(field?.row.key===row.key?' gg-dose-row-active':'')} key={row.key}><div className="gg-compact-dose-name"><strong className="gg-exercise-identity">{unified&&<ExerciseMark exercise={row}/>}<span className="gg-exercise-title">{unified&&<span className="gg-dose-order">{index+1} · </span>}{row.name}</span></strong>{row.equipment&&<span className="gg-compact-equipment" title={row.equipment}>{row.equipment}</span>}{row.amrap&&<small>Maks reps i intervallet</small>}{row.special&&<small>{row.special}</small>}{unified&&rowIssue?.(row.key)&&<small className="gg-dose-inline-error" role="status">! {rowIssue(row.key)}</small>}<button type="button" aria-label={'Detaljar for '+row.name} aria-expanded={activeDetails===row.key} onClick={()=>{setActive(null);setDraft(null);input.current=null;onDetails(row.key);if(unified&&activeDetails!==row.key)requestAnimationFrame(()=>document.querySelector('.gg-three-stage .gg-compact-advanced-exercises .wizard-dose-card')?.scrollIntoView({block:'nearest'}))}}><MoreHorizontal size={20} strokeWidth={2} aria-hidden="true"/></button></div>{(matrixActive?row.groups:[{id:level,label:'',row,cells:row.cells}]).map(group=>{const cells=group.cells;return <div className={matrixActive?'gg-leonardo-dose-level':'gg-dose-single'} key={group.id}>{matrixActive&&<strong>{group.label}</strong>}<div className="gg-compact-dose-values">{cells.map(cell=>{const key=cellKey(row,cell);return <div className="gg-compact-cell" key={key}><span>{cell.label}</span><button type="button" ref={el=>{if(el)buttons.current.set(key,el);else buttons.current.delete(key)}} className={(active===key?'active':'')+(active===key&&feedback?.kind==='reject'?' gg-key-reject':'')} aria-pressed={active===key} aria-label={row.name+' · '+(cell.level?cell.level+' · ':'')+cell.label+' · '+(cell.value||'tomt')} onClick={()=>select({...cell,key})}>{(active===key&&draft!==null?draft:cell.value).replace('.',',')||'–'}</button></div>})}</div>{matrixActive&&group.row.special&&<small>{group.row.special}</small>}{(matrixActive?group.row:allLevelRows?.[level]?.find(x=>x.key===row.key))?.hasLoad&&onLoadMode&&<details className="gg-dose-load-options"><summary>Vekt: {({none:'Fri',kg:'kg',rir:'RIR',percent:'% 1RM',bodyweight:'Kroppsvekt'})[(matrixActive?group.row:allLevelRows?.[level]?.find(x=>x.key===row.key))?.loadMode]||'Fri'}</summary><div className="gg-direct-choices" role="group" aria-label={row.name+' · vekttype'}>{[['kg','kg'],['bodyweight','Kroppsvekt'],['percent','% 1RM'],['rir','RIR'],['none','Fri']].map(([id,label])=><button type="button" key={id} aria-pressed={(matrixActive?group.row:allLevelRows?.[level]?.find(x=>x.key===row.key))?.loadMode===id} onClick={()=>{close();onLoadMode(row.key,group.id,{loadMode:id})}}>{label}</button>)}</div>{(matrixActive?group.row:allLevelRows?.[level]?.find(x=>x.key===row.key))?.loadMode==='rir'&&<label>Reps att (RIR)<input aria-label={row.name+' · '+group.id+' · RIR'} value={(matrixActive?group.row:allLevelRows?.[level]?.find(x=>x.key===row.key))?.rirValue||''} onChange={e=>onLevelEdit(row.key,group.id,{rirRange:e.target.value,rir:''})}/></label>}</details>}</div>})}</StudioExerciseRow>)}
  {!rows.length&&<small>Legg til øvingar først.</small>}
  {field&&<div className="gg-compact-keypad" role="group" aria-label="Snøggdosering · tastaturpanel"><header><div className="gg-keypad-context"><strong>{field.row.name} · {field.label}</strong><small>{fields.indexOf(field)+1}/{fields.length} · {(field.level||level).toUpperCase()}</small></div><output className="gg-keypad-value" aria-live="off">{(draft??field.value).replace('.',',')||'–'}</output><button type="button" onClick={close} aria-label="Lukk tastatur"><Check size={20} aria-hidden="true"/></button></header>{['men','women'].includes(field.id)&&<DnaWeightSteps onStep={adjust} feedback={feedback}/>}<DnaKeyMatrix onKey={write} onPrevious={()=>move(-1)} onNext={()=>move(1)} onSame={fields.slice(fields.indexOf(field)+1).some(cell=>cell.id===field.id&&cell.label===field.label)?moveSame:undefined} previousDisabled={fields.indexOf(field)===0} last={fields.indexOf(field)===fields.length-1} decimal={field.decimal} feedback={feedback}/></div>}
 </section>
}
