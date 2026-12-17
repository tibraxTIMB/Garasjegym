import test from 'node:test';
import assert from 'node:assert/strict';
import {readDualwerkSession,dualwerkPresentation,dualwerkTerminal,dualwerkLaunchState} from '../src/lib/dualwerk-view.js';
const r={id:'test',title:'Eber Donner',partTitle:'EMOM',format:'EMOM',fresh:true,ageMs:500,canDetach:false,snapshot:{seq:2,revision:2,state:'running',displaySeconds:42,rounds:1,sets:3,pulse:142}};
test('UI rejects partial or invalid responses rather than unlocking mobile training',()=>{
 assert.equal(readDualwerkSession({session:null}),null);assert.equal(readDualwerkSession({session:r}),r);
 for(const x of [{},{session:{}},{session:{...r,ageMs:-1}},{session:{...r,snapshot:{...r.snapshot,displaySeconds:-1}}},{session:{...r,snapshot:{...r.snapshot,state:'unknown'}}}])assert.throws(()=>readDualwerkSession(x),/Invalid relay/);
});
test('UI hides stale and failed pulse without inventing timer or count values',()=>{
 assert.deepEqual(dualwerkPresentation(r,{now:10000,received:10000,failed:false}),{age:500,fresh:true,pulse:142});
 assert.deepEqual(dualwerkPresentation(r,{now:22000,received:10000,failed:false}),{age:12500,fresh:false,pulse:null});
 assert.equal(dualwerkPresentation(r,{now:10000,received:10000,failed:true}).pulse,null);
 assert.ok(dualwerkTerminal('detached'));assert.equal(r.snapshot.displaySeconds,42);
});

test('paired member chooses before local start; active watch always wins, unpaired member stays unchanged',()=>{
 assert.equal(dualwerkLaunchState({active:false,sawActive:false,paired:true}),'choice');
 assert.equal(dualwerkLaunchState({active:false,sawActive:false,paired:false}),'none');
 assert.equal(dualwerkLaunchState({active:true,sawActive:false,paired:false}),'active');
 assert.equal(dualwerkLaunchState({active:false,sawActive:true,paired:true}),'none');
});

