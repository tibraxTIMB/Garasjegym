// Calorie Battle only: raw machine CAL remain raw. The immutable timing and
// calibration snapshot supplies the *competition* score, including after a
// machine-reading correction. All arithmetic uses integer tenths of points.
export const DEFAULT_BATTLE_BALANCE=Object.freeze({reference_seconds:180,bike_cal_per_min:13,row_cal_per_min:10,correction_percent:125})
const integer=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max
export function balanceSettings(value){
 if(!value)return null
 const c=Object.fromEntries(Object.keys(DEFAULT_BATTLE_BALANCE).map(k=>[k,Number(value[k])]))
 return integer(c.reference_seconds,30,1800)&&integer(c.bike_cal_per_min,1,60)&&integer(c.row_cal_per_min,1,60)&&integer(c.correction_percent,100,200)?c:null
}
export const battleTime=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
export const battlePoints=p=>Number.isInteger(p)?String(p/10).replace('.',','):'–'
export const signedBattlePoints=p=>(p>0?'+':'')+battlePoints(p)
const tenths=(seconds,rate,factor)=>Math.sign(seconds)*Math.round(Math.abs(seconds)*rate*factor/600)
const machineAt=(team,phase)=>team===phase?'bike':'row'

// Complete historical one-team battles recorded only the end of each floor
// turn. Score the measured turn intervals; never generate individual laps.
// The old timer did not save the machine-change timestamp, so the third
// interval includes any unpaused changeover. Surface that limitation in UI.
function readHistoricalTurnBalance(snapshot,c){
 const half=snapshot.rounds_per_phase,end=snapshot.elapsed_seconds,rows=snapshot.turn_end_seconds
 if(!integer(half,2,20)||half%2||!integer(end,4,7200)||!Array.isArray(rows)||rows.length!==1||
   !Array.isArray(rows[0])||rows[0].length!==4||rows[0].some((t,i)=>!integer(t,1,end)||t<=(rows[0][i-1]??0))||
   rows[0][3]!==end||Object.hasOwn(snapshot,'round_end_seconds')||Object.hasOwn(snapshot,'swap_seconds'))return null
 const perTurn=half/2,referenceTurnSeconds=c.reference_seconds*perTurn
 const turns=rows[0].map((t,i)=>{
  const seconds=t-(rows[0][i-1]??0),machine=machineAt(0,Math.floor(i/2))
  return {number:i+1,seconds,machine,slot:i%2?'B':'A',points:tenths(referenceTurnSeconds-seconds,c[machine+'_cal_per_min'],c.correction_percent)}
 })
 const turnPoints=turns.reduce((n,r)=>n+r.points,0)
 return {settings:c,teams:[{rounds:[],turns,extras:[],current:null,turnPoints,extraPoints:0,points:turnPoints}],
   complete:true,referenceTurnSeconds,roundsPerTurn:perTurn,historicalTurnTimes:true}
}

// Absolute event times are relative to the active session clock (no pause).
// Machine-change time is its own boundary, not part of any floor round.
export function readBattleBalance(snapshot){
 const c=balanceSettings(snapshot)
 if(c&&snapshot.version===3)return readHistoricalTurnBalance(snapshot,c)
 if(!c||snapshot.version!==2||!integer(snapshot.rounds_per_phase,2,20)||snapshot.rounds_per_phase%2||
   !integer(snapshot.elapsed_seconds,0,7200)||!Array.isArray(snapshot.round_end_seconds)||
   ![1,2].includes(snapshot.round_end_seconds.length))return null
 const half=snapshot.rounds_per_phase,end=snapshot.elapsed_seconds,rows=snapshot.round_end_seconds,swap=snapshot.swap_seconds
 if(rows.some(r=>!Array.isArray(r)||r.length>2*half||r.some((t,i)=>!integer(t,1,end)||t<=(r[i-1]??0))))return null
 const phaseOneDone=rows.every(r=>r.length>=half)
 const barrier=phaseOneDone?Math.max(...rows.map(r=>r[half-1])):end
 if(swap!==null&&(!phaseOneDone||!integer(swap,barrier,end)))return null
 if(rows.some(r=>r.length>half&&(swap===null||r[half]<=swap)))return null
 const complete=rows.every(r=>r.length===2*half),perTurn=half/2,referenceTurnSeconds=c.reference_seconds*perTurn
 const teams=rows.map((r,i)=>{
  const rounds=[],turns=[],extras=[]
  let current=null
  for(let phase=0;phase<2;phase++){
   const start=phase===0?0:swap
   if(start===null)break
   const stop=phase===0?barrier:complete?Math.max(...rows.map(row=>row[2*half-1])):end
   const machine=machineAt(i,phase),rate=c[machine+'_cal_per_min']
   const split=r.slice(phase*half,(phase+1)*half)
   let previous=start,turnStart=start
   for(const t of split){
    const seconds=t-previous,number=rounds.length+1,turn=Math.ceil(number/perTurn)
    const slot=['A','B','C','D'][2*i+(turn-1)%2]
    rounds.push({number,seconds,machine,slot,turn})
    previous=t
    if(number%perTurn===0){
     const seconds=t-turnStart
     turns.push({number:turn,seconds,machine,slot,points:tenths(referenceTurnSeconds-seconds,rate,c.correction_percent)})
     turnStart=t
    }
   }
   // If even one round of the current floor turn is missing, no turn bonus.
   // Charge time since the last completed turn, including its partial rounds.
   const seconds=stop-(split.length===half?previous:turnStart)
   // Subtract only expected machine CAL during waiting. Using the full
   // correction factor here would cancel the faster team's floor bonus.
   if(seconds>0)extras.push({kind:split.length===half?'waiting':'unfinished',machine,seconds,points:tenths(-seconds,rate,split.length===half?100:c.correction_percent)})
   if(split.length<half)current={seconds:Math.max(0,stop-previous),turnSeconds:Math.max(0,seconds),machine,points:tenths(referenceTurnSeconds-Math.max(0,seconds),rate,c.correction_percent)}
  }
  const turnPoints=turns.reduce((n,r)=>n+r.points,0)
  const extraPoints=extras.reduce((n,r)=>n+r.points,0)
  return {rounds,turns,extras,current,turnPoints,extraPoints,points:turnPoints+extraPoints}
 })
 return {settings:c,teams,complete,referenceTurnSeconds,roundsPerTurn:perTurn}
}

export function battleBalanceSnapshot(plan,state,elapsed,progress){
 const settings=balanceSettings(state.balance)
 if(plan.unit==='m'||state.retrospective||!settings)return null
 const snapshot={version:2,...settings,rounds_per_phase:2*plan.floor_rounds_per_turn,
  elapsed_seconds:elapsed,swap_seconds:state.swapSeconds??null,round_end_seconds:progress.teams.map(t=>t.roundEndSeconds)}
 return readBattleBalance(snapshot)?snapshot:null
}

// Raw winner is retained in the legacy storage contract; only this adjusted
// winner is shown for balanced battles. Incomplete sessions cannot win.
export function balancedBattleResult(snapshot,rawTotals){
 const balance=readBattleBalance(snapshot)
 if(!balance)return null
 const totals=Array.isArray(rawTotals)&&rawTotals.length===balance.teams.length&&rawTotals.every(n=>integer(n,0,200000))?
  rawTotals.map((raw,i)=>raw*10+balance.teams[i].points):null
 const winner=balance.complete&&totals?.length===2?(totals[0]===totals[1]?null:totals[0]>totals[1]?1:2):null
 return {...balance,totals,winner}
}
