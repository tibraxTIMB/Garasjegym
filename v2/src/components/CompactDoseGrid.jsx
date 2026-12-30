import PtWeightEditor from './PtWeightEditor.jsx'
import {Fragment,useState,useRef,useEffect} from 'react'
import FloatingLabelInput from './FloatingLabelInput.jsx'
import {MoreHorizontal,Check,Keyboard,GripVertical,Link2,ChevronDown} from 'lucide-react'
import {DnaKeyMatrix,DnaWeightSteps} from './DesignDNA.jsx'
import {flowKeyValue,flowHaptic,flowStepValue} from '../lib/flowKeypad.js'
import ExerciseMark from './ExerciseMark.jsx'
import {StudioExerciseRow} from './WodStudioSurface.jsx'
import {doseKeyAllowed,doseNextAction,normalizeCompactDoseInput,compactDoseInputAllowed,compactRepKeyValue} from '../lib/compactDoseRows.js'
import {DOSE_QUICK_VALUES,formatDoseValue} from './FloatingDoseField.jsx'
import './sketch-dose.css'
const levels=[['rx','RX'],['scaled','Scaled'],['foundation','Foundation']]

// The row handle doubles as the keyboard-accessible actions menu. Capture only
// the handle so users can scroll a long list or edit a number without dragging.
function ReorderHandle({rows,index,onMove,onActions}){
 const row=rows[index],press=useRef(null),suppress=useRef(false)
 const enabled=onMove&&rows.some((r,i)=>i!==index&&r.blockId===row.blockId)
 function start(e){
  if(!enabled||!e.isPrimary||e.button!==0)return
  const node=e.currentTarget
  const lines=node.closest('.gg-compact-dose-grid').querySelectorAll(':scope > .gg-compact-dose-row')
  suppress.current=false
  press.current={id:e.pointerId,y:e.clientY,lines,target:index}
  node.setPointerCapture(e.pointerId)
 }
 function drag(e){
  const p=press.current
  if(!p||p.id!==e.pointerId||(!suppress.current&&Math.abs(e.clientY-p.y)<6))return
  suppress.current=true
  const y=e.clientY
  const target=Array.from(p.lines).findIndex(el=>{const box=el.getBoundingClientRect();return y>=box.top&&y<=box.bottom})
  const next=target>=0&&rows[target]?.blockId===row.blockId?target:index
  p.lines[index].classList.add('gg-dose-dragging')
  if(next!==p.target){
   p.lines[p.target].removeAttribute('data-drop')
   if(next!==index)p.lines[next].dataset.drop=next>index?'after':'before'
   p.target=next
  }
  // Scroll the nearest scrollable parent as the pointer approaches a boundary.
  if(y<60||y>window.innerHeight-88)p.lines[p.target].scrollIntoView({block:'nearest'})
 }
 function finish(e){
  const p=press.current
  if(!p||p.id!==e.pointerId)return
  press.current=null
  p.lines[index].classList.remove('gg-dose-dragging')
  p.lines[p.target].removeAttribute('data-drop')
  if(e.type==='pointerup'&&p.target!==index){
   const block=rows.filter(r=>r.blockId===row.blockId)
   onMove(row.key,block.indexOf(rows[p.target])-block.indexOf(row))
   flowHaptic('done')
  }
 }
 function keys(e){
  if(!enabled||!['ArrowUp','ArrowDown'].includes(e.key))return
  e.preventDefault();e.stopPropagation()
  onMove(row.key,e.key==='ArrowUp'?-1:1)
 }
 return <button type="button" className="gg-focus-action-button gg-dose-handle" aria-label={'Handlingar for '+row.name}
  title={enabled?'Dra for å flytta, eller trykk for handlingar':'Øvingshandlingar'} data-movable={!!enabled}
  onPointerDown={start} onPointerMove={drag} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish} onKeyDown={keys}
  onClick={e=>{if(!e.detail||!suppress.current)onActions();suppress.current=false}}>
  {enabled?<GripVertical size={18} aria-hidden="true"/>:<MoreHorizontal size={17} aria-hidden="true"/>}
 </button>
}

function doseOrigin(row,cell,rx){
 if(!rx||cell.kind==='item')return null
 if(isWeightCell(cell)&&implementCount(row)!==implementCount(rx))return 'custom'
 const source=rx.cells.find(c=>c.id===cell.id)
 const sameMode=!['men','women','rir','percent'].includes(cell.id)||row.loadMode===rx.loadMode
 const same=cell.id==='reps'&&row.repsOverride!=null?!row.repsOverride:source&&source.value===cell.value
 return sameMode&&same?'linked':'custom'
}

