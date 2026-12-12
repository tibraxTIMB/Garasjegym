import catalogue from '../integration/eisenbruecke/e01-catalogue.json' with {type:'json'}
export function encodeWorkout(plan,exerciseCatalogue=catalogue){
 const fail=m=>{throw Error(m)},int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
 if(plan?.format!=='strength'||plan.individual!==true||!Array.isArray(plan.steps)||!int(plan.steps.length,1,40))fail('Only individual structured strength, 1–40 steps')
 if(typeof plan.name!=='string'||!/^[A-Za-z0-9 -]{1,15}$/.test(plan.name)||!int(plan.createdFit,1,4294967294))fail('Invalid workout identity')
 const str=s=>[...s].map(x=>x.charCodeAt(0)).concat(0),u=(n,len)=>Array.from({length:len},(_,i)=>(n>>> (8*i))&255)
 const body=[],def=(local,global,fields)=>body.push(64|local,0,0,...u(global,2),fields.length,...fields.flat())
 const put=(local,...fields)=>body.push(local,...fields.flat())
 def(0,0,[[0,1,0],[1,2,132],[2,2,132],[4,4,134]])
 put(0,[5],u(255,2),u(1,2),u(plan.createdFit,4))
 const name=str(plan.name)
 def(1,26,[[4,1,0],[6,2,132],[8,name.length,7],[11,1,0]])
 put(1,[10],u(plan.steps.length,2),name,[20])
 def(2,27,[[254,2,132],[1,1,0],[2,4,134],[3,1,0],[4,4,134],[7,1,0],[10,2,132],[11,2,132],[12,2,132],[13,2,132]])
 def(3,27,[[254,2,132],[1,1,0],[2,4,134],[3,1,0],[4,4,134],[7,1,0]])
 let active=0
 for(const [i,s] of plan.steps.entries()){
  if(s.kind==='set'){
   const row=exerciseCatalogue.rows.find(r=>r.exerciseId===s.exerciseId)
   // FIT stores hundredths of a kilogram. Check the round trip in kg,
   // not whether the binary floating-point product is exactly an integer.
   const fitWeight=typeof s.kg==='number'?Math.round(s.kg*100):NaN
   if(!row||row.status!=='exact'||row.category!=='Styrke'||!row.mapping||!int(s.reps,1,999)||!int(fitWeight,0,65534)||fitWeight/100!==s.kg)fail('Unsupported strength step or weight')
   const {categoryCode,subtypeCode}=row.mapping
   if(!int(categoryCode,0,65533)||!int(subtypeCode,0,65534))fail('Invalid mapping')
   put(2,u(i,2),[29],u(s.reps,4),[2],u(0,4),[0],u(categoryCode,2),u(subtypeCode,2),u(fitWeight,2),u(1,2));active++
  }else if(s.kind==='rest'){
   if(i===0||i===plan.steps.length-1||plan.steps[i-1].kind!=='set'||plan.steps[i+1].kind!=='set'||!int(s.seconds,1,1800))fail('Rest must be between actual planned sets')
   put(3,u(i,2),[0],u(s.seconds*1000,4),[2],u(0,4),[1])
  }else fail('Unsupported workout step')
 }
 if(!active)fail('No planned sets')
 const crc=b=>{let c=0;for(const v of b){c^=v;for(let i=0;i<8;i++)c=(c&1)?(c>>>1)^0xa001:c>>>1}return c}
 const header=[14,32,...u(21217,2),...u(body.length,4),46,70,73,84];header.push(...u(crc(header),2))
 const all=header.concat(body);return Uint8Array.from(all.concat(u(crc(all),2)))
}
