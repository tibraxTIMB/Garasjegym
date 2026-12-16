import assert from 'node:assert/strict'
import {samspelConfig,samspelIssue,samspelRoles,samspelResultIssue,samspelScoring,samspelWithCount,samspelRoundInstruction,samspelWithSwitch,samspelRotation,samspelIsTimed,samspelIsManual,appendSamspelSwap,normalizeSamspelSwaps,samspelParticipantRows,samspelParticipantResults,samspelErgSlots,samspelCapacityIssue,samspelStationLabels,samspelCueStep,samspelSwapIndex,samspelMixed,samspelWithStations,samspelStationRows,samspelStationResults,samspelStationCapacityKeys} from '../src/lib/samspel.js'
const legacy={version:1,mode:'parallel_round_swap',task:'row',metric:'distance'}
const context={format:'AMRAP',participation:'partner',collaboration:'parallel',items:[{name:'Push-up'}]}
assert.equal(samspelConfig({samspel:legacy}),legacy)
assert.deepEqual(samspelRoles(legacy,0),['Romaskin','AMRAP'])
assert.deepEqual(samspelRoles(legacy,1),['AMRAP','Romaskin'])
assert.equal(samspelIssue(legacy,context),null)
assert.equal(samspelConfig(null),null)
assert.equal(samspelWithCount(legacy,9),null)
for(let count=2;count<=8;count++){
 const config=samspelWithCount(legacy,count)
 assert.equal(samspelConfig({samspel:config}),config)
 assert.equal(samspelIssue(config,{...context,participation:count===2?'partner':'team',participantCount:count}),null)
 const sequence=Array.from({length:count},(_,i)=>samspelRoles(config,i))
 assert.deepEqual(sequence.map(roles=>roles.indexOf('Romaskin')),Array.from({length:count},(_,i)=>i))
 assert.equal(sequence.every(roles=>roles.length===count&&roles.filter(x=>x==='AMRAP').length===count-1),true)
 assert.deepEqual(samspelRoles(config,count),sequence[0])
 assert.deepEqual(samspelRoles(config,Infinity),sequence[0])
}
const team=samspelWithCount(legacy,4)
assert.ok(samspelIssue(team,context))
assert.ok(samspelIssue(team,{...context,participation:'team',participantCount:3}))
assert.ok(samspelIssue(team,{...context,participation:'team',participantCount:4,format:'EMOM'}))
assert.ok(samspelIssue(team,{...context,participation:'team',participantCount:4,items:[]}))
assert.ok(samspelRoundInstruction(team).includes('Alle'))
assert.equal(samspelResultIssue(team,0),null)
assert.ok(samspelResultIssue(team,''))
assert.deepEqual(samspelScoring(team,{}),{type:'multi',fields:['rounds_reps','distance']})
console.log('Samspel rotation checks passed')

const timed=samspelWithSwitch(team,'time',60)
assert.equal(samspelIsTimed(timed),true)
assert.equal(samspelIssue(timed,{...context,participation:'team',participantCount:4}),null)
assert.deepEqual(samspelRotation(timed,{elapsed:0,target:180,rounds:5}),{roles:['Romaskin','AMRAP','AMRAP','AMRAP'],nextSwitchSeconds:60,timed:true})
assert.equal(samspelRotation(timed,{elapsed:59,target:180}).nextSwitchSeconds,1)
assert.equal(samspelRotation(timed,{elapsed:60,target:180}).roles[1],'Romaskin')
assert.deepEqual(samspelRotation(timed,{elapsed:60,target:180,rounds:99}),samspelRotation(timed,{elapsed:60,target:180,rounds:0}))
assert.equal(samspelRotation(timed,{elapsed:120,target:180}).nextSwitchSeconds,null)
assert.equal(samspelRotation(timed,{elapsed:180,target:180}).roles[2],'Romaskin')
assert.equal(samspelRotation(timed,{elapsed:200,target:180}).roles[2],'Romaskin')
assert.equal(samspelRotation(timed,{elapsed:60,target:60}).roles[0],'Romaskin')
assert.ok(samspelIssue(samspelWithSwitch(team,'time',14),{...context,participation:'team',participantCount:4}))
assert.ok(samspelIssue(samspelWithSwitch(team,'time',601),{...context,participation:'team',participantCount:4}))
assert.ok(samspelIssue(samspelWithSwitch(team,'time',15.5),{...context,participation:'team',participantCount:4}))
assert.equal(samspelIsTimed(samspelWithSwitch(timed,'round')),false)
assert.equal(samspelRotation(legacy,{elapsed:300,rounds:1}).roles[1],'Romaskin')
console.log('Timed Samspel swap checks passed')