const doseUnits={Reps:'rep',Kaloriar:'cal',Meter:'m',Sekund:'sek',Minutt:'min','Pause (sek)':'sek',
 '♂ kg':'M kg','♀ kg':'K kg',Syklusar:'sykl.', 'Høgd (cm)':'cm'}
const amountIds=new Set(['sets','reps','row','time','distance','cal','pause'])

const isWeightCell=cell=>cell.id==='men'||cell.id==='women'
const implementCount=row=>row.implementCount===2?2:1

function ImplementChoice({count,onChange}){
 return <div role="group" aria-label="Talet på vekter" className="gg-dose-implements">
  {['Éi vekt','To vekter'].map((name,i)=>
   <button key={name} type="button" aria-pressed={count===i+1} onClick={()=>onChange(i+1)}>{name}</button>
  )}
 </div>
}

// The default common kg field feeds the same numeric prescription as PT mode.
// Leave pre-existing M/K differences untouched until explicitly edited.
function QuickKilograms({row,cell,level,origin,onEdit}){
 const paired=implementCount(row)===2
 const text=(paired?'2×':'')+(cell.value?cell.value.replace('.',',')+' kg':'–')
 const commit=value=>onEdit(row.key,{loadMode:value?'kg':'none',loadKg:'',loadKgMen:value,loadKgWomen:value})
 return <div className="gg-dose-value gg-quick-kg" data-origin={origin} data-long={text.length>7}>
  <InlineDoseInput cell={cell} label={row.name+' · '+level+' · Vekt (kg)'} description={paired?'Kg per vekt':'Felles vekt'} unit="kg" onCommit={commit}/>
  <span className="gg-quick-label" aria-hidden="true">{text}</span>
  {origin==='linked'?<Link2 size={11} aria-label="Følgjer RX"/>:origin==='custom'?<i role="img" aria-label="Tilpassa"/>:null}
 </div>
}

// Heights retain their separate centimetre editor.
function HeightEditor({pair,onSave,onCancel}){
 const {row,cells:[men,women],unit}=pair
 const dialog=useRef(null)
 const [split,setSplit]=useState(men.value!==women.value)
 const [values,setValues]=useState([men.value,women.value])
 const [invalid,setInvalid]=useState(null)
 const noun='Høgd'
 useEffect(()=>{
  const node=dialog.current
  node.showModal()
  node.querySelector('input').focus()
  return ()=>node.close()
 },[])
 function save(){
  const [first,second]=values.map(value=>normalizeCompactDoseInput(value,men))
  const other=split?second:first
  const bad=[first,other].findIndex(value=>!compactDoseInputAllowed(value,men))
  if(bad!==-1){
   setInvalid(bad)
   dialog.current.querySelectorAll('input')[bad].focus()
   return
  }
  onSave(row.key,{heightCm:'',heightCmMen:first,heightCmWomen:other})
 }
 function change(index,value){
  setInvalid(null)
  // A common edit fills both fields. Toggling the layout alone keeps drafts.
  setValues(previous=>previous.map((n,i)=>!split||i===index?value:n))
 }
 function toggle(){
  setInvalid(null)
  setSplit(!split)
 }
 return <dialog ref={dialog} className="gg-dose-pair-dialog" aria-label={noun+' · '+row.name} onCancel={onCancel}>
  <header><strong>{row.name}</strong><small>{pair.level}</small></header>
  <div className="gg-dose-pair-fields">
   {(split?['Menn','Kvinner']:[noun]).map((label,index)=>
    <label key={index}><span>{label} <span>({unit})</span></span>
     <input type="text" inputMode={men.decimal?'decimal':'numeric'} autoComplete="off" placeholder="–" value={values[index].replace('.',',')}
       aria-invalid={invalid===index} enterKeyHint={split&&!index?'next':'done'} onFocus={e=>e.currentTarget.select()}
       onChange={e=>change(index,e.target.value)}
       onKeyDown={e=>{
        if(e.key!=='Enter'||e.nativeEvent.isComposing)return
        e.preventDefault()
        if(split&&!index)dialog.current.querySelectorAll('input')[1].focus()
        else save()
       }}/>
    </label>)}
  </div>
  {invalid!==null&&<small role="alert">Bruk heile tal frå 0 til {men.max} {unit}.</small>}
  <label className="gg-dose-pair-split"><input type="checkbox" checked={split} onChange={toggle}/> Ulik {noun.toLowerCase()} for menn og kvinner</label>
  <div className="gg-dose-pair-actions">
   <button type="button" onClick={onCancel}>Avbryt</button>
   <button type="button" onClick={save}>Ferdig</button>
  </div>
 </dialog>
}

