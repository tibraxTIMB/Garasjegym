export const BOARD_MIN_WIDTH=1100
export const BOARD_DAYS=['Måndag','Tysdag','Onsdag','Torsdag','Fredag','Laurdag','Sundag']
const integer=(v,min,max)=>Number.isInteger(Number(v))&&Number(v)>=min&&Number(v)<=max
export const validSlot=(week,day)=>integer(week,1,52)&&integer(day,1,7)
export function boardOrder(rows){return [...rows].sort((a,b)=>(validSlot(a.week,a.day)?Number(a.week)*8+Number(a.day):999)-(validSlot(b.week,b.day)?Number(b.week)*8+Number(b.day):999))}
export function resolveBoardWod(row,wods=[]){
 const available=wods.filter(w=>w.is_published===true&&!w.is_archived)
 const norm=v=>String(v||'').trim().normalize('NFKC').toLowerCase()
 const hits=row?.wod_id?available.filter(w=>w.id===row.wod_id):row?.wod?available.filter(w=>norm(w.name)===norm(row.wod)):[]
 return hits.length===1?hits[0]:null
}
export function boardAdd(rows,week,day,wod){
 if(!validSlot(week,day))throw Error('Ugyldig plassering.')
 if(rows.length>=364||rows.filter(r=>Number(r.week)===Number(week)).length>=7)throw Error('Maks 7 økter per veke og 364 totalt.')
 if(wod&&(!wod.name||wod.is_published!==true||wod.is_archived))throw Error('Vel ein publisert WOD.')
 const row={week:Number(week),day:Number(day),title:wod?.name||'Ny økt',wod:wod?.name||'',...(wod?.id?{wod_id:wod.id}:{}),minutes:wod?.duration_minutes||45,kind:'training'}
 return boardOrder([...rows,row])
}
export function boardMove(rows,index,week,day,{copy=false}={}){
 if(!Number.isInteger(index)||index<0||index>=rows.length||!validSlot(week,day))throw Error('Ugyldig flytting.')
 const target=Number(week),source=rows[index]
 if((copy||Number(source.week)!==target)&&rows.filter(r=>Number(r.week)===target).length>=7)throw Error('Maks 7 økter per veke.')
 if(copy&&rows.length>=364)throw Error('Maks 364 økter.')
 const row={...source,week:target,day:Number(day)}
 return boardOrder(copy?[...rows,row]:rows.map((r,i)=>i===index?row:r))
}
export function boardCopyWeek(rows,source,target){
 if(!validSlot(source,1)||!validSlot(target,1)||Number(source)===Number(target))throw Error('Vel to ulike veker.')
 const from=rows.filter(r=>Number(r.week)===Number(source))
 if(!from.length)throw Error('Veka er tom.')
 if(rows.some(r=>Number(r.week)===Number(target)))throw Error('Målveka må vera tom.')
 if(from.length>7||rows.length+from.length>364||from.some(r=>!validSlot(r.week,r.day)))throw Error('Kontroller planen før kopiering.')
 return boardOrder([...rows,...from.map(r=>({...r,week:Number(target)}))])
}

/** Atomic draft-only bulk edit. No partial mutation on invalid targets. */
export function boardBatch(rows,indices,operation,value){
 const ids=new Set(indices)
 if(!ids.size||[...ids].some(i=>!Number.isInteger(i)||i<0||i>=rows.length))throw Error('Vel gyldige økter.')
 if(!['move','copy','minutes','remove'].includes(operation))throw Error('Ukjend handling.')
 if(operation==='minutes'&&!integer(value,1,300))throw Error('Varigheit må vera 1–300 minutt.')
 if(['move','copy'].includes(operation)&&(!integer(value,-51,51)||Number(value)===0))throw Error('Vel eit vekeskift mellom -51 og 51, ulikt null.')
 const changed=rows.filter((_,i)=>ids.has(i)).map(r=>operation==='minutes'?{...r,minutes:Number(value)}:{...r,week:Number(r.week)+Number(value)})
 let next
 if(operation==='remove')next=rows.filter((_,i)=>!ids.has(i))
 else if(operation==='copy')next=[...rows,...changed]
 else {let n=0;next=rows.map((r,i)=>ids.has(i)?changed[n++]:r)}
 if(next.length>364)throw Error('Maks 364 økter.')
 if(['move','copy'].includes(operation)){
  if(changed.some(r=>!validSlot(r.week,r.day)))throw Error('Flyttinga går utanfor veke 1–52.')
  const counts=new Map();for(const r of next){const w=Number(r.week);counts.set(w,(counts.get(w)||0)+1)}
  if([...counts.values()].some(n=>n>7))throw Error('Handlinga ville gjeve meir enn 7 økter i ei veke.')
 }
 return operation==='minutes'||operation==='remove'?next:boardOrder(next)
}
/** Exact slot-content multiset comparison, not a guess at identity/moves. */
export function comparePlanRows(before=[],after=[]){
 const canonical=r=>Object.fromEntries(['week','day','title','wod','wod_id','minutes','kind'].map(k=>[k,String(r[k]??'')]))
 const count=rows=>{const m=new Map();for(const r of rows){const key=JSON.stringify(canonical(r));m.set(key,(m.get(key)||0)+1)}return m}
 const a=count(before),b=count(after),removed=[],added=[]
 for(const k of new Set([...a.keys(),...b.keys()])){const delta=(b.get(k)||0)-(a.get(k)||0);for(let i=0;i<Math.abs(delta);i++)(delta>0?added:removed).push(JSON.parse(k))}
 const minutes=rows=>rows.reduce((n,r)=>n+(Number(r.minutes)||0),0)
 return {added,removed,unchanged:before.length-removed.length,minuteDelta:minutes(after)-minutes(before),sessionDelta:after.length-before.length}
}