const manual=samspelWithSwitch(team,'manual')
const action={elapsed:10,running:true,target:180}
assert.equal(samspelIsManual(manual),true)
assert.equal(samspelIsTimed(manual),false)
assert.equal(samspelIssue(manual,{...context,participation:'team',participantCount:4}),null)
assert.deepEqual(appendSamspelSwap(manual,[],action),[10])
assert.deepEqual(appendSamspelSwap(manual,[10],action),[10])
assert.deepEqual(appendSamspelSwap(manual,[10],{...action,elapsed:11}),[10])
assert.deepEqual(appendSamspelSwap(manual,[10],{...action,elapsed:12}),[10,12])
assert.deepEqual(appendSamspelSwap(manual,[10],{...action,elapsed:20,running:false}),[10])
assert.deepEqual(appendSamspelSwap(manual,[10],{...action,elapsed:180}),[10])
assert.deepEqual(appendSamspelSwap(timed,[],action),[])
assert.deepEqual(normalizeSamspelSwaps([10,10,9,11,12,'14',null,Infinity,20]),[10,12,20])
assert.deepEqual(normalizeSamspelSwaps(null),[])
assert.equal(samspelRotation(manual,{manualSwaps:[10,20],rounds:99,elapsed:60}).roles[2],'Romaskin')
assert.deepEqual(samspelRotation(manual,{manualSwaps:[10],rounds:99,elapsed:60}),samspelRotation(manual,{manualSwaps:[10],rounds:0,elapsed:0}))
assert.equal(samspelRotation(manual,{manualSwaps:[10,20].slice(0,-1)}).roles[1],'Romaskin')
assert.equal(samspelRotation(manual,{manualSwaps:[]}).roles[0],'Romaskin')
assert.equal(samspelIsManual(samspelWithSwitch(manual,'round')),false)
console.log('Manual Samspel swap checks passed')

const scoredTeam={...manual,individual_scores:true}
assert.equal(samspelParticipantRows(scoredTeam).length,4)
assert.deepEqual(samspelParticipantRows(manual),[])
assert.deepEqual(samspelParticipantResults(scoredTeam,{}),{rows:[],issue:null})
assert.deepEqual(samspelParticipantResults(scoredTeam,{1:{rounds:'0',reps:'',erg:'400.5'},3:{rounds:'2',reps:'7'},9:{rounds:'9'}}),{rows:[{slot:1,rounds:0,extra_reps:null,erg_value:400.5},{slot:3,rounds:2,extra_reps:7,erg_value:null}],issue:null})
assert.ok(samspelParticipantResults(scoredTeam,{1:{rounds:'1.5'}}).issue)
assert.ok(samspelParticipantResults(scoredTeam,{1:{reps:'-1'}}).issue)
assert.ok(samspelParticipantResults(scoredTeam,{1:{erg:'Infinity'}}).issue)
assert.deepEqual(samspelParticipantResults(null,{1:{rounds:'4'}}),{rows:[],issue:null})
assert.deepEqual(samspelParticipantResults(manual,{1:{rounds:'4'}}),{rows:[],issue:null})
assert.equal(samspelParticipantRows({...legacy,individual_scores:true}).length,2)
console.log('Participant-slot score checks passed')

