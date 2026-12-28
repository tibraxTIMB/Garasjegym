import {useEffect,useRef,useState} from 'react'
import {SlidersHorizontal} from 'lucide-react'
import {compactDoseInputAllowed,normalizeCompactDoseInput} from '../lib/compactDoseRows.js'
import {inheritRxDoseFields} from '../lib/wodReps.js'
import './pt-weight-editor.css'

const labels={rx:'RX',scaled:'Scaled',foundation:'Foundation'}
const men='loadKgMen',women='loadKgWomen'
const kg={id:'men',max:2000,decimal:true}
const clean=value=>normalizeCompactDoseInput(value,kg)
const hasSplit=d=>d[men]!==d[women]
const fields=d=>({...d,loadMode:d[men]||d[women]?'kg':'none',loadKg:''})
const changed=(a,b)=>[men,women,'implementCount'].some(key=>a[key]!==b[key])

function startingWeights(row,all,level){
 const result={}
 for(const id of Object.keys(labels)){
  const source=all?.[id]?.find(r=>r.key===row.key)??(id===level?row:null)
  const m=source?.cells.find(c=>c.id==='men'),k=source?.cells.find(c=>c.id==='women')
  if(!m||!k)continue // RIR, percentage and bodyweight levels are not kg prescriptions.
  const value=fields({[men]:m.value,[women]:k.value})
  if(source.loadMode)value.loadMode=source.loadMode
  if(source.existingCount!=null)value.implementCount=source.existingCount
  result[id]=value
 }
 return result
}

