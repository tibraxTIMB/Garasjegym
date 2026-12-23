import test from 'node:test'
import assert from 'node:assert/strict'
import { chooseSpotifyDevice, isUsableSpotifyDevice, spotifyErrorMessage, readSpotifyDeviceState } from '../src/lib/spotifyDevices.js'
import { clearSpotifyOAuthSession, readSpotifyOAuthSession, writeSpotifyOAuthSession } from '../src/lib/spotifyOAuthStorage.js'
import { shouldDiscardSpotifyRefreshToken, spotifyRefreshErrorMessage } from '../src/lib/spotifyTokens.js'

test('Spotify devices include tablets, computers and speakers', () => {
  for (const type of ['Smartphone','Tablet','Computer','Speaker','TV']) {
    assert.equal(isUsableSpotifyDevice({id:type,type,is_restricted:false}), true, type)
  }
})

test('restricted and unidentified Spotify devices are excluded', () => {
  assert.equal(isUsableSpotifyDevice({id:'restricted',type:'Speaker',is_restricted:true}), false)
  assert.equal(isUsableSpotifyDevice({type:'Tablet',is_restricted:false}), false)
  assert.equal(isUsableSpotifyDevice(null), false)
})

test('Spotify device selection keeps the current choice when it is still available', () => {
  const devices = [
    {id:'speaker',type:'Speaker',is_active:true,is_restricted:false},
    {id:'tablet',type:'Tablet',is_active:false,is_restricted:false},
  ]
  assert.equal(chooseSpotifyDevice(devices,'tablet'),'tablet')
})

test('Spotify device selection falls back to active, then first available device', () => {
  assert.equal(chooseSpotifyDevice([
    {id:'first',is_active:false,is_restricted:false},
    {id:'active',is_active:true,is_restricted:false},
  ],'missing'),'active')
  assert.equal(chooseSpotifyDevice([{id:'first',is_restricted:false}],'missing'),'first')
  assert.equal(chooseSpotifyDevice([], 'missing'),'')
})


test('Spotify API errors explain common recovery steps', () => {
  assert.match(spotifyErrorMessage(401), /Kople frå og til/)
  assert.match(spotifyErrorMessage(403), /Premium/)
  assert.match(spotifyErrorMessage(403, {error:{message:'Premium required'}}), /Premium-abonnement/)
  assert.match(spotifyErrorMessage(404), /oppdater einingslista/)
  assert.match(spotifyErrorMessage(429, {}, '12'), /12 sekund/)
  assert.equal(spotifyErrorMessage(500, {error:{message:'Serverfeil'}}), 'Serverfeil')
})


test('Spotify OAuth session helpers store, read and clear PKCE values', () => {
  const values = new Map()
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  }
  assert.equal(writeSpotifyOAuthSession(storage, 'state', 'verifier', 'state-value', 'verifier-value'), true)
  assert.deepEqual(readSpotifyOAuthSession(storage, 'state', 'verifier'), {
    state: 'state-value',
    verifier: 'verifier-value',
  })
  assert.equal(clearSpotifyOAuthSession(storage, 'state', 'verifier'), true)
  assert.deepEqual(readSpotifyOAuthSession(storage, 'state', 'verifier'), {state:'',verifier:''})
})

test('Spotify OAuth session helpers fail safely when browser storage is blocked', () => {
  const blocked = {
    getItem: () => { throw new Error('blocked') },
    setItem: () => { throw new Error('blocked') },
    removeItem: () => { throw new Error('blocked') },
  }
  assert.deepEqual(readSpotifyOAuthSession(blocked, 'state', 'verifier'), {state:'',verifier:''})
  assert.equal(writeSpotifyOAuthSession(blocked, 'state', 'verifier', 's', 'v'), false)
  assert.equal(clearSpotifyOAuthSession(blocked, 'state', 'verifier'), false)
})


test('only an explicit invalid_grant response discards a Spotify refresh token', () => {
  assert.equal(shouldDiscardSpotifyRefreshToken(400, {error:'invalid_grant'}), true)
  assert.equal(shouldDiscardSpotifyRefreshToken(400, {error:'invalid_client'}), false)
  assert.equal(shouldDiscardSpotifyRefreshToken(401, {error:'invalid_grant'}), false)
  assert.equal(shouldDiscardSpotifyRefreshToken(429, {error:'rate_limited'}), false)
  assert.equal(shouldDiscardSpotifyRefreshToken(500, {error:'server_error'}), false)
})