const dual={...team,erg_slots:2,available_ergs:2}
const teamContext={...context,participation:'team',participantCount:4}
assert.equal(samspelCapacityIssue(dual),null)
assert.equal(samspelIssue(dual,teamContext),null)
assert.ok(samspelIssue({...dual,available_ergs:1},teamContext))
assert.ok(samspelIssue({...dual,available_ergs:null},teamContext))
assert.ok(samspelIssue({...dual,erg_slots:4},teamContext))
assert.ok(samspelIssue({...dual,erg_slots:0},teamContext))
assert.ok(samspelIssue({...dual,available_ergs:2.5},teamContext))
assert.equal(samspelErgSlots(legacy),1)
assert.deepEqual(samspelRoles(dual,0),['Romaskin','Romaskin','AMRAP','AMRAP'])
assert.deepEqual(samspelStationLabels(dual,samspelRoles(dual,3)),['Romaskin 2','AMRAP','AMRAP','Romaskin 1'])
assert.deepEqual(samspelRotation(samspelWithSwitch(dual,'time',60),{elapsed:60,target:180}).roles,samspelRoles(dual,1))
assert.deepEqual(samspelRotation(samspelWithSwitch(dual,'manual'),{manualSwaps:[10,20],rounds:99}).roles,samspelRoles(dual,2))
for(let count=2;count<=8;count++)for(let slots=1;slots<count;slots++){
 const config={...samspelWithCount(legacy,count),erg_slots:slots,available_ergs:slots}
 const rotations=Array.from({length:count},(_,i)=>samspelRoles(config,i))
 assert.equal(rotations.every(roles=>roles.filter(x=>x==='Romaskin').length===slots),true)
 assert.equal(Array.from({length:count},(_,i)=>rotations.filter(roles=>roles[i]==='Romaskin').length).every(n=>n===slots),true)
 assert.equal(rotations.every(roles=>new Set(samspelStationLabels(config,roles).filter(x=>x!=='AMRAP')).size===slots),true)
}
console.log('Concurrent station and capacity checks passed')

assert.deepEqual(samspelCueStep(null,2,{running:true}),{next:2,signal:null})
assert.deepEqual(samspelCueStep(2,3,{running:true}),{next:3,signal:'station'})
assert.deepEqual(samspelCueStep(3,3,{running:true}),{next:3,signal:null})
assert.deepEqual(samspelCueStep(3,2,{running:true}),{next:2,signal:null})
assert.deepEqual(samspelCueStep(2,3,{running:false}),{next:3,signal:null})
assert.deepEqual(samspelCueStep(3,4,{running:true,finished:true}),{next:4,signal:null})
assert.deepEqual(samspelCueStep(3,7,{running:true}),{next:7,signal:'station'})
assert.deepEqual(samspelCueStep(3,null,{running:true}),{next:null,signal:null})
assert.equal(samspelSwapIndex(timed,{elapsed:59,target:180}),0)
assert.equal(samspelSwapIndex(timed,{elapsed:60,target:180}),1)
assert.equal(samspelSwapIndex(timed,{elapsed:180,target:180}),2)
assert.equal(samspelSwapIndex(manual,{manualSwaps:[10,20],rounds:9}),2)
assert.equal(samspelSwapIndex(legacy,{rounds:9,elapsed:900}),9)
assert.equal(samspelSwapIndex(null),null)
console.log('Samspel cue and synchronization checks passed')

const multi={...samspelWithStations(samspelWithCount(legacy,4),true,2),station_tasks:[{task:'row',metric:'distance'},{task:'bike',metric:'calories'}],station_capacity:{row:1,bike:1}}
const multiContext={...context,participation:'team',participantCount:4}
assert.equal(samspelMixed(multi),true)
assert.equal(samspelIssue(multi,multiContext),null)
assert.deepEqual(samspelRoles(multi,0),['Romaskin · S1','Sykkel · S2','AMRAP','AMRAP'])
assert.deepEqual(samspelRoles(multi,1),['AMRAP','Romaskin · S1','Sykkel · S2','AMRAP'])
assert.deepEqual(samspelRoles(multi,3),['Sykkel · S2','AMRAP','AMRAP','Romaskin · S1'])
assert.deepEqual(samspelStationLabels(multi,samspelRoles(multi,3)),samspelRoles(multi,3))
assert.deepEqual(samspelScoring(multi,{}),{type:'rounds_reps',fields:['rounds_reps']})
assert.ok(samspelIssue({...multi,station_capacity:{row:1,bike:0}},multiContext))
assert.ok(samspelIssue({...multi,station_tasks:[{task:'row',metric:'distance'},{task:'row',metric:'calories'}]},multiContext))
assert.equal(samspelIssue({...multi,station_tasks:[{task:'row',metric:'distance'},{task:'row',metric:'calories'}],station_capacity:{row:2}},multiContext),null)
assert.ok(samspelIssue({...multi,station_tasks:[{task:'bad',metric:'distance'},{task:'bike',metric:'calories'}]},multiContext))
assert.equal(samspelStationResults(multi,{}).slot,1)
assert.equal(samspelStationResults(multi,{'station-1':{erg:'0'}}).slot,2)
assert.ok(samspelStationResults(multi,{'station-1':{erg:'1200'},'station-2':{erg:'-1'}}).issue)
const separate=samspelStationResults(multi,{'station-1':{erg:'1200'},'station-2':{erg:'32'}})
assert.equal(separate.issue,null)
assert.deepEqual(separate.rows.map(x=>[x.task,x.value,x.unit]),[['row',1200,'m'],['bike',32,'cal']])
assert.equal(samspelMixed(samspelWithStations(multi,false)),false)
assert.deepEqual(samspelStationResults(legacy,{}),{rows:[],issue:null})
assert.deepEqual(samspelParticipantResults({...multi,individual_scores:true},{1:{rounds:'2',erg:'400'}}).rows,[{slot:1,rounds:2,extra_reps:null,erg_value:null}])
for(let p=0;p<4;p++){const roles=Array.from({length:4},(_,i)=>samspelRoles(multi,i)[p]);assert.equal(roles.filter(x=>x==='Romaskin · S1').length,1);assert.equal(roles.filter(x=>x==='Sykkel · S2').length,1);assert.equal(roles.filter(x=>x==='AMRAP').length,2)}
console.log('Separate station rotation and scores passed')


