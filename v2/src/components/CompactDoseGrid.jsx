import {useState,useRef,useEffect} from 'react'
import FloatingLabelInput from './FloatingLabelInput.jsx'
import {MoreHorizontal,Check,Keyboard} from 'lucide-react'
import {DnaKeyMatrix,DnaWeightSteps} from './DesignDNA.jsx'
import {flowKeyValue,flowHaptic,flowStepValue} from '../lib/flowKeypad.js'
import ExerciseMark from './ExerciseMark.jsx'
import {StudioExerciseRow} from './WodStudioSurface.jsx'
import {doseKeyAllowed,doseNextAction,normalizeCompactDoseInput,compactDoseInputAllowed,compactRepKeyValue} from '../lib/compactDoseRows.js'
import {DOSE_QUICK_VALUES,formatDoseValue} from './FloatingDoseField.jsx'
const levels=[['rx','RX'],['scaled','Scaled'],['foundation','Foundation']]
export default function CompactDoseGrid({rows,level,onLevel,onEdit,onItemEdit,onDetails,onActions,activeDetails,rowIssue,unified=false,allLevelRows=null,onLevelEdit=null,onLoadMode=null,desktopTable=false,renderRowExtras=null}){
 const [active,setActive]=useState(null),[feedback,setFeedback]=useState(null),[draft,setDraft]=useState(null)
 const [matrix,setMatrix]=useState(false),[keypadMode,setKeypadMode]=useState(false)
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
 const nextAction=doseNextAction(fields,active)
 function select(cell){input.current={key:cell.key,value:cell.value,fresh:true};setDraft(cell.value);setActive(cell.key);respond(cell.key,'next');if(unified)requestAnimationFrame(()=>buttons.current.get(cell.key)?.scrollIntoView({block:'center',behavior:'auto'}))}
 function move(delta,keyboard=false){
  if(!field)return
  const next=fields[fields.indexOf(field)+delta]
  if(next){select(next);buttons.current.get(next.key)?.scrollIntoView({block:'nearest',behavior:'auto'});if(keyboard)buttons.current.get(next.key)?.focus({preventScroll:true})}
  else if(delta>0)close();else respond('previous','reject')
 }
 function moveSame(){const next=fields.slice(fields.indexOf(field)+1).find(cell=>cell.id===field.id&&cell.label===field.label);if(next){select(next);buttons.current.get(next.key)?.scrollIntoView({block:'nearest',behavior:'auto'})}else respond('same','reject')}
 function adjust(delta){if(!field||!['men','women'].includes(field.id))return;const current=input.current?.key===field.key?input.current.value:field.value;const value=flowStepValue(current,delta,0,field.max);if(value===current||!doseKeyAllowed(value,field)){respond(delta,'reject');return}commitValue(value,delta)}
 function applyCell(cell,row,value){const apply=patch=>cell.level&&onLevelEdit?onLevelEdit(row.key,cell.level,patch):onEdit(row.key,patch);if(cell.kind==='item')onItemEdit(row.key,cell.patch(value));else{if(cell.kind==='row')onItemEdit(row.key,{rowValue:value});apply(cell.patch(value))}}
 function commitValue(value,key){input.current={key:field.key,value,fresh:false};setDraft(value);respond(key);applyCell(field,field.row,value)}
 function write(key){
  if(!field)return
  const current=input.current?.key===field.key?input.current:{key:field.key,value:field.value,fresh:true}
  const value=field.id==='rir'&&key==='-'&&(current.fresh||current.value==='')?'-':
   field.id==='rir'&&current.value==='-'&&key==='1'?'-1':
   field.id==='reps'?compactRepKeyValue(current.value,key,{fresh:current.fresh}):
   flowKeyValue(current.value,key,{decimal:field.decimal,pattern:field.pattern,fresh:current.fresh})
  if(!compactDoseInputAllowed(value,field,{partial:true})||([',','.','-','/'].includes(key)&&value===current.value)){respond(key,'reject');return}
  if((field.pattern||field.id==='reps')&&!compactDoseInputAllowed(value,field)){input.current={key:field.key,value,fresh:false};setDraft(value);respond(key);return}
  commitValue(value,key)
 }
 function hardware(e){if(!field||e.target.closest('input,select,textarea'))return;if(e.key==='Enter'&&buttons.current.get(field.key)===e.target){e.preventDefault();move(e.shiftKey?-1:1,true)}else if(e.key==='ArrowRight'){e.preventDefault();move(1,true)}else if(e.key==='ArrowLeft'){e.preventDefault();move(-1,true)}else if(e.key==='ArrowDown'){e.preventDefault();moveSame()}else if(e.key==='Escape'){e.preventDefault();close()}else if(/^[0-9.,]$/.test(e.key)||(field.pattern||field.id==='reps')&&e.key==='-'||field.id==='reps'&&e.key==='/'||e.key==='Backspace'||e.key==='Delete'){e.preventDefault();write(e.key==='Backspace'?'backspace':e.key==='Delete'?'clear':e.key)}}
 if(desktopTable)return <DesktopDoseTable {...{rows,level,onLevel,onEdit,onItemEdit,onDetails,activeDetails,rowIssue,allLevelRows,onLevelEdit,onLoadMode}}/>
 return <section className={'gg-compact-dose-grid'+(matrixActive?' gg-leonardo-matrix':'')} aria-label="Dosering" data-keypad-open={Boolean(field)} onKeyDown={hardware}>
  <details className="gg-level-options"><summary>Nivå · {matrixActive?'Alle':levels.find(([id])=>id===level)?.[1]||'RX'} · Tastatur</summary><div className="gg-dose-toolbar"><div className="gg-compact-dose-tabs" role="group" aria-label="Doseringsnivå">{levels.map(([id,label])=><button type="button" key={id} aria-pressed={!matrixActive&&level===id} onClick={()=>{setActive(null);setDraft(null);input.current=null;respond(id,'next');setMatrix(false);onLevel(id)}}>{label}</button>)}{allLevelRows&&<button type="button" aria-pressed={matrixActive} onClick={()=>{setActive(null);setDraft(null);input.current=null;setMatrix(value=>!value)}}>Alle nivå</button>}</div>
  <button type="button" className="gg-dose-keypad-mode" aria-pressed={keypadMode} aria-label={keypadMode?'Skriv direkte':'Bruk eige tastatur'} title={keypadMode?'Skriv direkte':'Bruk eige tastatur'} onClick={()=>{close();setKeypadMode(v=>!v)}}><Keyboard size={20} aria-hidden="true"/></button></div></details>
  {displayRows.map((row,index)=><StudioExerciseRow onHold={onActions?()=>{close();onActions(row.key)}:null} onSwipe={()=>{if(unified&&activeDetails!==row.key){close();onDetails(row.key)}}} className={'gg-compact-dose-row'+(onActions?' gg-focus-row':'')+(field?.row.key===row.key?' gg-dose-row-active':'')} key={row.key}><div className="gg-compact-dose-name"><div className={onActions?'gg-focus-row-identity':'gg-dose-identity-legacy'}><strong className="gg-exercise-identity">{unified&&<ExerciseMark exercise={row}/>}<span className="gg-exercise-title">{unified&&<span className="gg-dose-order">{index+1} · </span>}{row.name}</span></strong>{row.equipment&&<span className="gg-compact-equipment" title={row.equipment}>{row.equipment}</span>}{row.amrap&&<small>Maks reps i intervallet</small>}{row.special&&<small>{row.special}</small>}{unified&&rowIssue?.(row.key)&&<small className="gg-dose-inline-error" role="status">! {rowIssue(row.key)}</small>}</div><div className={onActions?'gg-focus-row-controls':'gg-dose-controls-legacy'}><button type="button" className={onActions?'gg-focus-dose-button':undefined} aria-label={'Juster øving: '+row.name} aria-expanded={activeDetails===row.key} onClick={()=>{setActive(null);setDraft(null);input.current=null;onDetails(row.key);if(unified&&!onActions&&activeDetails!==row.key)requestAnimationFrame(()=>document.querySelector('.gg-three-stage .gg-compact-advanced-exercises .wizard-dose-card')?.scrollIntoView({block:'nearest'}))}}>{onActions?<span className="gg-focus-dose-label">Endra</span>:<MoreHorizontal size={20} strokeWidth={2} aria-hidden="true"/>}</button>{onActions&&<button type="button" className="gg-focus-action-button" aria-label={'Handlingar for '+row.name} onClick={()=>{close();onActions(row.key)}}><span>Val</span></button>}</div></div>{(matrixActive?row.groups:[{id:level,label:'',row,cells:row.cells}]).map(group=>{const cells=group.cells;return <div className={matrixActive?'gg-leonardo-dose-level':'gg-dose-single'} key={group.id}>{matrixActive&&<strong>{group.label}</strong>}<div className="gg-compact-dose-values">{cells.map(cell=>{const key=cellKey(row,cell);return keypadMode?<div className="gg-compact-cell gg-floating-cell" data-filled={Boolean(active===key?draft:cell.value)} key={key}><span className="gg-floating-label">{cell.label}</span><button type="button" ref={el=>{if(el)buttons.current.set(key,el);else buttons.current.delete(key)}} className={(active===key?'active':'')+(active===key&&feedback?.kind==='reject'?' gg-key-reject':'')} aria-pressed={active===key} aria-label={row.name+' · '+(cell.level?cell.level+' · ':'')+cell.label+' · '+(cell.value||'tomt')} onClick={()=>select({...cell,key})}>{(active===key&&draft!==null?draft:cell.value).replace('.',',')||'–'}</button></div>:<InlineDoseInput key={group.id+key} cell={cell} label={row.name+' · '+(cell.level||level).toUpperCase()+' · '+cell.label} onCommit={value=>applyCell(cell,row,value)}/>})}</div>{matrixActive&&group.row.special&&<small>{group.row.special}</small>}{matrixActive&&group.row.hasLoad&&onLoadMode&&<label className="gg-leonardo-load-mode">Belastning<select aria-label={row.name+' · '+group.label+' · belastningstype'} value={group.row.loadMode} onChange={e=>{close();onLoadMode(row.key,group.id,{loadMode:e.target.value})}}><option value="none">Fri</option><option value="kg">Kg</option><option value="rir">RIR</option><option value="percent">% 1RM</option><option value="bodyweight">Kroppsvekt</option></select></label>}</div>})}{!matrixActive&&renderRowExtras&&<details className="gg-row-more"><summary>Tilpassing og instruks</summary><div className="gg-dose-row-extras">{renderRowExtras(row.key,level)}</div></details>}</StudioExerciseRow>)}
  {!rows.length&&<small>Legg til øvingar først.</small>}
  {keypadMode&&field&&<div className="gg-compact-keypad" role="group" aria-label="Dosering · talpanel"><header><div className="gg-keypad-context"><strong>{field.row.name} · {field.label}</strong><small>{fields.indexOf(field)+1}/{fields.length} · {(field.level||level).toUpperCase()}</small></div><output className="gg-keypad-value" aria-live="off">{(draft??field.value).replace('.',',')||'–'}</output><button type="button" onClick={close} aria-label="Lukk tastatur"><Check size={20} aria-hidden="true"/></button></header>{(DOSE_QUICK_VALUES[field.id]||DOSE_QUICK_VALUES[field.id.startsWith('height')?'height':'']||[]).length>0&&<div className="gg-dose-quick-options" role="group" aria-label={'Hurtigval '+field.label}>{(DOSE_QUICK_VALUES[field.id]||DOSE_QUICK_VALUES[field.id.startsWith('height')?'height':'']||[]).filter(v=>doseKeyAllowed(v,field)).map(v=><button type="button" key={v} onClick={()=>{commitValue(v,v);close()}}>{formatDoseValue(v)}</button>)}</div>}{['men','women'].includes(field.id)&&<DnaWeightSteps onStep={adjust} feedback={feedback}/>}<DnaKeyMatrix nextLabel={nextAction.label} nextAriaLabel={nextAction.ariaLabel} wideNext onKey={write} onPrevious={()=>move(-1)} onNext={()=>move(1)} onSame={fields.slice(fields.indexOf(field)+1).some(cell=>cell.id===field.id&&cell.label===field.label)?moveSame:undefined} previousDisabled={fields.indexOf(field)===0} last={fields.indexOf(field)===fields.length-1} decimal={field.decimal} pattern={field.pattern||field.id==='reps'} feedback={feedback}/></div>}
 </section>
}

