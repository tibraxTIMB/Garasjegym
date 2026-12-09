import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'
import vm from 'node:vm'
const read=name=>readFileSync(new URL('../source/'+name,import.meta.url),'utf8')
const app=read('HandgelenkApp.mc'),draw=read('Zifferblatt.mc')
const code=read('HgActaReview.mc').replace(/"([a-z]+)"=>/g,'"$1":').replace(/\.size\(\)/g,'.length')
const ctx=vm.createContext()
vm.runInContext('String.prototype.equals=function(value){return String(this)===value};'+code,ctx)
const call=(name,...args)=>{
 ctx.args=JSON.stringify(args)
 return JSON.parse(vm.runInContext('JSON.stringify('+name+'(...JSON.parse(args)))',ctx))
}

test('overview browsing counts only existing workout parts and safe local pages',()=>{
 assert.equal(call('hgActaReviewPageCount',false,{parts:[{},{}]}),2)
 assert.equal(call('hgActaReviewPageCount',true,null),2)
 assert.equal(call('hgActaReviewPageCount',true,{parts:[{id:'warm'},{id:'work'},{id:'finish'}]}),5)
 assert.match(app,/else if\(screen==29\)\{var pages=reviewPageCount\(\);reviewPage=\(reviewPage\+delta\+pages\)%pages;\}/)
 assert.match(draw,/v\.reviewPage-2/)
 assert.match(draw,/hgActaReviewPartData\(part,v\.program\.results,partNo\)/)
})

test('completed, time cap, partial, skipped, and missing parts are not conflated',()=>{
 const part={id:'work',mode:0}
 const r={id:'work',elapsed:120,sets:[{}],rounds:0,extra:0}
 for(const [status,label] of [['completed','Fullført'],['time_cap','Tidsgrense nådd'],['stopped','Stoppa'],['incomplete','Ufullført'],['interrupted','Ufullført'],['skipped','Hoppa over']]){
  const info=call('hgActaReviewPartData',part,[{...r,status}],0)
  assert.equal(info.status,label)
  assert.equal(info.sets,1)
  assert.equal(info.rounds,status==='skipped'?null:0)
 }
 for(const [results,index] of [[[],0],[[{...r,id:'other'}],0],[[r],-1],[[r],1]])assert.deepEqual(call('hgActaReviewPartData',part,results,index),{status:'Ikkje registrert',elapsed:null,sets:0,rounds:null,extra:null})
 assert.deepEqual(call('hgActaReviewPartData',{...part,mode:6},[{...r,status:'completed',rounds:20,extra:11}],0),{status:'Fullført',elapsed:120,sets:1,rounds:null,extra:null})
})

test('only labelled Save can commit; browsing does not invoke set editor or result writes',()=>{
 assert.match(draw,/Ufullført kladd":"Resultatkladd/)
 assert.match(draw,/var values=\[saveLabel,"Detaljar","Forkast"\]/)
 assert.match(app,/if\(screen==20\)\{if\(reviewChoice==2\)\{askDiscard\(\);\}else if\(reviewChoice==1\)\{openReviewDetails\(\);\}else\{reviewSaveAction\(\);\}/)
 assert.match(app,/if\(screen==29\)\{if\(reviewPage==0&&canReviewSets\(\)\)\{openReviewSets\(\);\}else\{closeReviewDetails\(\);\}/)
 assert.doesNotMatch(code,/checkpoint|fit\.finish|addReviewSets|save[A-Z]|Garmin/)
})
