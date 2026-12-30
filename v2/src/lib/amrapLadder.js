// A ladder belongs to one AMRAP block. All its movements share the target.
// Explicit lists such as 2-4-6 remain repeating lists, even if evenly spaced.
import {parseRoundReps} from './roundReps.js'

const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max
const input=v=>typeof v==='number'?v:typeof v==='string'&&/^\d+$/.test(v.trim())?Number(v):NaN
export function makeAmrapLadder(start,step,direction){
 start=input(start)
 step=input(step)
 if(!int(start,1,1000)||!int(step,1,1000))throw Error('Bruk heile tal frå 1 til 1000 for startreps og endring.')
 if(!['up','down'].includes(direction))throw Error('Vel stigande eller fallande stige.')
 if(direction==='down'&&step>=start)throw Error('Endringa må vere mindre enn startreps i ei fallande stige.')
 return {version:1,start,step,direction}
}

function planOf(row){
 const p=row?.amrap_ladder
 if(p?.version!==1)throw Error('Ufullstendig AMRAP-stige. Vel stigen på nytt eller fjern han.')
 return makeAmrapLadder(p.start,p.step,p.direction)
}
function isRepItem(item){
 const mode=item.reps_mode??item.repsMode,side=item.side_mode??item.sideMode
 return !item.is_rest&&!item.is_complex&&!item.amrap_rounds&&!item.erg_max&&
  (!side||side==='none')&&(!mode||mode==='fixed')&&
  ![item.work_seconds,item.calories,item.meters].some(n=>Number(n)>0)
}
const otherMetric=d=>d?.maxReps===true||[d?.durationSeconds,d?.calories,d?.distanceMeters].some(n=>Number(n)>0)
export function readAmrapLadder(items=[]){
 if(!items?.some(i=>i?.amrap_ladder!=null))return null
 const first=planOf(items[0])
 for(const row of items){
  const p=planOf(row)
  if(!isRepItem(row))throw Error('AMRAP-stige krev vanlege repsøvingar utan andre rundeplanar.')
  if(p.direction!==first.direction||p.start!==first.start||p.step!==first.step)
   throw Error('Vel same AMRAP-stige for alle øvingane i delen.')
  const levels=row.levels||row.prescription_levels
  if(Object.values(levels||{}).some(d=>otherMetric(d)||(d?.reps!=null&&d.reps!==''&&input(d.reps)!==p.start)))
   throw Error('Stigen styrer reps på alle nivå. Bruk stigen på nytt eller fjern han.')
 }
 return first
}

const lastIndex=p=>Math.floor((p.start-1)/p.step)
export function amrapLadderReps(plan,index){
 if(!int(index,0,1000000))throw Error('Ugyldig rundetal.')
 return plan.direction==='down'?plan.start-Math.min(index,lastIndex(plan))*plan.step:plan.start+index*plan.step
}
export function amrapLadderLabel(plan){
 return plan.start+' reps · '+(plan.direction==='down'?'−':'+')+plan.step+' per runde'
}

// Only use a repeating list if the timer and the selected level agree.
function sharedSequence(items,level){
 if(!items.length)return null
 const read=(item,key)=>{
  const levels=item.levels||item.prescription_levels
  const d=levels?.[key]
  if(levels&&!d||otherMetric(d))return []
  return parseRoundReps(d?.reps??item.reps)
 }
 const sequence=read(items[0],'rx')
 if(!sequence.length)return null
 const pattern=sequence.join('-')
 return items.every(i=>isRepItem(i)&&read(i,'rx').join('-')===pattern&&
  (level==='rx'||read(i,level).join('-')===pattern))?sequence:null
}

export function amrapRepScore(items,rounds,extra,level='rx'){
 const plan=readAmrapLadder(items)
 const seq=plan?null:sharedSequence(items,level)
 if(!plan&&!seq)return null
 if(!int(rounds,0,1000000))throw Error('Oppgi eit heilt tal fullførte rundar.')
 let roundReps,nextReps
 if(plan){
  const down=plan.direction==='down'
  const n=down?Math.min(rounds,lastIndex(plan)+1):rounds
  nextReps=amrapLadderReps(plan,rounds)
  roundReps=n*plan.start+(down?-1:1)*plan.step*(n*(n-1)/2)+(rounds-n)*nextReps
 }else{
  const cycles=Math.floor(rounds/seq.length),rest=rounds%seq.length
  roundReps=seq.reduce((sum,n,i)=>sum+n*(cycles+(i<rest?1:0)),0)
  nextReps=seq[rest]
 }
 const nextTotal=nextReps*items.length
 if(!int(extra,0,nextTotal-1))throw Error('Ekstra reps må vere under '+nextTotal+'. Tel ein heil runde som ein ny runde.')
 const total=roundReps*items.length+extra
 if(!Number.isSafeInteger(total))throw Error('For mange reps. Sjekk rundetalet.')
 const perExercise=items.map((_,i)=>roundReps+Math.min(nextReps,Math.max(0,extra-i*nextReps)))
 return {roundReps,nextReps,nextTotal,perExercise,total}
}
