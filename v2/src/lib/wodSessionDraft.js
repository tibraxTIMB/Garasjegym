// Deliberately tab-local: never share a mutable draft across tabs or accounts.
const PREFIX='gg:new-wod-session:v1:'
const LIMIT=512*1024
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)

export function wodSessionDraftKey(owner,scope,draftId=null){
 if(typeof owner!=='string'||!owner||scope!=='fresh-wod')return null
 const base=PREFIX+encodeURIComponent(owner)
 return draftId==null?base:/^[a-zA-Z0-9_-]{1,80}$/.test(draftId)?base+':'+draftId:null
}

// Read only the current account's tab-local records. Never migrate, delete
// or overwrite unknown versions, including legacy records.
export function listWodSessionDrafts(storage,owner){
 const base=wodSessionDraftKey(owner,'fresh-wod')
 if(!storage||!base)return []
 const rows=[]
 for(let i=0;i<storage.length;i++){
  const key=storage.key(i)
  if(key!==base&&!key?.startsWith(base+':'))continue
  const id=key===base?null:key.slice(base.length+1)
  if(wodSessionDraftKey(owner,'fresh-wod',id)!==key)continue
  const raw=storage.getItem(key)
  if(typeof raw!=='string'||raw.length>LIMIT)continue
  try{
   const entry=JSON.parse(raw),fields=entry?.fields
   if(entry?.v!==1||!record(fields)||typeof fields.name!=='string'||typeof fields.format!=='string'||!Array.isArray(fields.selected)||!Array.isArray(fields.compositeBlocks))continue
   rows.push({id,name:fields.name.trim()||'Kladd utan namn',format:fields.format,exerciseCount:fields.selected.length,partCount:fields.compositeBlocks.length,updatedAt:Number.isFinite(entry.updatedAt)?entry.updatedAt:0,raw})
  }catch{/* preserve unknown data */}
 }
 return rows.sort((a,b)=>b.updatedAt-a.updatedAt||a.name.localeCompare(b.name))
}

export function removeWodSessionDraft(storage,owner,row){
 const key=wodSessionDraftKey(owner,'fresh-wod',row?.id)
 if(!key||typeof row?.raw!=='string'||storage.getItem(key)!==row.raw)return false
 storage.removeItem(key);return true
}

export function decodeWodSessionDraft(raw,baseline){
 if(typeof raw!=='string'||raw.length>LIMIT)return null
 try{
  const {v,fields}=JSON.parse(raw)||{}
  if(v!==1||!record(fields)||Object.keys(fields).length!==Object.keys(baseline).length)return null
  for(const [key,defaultValue] of Object.entries(baseline)){
   const value=fields[key]
   if(!Object.hasOwn(fields,key))return null
   if(Array.isArray(defaultValue)){
    if(!Array.isArray(value)||!value.every(record))return null
   }else if(defaultValue===null){
    if(value!==null&&!record(value))return null
   }else if(typeof defaultValue==='object'){
    if(!record(value))return null
   }else if(typeof value!==typeof defaultValue)return null
  }
  if(!fields.selected.every(item=>typeof item.key==='string'&&typeof item.name==='string'&&record(item.levels)&&Object.values(item.levels).every(record)))return null
  if(!fields.compositeBlocks.length||!fields.compositeBlocks.every(block=>typeof block.id==='string'&&typeof block.format==='string'))return null
  if(![0,1,2,3,4].includes(fields.wizardStep))return null
  return fields
 }catch{return null}
}

export function openWodSessionDraft(storage,key,baseline){
 if(!storage||!key)return null
 let ownedRaw=storage.getItem(key)
 const restored=decodeWodSessionDraft(ownedRaw,baseline)
 // Leave unknown versions / unrecognizable records untouched.
 if(ownedRaw!==null&&!restored)return null
 return {
  restored,
  write(fields){
   const next=JSON.stringify({v:1,fields,updatedAt:Date.now()})
   if(next.length>LIMIT||storage.getItem(key)!==ownedRaw)return false
   if(next!==ownedRaw)storage.setItem(key,next)
   ownedRaw=next
   return true
  },
  clear(){
   if(storage.getItem(key)!==ownedRaw)return false
   if(ownedRaw!==null)storage.removeItem(key)
   ownedRaw=null
   return true
  },
 }
}

// Invalid or no-longer-authorised navigation requests return to the library, not the editor.
export function resolveWodHubTab(requested,{staff=false,draftWorkspaceEnabled=false}={}){
 if(requested==='builder'&&staff)return 'builder'
 if(requested==='drafts'&&staff&&draftWorkspaceEnabled)return 'drafts'
 return 'library'
}
