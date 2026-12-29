import test from 'node:test'
import assert from 'node:assert/strict'
import {partnerReceiptInput,partnerReceiptDraft,partnerTimeLabel,partnerBattlePreview} from '../src/lib/partnerLogShare.js'
test('no implicit personal results',()=>assert.deepEqual(partnerReceiptInput({status:'completed'}).value,{status:'completed',rounds:null,note:''}))
test('personal notes and actual round count',()=>assert.deepEqual(partnerReceiptInput({status:'incomplete',rounds:'2',note:' 9 kg medball '}).value,{status:'incomplete',rounds:2,note:'9 kg medball'}))
test('reject missing status and invalid quantities',()=>{for(const d of [{},{status:'completed',rounds:'-1'},{status:'completed',rounds:'1.2'},{status:'completed',note:'a'.repeat(2001)}])assert.ok(partnerReceiptInput(d).issue)})
test('prefill actual completed rounds without distance prompts',()=>{assert.deepEqual(partnerReceiptDraft({personal_draft:{status:'incomplete',rounds:2,conditioning_seconds:921}}),{status:'incomplete',rounds:'2',note:''});assert.equal(partnerTimeLabel(921),'15:21');assert.equal(partnerReceiptDraft({}).status,'')})

const battleOffer=(unit='cal',total=309)=>({personal_draft:{
 group_calorie_battle:{unit,participant_count:2,team_totals:[total],own_slot:'B',own_floor_rounds:4},
 floor:[{exercise_id:'a',exercise_name:'Burpee',reps:4},{exercise_id:'b',exercise_name:'Wall Ball Shot',reps:12,load_kg:9}],
 rounds:4,max_rounds:4,status:'completed',note:'Private'
}})
test('Calorie Battle previews team score and own editable sets without partner loads',()=>{
 const offer=battleOffer(),draft=partnerReceiptDraft(offer)
 assert.deepEqual(draft,{status:'completed',rounds:'4',note:''})
 assert.deepEqual(partnerBattlePreview(offer,draft.rounds),{total:'309 CAL',max:4,rounds:4,exercises:[
  {name:'Burpee',sets:4,reps:4},{name:'Wall Ball Shot',sets:4,reps:12}
 ]})
 assert.deepEqual(partnerBattlePreview(offer,'2').exercises.map(x=>x.sets),[2,2])
 const edited={...draft,rounds:'2',status:'incomplete',note:' Delvis ',calories:40,load_kg:9}
 assert.deepEqual(partnerReceiptInput(edited,offer).value,{rounds:2,status:'incomplete',note:'Delvis',confirm_floor:true})
 assert.deepEqual(partnerReceiptInput(draft,battleOffer('m',1890)).value,{rounds:4,status:'completed',note:'',confirm_floor:true})
 assert.equal(partnerBattlePreview(battleOffer('m',1890),'4').total,'1890 m')
})
test('Calorie Battle needs an explicit round count in range, including zero',()=>{
 const offer=battleOffer('m',0)
 for(const rounds of [null,undefined,'',' ','-1','1.5','5','4e0']){
  assert.ok(partnerReceiptInput({status:'incomplete',rounds},offer).issue)
 }
 assert.deepEqual(partnerBattlePreview(offer,'0'),{total:'0 m',max:4,rounds:0,exercises:[]})
 assert.deepEqual(partnerReceiptInput({status:'incomplete',rounds:'0'},offer).value,{rounds:0,status:'incomplete',note:'',confirm_floor:true})
 assert.equal(partnerBattlePreview(battleOffer('cal',null),'1').total,null)
 offer.personal_draft.floor=[]
 assert.ok(partnerReceiptInput({status:'completed',rounds:'4'},offer).issue)
})
test('ordinary partner offers keep optional rounds and no floor confirmation',()=>{
 const offer={personal_draft:{status:'completed',conditioning_seconds:921}}
 assert.equal(partnerBattlePreview(offer,''),null)
 assert.deepEqual(partnerReceiptInput(partnerReceiptDraft(offer),offer).value,{status:'completed',rounds:null,note:''})
})