const strength={...multi,station_tasks:[{task:'strength',metric:'reps',exercise_id:'squat',exercise_name:'Back Squat',instruction:'5 reps · 40 kg',equipment:'Vektstong'},{task:'bike',metric:'calories'}],station_capacity:{'strength:vektstong':1,bike:1}}
assert.equal(samspelIssue(strength,multiContext),null)
assert.deepEqual(samspelRoles(strength,0),['Back Squat · S1','Sykkel · S2','AMRAP','AMRAP'])
assert.deepEqual(samspelStationCapacityKeys(strength),[['strength:vektstong','Vektstong'],['bike','Sykkel']])
assert.ok(samspelIssue({...strength,station_capacity:{bike:1}},multiContext))
assert.ok(samspelIssue({...strength,station_tasks:[{...strength.station_tasks[0],instruction:''},strength.station_tasks[1]]},multiContext))
assert.ok(samspelStationResults(strength,{'station-1':{erg:'1.5'},'station-2':{erg:'2'}}).issue)
assert.deepEqual(samspelStationResults(strength,{'station-1':{erg:'20'},'station-2':{erg:'2'}}).rows.map(x=>[x.value,x.unit]),[[20,'reps'],[2,'cal']])

import {qualityRowConfig,samspelQuality} from '../src/lib/samspel.js'
const quality=qualityRowConfig(10)
assert.equal(samspelQuality(quality),true)
assert.equal(samspelConfig({samspel:quality}),quality)
assert.equal(samspelIssue(quality,{...context,format:'Eigen økt'}),null)
assert.ok(samspelIssue(quality,context))
assert.equal(samspelConfig({samspel:{...quality,duration_seconds:0}}),null)
assert.deepEqual(samspelRoles(quality,0),['Romaskin','Kvalitet'])
assert.deepEqual(samspelRotation(quality,{manualSwaps:[120],elapsed:120,target:600}).roles,['Kvalitet','Romaskin'])
assert.deepEqual(samspelScoring(quality,{}),{type:'distance',fields:['distance']})
assert.ok(samspelParticipantResults(quality,{}).issue)
assert.deepEqual(samspelParticipantResults(quality,{1:{quality:'done',erg:'320',rounds:'99'},2:{quality:'partial'}}).rows,[{slot:1,quality_status:'done',rounds:null,extra_reps:null,erg_value:320},{slot:2,quality_status:'partial',rounds:null,extra_reps:null,erg_value:null}])
assert.equal(samspelWithSwitch(quality,'round'),null)
console.log('Quality & Row checks passed')