// Desktop spreadsheet-like editing uses the same prescription cells and update callbacks.
export function DesktopDoseTable({rows,level,onLevel,onEdit,onItemEdit,onDetails,activeDetails,rowIssue,allLevelRows,onLevelEdit,onLoadMode,showLevelControls=true,onRowAction,forceAll=false}){
 const [all,A]=useState(false),[invalid,I]=useState({})
 const show=(forceAll||all)&&allLevelRows?levels:[levels.find(([id])=>id===level)||levels[0]]
 const visible=rows.flatMap(row=>show.map(([id,label])=>({row:allLevelRows?.[id]?.find(x=>x.key===row.key)||row,id,label})))
 const columnKey=c=>c.id==='row'?c.id+':'+c.label:c.id
 const columns=[...new Map(visible.flatMap(({row})=>row.cells.map(c=>[columnKey(c),c.label]))).entries()]
 function change(row,id,cell,raw){const value=normalizeCompactDoseInput(raw,cell),key=row.key+'-'+id+'-'+columnKey(cell)
  const valid=compactDoseInputAllowed(value,cell)
  if(!valid){I(v=>({...v,[key]:'Ugyldig verdi. Bruk rett talformat og kontroller grensene.'}));return false}
  I(v=>({...v,[key]:null}));const apply=patch=>onLevelEdit?onLevelEdit(row.key,id,patch):onEdit(row.key,patch)
  if(cell.kind==='item')onItemEdit(row.key,cell.patch(value));else{if(cell.kind==='row')onItemEdit(row.key,{rowValue:value});apply(cell.patch(value))}return true
 }
 return <section className="gg-pc-dose-table" aria-label="WOD-dosering i tabell"><div className="gg-werkstatt-toolbar" hidden={!showLevelControls}><strong>Dosering · tabell</strong>{levels.map(([id,label])=><button type="button" key={id} aria-pressed={!all&&level===id} onClick={()=>{A(false);onLevel(id)}}>{label}</button>)}{allLevelRows&&<button type="button" aria-pressed={all} onClick={()=>A(v=>!v)}>Alle nivå</button>}<small>Tab / Shift+Tab mellom felt · Enter vidare · Esc angra</small></div><div className="gg-werkstatt-table-wrap"><table><thead><tr><th>Øving</th><th>Nivå</th><th>Lasttype</th>{columns.map(([id,label])=><th key={id}>{label}</th>)}<th>Juster</th></tr></thead><tbody>{visible.map(({row,id,label})=><tr key={row.key+'-'+id}><th scope="row">{row.name}<small>{row.special||row.equipment}{rowIssue?.(row.key)?' · '+rowIssue(row.key):''}</small></th><td>{label}</td><td>{row.hasLoad&&onLoadMode?<select aria-label={row.name+' '+label+' lasttype'} value={row.loadMode||'none'} onChange={e=>onLoadMode(row.key,id,{loadMode:e.target.value})}><option value="none">Fri</option><option value="kg">Kg</option><option value="rir">RIR</option><option value="percent">% 1RM</option><option value="bodyweight">Kroppsvekt</option></select>:row.special||'–'}</td>{columns.map(([column])=>{const cell=row.cells.find(c=>columnKey(c)===column);return <td key={column}>{cell?<DesktopDoseCell key={row.key+'-'+id+'-'+column} cell={cell} label={row.name+' '+label+' '+cell.label} invalid={invalid[row.key+'-'+id+'-'+column]} onCancel={()=>I(v=>({...v,[row.key+'-'+id+'-'+column]:null}))} onCommit={raw=>change(row,id,cell,raw)}/>:<span aria-hidden="true">–</span>}</td>})}<td><button type="button" className="secondary-button" aria-expanded={activeDetails===row.key} onClick={()=>{onLevel(id);onDetails(row.key)}}>Juster</button>{onRowAction&&id===level&&<div className="wk-dose-row-tools"><button type="button" aria-label={'Flytt '+row.name+' opp'} onClick={()=>onRowAction(row.key,'up')}>↑</button><button type="button" aria-label={'Flytt '+row.name+' ned'} onClick={()=>onRowAction(row.key,'down')}>↓</button><button type="button" aria-label={'Fjern '+row.name} onClick={()=>onRowAction(row.key,'remove')}>×</button></div>}</td></tr>)}</tbody></table></div></section>
}
function DesktopDoseCell({cell,label,onCommit,onCancel,invalid}){
 const [value,V]=useState(cell.value),skipBlur=useRef(false)
 useEffect(()=>V(cell.value),[cell.value])
 function blur(){if(skipBlur.current){skipBlur.current=false;return}if(value!==cell.value&&!onCommit(value))V(cell.value)}
 function keys(e){
  if(e.key==='Escape'){e.preventDefault();skipBlur.current=true;V(cell.value);onCancel();e.currentTarget.blur();return}
  if(e.key!=='Enter'||e.nativeEvent.isComposing)return
  e.preventDefault()
  if(!onCommit(value))return
  const el=e.currentTarget,scope=el.closest('.wk-wod-workbench')||el.closest('.gg-pc-dose-table')
  const fields=Array.from(scope?.querySelectorAll('input[data-dose-cell]:not(:disabled)')||[]).filter(node=>node.getClientRects().length)
  const next=fields[fields.indexOf(el)+(e.shiftKey?-1:1)]
  skipBlur.current=true
  if(next){next.focus();next.select()}else el.blur()
 }
 return <div className="gg-pc-dose-field"><input type="text" data-dose-cell="true" aria-label={label} aria-invalid={!!invalid} title={invalid||label} value={value} onFocus={e=>e.currentTarget.select()} onChange={e=>{V(e.target.value);if(invalid)onCancel()}} onBlur={blur} onKeyDown={keys}/>{invalid&&<small className="gg-pc-dose-error" role="alert">Ugyldig verdi · ikkje lagra</small>}</div>
}

