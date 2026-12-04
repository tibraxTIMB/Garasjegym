import test from 'node:test'
import assert from 'node:assert/strict'
import {checkGarminPreflight} from '../../../v2/src/lib/eisenbrueckeJob.js'
const code='a'.repeat(64),jobs=[{logId:'one'}]
test('browser requests only read-only endpoint and validates ordered job identity',async()=>{
 const old=globalThis.fetch
 try{
  globalThis.fetch=async(url,opts)=>{
   assert.equal(url,'http://127.0.0.1:47839/v1/preflight')
   assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error')
   assert.deepEqual(JSON.parse(opts.body),{jobs});assert.equal(opts.headers['X-GG-Bridge'],code)
   return Response.json({mode:'read-only',results:[{logId:'one',status:'not-found',message:'Ventar'}]})
  }
  assert.equal((await checkGarminPreflight(code,jobs))[0].status,'not-found')
  globalThis.fetch=async()=>Response.json({mode:'read-only',results:[{logId:'other',status:'preview',message:'Klar'}]})
  await assert.rejects(checkGarminPreflight(code,jobs),/Uventa/)
  await assert.rejects(checkGarminPreflight('invalid',jobs))
 }finally{globalThis.fetch=old}
})