export default function PtWeightEditor({row,allLevelRows,level,onLevelEdit,onClose}){
 const dialog=useRef(null)
 const [base]=useState(()=>startingWeights(row,allLevelRows,level))
 const [edits,setEdits]=useState({})
 const [split,setSplit]=useState(()=>Object.values(base).some(hasSplit))
 const [merge,setMerge]=useState(false)
 const [invalid,setInvalid]=useState(null)
 const ids=Object.keys(base)
 const countChoice=row.canChooseTwoWeights
 const suggestion=id=>row.profile?.levels?.[id]
 const suggested=id=>[suggestion(id)?.men_kg,suggestion(id)?.women_kg].some(v=>v!=null&&String(v).trim()!=='')
 // Apply the same RX inheritance as the builder, then overlay deliberate edits.
 // A change to RX never resets a custom field in another level.
 const rx=edits.rx?fields({...base.rx,...edits.rx}):base.rx
 const inherited=edits.rx?inheritRxDoseFields(base,rx):base
 const draft=Object.fromEntries(ids.map(id=>[id,{...inherited[id],...edits[id]}]))
 const columns=split?[men,women]:[men]
 useEffect(()=>{
  const node=dialog.current
  node.showModal()
  node.querySelector('.ptw-name').focus({preventScroll:true})
  return ()=>node.close()
 },[])

 function change(id,patch){
  setInvalid(null)
  setEdits(old=>({...old,[id]:{...old[id],...patch}}))
 }
 function useProfile(){
  const values={}
  for(const id of ids){
   const p=suggestion(id)
   values[id]=suggested(id)
    ?{...edits[id],[men]:String(p.men_kg??''),[women]:String(p.women_kg??'')}
    :{...edits[id],[men]:draft[id][men],[women]:draft[id][women]}
  }
  setEdits(values);setSplit(true);setMerge(false);setInvalid(null)
 }
 function useCommon(source){
  const next={...edits}
  let after=base
  for(const id of ids){
   const value=hasSplit(draft[id])?(source?draft[id][source]:''):draft[id][men]
   // Merging RX may otherwise leave one inherited field and one independent
   // field on a lower level, hiding a different weight in the common view.
   if(id!=='rx'&&after[id][men]===value&&after[id][women]===value
      &&edits[id]?.[men]==null&&edits[id]?.[women]==null)continue
   next[id]={...next[id],[men]:value,[women]:value}
   if(id==='rx')after=inheritRxDoseFields(base,fields({...base.rx,...next.rx}))
  }
  setEdits(next);setSplit(false);setMerge(false);setInvalid(null)
 }
 function save(){
  if(merge)return
  const patches=[]
  for(const id of ids){
   const d=draft[id]
   for(const key of columns){
    if(!compactDoseInputAllowed(clean(d[key]),kg)){
     setInvalid(id+key)
     dialog.current.querySelector('[data-field="'+id+key+'"]').focus()
     return
    }
   }
   const next=fields({...d,[men]:clean(d[men]),[women]:clean(d[split?women:men])})
   // RX is committed first. Restore an explicit lower-level override even
   // when its intended value is the same as it was before opening the sheet.
   if(changed(next,base[id])||changed(next,inherited[id]))patches.push([id,next])
  }
  for(const [id,patch] of patches)onLevelEdit(row.key,id,patch)
  onClose()
 }
 function advance(e){
  if(e.key!=='Enter'||e.nativeEvent.isComposing)return
  e.preventDefault()
  const inputs=[...dialog.current.querySelectorAll('input')]
  const next=inputs[inputs.indexOf(e.currentTarget)+1]
  if(next)next.focus()
  else save()
 }
 return <dialog className="gg-pt-weight-editor" ref={dialog} aria-label={'PT-dosering · '+row.name}
  onCancel={onClose} onKeyDown={e=>e.stopPropagation()}>
  <div className="ptw-title"><SlidersHorizontal size={15} aria-hidden="true"/> PT-dosering</div>
  <strong className="ptw-name" tabIndex={-1}>{row.name}</strong>
  <div className="ptw-modes" role="group" aria-label="Vektfordeling">
   <button type="button" aria-pressed={!split} onClick={()=>Object.values(draft).some(hasSplit)?setMerge(true):useCommon()}>Felles vekt</button>
   <button type="button" aria-pressed={split} onClick={()=>{setSplit(true);setMerge(false)}}>Menn og kvinner</button>
  </div>
  {merge&&<div className="ptw-merge" role="group" aria-label="Vel felles vekt">
   <span>Vektene er ulike. Kva skal gjelde for begge?</span>
   <button type="button" onClick={()=>useCommon(men)}>Bruk menn</button>
   <button type="button" onClick={()=>useCommon(women)}>Bruk kvinner</button>
   <button type="button" onClick={()=>useCommon(null)}>Tøm ulike vekter</button>
   <button type="button" onClick={()=>setMerge(false)}>Gå tilbake</button>
  </div>}
  <div className="ptw-table" data-split={split} data-count={countChoice}>
   <div className="ptw-row ptw-head"><span>Nivå</span>{countChoice&&<span>Tal</span>}{split?<><span>Menn</span><span>Kvinner</span></>:<span>Vekt</span>}</div>
   {ids.map(id=>{
    const d=draft[id],label=labels[id],count=d.implementCount??1
    return <div className="ptw-row" data-level={id} key={id}>
     <strong>{label}</strong>
     {countChoice&&<button type="button" aria-label={label+' · Talet på vekter'} title={count===2?'To vekter':'Éi vekt'}
      disabled={merge} aria-pressed={count===2} onClick={()=>change(id,{implementCount:count===2?1:2})}>{count}×</button>}
     {columns.map(key=><input key={key} type="text" inputMode="decimal" autoComplete="off" placeholder="–" disabled={merge}
      enterKeyHint={id===ids[ids.length-1]&&key===columns[columns.length-1]?'done':'next'}
      aria-label={label+' · '+(split?key===men?'Menn':'Kvinner':'Vekt')+' (kg)'}
      data-field={id+key} value={d[key].replace('.',',')} aria-invalid={invalid===id+key}
      onFocus={e=>e.currentTarget.select()} onKeyDown={advance}
      onChange={e=>{const v=e.currentTarget.value.replace(',','.');change(id,split?{[key]:v}:{[men]:v,[women]:v})}}/>)}
    </div>
   })}
  </div>
  <div className="ptw-hint">{countChoice?'Kg per vekt. Trykk på 1× eller 2×.':'Oppgi vekt i kg.'}</div>
  {!countChoice&&ids.some(id=>draft[id].implementCount===2)&&<div className="ptw-legacy">
   <span>To vekter lagra for {ids.filter(id=>draft[id].implementCount===2).map(id=>labels[id]).join(' / ')}.</span>
   <button type="button" disabled={merge} onClick={()=>setEdits(Object.fromEntries(ids.map(id=>[id,{...edits[id],implementCount:1}])))}>Bruk éi vekt</button>
  </div>}
  {ids.some(suggested)&&<button type="button" className="ptw-profile" disabled={merge} onClick={useProfile}>Bruk øvingsprofil</button>}
  {invalid&&<div role="alert">Skriv eit tal frå 0 til 2000 kg eller tøm feltet.</div>}
  <div className="ptw-actions">
   <button type="button" onClick={onClose}>Avbryt</button>
   <button type="button" disabled={merge} onClick={save}>Ferdig</button>
  </div>
 </dialog>
}