import {engineSwapConfig,samspelEmom,samspelEmomOpportunity} from '../src/lib/samspel.js'
const engineSwap=engineSwapConfig(60,600)
assert.equal(samspelEmom(engineSwap),true)
assert.equal(samspelIssue(engineSwap,{...context,format:'EMOM'}),null)
assert.ok(samspelIssue(engineSwap,context))
assert.deepEqual(samspelRoles(engineSwap,0),['Romaskin','EMOM'])
assert.deepEqual(samspelRotation(engineSwap,{elapsed:60,target:600}).roles,['EMOM','Romaskin'])
assert.deepEqual(samspelRotation(engineSwap,{elapsed:600,target:600}).roles,['EMOM','Romaskin'])
assert.equal(samspelConfig({samspel:{...engineSwap,duration_seconds:540}}),null)
assert.deepEqual(samspelScoring(engineSwap,{}),{type:'distance',fields:['distance']})
for(let count=2;count<=8;count++){
 const plan={...engineSwap,participant_count:count,duration_seconds:count*60*2}
 assert.equal(samspelIssue(plan,{...context,format:'EMOM',participation:count===2?'partner':'team',participantCount:count}),null)
 for(let slot=1;slot<=count;slot++)assert.equal(samspelEmomOpportunity(plan,slot),2*(count-1))
}
assert.equal(samspelEmomOpportunity(engineSwap,1,60),0)
assert.equal(samspelEmomOpportunity(engineSwap,2,60),1)
assert.ok(samspelParticipantResults(engineSwap,{1:{intervals:'1'}},{elapsed:60}).issue)
assert.ok(samspelParticipantResults(engineSwap,{1:{intervals:'6'}}).issue)
assert.ok(samspelParticipantResults(engineSwap,{1:{intervals:'1.5'}}).issue)
assert.deepEqual(samspelParticipantResults(engineSwap,{2:{intervals:'1',erg:'0'}},{elapsed:60}).rows,[{slot:2,completed_intervals:1,rounds:null,extra_reps:null,erg_value:0}])
assert.deepEqual(samspelParticipantResults(engineSwap,{}).rows,[])
console.log('Engine Swap rotation and individual interval checks passed')

import {samspelEmomComplete} from '../src/lib/samspel.js'
const fullEngineResult=samspelParticipantResults(engineSwap,{1:{intervals:'5'},2:{intervals:'5'}}).rows
assert.equal(samspelEmomComplete(engineSwap,fullEngineResult,{elapsed:600}),true)
assert.equal(samspelEmomComplete(engineSwap,fullEngineResult,{elapsed:599}),false)
assert.equal(samspelEmomComplete(engineSwap,fullEngineResult.slice(0,1)),false)
assert.equal(samspelEmomComplete(engineSwap,[fullEngineResult[0],fullEngineResult[0]]),false)
assert.equal(samspelEmomComplete(engineSwap,[{...fullEngineResult[0],completed_intervals:4},fullEngineResult[1]]),false)

import {ironTwinsConfig,samspelStrength,samspelStrengthComplete} from '../src/lib/samspel.js'
const iron={...ironTwinsConfig(),exercise_name:'Back Squat',planned_sets:2}
assert.equal(samspelStrength(iron),true)
assert.equal(samspelIssue(iron,{...context,format:'Strength',items:[{name:'Back Squat'}]}),null)
assert.ok(samspelIssue(iron,{...context,format:'Strength',items:[{name:'Back Squat'},{name:'Press'}]}))
assert.deepEqual(samspelRoles(iron,0),['Styrke','Styrke'])
assert.equal(samspelSwapIndex(iron,{rounds:5}),null)
assert.equal(samspelResultIssue(iron,''),null)
assert.deepEqual(samspelParticipantResults(iron,{}).rows,[])
assert.ok(samspelParticipantResults(iron,{1:{'load-0':'50'}}).issue)
assert.ok(samspelParticipantResults(iron,{1:{'reps-0':'5','load-0':'50','rir-0':'11'}}).issue)
assert.ok(samspelParticipantResults(iron,{1:{'reps-0':'5.5','load-0':'50'}}).issue)
const twins=samspelParticipantResults(iron,{1:{'reps-0':'5','load-0':'50','rir-0':'2','reps-1':'5','load-1':'55'},2:{'reps-0':'4','load-0':'30','reps-1':'0','load-1':'35'}})
assert.equal(twins.issue,null)
assert.deepEqual(twins.rows[0].strength_sets,[{set_number:1,reps:5,load_kg:50,rir:2},{set_number:2,reps:5,load_kg:55,rir:null}])
assert.equal(twins.rows[1].strength_sets[1].reps,0)
assert.equal(samspelStrengthComplete(iron,twins.rows),false)
assert.equal(samspelStrengthComplete(iron,twins.rows.map(row=>({...row,strength_sets:row.strength_sets.map(set=>({...set,reps:5}))}))),true)
console.log('Iron Twins actual independent strength results passed')