export default function CompactDoseGrid({rows,onMove,onCopyRx,level,onLevel,onEdit,onItemEdit,onDetails,onActions,activeDetails,rowIssue,unified=false,allLevelRows=null,onLevelEdit=null,onLoadMode=null,desktopTable=false,renderRowExtras=null}){
 const grid=useRef(null)
 // The browser blurs an input before clicking the next control. Keep the
 // options in place through mouseup so the target below cannot move away.
 useEffect(()=>{
  if(!unified)return
  let tray,timer
  function release(){clearTimeout(timer);tray?.removeAttribute('data-hold-open');tray=null}
  function hold(){
   release()
   const focused=document.activeElement
   if(!grid.current?.contains(focused)||!focused.closest('.gg-quick-kg,.gg-quick-options'))return
   tray=focused.closest('.gg-dose-single')?.querySelector('.gg-quick-options')
   tray?.setAttribute('data-hold-open','')
  }
  function end(){if(tray)timer=setTimeout(release,0)}
  document.addEventListener('mousedown',hold,true)
  document.addEventListener('mouseup',end,true)
  window.addEventListener('blur',release)
  return ()=>{
   release()
   document.removeEventListener('mousedown',hold,true)
   document.removeEventListener('mouseup',end,true)
   window.removeEventListener('blur',release)
  }
 },[unified])
 const [pair,setPair]=useState(null)
 const [ptKey,setPtKey]=useState(null),[ptOpen,setPtOpen]=useState(false)
 const ptRow=ptKey&&rows.find(r=>r.key===ptKey)
 function openPt(row){
  // Commit any in-progress one-field edit before reading all three levels.
  document.activeElement?.blur()
  close()
  setPtKey(row.key)
 }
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
 const currentLevel=levels.find(([id])=>id===level)?.[1]||'RX'
 function changeLevel(id){
  setActive(null);setDraft(null);input.current=null;respond(id,'next')
  setMatrix(false);onLevel(id)
 }
 const tabs=levels.map(([id,label])=><button type="button" key={id} aria-pressed={!matrixActive&&level===id} onClick={()=>changeLevel(id)}>{label}</button>)
 const loadOnly=unified&&keypadMode&&rows.length>0&&rows.every(row=>!row.amrap&&row.cells.length===2&&row.cells[0].id==='men'&&row.cells[1].id==='women'&&!row.is_complex)
 const hasHeight=rows.some(row=>row.cells.some(c=>c.id.startsWith('height')))
 const hasWeight=rows.some(row=>row.cells.some(c=>c.id==='men'))
 const loadTitle=rows.some(row=>row.cells.some(c=>['percent','rir'].includes(c.id)))?'Last':
  hasHeight?(hasWeight?'Vekt / høgd':'Høgd'):'Vekt'
 const rxRows=new Map((allLevelRows?.rx||[]).map(r=>[r.key,r]))
 function renderPair(row,cells){
  const height=cells[0].id==='heightMen'
  const unit=height?'cm':'kg'
  const doubled=!height&&implementCount(row)===2
  const [a,b]=cells.map(c=>c.value?(doubled?'2×':'')+c.value.replace('.',','):'–')
  const common=a===b
  const variant=value=>!doubled&&hasHeight&&hasWeight&&value!=='–'?value+' '+unit:value
  const title=common?(a==='–'?'–':a+' '+unit):'M '+a+' '+unit+' / K '+b+' '+unit
  const origin=level!=='rx'?(cells.some(c=>doseOrigin(row,c,rxRows.get(row.key))==='custom')?'custom':'linked'):null
  return <div className="gg-dose-value" data-origin={origin}>
   <button className="gg-dose-pair" type="button" aria-haspopup="dialog" aria-label={row.name+' · '+currentLevel+' · '+(height?'Høgd':'Vekt')+' · '+title}
     onClick={()=>height?setPair({row,cells,height,unit,level:currentLevel}):openPt(row)} data-split={!common} data-long={doubled&&title.length>7} title={title}>
    {common?title:<><span>M {variant(a)}</span><span>K {variant(b)}</span></>}
   </button>
   {origin==='linked'?<Link2 size={11} aria-label="Følgjer RX"/>:origin==='custom'?<i role="img" aria-label="Tilpassa"/>:null}
  </div>
 }
 function renderCell(row,group,cell){
  const key=cellKey(row,cell),value=active===key&&draft!==null?draft:cell.value
  const doubled=isWeightCell(cell)&&implementCount(group.row)===2
  const label=row.name+' · '+(cell.level||level).toUpperCase()+' · '+cell.label+(doubled?' per vekt':'')
  const unit=doubled?(cell.id==='men'?'M':'K')+' 2×kg':unified&&!matrixActive?doseUnits[cell.label]:null
  const control=keypadMode?<div className="gg-compact-cell gg-floating-cell" data-filled={Boolean(value)}>
   <span className="gg-floating-label">{doubled?unit:cell.label}</span>
   <button type="button" ref={el=>{if(el)buttons.current.set(key,el);else buttons.current.delete(key)}}
     className={(active===key?'active':'')+(active===key&&feedback?.kind==='reject'?' gg-key-reject':'')} aria-pressed={active===key}
     aria-label={row.name+' · '+(cell.level?cell.level+' · ':'')+cell.label+' · '+(doubled?'2×':'')+(cell.value||'tomt')} onClick={()=>select({...cell,key})}>
    {value.replace('.',',')||'–'}
   </button>
  </div>:<InlineDoseInput cell={cell} label={label} unit={unit} onCommit={value=>applyCell(cell,row,value)}/>
  if(!unified||matrixActive)return <Fragment key={group.id+key}>{control}</Fragment>
  const origin=level!=='rx'?doseOrigin(row,cell,rxRows.get(row.key)):null
  return <div key={group.id+key} className="gg-dose-value" data-origin={origin} data-unit={cell.id}>
   {control}
   {origin==='linked'?<Link2 size={11} aria-label="Følgjer RX"/>:origin==='custom'?<i role="img" aria-label="Tilpassa"/>:null}
  </div>
 }
 return <section ref={grid} className={'gg-compact-dose-grid'+(matrixActive?' gg-leonardo-matrix':'')+(unified?' gg-dose-list':'')} aria-label="Dosering"
   data-keypad-open={Boolean(field)} data-level={level} onKeyDown={hardware}>
  {unified&&!matrixActive&&level!=='rx'&&<div className="gg-dose-legend">
   <span><Link2 size={14} aria-hidden="true"/> Følgjer RX</span><span><i/> Tilpassa</span>
   {onCopyRx&&<button type="button" onClick={()=>{
    if(window.confirm('Erstatta doseringa for '+currentLevel+' i denne delen med RX?')){close();onCopyRx(level)}
   }}>Kopier frå RX</button>}
  </div>}
  <details className="gg-level-options" onToggle={event=>setPtOpen(event.currentTarget.open)}>
   <summary aria-label={unified?'Vis alle nivå og tastaturval':undefined} title="PT-dosering, nivå og tastaturval">{unified?<span className="gg-dose-head">
    <span>Øving <b>{matrixActive?'Alle':level==='rx'&&!ptOpen?'PT':currentLevel}<ChevronDown size={13} aria-hidden="true"/></b></span>
    {!matrixActive&&<><span>{loadOnly?'M kg':'Mengd'}</span><span>{loadOnly?'K kg':loadTitle}</span></>}
   </span>:<>Nivå · {matrixActive?'Alle':currentLevel} · Tastatur</>}</summary>
   {unified&&<div className="gg-pt-toolbar-title"><strong>PT-dosering</strong>{hasWeight&&<span>Trykk på vekta for å tilpassa nivå og kjønn.</span>}</div>}
   <div className="gg-dose-toolbar">
    <div className={unified?"gg-compact-dose-tabs gg-dose-switch":"gg-compact-dose-tabs"} role="group" aria-label="Doseringsnivå">
     {tabs}
     {allLevelRows&&<button type="button" aria-pressed={matrixActive} onClick={()=>{setActive(null);setDraft(null);input.current=null;setMatrix(value=>!value)}}>Alle nivå</button>}
    </div>
    <button type="button" className="gg-dose-keypad-mode" aria-pressed={keypadMode} aria-label={keypadMode?'Skriv direkte':'Bruk eige tastatur'}
      title={keypadMode?'Skriv direkte':'Bruk eige tastatur'} onClick={()=>{close();setKeypadMode(v=>!v)}}><Keyboard size={20} aria-hidden="true"/></button>
   </div>
  </details>
  {displayRows.map((row,index)=>{
   const issue=unified&&rowIssue?.(row.key)
   const actions=onActions?()=>{close();onActions(row.key)}:null
   const details=()=>{
    setActive(null);setDraft(null);input.current=null;onDetails(row.key)
    if(unified&&!onActions&&activeDetails!==row.key)requestAnimationFrame(()=>document.querySelector('.gg-three-stage .gg-compact-advanced-exercises .wizard-dose-card')?.scrollIntoView({block:'nearest'}))
   }
   const amount=row.cells.filter(c=>amountIds.has(c.id)),load=row.cells.filter(c=>!amountIds.has(c.id))
   const weights=load.filter(isWeightCell)
   const heights=load.filter(c=>c.id==='heightMen'||c.id==='heightWomen')
   const quick=unified&&!matrixActive&&!keypadMode&&!ptOpen&&weights.length===2&&weights[0].value===weights[1].value
   const unifiedPair=!keypadMode&&(heights.length===2||weights.length===2)
   const origin=quick&&level!=='rx'?(weights.some(c=>doseOrigin(row,c,rxRows.get(row.key))==='custom')?'custom':'linked'):null
   const extended=row.is_complex||row.cells.some(c=>c.label==='Syklusar')||amount.length>1||load.length>2
   return <StudioExerciseRow key={row.key} onHold={actions} onSwipe={()=>{if(unified&&activeDetails!==row.key){close();onDetails(row.key)}}}
      className={'gg-compact-dose-row'+(onActions?' gg-focus-row':'')+(extended?' gg-dose-wide':'')+(field?.row.key===row.key?' gg-dose-row-active':'')}>
    <div className="gg-dose-identity-group">
     <div className="gg-focus-row-controls gg-dose-name-actions">
      {actions&&<ReorderHandle rows={displayRows} index={index} onMove={onMove} onActions={actions}/>}
      <button type="button" className="gg-focus-dose-button gg-dose-name-button gg-exercise-identity" data-hold="" aria-label={'Juster øving: '+row.name} aria-expanded={activeDetails===row.key}
        title={[row.name,row.equipment].filter(Boolean).join(' · ')} onClick={details}>
       {unified&&<ExerciseMark exercise={row} size={24}/>}
       <span className="gg-focus-dose-label gg-dose-name-text">{row.name}</span>
      </button>
     </div>
     {row.special&&(!row.ladderPreview||!unified||matrixActive||loadOnly)&&<small>{row.special}</small>}
    </div>
    {(matrixActive?row.groups:[{id:level,label:'',row,cells:row.cells}]).map(group=><div className={matrixActive?'gg-leonardo-dose-level':extended?'gg-dose-single gg-compact-dose-values':'gg-dose-single'} key={group.id}>
     {matrixActive&&<strong>{group.label}</strong>}
     {matrixActive||!unified?<div className="gg-compact-dose-values">{group.cells.map(c=>renderCell(row,group,c))}</div>:<>
      <div className="gg-dose-quantity">{loadOnly?renderCell(row,group,load[0]):amount.length?amount.map(c=>renderCell(row,group,c)):<span>{row.ladderPreview||(row.amrap?'Maks reps':row.special?.startsWith('Rundemål')?'Rundemål':'–')}</span>}</div>
      <div className="gg-dose-load">
       {loadOnly?renderCell(row,group,load[1]):unifiedPair?<Fragment>
        {heights.length===2&&renderPair(row,heights)}
        {weights.length===2&&(quick?
         <QuickKilograms row={row} cell={weights[0]} level={currentLevel} origin={origin} onEdit={onEdit}/>
         :renderPair(row,weights))}
        {load.filter(c=>!isWeightCell(c)&&!heights.includes(c)).map(c=>renderCell(row,group,c))}
       </Fragment>:load.length?load.map(c=>renderCell(row,group,c)):<span className="gg-dose-empty">–</span>}
      </div>
      {quick&&<div className="gg-quick-options" onMouseDown={e=>e.preventDefault()}>
       {row.canChooseTwoWeights?<ImplementChoice count={implementCount(row)} onChange={count=>onEdit(row.key,{implementCount:count})}/>
        :row.existingCount===2?<button type="button" onClick={()=>onEdit(row.key,{implementCount:1})}>Bruk éi vekt</button>:<span>{currentLevel} · kg</span>}
       <button type="button" className="gg-pt-open" onClick={()=>openPt(row)}>PT-dosering</button>
      </div>}
     </>}
     {(matrixActive||loadOnly||!unifiedPair)&&group.row.canChooseTwoWeights&&group.cells.some(isWeightCell)&&
      <ImplementChoice count={implementCount(group.row)} onChange={count=>matrixActive
       ?onLevelEdit(row.key,group.id,{implementCount:count}):onEdit(row.key,{implementCount:count})}/>}
     {matrixActive&&group.row.amrap&&<small>Maks reps i intervallet</small>}
     {matrixActive&&group.row.special&&<small>{group.row.special}</small>}
     {matrixActive&&group.row.hasLoad&&onLoadMode&&<label className="gg-leonardo-load-mode">Belastning<select aria-label={row.name+' · '+group.label+' · belastningstype'}
       value={group.row.loadMode} onChange={e=>{close();onLoadMode(row.key,group.id,{loadMode:e.target.value})}}>
       <option value="none">Fri</option><option value="kg">Kg</option><option value="rir">RIR</option><option value="percent">% 1RM</option><option value="bodyweight">Kroppsvekt</option>
      </select></label>}
    </div>)}
    {issue&&<small className="gg-dose-inline-error" role="status">! {issue}</small>}
    {!matrixActive&&renderRowExtras&&<details className="gg-row-more"><summary>Tilpassing og instruks</summary><div className="gg-dose-row-extras">{renderRowExtras(row.key,level)}</div></details>}
   </StudioExerciseRow>
  })}
  {ptRow&&<PtWeightEditor row={ptRow} allLevelRows={allLevelRows} level={level} onLevelEdit={onLevelEdit} onClose={()=>setPtKey(null)}/>}
  {pair&&<HeightEditor pair={pair} onCancel={()=>setPair(null)} onSave={(key,patch)=>{onEdit(key,patch);setPair(null)}}/>}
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
export function InlineDoseInput({cell,label,onCommit,unit,description}){
 const [draft,setDraft]=useState(cell.value),[invalid,setInvalid]=useState(false),original=useRef(cell.value),cancel=useRef(false),editing=useRef(false)
 useEffect(()=>{if(!editing.current){setDraft(cell.value);original.current=cell.value;setInvalid(false)}},[cell.value])
 const normalize=value=>normalizeCompactDoseInput(value,cell)
 const valid=value=>compactDoseInputAllowed(value,cell)
 function commit(value){const v=normalize(value);if(!valid(v)){setInvalid(true);return false}if(v!==original.current){onCommit(v);original.current=v}setDraft(v);setInvalid(false);return true}
 function finish(){editing.current=false;if(cancel.current){cancel.current=false;return}if(!commit(draft)){setDraft(original.current);setInvalid(true)}}
 function keys(e){if(e.key==='Escape'){e.preventDefault();cancel.current=true;setDraft(original.current);setInvalid(false);e.currentTarget.blur();return}if(e.key!=='Enter'||e.nativeEvent.isComposing)return;e.preventDefault();if(!commit(draft))return;const el=e.currentTarget;const inputs=Array.from(el.closest('.gg-compact-dose-grid,.gg-direct-editor')?.querySelectorAll('input[data-inline-dose]')||[]).filter(node=>node.getClientRects().length&&!node.disabled);const next=inputs[inputs.indexOf(el)+(e.shiftKey?-1:1)];if(next){next.focus();next.select()}else el.blur()}
 return <FloatingLabelInput type="text" className={'gg-compact-cell gg-floating-cell'+(unit&&draft.length<=3&&['reps','time','distance','cal','row','pause'].includes(cell.id)?' gg-dose-suffix':'')} inputClassName="gg-inline-dose-input" data-digits={draft.length} hint={invalid?"Ugyldig verdi – førre verdi er bevart":undefined} label={unit||cell.label} accessibleLabel={label} data-inline-dose="true" aria-description={description} aria-invalid={invalid} inputMode={cell.pattern?'text':cell.decimal?'decimal':'numeric'} enterKeyHint="next" autoComplete="off" spellCheck={false} value={draft.replace('.',',')} placeholderText="–" onFocus={e=>{editing.current=true;original.current=cell.value;setInvalid(false);e.currentTarget.select()}} onChange={e=>{const value=normalize(e.target.value);setDraft(value);setInvalid(!compactDoseInputAllowed(value,cell,{partial:true}))}} onBlur={finish} onKeyDown={keys}/>
}
