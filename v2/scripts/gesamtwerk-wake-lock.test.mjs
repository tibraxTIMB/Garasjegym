import test from 'node:test'
import assert from 'node:assert/strict'
import {keepTrainingScreenAwake} from '../src/lib/trainingWakeLock.js'

const settle=async()=>{for(let i=0;i<8;i++)await Promise.resolve()}
test('visible workout reacquires wake lock after visibility changes during an in-flight release',async()=>{
 const doc=new EventTarget();doc.visibilityState='visible'
 const win=new EventTarget()
 const timers=new Map();let nextId=0
 win.setTimeout=(fn)=>{timers.set(++nextId,fn);return nextId}
 win.clearTimeout=id=>timers.delete(id)
 let resolveFirst,resolveRelease,requests=0
 const first=new EventTarget();first.released=false
 first.release=()=>new Promise(resolve=>{resolveRelease=()=>{first.released=true;resolve()}})
 const second=new EventTarget();second.released=false;second.release=async()=>{second.released=true}
 const nav={wakeLock:{request(){requests++;return requests===1?new Promise(resolve=>{resolveFirst=resolve}):Promise.resolve(second)}}}
 const statuses=[]
 const dispose=keepTrainingScreenAwake({nav,doc,win,onStatus:s=>statuses.push(s)})
 assert.equal(requests,1)
 doc.visibilityState='hidden';doc.dispatchEvent(new Event('visibilitychange'))
 resolveFirst(first);await settle()
 assert.equal(typeof resolveRelease,'function')
 doc.visibilityState='visible';doc.dispatchEvent(new Event('visibilitychange'))
 assert.equal(requests,1)
 resolveRelease();await settle()
 assert.equal(timers.size,1)
 const [id,fn]=timers.entries().next().value;timers.delete(id);fn();await settle()
 assert.equal(requests,2);assert.equal(statuses.at(-1),'active')
 dispose();await settle();assert.equal(second.released,true);assert.equal(timers.size,0)
})
test('unsupported screen wake lock does not schedule retries',()=>{
 const doc=new EventTarget();doc.visibilityState='visible'
 const win=new EventTarget();win.setTimeout=()=>{throw Error('unexpected timer')};win.clearTimeout=()=>{}
 const statuses=[];const dispose=keepTrainingScreenAwake({nav:{},doc,win,onStatus:s=>statuses.push(s)})
 assert.deepEqual(statuses,['unsupported']);dispose()
})
