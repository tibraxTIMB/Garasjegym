import assert from 'node:assert/strict'
import test from 'node:test'
import {choiceHost,installDialogLayers,topDialog} from '../src/lib/dialogLayers.js'

test('native dialog takes priority over fullscreen and body',()=>{
 const dialog={},body={},fullscreenElement={}
 globalThis.document={body,fullscreenElement}
 assert.equal(choiceHost({closest:()=>dialog}),dialog)
 assert.equal(choiceHost(null),fullscreenElement)
 document.fullscreenElement=null
 assert.equal(choiceHost(null),body)
 delete globalThis.document
})

test('last opened layer wins independent of DOM order and restores previous layer',()=>{
 let notify
 globalThis.MutationObserver=class{constructor(fn){notify=fn}observe(){}disconnect(){}}
 globalThis.getComputedStyle=()=>({position:'fixed',visibility:'visible'})
 globalThis.window={addEventListener(){},removeEventListener(){}}
 globalThis.document={body:{nodeType:1,matches:()=>false,querySelectorAll:()=>[]}}
 const dispose=installDialogLayers()
 function sheet(api=true){
  const attrs=new Set()
  const dialog={nodeType:1,isConnected:true,hidden:false,getClientRects:()=>[1],matches:s=>s.includes('aria-modal'),querySelectorAll:()=>[],closest:()=>null}
  const cover={...dialog,matches:s=>s.includes('backdrop')||s===':popover-open'&&cover.open,
   style:{getPropertyValue:()=>'',getPropertyPriority:()=>'',setProperty:(_,v)=>cover.z=v,removeProperty:()=>delete cover.z},
   querySelectorAll:()=>[dialog],contains:d=>d===dialog,
   setAttribute:k=>attrs.add(k),removeAttribute:k=>attrs.delete(k),hasAttribute:k=>attrs.has(k),
   showPopover:api?()=>cover.open=true:undefined,hidePopover:()=>cover.open=false}
  notify([{addedNodes:[cover]}])
  return {dialog,cover,close(){cover.isConnected=dialog.isConnected=false;notify([{addedNodes:[]}])}}
 }
 try{
  const a=sheet(),b=sheet(),c=sheet()
  assert.equal(topDialog([c.dialog,b.dialog,a.dialog]),c.dialog)
  assert.equal(c.cover.open,true)
  c.close()
  assert.equal(c.cover.open,false)
  assert.equal(topDialog([b.dialog,a.dialog]),b.dialog)
  b.close()
  const fallback=sheet(false)
  assert.ok(Number(fallback.cover.z)>1300)
  fallback.close()
  assert.equal(topDialog([a.dialog]),a.dialog)
  a.close()
  assert.equal(topDialog([]),undefined)
 }finally{
  dispose()
  for(const key of ['document','window','getComputedStyle','MutationObserver'])delete globalThis[key]
 }
})
