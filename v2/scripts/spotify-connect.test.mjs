import test from 'node:test'
import assert from 'node:assert/strict'
import {controlWebView,connectDevices,connectPreference,connectTarget,sendPlayback} from '../src/lib/spotifyConnect.js'
const a={id:'a',name:'Tablet',is_active:true,volume_percent:33}
const b={id:'b',name:'Phone',is_active:false}
const state=(device=a,playing=true)=>({device,is_playing:playing,item:{uri:'spotify:track:fixture'}})
test('GG Control uses Connect and preferences are scoped to both accounts',()=>{
  assert.equal(controlWebView('Webview GGControl/2.6'),true)
  assert.equal(controlWebView('Webview GGControl/2.5'),true)
  assert.equal(controlWebView('Firefox'),false)
  assert.notEqual(connectPreference('a','b'),connectPreference('a','c'))
  assert.notEqual(connectPreference('a','b'),connectPreference('b','b'))
  assert.equal(connectPreference('a',null),'')
})
test('only one active, unrestricted endpoint may be selected automatically',()=>{
  assert.equal(connectTarget([a,b]).id,'a')
  assert.equal(connectTarget([b]),null)
  assert.equal(connectTarget([{...a,is_restricted:true},b]),null)
  assert.equal(connectTarget([a,{...b,is_active:true}]),null)
  assert.equal(connectTarget([{...a,name:'GarasjeGym · denne eininga'}]),null)
  assert.equal(connectTarget([a,b],'b').id,'b')
  assert.equal(connectTarget([a,b],'gone'),null)
})
test('current playback wins over older list, preserves mute and rejects revoked controls',()=>{
  const combined=connectDevices({availableDevices:[a,b],playback:state({...b,is_active:true,volume_percent:0})})
  assert.equal(connectTarget(combined).id,'b')
  assert.equal(connectTarget(combined).volume_percent,0)
  assert.equal(connectTarget(connectDevices({availableDevices:[a,b],playback:state({...a,is_restricted:true})})),null)
})
function fake({status=404,device=a,fail=false,initial=false,valid=()=>true}={}){
  const writes=[],received=[]
  const request=async(path,opt)=>{
    if(opt){
      writes.push([path,opt])
      if(fail)throw Error('Network')
      if(status&&writes.length===1)throw Object.assign(Error('Spotify'),{status})
    }else if(path.endsWith('devices'))return {devices:[device]}
    else return state(device,initial||writes.length>1)
  }
  return {writes,received,run:(action='play')=>sendPlayback({request,id:a.id,action,valid,update:x=>received.push(x),wait:async()=>{}})}
}
test('retry a rejected play once for the same active ID after checking playback',async()=>{
  const f=fake()
  await f.run()
  assert.equal(f.writes.length,2)
  assert.ok(f.writes.every(([p])=>p==='/me/player/play?device_id=a'))
  const already=fake({initial:true})
  await already.run()
  assert.equal(already.writes.length,1)
})
test('never replay non-idempotent commands, network timeouts or acknowledged playback',async()=>{
  for(const action of ['next','previous','pause']){
    const f=fake()
    await assert.rejects(f.run(action))
    assert.equal(f.writes.length,1)
  }
  for(const opts of [{status:204},{status:0},{fail:true},{status:429},{device:{...b,is_active:true}},{device:{...a,is_restricted:true}}]){
    const f=fake(opts)
    await assert.rejects(f.run())
    assert.equal(f.writes.length,1)
  }
})
test('a user/device change prevents further writes',async()=>{
  const f=fake({valid:()=>false})
  await assert.rejects(f.run())
  assert.equal(f.writes.length,0)
})