import {dualwerkMonotonicNow,dualwerkDisplaySeconds} from '../src/lib/dualwerk-view.js'
import {readFileSync} from 'node:fs'
test('mobile clock uses monotonic local time and does not depend on wall-clock adjustments',()=>{
 const first=dualwerkMonotonicNow()
 const original=Date.now
 try{
  Date.now=()=>0
  const second=dualwerkMonotonicNow()
  Date.now=()=>Number.MAX_SAFE_INTEGER
  const third=dualwerkMonotonicNow()
  assert.ok(second>=first&&third>=second&&third-first<1000)
 }finally{Date.now=original}
 const source=readFileSync(new URL('../src/components/DualwerkView.jsx',import.meta.url),'utf8')
 assert.doesNotMatch(source,/Date\.now\(/)
 assert.match(source,/let lastPoll=-Infinity/)
 assert.match(source,/const receipt=dualwerkMonotonicNow\(\);setCurrent\(next\);setReceived\(responseAt\);setNow\(receipt\)/)
 const snapshot={...r,snapshot:{...r.snapshot,direction:'down'}}
 assert.equal(dualwerkDisplaySeconds(snapshot,{now:2200,received:1000,failed:false}),41)
 assert.equal(dualwerkDisplaySeconds(snapshot,{now:900,received:1000,failed:false}),42)
})

import {dualwerkWithTransit} from '../src/lib/dualwerk-view.js'
test('late relay response cannot rejuvenate stale contact; display uses bounded estimate',()=>{
 const snapshot={...r,ageMs:10000,snapshot:{...r.snapshot,direction:'down'}}
 const delayed=dualwerkWithTransit(snapshot,1000,3500)
 assert.equal(dualwerkPresentation(delayed,{now:3500,received:3500,failed:false}).fresh,false)
 assert.equal(dualwerkPresentation(delayed,{now:3500,received:3500,failed:false}).pulse,null)
 assert.equal(dualwerkDisplaySeconds(delayed,{now:3500,received:3500,failed:false}),42)
 const prompt=dualwerkWithTransit({...snapshot,ageMs:1000},1000,1800)
 assert.equal(dualwerkPresentation(prompt,{now:1800,received:1800,failed:false}).age,1800)
 assert.equal(dualwerkDisplaySeconds(prompt,{now:2400,received:1800,failed:false}),40)
 assert.equal(dualwerkWithTransit(null,1000,2000),null)
 assert.throws(()=>dualwerkWithTransit(snapshot,2000,1000),/Invalid local relay timing/)
})
test('offline and visibility changes invalidate in-flight contact before rechecking',()=>{
 const source=readFileSync(new URL('../src/components/DualwerkView.jsx',import.meta.url),'utf8')
 assert.match(source,/dualwerkWithTransit\(readDualwerkSession\(value\),sent,responseAt\)/)
 assert.match(source,/const recheckContact=\(\)=>\{responseFence.current\+\+;controller\?\.abort\(\);setFailed\(true\);lastPoll=-Infinity/)
 for(const event of ['online','offline']){
  assert.ok(source.includes("window.addEventListener('"+event+"',recheckContact)"))
  assert.ok(source.includes("window.removeEventListener('"+event+"',recheckContact)"))
 }
 assert.match(source,/if\(busy\|\|disposed\|\|commandLock.current\|\|document.visibilityState==='hidden'\|\|navigator.onLine===false\)return/)
})

import {dualwerkControlAction,dualwerkCommandNotice} from '../src/lib/dualwerk-view.js'
test('remote control needs fresh allowed action and exact command acknowledgement',()=>{
 const running={...r,snapshot:{...r.snapshot,allowed:['pause']}}
 const timing={now:10000,received:10000,failed:false}
 assert.equal(dualwerkControlAction(running,timing),'pause')
 assert.equal(dualwerkControlAction(running,{...timing,failed:true}),null)
 assert.equal(dualwerkControlAction(running,{...timing,now:24000}),null)
 for(const status of ['pending','delivered','uncertain'])assert.equal(dualwerkControlAction({...running,command:{status}},timing),null)
 assert.equal(dualwerkControlAction({...running,snapshot:{...running.snapshot,state:'paused',allowed:['resume']}},timing),'resume')
 assert.equal(dualwerkControlAction({...running,snapshot:{...running.snapshot,state:'review'}},timing),null)
 assert.equal(dualwerkControlAction({...running,snapshot:{...running.snapshot,allowed:['register']}},timing),null)
 const request={sessionId:running.id,commandId:'cmd-a'}
 assert.match(dualwerkCommandNotice({...running,command:{id:'cmd-b',status:'applied'}},request),/Ikkje stadfesta/)
 assert.equal(dualwerkCommandNotice({...running,command:{id:'cmd-a',status:'applied'}},request),'Stadfesta på klokka')
 assert.equal(dualwerkCommandNotice({...running,command:{id:'cmd-a',status:'delivered'}},request),'Ventar på stadfesting')
})

import {dualwerkControlActions} from '../src/lib/dualwerk-view.js'
test('AMRAP round button only appears when explicitly offered by a fresh round-relevant watch',()=>{
 const running={...r,roundsRelevant:true,snapshot:{...r.snapshot,allowed:['pause','register']}}
 const timing={now:10000,received:10000,failed:false}
 assert.deepEqual(dualwerkControlActions(running,timing),['register','pause'])
 assert.deepEqual(dualwerkControlActions({...running,roundsRelevant:false},timing),['pause'])
 assert.deepEqual(dualwerkControlActions(running,{...timing,failed:true}),[])
 assert.deepEqual(dualwerkControlActions({...running,command:{status:'delivered'}},timing),[])
 assert.deepEqual(dualwerkControlActions({...running,snapshot:{...running.snapshot,state:'paused',allowed:['resume','register']}},timing),['resume'])
})

test('shared next and early-finish controls are available for all supported modes only with explicit fresh watch permission',()=>{
 const timing={now:10000,received:10000,failed:false}
 for(const format of ['AMRAP','EMOM','Tabata','Interval','For Time','Chipper','Eigen økt','Strength']){
  const running={...r,format,snapshot:{...r.snapshot,allowed:['pause','finish']}}
  assert.deepEqual(dualwerkControlActions(running,timing),['pause','finish'])
  assert.deepEqual(dualwerkControlActions({...running,snapshot:{...running.snapshot,state:'paused',allowed:['resume','finish']}},timing),['resume','finish'])
  const transition={...running,snapshot:{...running.snapshot,state:'transition',allowed:['next']}}
  assert.deepEqual(dualwerkControlActions(transition,timing),['next'])
  assert.deepEqual(dualwerkControlActions({...transition,snapshot:{...transition.snapshot,allowed:[]}},timing),[])
  assert.deepEqual(dualwerkControlActions(transition,{...timing,failed:true}),[])
  assert.deepEqual(dualwerkControlActions({...transition,snapshot:{...transition.snapshot,state:'review'}},timing),[])
 }
 const source=readFileSync(new URL('../src/components/DualwerkView.jsx',import.meta.url),'utf8')
 assert.match(source,/action==='finish'&&!window\.confirm/)
 assert.match(source,/Start neste del/)
})

import {dualwerkPerformedSet} from '../src/lib/dualwerk-view.js'
test('set registration requires actual input and a current exercise revision',()=>{
 const current={...r,setExercise:'Bench press',snapshot:{...r.snapshot,allowed:['set','pause'],setTarget:'0-0'}}
 const d={sessionId:r.id,revision:r.snapshot.revision,key:'0-0',reps:'4',kg:'22.5',unknown:false}
 assert.deepEqual(dualwerkPerformedSet(current,d),{key:'0-0',reps:4,kgQuarter:90})
 assert.deepEqual(dualwerkPerformedSet(current,{...d,kg:'0'}),{key:'0-0',reps:4,kgQuarter:0})
 assert.deepEqual(dualwerkPerformedSet(current,{...d,kg:'',unknown:true}),{key:'0-0',reps:4,kgQuarter:-1})
 for(const x of [{reps:''},{kg:''},{kg:'22.3'},{reps:'0'},{key:'0-1'},{revision:1},{sessionId:'other'}])assert.equal(dualwerkPerformedSet(current,{...d,...x}),null)
 const timing={now:10000,received:10000,failed:false}
 assert.deepEqual(dualwerkControlActions(current,timing),['set','pause'])
 assert.deepEqual(dualwerkControlActions({...current,setExercise:null},timing),['pause'])
})

import {dualwerkCanRecover,dualwerkRecoveryId} from '../src/lib/dualwerk-view.js'
test('lost receipt recovery is explicit and tied to current command, revision and fresh contact',()=>{
 const timing={now:10000,received:10000,failed:false}
 const current={...r,command:{id:'cmd-a',status:'uncertain',recoverable:true},snapshot:{...r.snapshot,allowed:['pause']}}
 const token={sessionId:r.id,commandId:'cmd-a',revision:r.snapshot.revision}
 assert.equal(dualwerkCanRecover(current,timing),true)
 assert.deepEqual(dualwerkControlActions(current,timing),[])
 assert.deepEqual(dualwerkControlActions(current,timing,token),['pause'])
 assert.equal(dualwerkRecoveryId(current,timing,token),'cmd-a')
 for(const x of [{sessionId:'another'},{commandId:'cmd-b'},{revision:1}])assert.deepEqual(dualwerkControlActions(current,timing,{...token,...x}),[])
 assert.deepEqual(dualwerkControlActions(current,{...timing,failed:true},token),[])
 assert.deepEqual(dualwerkControlActions({...current,command:{...current.command,recoverable:false}},timing,token),[])
 const source=readFileSync(new URL('../src/components/DualwerkView.jsx',import.meta.url),'utf8')
 assert.match(source,/recoveryCommandId\?\{recoveryCommandId\}/)
 assert.match(source,/opna fjernstyringa att utan å gjenta førre kommando/)
})


import {dualwerkBlocksLocal} from '../src/lib/dualwerk-view.js'
test('paired idle watch never blocks the normal mobile workout; explicit waiting or active watch still does',()=>{
 const actor='member-a';const gate=(state,memberId=actor,eligible=true)=>dualwerkBlocksLocal({eligible,actor,presence:{state,memberId}});
 for(const state of ['none','choice'])assert.equal(gate(state),false,state)
 for(const state of ['checking','waiting','active','unavailable',undefined])assert.equal(gate(state),true,state)
 assert.equal(gate('choice','other'),true);assert.equal(gate('active',actor,false),false)
 assert.equal(dualwerkBlocksLocal({eligible:true,actor,presence:null}),true)
 const app=readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8');assert.match(app,/dualGate=dualwerkBlocksLocal\(/)
 const nav=readFileSync(new URL('../src/components/AppMobileNavigation.jsx',import.meta.url),'utf8')
 // The central action is one of the mapped native buttons, not a renderer-specific wrapper.
 for(const list of ['CUSTOMER_IDS','STAFF_IDS']){
  const declared=nav.match(new RegExp(`const ${list}\\s*=\\s*\\[([^\\]]*)\\]`))?.[1]
  assert.ok(declared?.split(',').map(id=>id.trim()).includes("'trening'"),`${list} includes normal training`)
 }
 assert.match(nav,/\(staff\s*\?\s*STAFF_IDS\s*:\s*CUSTOMER_IDS\)\.map\(/)
 assert.match(nav,/const destinations\s*=\s*last\s*\?\s*\[\.\.\.primary,\s*last\]\s*:\s*primary/)
 assert.match(nav,/destinations\.map\(item\s*=>\s*\{[\s\S]*?return\s*\(\s*<button\s+key=\{item\.id\}\s+type="button"\s+className=\{[^\n]*item\.id\s*===\s*'trening'[^\n]*app-mobile-nav-item--start/)
 assert.match(nav,/onClick=\{\(\)\s*=>\s*\{[^\n]*onNavigate\?\.\(item\.id\)/)
})

import {watchAddonEnabled,saveWatchAddon,watchAddonEligible} from '../src/lib/dualwerk-view.js'
test('watch addition is opt-in per account and manual entry bypasses discovery',()=>{
 const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
 assert.equal(watchAddonEnabled('a',storage),false);assert.equal(saveWatchAddon('a',true,storage),true);assert.equal(watchAddonEnabled('a',storage),true);assert.equal(watchAddonEnabled('b',storage),false);assert.equal(saveWatchAddon('a',false,storage),true);assert.equal(watchAddonEnabled('a',storage),false);assert.equal(saveWatchAddon('',true,storage),false);
 assert.equal(watchAddonEligible({enabled:true,manual:true}),false);assert.equal(watchAddonEligible({enabled:true,manual:false}),true);assert.equal(watchAddonEligible({enabled:false,manual:false}),false);
 for(const flag of ['manual','retrospective','groupResult','resultEntryOpen'])assert.equal(watchAddonEligible({enabled:true,[flag]:true}),false,flag)
 const app=readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8')
 const call=app.match(/watchAddonEligible\(\{([^}]*)\}\)/)?.[1]
 assert.ok(call,'App uses the tested watch opt-in gate')
 for(const binding of ['enabled:watchAddon','manual:quickManualEntry','retrospective:launchRetrospective','groupResult:launchClassResult','resultEntryOpen:timerSnapshot.manualEntryOpen'])assert.ok(call.split(',').map(x=>x.trim()).includes(binding),binding)
 const training=readFileSync(new URL('../src/components/Training.jsx',import.meta.url),'utf8');assert.match(training,/manualEntryOpen:manualEntry\|\|mode==='retro-choose'/);
})
