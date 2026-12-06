import {useRef,useState} from 'react'
import {BookmarkPlus} from 'lucide-react'
import {supabase} from '../lib/supabase.js'
import {extractWodPart,saveExtractedWod} from '../lib/wodPartReuse.js'
export default function SaveWodPart({wod,partId,title,memberId,onSave,onSaved,disabled=false}){
 const [open,setOpen]=useState(false),[name,setName]=useState(title||''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[done,setDone]=useState(false)
 const lock=useRef(false)
 async function save(event){
  if(lock.current||disabled||!name.trim()||done)return
  lock.current=true;setBusy(true);setMessage('')
  try{
   if(onSave){if(!await onSave(event,name.trim()))throw Error('Sjekk oppsettet før du lagrar.')}
   else await saveExtractedWod(supabase,extractWodPart(wod,partId,name),memberId)
   setDone(true);setMessage('Lagra som eigen WOD i biblioteket.');onSaved?.()
  }catch(e){setMessage(e.message||'Kunne ikkje lagra. Sjekk biblioteket.')}
  finally{lock.current=false;setBusy(false)}
 }
 return <div className="gg-save-wod-part" style={{display:'grid',gap:8,marginTop:8}}>
 {!open?<button type="button" className="secondary-button" disabled={disabled} onClick={()=>setOpen(true)}><BookmarkPlus size={16}/> Lagre som eigen WOD</button>:<>
 <label>Namn på WOD<input value={name} maxLength={160} disabled={busy||done} onChange={e=>setName(e.target.value)}/></label>
 <small>Originalen blir ikkje endra. Ny WOD blir lagra som utkast.</small>
 {!done&&<div style={{display:'flex',gap:8}}><button type="button" className="primary-button" disabled={busy||disabled||!name.trim()} onClick={save}>{busy?'Lagrar …':'Lagre WOD'}</button><button type="button" className="text-button" disabled={busy} onClick={()=>setOpen(false)}>Avbryt</button></div>}
 {message&&<small role="status">{message}</small>}
 </>}
 </div>
}