import {doubleEmomConfig,doubleEmomOpportunity,doubleEmomComplete} from '../src/lib/samspel.js'
const double={...doubleEmomConfig(60,600),tracks:['Push-up','Air squat']}
const doubleContext={...context,format:'EMOM',items:[{name:'Push-up'},{name:'Air squat'}]}
assert.equal(samspelIssue(double,doubleContext),null)
assert.ok(samspelIssue(double,{...doubleContext,items:[{name:'Push-up',minuteSlot:'1'},{name:'Air squat'}]}))
assert.deepEqual(samspelRoles(double,0),['A · Push-up','B · Air squat'])
assert.deepEqual(samspelRotation(double,{elapsed:60,target:600}).roles,['B · Air squat','A · Push-up'])
assert.deepEqual(doubleEmomOpportunity(double,1,60),[1,0])
assert.deepEqual(doubleEmomOpportunity(double,2,60),[0,1])
assert.deepEqual(doubleEmomOpportunity(double,1),[5,5])
assert.ok(samspelParticipantResults(double,{1:{trackB:'1'}},{elapsed:60}).issue)
const doubleResult=samspelParticipantResults(double,{1:{trackA:'5',trackB:'5'},2:{trackA:'5',trackB:'5'}})
assert.equal(doubleResult.issue,null)
assert.equal(doubleEmomComplete(double,doubleResult.rows,{elapsed:600}),true)
assert.equal(doubleEmomComplete(double,doubleResult.rows,{elapsed:599}),false)
assert.equal(doubleEmomComplete(double,doubleResult.rows.slice(1)),false)
const fixedDouble={...double,switch_rule:'fixed'}
assert.deepEqual(samspelRotation(fixedDouble,{elapsed:180,target:600}).roles,['A · Push-up','B · Air squat'])
assert.deepEqual(doubleEmomOpportunity(fixedDouble,1),[10,0])
assert.deepEqual(doubleEmomOpportunity(fixedDouble,2),[0,10])
assert.ok(samspelParticipantResults(fixedDouble,{1:{trackB:'1'}}).issue)
assert.equal(doubleEmomComplete(fixedDouble,samspelParticipantResults(fixedDouble,{1:{trackA:'10'},2:{trackB:'10'}}).rows),true)
console.log('Double EMOM checks passed')

import {activeRecoveryConfig,samspelRecovery} from '../src/lib/samspel.js'
const recovery=activeRecoveryConfig(10,4)
const recoveryContext={...context,format:'Eigen økt',participation:'team',participantCount:4}
assert.equal(samspelRecovery(recovery),true)
assert.equal(samspelIssue(recovery,recoveryContext),null)
assert.ok(samspelIssue(recovery,{...recoveryContext,participantCount:3}))
assert.equal(samspelConfig({samspel:activeRecoveryConfig(0,4)}),null)
assert.deepEqual(samspelRotation(recovery,{elapsed:300,target:600}).roles,Array(4).fill('Rolig arbeid'))
assert.equal(samspelResultIssue(recovery,''),null)
assert.ok(samspelParticipantResults(recovery,{}).issue)
const recoveryResult=samspelParticipantResults(recovery,{1:{quality:'done',erg:'999'},2:{quality:'partial'},3:{quality:'skipped'},4:{quality:'done'}})
assert.equal(recoveryResult.issue,null)
assert.equal(recoveryResult.rows[0].erg_value,null)
assert.deepEqual(recoveryResult.rows.map(r=>r.quality_status),['done','partial','skipped','done'])
console.log('Active Recovery individual completion checks passed')

import {youGoIGoConfig,relayTotal} from '../src/lib/samspel.js'
const relay=youGoIGoConfig()
assert.equal(samspelIssue(relay,{...context,collaboration:'you_go_i_go'}),null)
assert.deepEqual(samspelRoles(relay,0),['Arbeid','Kvile'])
assert.deepEqual(samspelRotation(relay,{manualSwaps:[10],elapsed:10,target:60}).roles,['Kvile','Arbeid'])
assert.ok(samspelParticipantResults(relay,{}).issue)
assert.ok(samspelParticipantResults(relay,{1:{rounds:'1',reps:'-1'}}).issue)
const relayRows=samspelParticipantResults(relay,{1:{rounds:'2',reps:'3'},2:{rounds:'4',reps:'5'}}).rows
assert.equal(relayTotal(relay,relayRows),6)
assert.equal(relayTotal(relay,relayRows.slice(0,1)),null)
assert.equal(relayRows[0].extra_reps,3)
assert.equal(samspelErgSlots(relay),0)
assert.equal(samspelResultIssue(relay,''),null)
console.log('You Go I Go independent results passed')

