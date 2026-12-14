// EMOM Matrix compiles to the existing absolute minute_slot contract.
const slotsOf=v=>String(v??'').split(/[,;\s/]+/).map(Number).filter(n=>Number.isInteger(n)&&n>0)
const positive=n=>Number.isInteger(n)&&n>0
export function matrixFromSlots(items=[],count=1,layout='legacy'){
 if(!positive(count)||count>2160)return null
 const explicit=items.some(x=>String(x.minuteSlot??x.minute_slot??'').trim())
 const full=Array.from({length:count},(_,i)=>items.filter((x,j)=>layout==='all'||(layout==='rotate'||!explicit?j===i%items.length:slotsOf(x.minuteSlot??x.minute_slot).includes(i+1))).map(x=>x.key))
 // Recover the smallest exact repeating sequence; no additional persisted format.
 for(let len=1;len<=count;len++)if(count%len===0&&full.every((s,i)=>JSON.stringify(s)===JSON.stringify(full[i%len])))return {sequence:full.slice(0,len),repeat:count/len}
}
export function matrixPattern(keys=[],kind='rotate'){
 if(!keys.length)return [[]]
 const [anchor,...rest]=keys
 if(kind==='all')return [keys]
 if(kind==='odd-even')return rest.length?[[anchor],rest]:[[anchor]]
 if(kind==='anchor')return rest.length?rest.flatMap(k=>[[anchor],[k]]):[[anchor]]
 if(kind==='build')return keys.map((_,i)=>keys.slice(0,i+1))
 if(kind==='pyramid')return [...keys.map((_,i)=>keys.slice(0,i+1)),...keys.slice(1).reverse().map((_,i)=>keys.slice(0,keys.length-i-1))]
 if(kind==='rest')return [...keys.map(k=>[k]),[]]
 return keys.map(k=>[k])
}
export function compileMatrix(sequence,repeat,period,keys,maxSeconds=10800){
 const n=Number(repeat),sec=Number(period),total=sequence.length*n*sec
 if(!sequence.length||!positive(n)||!positive(sec)||sec<5||sec>3600||!Number.isSafeInteger(total)||total>maxSeconds)return {issue:'Vel gyldig intervall, sekvens og gjentaking (maks 180 min).'}
 if(sequence.some(s=>s.some(k=>!keys.includes(k))))return {issue:'Ei øving er fjerna. Opne sekvensen på nytt.'}
 const missing=keys.filter(k=>!sequence.some(s=>s.includes(k)))
 if(!keys.length||missing.length)return {issue:'Alle valde øvingar må ha minst eitt intervall.',missing}
 const slots=Object.fromEntries(keys.map(k=>[k,[]]))
 for(let r=0;r<n;r++)sequence.forEach((row,i)=>[...new Set(row)].forEach(k=>slots[k].push(r*sequence.length+i+1)))
 return {issue:'',total,period:sec,count:sequence.length*n,slots:Object.fromEntries(keys.map(k=>[k,slots[k].join(',')]))}
}

// Preserve count when the new pattern divides it; otherwise show the nearest complete cycle before applying.
export function repeatForPattern(previousLength,previousRepeat,nextLength){const count=Number(previousLength)*Number(previousRepeat);return positive(nextLength)&&positive(count)?Math.max(1,Math.round(count/nextLength)):1}
