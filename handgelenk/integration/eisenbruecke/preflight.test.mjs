import test from 'node:test'
import assert from 'node:assert/strict'
import {preflightJobs} from './preflight.mjs'
const owner='10000000-0000-4000-8000-000000000001'
const job={owner,logId:'a'}
test('batch is read-only, strips approvals and does not expose raw payloads',async()=>{
 let writes=0
 const result=await preflightJobs({jobs:[job],owner,transport:{write:()=>writes++},journal:{reserve:()=>writes++},runner:async({transport,journal,approvedFingerprint})=>{
  assert.equal(transport.write,undefined);assert.equal(approvedFingerprint,undefined);assert.equal(await journal.reserve({}),false)
  return {status:'preview',activityId:'12',approval:'secret',sets:[{weight:20}],automatic:true}
 }})
 assert.equal(writes,0);assert.equal(result.results[0].status,'preview');assert.equal(result.results[0].automatic,true);assert.equal(result.results[0].approval,undefined);assert.equal(result.results[0].sets,undefined)
})
test('rejects oversized batches and skips foreign owner and duplicate jobs',async()=>{
 let calls=0
 const args={owner,transport:{},journal:{},runner:async()=>{calls++;return {status:'not-found'}}}
 await assert.rejects(preflightJobs({...args,jobs:Array(9).fill(job)}))
 const r=await preflightJobs({...args,jobs:[job,job,{logId:'b',owner:'other'},{...job,logId:'c'}]})
 assert.deepEqual(r.results.map(x=>x.status),['duplicate-job','duplicate-job','invalid-job','not-found']);assert.equal(calls,1)
})
test('read failure is isolated and does not expose exception text',async()=>{
 const r=await preflightJobs({owner,jobs:[job,{...job,logId:'b'}],transport:{},journal:{},runner:async({job})=>{if(job.logId==='a')throw Error('private token');return {status:'verified-existing',activityId:'12'}}})
 assert.equal(r.results[0].status,'preflight-error');assert.equal(r.results[1].status,'verified-existing');assert.equal(JSON.stringify(r).includes('private token'),false)
})