import {teamChipperConfig,teamChipperProgress,teamChipperComplete} from '../src/lib/samspel.js'
const chipper={...teamChipperConfig(),targets:[{exercise_name:'Push-up',target_reps:50},{exercise_name:'Air squat',target_reps:100}]}
const chipperCtx={...context,format:'Chipper',collaboration:'free_split',items:[{name:'Push-up'},{name:'Air squat'}]}
assert.equal(samspelIssue(chipper,chipperCtx),null)
assert.equal(samspelErgSlots(chipper),0)
assert.equal(samspelResultIssue(chipper,''),null)
assert.ok(samspelParticipantResults(chipper,{}).issue)
const chipperInput={1:{'chipper-0':'20','chipper-1':'40'},2:{'chipper-0':'30','chipper-1':'60'}}
const chipperRows=samspelParticipantResults(chipper,chipperInput).rows
assert.equal(teamChipperComplete(chipper,chipperRows),true)
assert.deepEqual(teamChipperProgress(chipper,chipperRows).map(x=>x.reps),[50,100])
assert.equal(teamChipperComplete(chipper,chipperRows.slice(1)),false)
assert.ok(samspelParticipantResults(chipper,{...chipperInput,2:{...chipperInput[2],'chipper-0':'31'}}).issue)
assert.equal(teamChipperComplete(chipper,samspelParticipantResults(chipper,{...chipperInput,2:{...chipperInput[2],'chipper-1':'59'}}).rows),false)
console.log('Team Chipper contribution checks passed')

import {samspelTemplateOptions,samspelTemplateChoice,samspelTemplateName} from '../src/lib/samspel.js'
assert.equal(samspelTemplateOptions('AMRAP',{composite:true}).length,0)
assert.equal(samspelTemplateChoice('strength',{format:'EMOM'}),null)
assert.equal(samspelTemplateChoice('relay',{format:'AMRAP'}).collaboration,'you_go_i_go')
assert.equal(samspelTemplateChoice('chipper',{format:'Chipper'}).collaboration,'free_split')
assert.equal(samspelTemplateChoice('quality',{format:'AMRAP'}).format,'Eigen økt')
assert.equal(samspelTemplateName(samspelTemplateChoice('double_emom',{format:'EMOM'}).config),'Double EMOM')

import {samspelDedicatedResults} from '../src/lib/samspel.js'
for(const template of [quality,engineSwap,iron,double,recovery,relay,chipper])assert.equal(samspelDedicatedResults(template),true)
assert.equal(samspelDedicatedResults(null),false)
assert.equal(samspelDedicatedResults({version:2,mode:'parallel_round_swap',participant_count:2,task:'row',metric:'distance'}),false)


import {samspelErgOpportunity} from '../src/lib/samspel.js'
for(let count=2;count<=8;count++){
 const plan={...engineSwap,participant_count:count,duration_seconds:count*60*2}
 for(let slot=1;slot<=count;slot++){
  const before=(slot-1)*60
  assert.equal(samspelErgOpportunity(plan,slot,before),0)
  assert.equal(samspelErgOpportunity(plan,slot,before+1),1)
  assert.equal(samspelErgOpportunity(plan,slot),2)
  assert.equal(samspelParticipantResults(plan,{[slot]:{erg:'1'}},{elapsed:before}).field,'erg')
  assert.equal(samspelParticipantResults(plan,{[slot]:{erg:'0'}},{elapsed:before}).issue,null)
  assert.equal(samspelParticipantResults(plan,{[slot]:{erg:'1'}},{elapsed:before+1}).issue,null)
  assert.equal(samspelParticipantResults(plan,{[slot]:{erg:'1'}}).issue,null)
 }
}
assert.equal(samspelParticipantResults({...engineSwap,metric:'calories'},{2:{erg:'1'}},{elapsed:60}).field,'erg')
assert.equal(samspelParticipantResults(engineSwap,{1:{erg:'1'}},{elapsed:0}).field,'erg')

