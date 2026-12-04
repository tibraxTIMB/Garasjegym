// Benchmark variants are GarasjeGym choices, not claims of official RX equivalence.
// The catalogue id identifies actual work. The immutable prescription identifies the source.
const norm=value=>String(value||'').trim().toLowerCase().replace(/[^a-z0-9]/g,'')
const rules=[
 [['pullup','strictpullup','kippingpullup'],['Ring row','Jumping pull-up','Banded pull-up','TRX Row']],
 [['handstandpushup','hspu'],['Pike push-up','Box pike push-up','Dumbbell strict press']],
 [['ringdip'],['Dip','Bench dip','Push-up']],
 [['doubleunder'],['Single-under','Jump rope']],
 [['pushup'],['Knee push-up','Incline push-up']],
 [['muscleup','ringmuscleup','barmuscleup'],['Ring row','Ring pull-up','Pull-up']],
 [['pistol','pistolsquat','singlelegsquat'],['Assisted pistol squat','Box squat']],
 [['thruster'],['Dumbbell thruster']],
 [['overheadsquat'],['PVC overhead squat']],
 [['run','running'],['Row','Bike']],
 [['wallball','wallballshot'],['Wall ball']]
]
export function substitutionOptions(original,catalogue=[]){
 const aliases=rules.find(([from])=>from.includes(norm(original)))?.[1]||[]
 return catalogue.filter(x=>x.id&&x.is_active!==false&&norm(x.name)!==norm(original)&&aliases.some(a=>norm(a)===norm(x.name)))
}
export function actualExerciseSnapshot(ex,saved,choice){
 if(!choice||choice.id===ex.exercise_id)return {...saved,exercise_name:ex.exercise_name}
 if(!choice.id||!choice.name)throw Error('Vel ei gyldig øving frå biblioteket.')
 const original=saved?.substitution?.original||{exercise_id:ex.exercise_id||null,exercise_name:ex.exercise_name}
 return {...saved,exercise_name:choice.name,substitution:{version:1,original,actual:{exercise_id:choice.id,exercise_name:choice.name}}}
}
// Explicit measurements only. Keep legacy unverified results separate from confirmed signatures.
export function benchmarkVariant(log,partId=null){
 const data=log.result_data||{}, rows=(data.exercise_results||[]).filter(x=>partId==null||x.block_id===partId)
 const part=(data.block_summary||[]).find(x=>x.id===partId)
 const context=partId==null?'standalone':(data.block_summary||[]).findIndex(x=>x.id===partId)>0?'after-work':'first-part'
 if(!rows.length)return {key:'legacy|'+context,label:context==='after-work'?'Etter anna øktarbeid · variant ikkje dokumentert':context==='first-part'?'Første øktdel · variant ikkje dokumentert':'Variant ikkje dokumentert'}
 const measurements=rows.map(row=>{
  const sets=(row.sets||[]).map(s=>[s.reps??null,s.load_kg??null,s.height_cm??null,s.time_seconds??null])
  return [norm(row.substitution?.original?.exercise_name||row.exercise_name),norm(row.exercise_name),row.meters??null,row.calories??null,sets,row.substitution?.standard||null]
 })
 // Ring-row inclination, band resistance and equipment standards are not inferable.
 const unknownStandard=rows.some(r=>/ringrow|trxrow|bandedpullup/i.test(norm(r.exercise_name))&&!r.substitution?.standard)
 const unknown=unknownStandard||rows.some(r=>!r.sets?.length||r.sets.every(s=>s.reps==null&&s.load_kg==null&&s.height_cm==null&&s.time_seconds==null))
 const unique=unknown?'|unverified:'+log.id:''
 const label=rows.map(r=>{const weights=[...new Set((r.sets||[]).map(s=>s.load_kg).filter(v=>v!=null))];return r.exercise_name+(weights.length?' '+weights.join('/')+' kg':'')}).join(' · ')
 return {key:context+'|'+JSON.stringify(measurements)+unique,label:(context==='after-work'?'Etter anna øktarbeid · ':context==='first-part'?'Første øktdel · ':'')+label+(unknown?' · ikkje fullt samanliknbar':'')}
}
