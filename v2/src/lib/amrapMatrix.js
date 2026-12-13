// Optional repeating AMRAP round plan. No new workout format.
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max
const levels=['rx','scaled','foundation']
const entered=v=>v!=null&&String(v).trim()!==''
// Keep legacy shared weights visible and preserve the other profile on edit.
export function amrapMatrixLoadValues(dose){
 const shared=!entered(dose.loadKgMen)&&!entered(dose.loadKgWomen)&&entered(dose.loadKg)
 return {men:shared?dose.loadKg:dose.loadKgMen??'',women:shared?dose.loadKg:dose.loadKgWomen??'',shared}
}
export function amrapMatrixDosePatch(dose,field,value){
 if(field!=='loadKgMen'&&field!=='loadKgWomen')return {[field]:value}
 const {men,women,shared}=amrapMatrixLoadValues(dose)
 return {loadMode:'kg',loadKg:'',[field]:String(value).replace(',','.'),...(shared?(field==='loadKgMen'?{loadKgWomen:String(women)}:{loadKgMen:String(men)}):{})}
}
export function normalizeAmrapMatrix(plan,items,level='rx'){
 if(plan==null)return null
 if(plan.version!==1||!levels.includes(level)||!Array.isArray(plan.rounds)||!plan.rounds.length||plan.rounds.length>100)throw Error('Ugyldig rundeplan.')
 const byKey=new Map(items.map(item=>[item.key,item]))
 if(byKey.size!==items.length||items.some(x=>!x.key))throw Error('Øvingane manglar unik identitet.')
 return plan.rounds.map(round=>{
  if(!Array.isArray(round)||!round.length||round.length>100)throw Error('Kvar AMRAP-runde må ha arbeid.')
  const seen=new Set()
  return round.map(row=>{
   const item=byKey.get(row.key)
   if(!item||item.is_rest||seen.has(row.key))throw Error('Kontroller øvingsval i runden.')
   seen.add(row.key)
   const dose={...(item.levels?.[level]||item.prescription_levels?.[level]||{}),...(row.levels?.[level]||{})}
   const raw=dose.reps??item.reps
   if(!/^\d+$/.test(String(raw??''))||!integer(Number(raw),1,10000))throw Error('Varier rundane krev eit fast repmål per øving.')
   // Preserve the full prescription; do not infer actual load from plan.
   for(const k of ['loadKgMen','loadKgWomen','loadKg'])if(dose[k]!=null&&dose[k]!==''&&(!/^\d+(?:\.\d*)?$/.test(String(dose[k]))||!Number.isFinite(Number(dose[k]))||Number(dose[k])<0))throw Error('Ugyldig belastning.')
   return {key:row.key,name:item.exercise_name||item.name||'Øving',reps:Number(raw),dose}
  })
 })
}
export function amrapMatrixRound(rounds,completed){
 if(!Array.isArray(rounds)||!rounds.length||!integer(completed,0,Number.MAX_SAFE_INTEGER))throw Error('Ugyldig rundetal.')
 return {number:completed+1,sequenceIndex:completed%rounds.length,items:rounds[completed%rounds.length]}
}
export function amrapMatrixScore(rounds,completed,extra){
 const current=amrapMatrixRound(rounds,completed)
 const target=current.items.reduce((n,x)=>n+x.reps,0)
 if(!integer(completed,0,1000000)||!integer(extra,0,target-1))throw Error('Ekstra reps må vera under rundemålet i neste runde.')
 const counts=new Map()
 const add=(x,n)=>counts.set(x.key,(counts.get(x.key)||0)+n)
 const cycles=Math.floor(completed/rounds.length),remainder=completed%rounds.length
 rounds.forEach((row,i)=>row.forEach(x=>add(x,x.reps*(cycles+(i<remainder?1:0)))))
 let left=extra
 const partial=current.items.map(x=>{const reps=Math.min(x.reps,left);left-=reps;add(x,reps);return {key:x.key,reps}})
 return {completed,extra,total:[...counts.values()].reduce((a,b)=>a+b,0),nextRound:current.number,nextRoundTarget:target,perExercise:Object.fromEntries(counts),partial}
}
export function amrapMatrixPattern(keys,kind){
 if(!Array.isArray(keys)||!keys.length||new Set(keys).size!==keys.length)throw Error('Vel øvingar først.')
 const [anchor,...other]=keys
 let rows
 if(kind==='anchor')rows=other.length?other.map(k=>[anchor,k]):[[anchor]]
 else if(kind==='alternate')rows=keys.length>1?[keys.filter((_,i)=>i%2===0),keys.filter((_,i)=>i%2===1)]:[keys]
 else if(kind==='build')rows=keys.map((_,i)=>keys.slice(0,i+1))
 else if(kind==='rotate')rows=keys.map(k=>[k])
 else rows=[keys]
 return {version:1,rounds:rows.map(row=>row.map(key=>({key})))}
}

