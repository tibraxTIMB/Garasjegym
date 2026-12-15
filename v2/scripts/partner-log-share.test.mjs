import test from 'node:test'
import assert from 'node:assert/strict'
import {partnerReceiptInput,partnerTimeLabel} from '../src/lib/partnerLogShare.js'
test('no implicit personal results',()=>assert.deepEqual(partnerReceiptInput({status:'completed'}).value,{status:'completed',rounds:null,row:null,bike:null,note:''}))
test('separate machine distances and actual notes',()=>assert.deepEqual(partnerReceiptInput({status:'incomplete',rounds:'2',row:'1200',bike:'5000',note:' 9 kg medball '}).value,{status:'incomplete',rounds:2,row:1200,bike:5000,note:'9 kg medball'}))
test('reject missing status and invalid quantities',()=>{for(const d of [{},{status:'completed',row:'-1'},{status:'completed',rounds:'1.2'},{status:'completed',bike:'1000001'},{status:'completed',note:'a'.repeat(2001)}])assert.ok(partnerReceiptInput(d).issue)})
test('time is shared display only',()=>assert.equal(partnerTimeLabel(2100),'35:00'))
