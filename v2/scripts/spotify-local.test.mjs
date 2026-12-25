import test from 'node:test'
import assert from 'node:assert/strict'
import {supportsLocal,localSession,targetPlayer} from '../src/lib/spotifyLocal.js'

test('old grants need consent and cannot silently claim streaming',()=>{
  assert.equal(supportsLocal({scope:'user-read-private'}),false)
  assert.equal(supportsLocal({scope:'user-read-private streaming user-read-email'}),true)
})
test('one browser player per session, gesture activation, clean disconnect',async()=>{
  let connects=0,activations=0,disposed=0
  class Player {
    addListener(name,fn){this[name]=fn}
    connect(){connects++;this.ready({device_id:'here'});return true}
    activateElement(){activations++}
    disconnect(){disposed++}
  }
  const s=localSession(async()=>'',()=>assert.fail(),async()=>Player)
  assert.equal(await s.ready(false),'here')
  assert.equal(activations,0)
  assert.equal(await s.ready(),'here')
  assert.equal(activations,1)
  assert.equal(connects,1)
  s.dispose()
  assert.equal(disposed,1)
  await assert.rejects(s.ready())
})
test('no devices needed, only the requested player may receive a transfer',async()=>{
  let active=null, transfers=0
  const request=async(path,opts)=>{
    assert.equal(path,'/me/player')
    if(opts){
      assert.deepEqual(JSON.parse(opts.body),{device_ids:['here'],play:false})
      transfers++
      active={device:{id:'here',is_active:true}}
    }else return active
  }
  const play=()=>targetPlayer(request,'here',true,()=>true,async()=>{})
  assert.equal(await play(),'here')
  assert.equal(await play(),'here')
  assert.equal(transfers,1)
})
test('do not move a remote session on skip or after account change',async()=>{
  let valid=true
  const request=async(path,opts)=>{assert.ok(!opts);valid=false;return {device:{id:'other',is_active:true}}}
  await assert.rejects(targetPlayer(request,'here',false,()=>true))
  valid=true
  await assert.rejects(targetPlayer(request,'here',true,()=>valid))
})
