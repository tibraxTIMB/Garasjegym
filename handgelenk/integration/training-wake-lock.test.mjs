import test from 'node:test';
import assert from 'node:assert/strict';
import {keepTrainingScreenAwake} from '../../v2/src/lib/trainingWakeLock.js';
const settle=async()=>{for(let i=0;i<8;i++)await Promise.resolve()};
function fixture(){
 const doc=new EventTarget();doc.visibilityState='visible';
 const win=new EventTarget();let serial=0;const timers=new Map();
 win.setTimeout=fn=>{timers.set(++serial,fn);return serial};win.clearTimeout=id=>timers.delete(id);
 const locks=[],status=[];let requests=0,fail=false,defer=null;
 const makeLock=()=>{const l=new EventTarget();l.released=false;l.release=async()=>{if(!l.released){l.released=true;l.dispatchEvent(new Event('release'))}};locks.push(l);return l};
 const nav={wakeLock:{request:async type=>{assert.equal(type,'screen');requests++;if(fail)throw Error('battery');if(defer)return defer;return makeLock()}}};
 return {doc,win,nav,locks,status,timers,makeLock,get requests(){return requests},fail:v=>fail=v,defer:v=>defer=v,start:()=>keepTrainingScreenAwake({nav,doc,win,onStatus:s=>status.push(s)}),hide:()=>{doc.visibilityState='hidden';doc.dispatchEvent(new Event('visibilitychange'))},show:()=>{doc.visibilityState='visible';doc.dispatchEvent(new Event('visibilitychange'))},retry:()=>{const f=[...timers.values()];timers.clear();f.forEach(fn=>fn())}};
}
test('visible workout retains screen lock; hide releases; return reacquires; finish releases',async()=>{
 const f=fixture(),stop=f.start();await settle();assert.equal(f.requests,1);assert.equal(f.status.at(-1),'active');
 f.win.dispatchEvent(new Event('focus'));await settle();assert.equal(f.requests,1);
 f.hide();await settle();assert.equal(f.locks[0].released,true);assert.equal(f.timers.size,0);
 f.show();await settle();assert.equal(f.requests,2);stop();await settle();assert.equal(f.locks[1].released,true);
 f.show();await settle();assert.equal(f.requests,2);
});
test('unexpected OS release and denial retry only on bounded timer while visible',async()=>{
 const f=fixture(),stop=f.start();await settle();await f.locks[0].release();assert.equal(f.timers.size,1);
 f.fail(true);f.retry();await settle();assert.equal(f.requests,2);assert.equal(f.status.at(-1),'unavailable');assert.equal(f.timers.size,1);
 f.fail(false);f.retry();await settle();assert.equal(f.status.at(-1),'active');stop();
});
test('late acquisition after ending workout is released, not leaked',async()=>{
 const f=fixture();let resolve;f.defer(new Promise(r=>resolve=r));const stop=f.start();stop();const lock=f.makeLock();resolve(lock);await settle();assert.equal(lock.released,true);assert.equal(f.timers.size,0);
});
test('unsupported browser reports unavailable capability without polling',async()=>{
 const f=fixture();delete f.nav.wakeLock;const stop=f.start();await settle();assert.equal(f.status.at(-1),'unsupported');assert.equal(f.timers.size,0);stop();
});
