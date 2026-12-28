import test from 'node:test'
import assert from 'node:assert/strict'
import {partnerReceiptInput,partnerReceiptDraft,partnerTimeLabel} from '../src/lib/partnerLogShare.js'
test('no implicit personal results',()=>assert.deepEqual(partnerReceiptInput({status:'completed'}).value,{status:'completed',rounds:null,note:''}))
test('personal notes and actual round count',()=>assert.deepEqual(partnerReceiptInput({status:'incomplete',rounds:'2',note:' 9 kg medball '}).value,{status:'incomplete',rounds:2,note:'9 kg medball'}))
test('reject missing status and invalid quantities',()=>{for(const d of [{},{status:'completed',rounds:'-1'},{status:'completed',rounds:'1.2'},{status:'completed',note:'a'.repeat(2001)}])assert.ok(partnerReceiptInput(d).issue)})
test('prefill actual completed rounds without distance prompts',()=>{assert.deepEqual(partnerReceiptDraft({personal_draft:{status:'incomplete',rounds:2,conditioning_seconds:921}}),{status:'incomplete',rounds:'2',note:''});assert.equal(partnerTimeLabel(921),'15:21');assert.equal(partnerReceiptDraft({}).status,'')})
