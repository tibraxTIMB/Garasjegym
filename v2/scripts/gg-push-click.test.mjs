import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
const code=readFileSync(new URL('../public/sw.js',import.meta.url),'utf8')
const id='12345678-1234-1234-1234-123456789abc'
function worker(windows=[]){
 const events={},opened=[],shown=[]
 const self={addEventListener:(name,fn)=>events[name]=fn,clients:{matchAll:async()=>windows,openWindow:u=>opened.push(u)},registration:{showNotification:(title,o)=>shown.push({title,...o})}}
 vm.runInNewContext(code,{self,URL})
 const click=async assignment=>{let pending;events.notificationclick({notification:{data:{assignment},close(){}},waitUntil:p=>pending=p});await pending}
 return {events,shown,opened,click}
}
test('start in new window with an opaque assignment ID only',async()=>{
 const {events,shown,opened,click}=worker()
 events.push({data:{json:()=>({assignment:id})},waitUntil(){}})
 assert.equal(shown[0].data.assignment,id)
 await click(id)
 assert.deepEqual(opened,['/Garasjegym/?ggWod='+id])
 await click('https://example.org')
 assert.equal(opened.length,1)
})
test('focus existing GG without reloading active workouts',async()=>{
 let message
 const {opened,click}=worker([{url:'https://example.org/Garasjegym/',focus:async()=>{},postMessage:m=>{message=m}}])
 await click(id)
 assert.equal(message.id,id)
 assert.equal(opened.length,0)
})