import {samspelPairedEmom,pairedEmomConfig,pairedEmomComplete} from '../src/lib/samspel.js'
import {partnerEmomSlot,pairedEmomOpportunity,pairedEmomScheduleIssue,synchronTransportFormatSupported} from '../src/lib/synchronSchedule.js'
const front={...pairedEmomConfig(60,1080),tracks:['Bench press','Dips','Third movement']}
assert.equal(samspelPairedEmom(front),true)
assert.equal(samspelTemplateChoice('paired_emom',{format:'EMOM'}).collaboration,'you_go_i_go')
assert.equal(samspelTemplateChoice('paired_emom',{format:'AMRAP'}),null)
assert.equal(samspelDedicatedResults(front),true)
assert.equal(samspelIssue(front,{format:'EMOM',participation:'partner',collaboration:'you_go_i_go',items:front.tracks.map(name=>({name}))}),null)
assert.ok(pairedEmomScheduleIssue({durationSeconds:1020,intervalSeconds:60,exerciseCount:3}))
assert.deepEqual(Array.from({length:6},(_,i)=>partnerEmomSlot(i+1,3)).map(row=>[row.exerciseIndex,row.worker]),[[0,1],[0,2],[1,1],[1,2],[2,1],[2,2]])
for(const slot of [1,2])for(let i=0;i<3;i++)assert.equal(pairedEmomOpportunity(front,i,slot),3)
assert.equal(pairedEmomOpportunity(front,0,2,59),0)
assert.equal(pairedEmomOpportunity(front,0,2,61),1)
assert.deepEqual(samspelRotation(front,{elapsed:60,target:1080}).roles,['Kvile','Arbeid · Bench press'])
assert.deepEqual(samspelRotation(front,{elapsed:120,target:1080}).roles,['Arbeid · Dips','Kvile'])
assert.equal(samspelRotation(front,{elapsed:1080,target:1080}).nextSwitchSeconds,null)
const pairedInput={1:{'paired-0':'3','paired-1':'3','paired-2':'3','paired-reps-0':'18','paired-kg-0':'30'},2:{'paired-0':'3','paired-1':'3','paired-2':'3','paired-reps-0':'18','paired-kg-0':'20'}}
const pairedActual=samspelParticipantResults(front,pairedInput,{elapsed:1080})
assert.equal(pairedActual.issue,null)
assert.equal(pairedEmomComplete(front,pairedActual.rows,{elapsed:1080}),true)
assert.equal(pairedEmomComplete(front,pairedActual.rows,{elapsed:1079}),false)
assert.equal(pairedActual.rows[0].paired_load_kg[0],30)
assert.equal(pairedActual.rows[1].paired_load_kg[0],20)
assert.ok(samspelParticipantResults(front,pairedInput,{elapsed:60}).issue)
assert.deepEqual(samspelParticipantResults(front,{},{}).rows,[])
assert.equal(synchronTransportFormatSupported('Chipper'),true)
assert.equal(synchronTransportFormatSupported('EMOM'),false)
console.log('YGIG EMOM uses canonical Samspel clock and separate measured participant results')

const mixedPaired=samspelParticipantResults(front,{1:{level:'rx','paired-0':'3','paired-reps-0':'18'},2:{level:'foundation','paired-0':'2','paired-reps-0':'4'}},{elapsed:1080})
assert.equal(mixedPaired.issue,null)
assert.deepEqual(mixedPaired.rows.map(r=>r.prescription_level),['rx','foundation'])
assert.ok(samspelParticipantResults(front,{1:{level:'invented','paired-0':'1'}},{elapsed:1080}).issue)

import {pairedEmomClock} from '../src/lib/synchronSchedule.js'
assert.deepEqual(pairedEmomClock(front,0).current,{exerciseIndex:0,worker:1,resting:2})
assert.equal(pairedEmomClock(front,60).current.worker,2)
assert.equal(pairedEmomClock(front,120).current.exerciseIndex,1)
assert.equal(pairedEmomClock(front,1080).finished,true)
assert.equal(pairedEmomClock(front,1080).next,null)
assert.equal(pairedEmomClock(front,1080).remaining,0)
assert.equal(pairedEmomClock(front,2000).elapsed,1080)

import {partWorkPatch} from '../src/lib/partWorkIntent.js'
assert.equal(partWorkPatch({format:'Eigen økt',minutes:10},'quality').samspel.duration_seconds,600)
assert.equal(partWorkPatch({format:'Eigen økt',minutes:12.5},'recovery',4).samspel.duration_seconds,750)
assert.equal(samspelTemplateChoice('quality',{format:'AMRAP',duration:420}).config.duration_seconds,420)
assert.equal(samspelTemplateChoice('recovery',{format:'Eigen økt',duration:750}).config.duration_seconds,750)
assert.equal(partWorkPatch({format:'For Time',minutes:25,shared_cap_seconds:1500},'buyin_turns').scoreMode,'none')