test('Spotify refresh errors distinguish reauthorization from temporary failures', () => {
  assert.match(spotifyRefreshErrorMessage(400, {error:'invalid_grant'}), /Kople til på nytt/)
  assert.match(spotifyRefreshErrorMessage(429, {error:'rate_limited'}), /rate_limited/)
  assert.match(spotifyRefreshErrorMessage(503, {}), /Prøv igjen om litt/)
})

test('device discovery preserves actual endpoint failures rather than inventing an empty list',async()=>{
  await assert.rejects(()=>readSpotifyDeviceState(async()=>{throw Error('403 forbidden')}),/403 forbidden/)
  await assert.rejects(()=>readSpotifyDeviceState(async()=>({})),/ugyldig einingsliste/)
  await assert.rejects(()=>readSpotifyDeviceState(async path=>{if(path.endsWith('/devices'))return {devices:[]};throw Error('429 limited')}),/429 limited/)
})
test('valid active playback device is recovered without allowing restricted devices',async()=>{
  const active={id:'phone',name:'Phone',is_active:true,is_restricted:false}
  const run=(devices,device)=>readSpotifyDeviceState(async path=>path.endsWith('/devices')?{devices}:{device})
  assert.deepEqual((await run([],active)).availableDevices,[active])
  assert.deepEqual((await run([active],active)).availableDevices,[active])
  assert.deepEqual((await run([{...active,is_restricted:true}],active)).availableDevices,[])
  assert.deepEqual((await run([],{...active,is_restricted:true})).availableDevices,[])
  assert.deepEqual((await run([],{...active,is_active:false})).availableDevices,[])
  assert.deepEqual((await run([],null)).availableDevices,[])
})
test('working device list survives an unrelated playback status error',async()=>{
 const device={id:'tablet',is_restricted:false}
 const state=await readSpotifyDeviceState(async path=>{if(path.endsWith('/devices'))return {devices:[device]};throw Error('Playback status unavailable')})
 assert.deepEqual(state,{availableDevices:[device],playback:null})
})

import {localSession,supportsLocal,targetPlayer} from '../src/lib/spotifyLocal.js'
test('old authorisations must request streaming before playback',()=>{
 assert.equal(supportsLocal({scope:'user-read-private'}),false)
 assert.equal(supportsLocal({scope:'user-read-email streaming user-read-private'}),true)
})
test('a local session only uses its own SDK id and disconnects on account switch',async()=>{
 let disconnected=0
 const create=id=>localSession(async()=>'test',assert.fail,async()=>class {
   events={}
   addListener(k,f){this.events[k]=f}
   async connect(){this.events.ready({device_id:id});return true}
   disconnect(){disconnected++}
 })
 const phone=create('phone'),tablet=create('tablet')
 assert.deepEqual(await Promise.all([phone.ready(),tablet.ready()]),['phone','tablet'])
 phone.dispose()
 await assert.rejects(phone.ready())
 assert.equal(tablet.id,'tablet')
 tablet.dispose()
 assert.equal(disconnected,2)
})
test('transfer targets the exact local id and waits until confirmed',async()=>{
 const calls=[]
 let count=0
 const api=async(path,options)=>{
  if(options){calls.push(JSON.parse(options.body));return}
  return {device:{id:++count<3?'speaker':'tablet',is_active:true}}
 }
 assert.equal(await targetPlayer(api,'tablet',true,()=>true,async()=>{}),'tablet')
 assert.deepEqual(calls,[{device_ids:['tablet'],play:false}])
 assert.equal(count,3)
})
test('no arbitrary fallback, stale session transfer or remote pause',async()=>{
 let writes=0
 const api=async(path,options)=>{if(options)writes++;return {device:{id:'speaker',is_active:true}}}
 for(const [id,play,valid] of [['',true,true],['phone',true,false],['phone',false,true]]){
  await assert.rejects(targetPlayer(api,id,play,()=>valid,async()=>{}))
 }
 assert.equal(writes,0)
 await assert.rejects(targetPlayer(api,'phone',true,()=>true,async()=>{}))
 assert.equal(writes,1)
})