// Persist the plan with its exercise rows rather than ephemeral editor keys.
// A copied part or rehydrated editor can generate entirely new row keys.
export function encodeAmrapMatrix(plan,items){
 if(plan==null)return items.map(({amrap_rounds,...item})=>item)
 for(const level of levels)normalizeAmrapMatrix(plan,items,level)
 const count=plan.rounds.length
 return items.map(item=>{
  const cells=plan.rounds.flatMap((round,index)=>round.flatMap((row,order)=>row.key===item.key?[{index,order,...(row.levels?{levels:row.levels}:{})}]:[]))
  if(!cells.length)throw Error('Alle øvingane må vera med i minst éin runde.')
  return {...item,amrap_rounds:{version:1,count,cells}}
 })
}
export function decodeAmrapMatrix(items){
 if(!items.some(x=>x.amrap_rounds!=null))return null
 const count=items.find(x=>x.amrap_rounds)?.amrap_rounds.count
 if(!integer(count,1,100))throw Error('Ugyldig lagra rundeplan.')
 const rows=Array.from({length:count},()=>[])
 const keyed=items.map((item,index)=>({...item,key:item.key||'matrix-row-'+index}))
 for(const item of keyed){
  const p=item.amrap_rounds
  if(p?.version!==1||p.count!==count||!Array.isArray(p.cells)||!p.cells.length||p.cells.length>count)throw Error('Rundeplanen stemmer ikkje med øvingslista.')
  for(const cell of p.cells){
   if(!integer(cell.index,0,count-1)||!integer(cell.order,0,99))throw Error('Ugyldig plass i rundeplanen.')
   rows[cell.index].push({key:item.key,order:cell.order,...(cell.levels?{levels:cell.levels}:{})})
  }
 }
 const plan={version:1,rounds:rows.map(row=>{
  row.sort((a,b)=>a.order-b.order)
  if(row.some((x,i)=>x.order!==i))throw Error('Ugyldig øvingsrekkjefølgje i runden.')
  return row.map(({order,...x})=>x)
 })}
 for(const level of levels)normalizeAmrapMatrix(plan,keyed,level)
 return {plan,items:keyed}
}
export function amrapMatrixForLevel(items,level){
 const decoded=decodeAmrapMatrix(items)
 return decoded?normalizeAmrapMatrix(decoded.plan,decoded.items,level):null
}

export function scoreAmrapMatrixItems(items,level,completed,extra){
 const rounds=amrapMatrixForLevel(items,level)
 return rounds?amrapMatrixScore(rounds,completed,extra):null
}
// All active movement doses are known; never silently treat a malformed plan
// as ordinary AMRAP. The timer must stay stopped in that case.
export function amrapMatrixRuntime(items,level,completed,{format='AMRAP',partner=false}={}){
 if(!items.some(item=>item.amrap_rounds!=null))return {current:null,next:null,issue:null}
 try{
  if(format!=='AMRAP'||partner)throw Error('Varier rundane krev individuell AMRAP.')
  const rounds=amrapMatrixForLevel(items,level)
  return {current:amrapMatrixRound(rounds,completed),next:amrapMatrixRound(rounds,completed+1),issue:null}
 }catch(e){return {current:null,next:null,issue:e.message||'Kontroller rundeplanen.'}}
}
