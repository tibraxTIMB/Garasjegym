// Deliberately tab-local: never share a mutable draft across tabs or accounts.
const PREFIX='gg:new-wod-session:v1:'
const LIMIT=512*1024
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)

export function wodSessionDraftKey(owner,scope){
 return typeof owner==='string'&&owner&&scope==='fresh-wod'?PREFIX+encodeURIComponent(owner):null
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
   const next=JSON.stringify({v:1,fields})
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