/** A real text field, not a button that opens a separate editor. */
export function InlineDoseInput({cell,label,onCommit}){
 const [draft,setDraft]=useState(cell.value),[invalid,setInvalid]=useState(false),original=useRef(cell.value),cancel=useRef(false),editing=useRef(false)
 useEffect(()=>{if(!editing.current){setDraft(cell.value);original.current=cell.value;setInvalid(false)}},[cell.value])
 const normalize=value=>normalizeCompactDoseInput(value,cell)
 const valid=value=>compactDoseInputAllowed(value,cell)
 function commit(value){const v=normalize(value);if(!valid(v)){setInvalid(true);return false}if(v!==original.current){onCommit(v);original.current=v}setDraft(v);setInvalid(false);return true}
 function finish(){editing.current=false;if(cancel.current){cancel.current=false;return}if(!commit(draft)){setDraft(original.current);setInvalid(true)}}
 function keys(e){if(e.key==='Escape'){e.preventDefault();cancel.current=true;setDraft(original.current);setInvalid(false);e.currentTarget.blur();return}if(e.key!=='Enter'||e.nativeEvent.isComposing)return;e.preventDefault();if(!commit(draft))return;const el=e.currentTarget;const inputs=Array.from(el.closest('.gg-compact-dose-grid,.gg-direct-editor')?.querySelectorAll('input[data-inline-dose]')||[]).filter(node=>node.getClientRects().length&&!node.disabled);const next=inputs[inputs.indexOf(el)+(e.shiftKey?-1:1)];if(next){next.focus();next.select()}else el.blur()}
 return <FloatingLabelInput type="text" className="gg-compact-cell gg-floating-cell" inputClassName="gg-inline-dose-input" hint={invalid?"Ugyldig verdi – førre verdi er bevart":undefined} label={cell.label} accessibleLabel={label} data-inline-dose="true" aria-invalid={invalid} inputMode={cell.pattern?'text':cell.decimal?'decimal':'numeric'} enterKeyHint="next" autoComplete="off" spellCheck={false} value={draft.replace('.',',')} placeholderText="–" onFocus={e=>{editing.current=true;original.current=cell.value;setInvalid(false);e.currentTarget.select()}} onChange={e=>{const value=normalize(e.target.value);setDraft(value);setInvalid(!compactDoseInputAllowed(value,cell,{partial:true}))}} onBlur={finish} onKeyDown={keys}/>
}
