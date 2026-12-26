import test from 'node:test'
import assert from 'node:assert/strict'
import {controlMusic} from '../src/lib/controlMusic.js'

function player(){
 const calls=[]
 return {calls,spotifyConnected:true,spotifyToken:'must-remain-in-gg',spotifyCanControl:true,
   spotifyDevices:[{name:'Private',id:'x',is_restricted:true},{name:'Brett',id:'b'}],
   spotifyAction:id=>calls.push(id),playTrack:item=>calls.push(item.uri),setSpotifyDeviceId:id=>calls.push(id)}
}
test('Control exposes names and playback state only, and maps the visible device list',()=>{
 const m=player(), state=controlMusic(m,'state')
 assert.deepEqual(state.names,['Brett'])
 assert.equal(state.autoLocal,false)
 assert.doesNotMatch(JSON.stringify(state),/must-remain-in-gg|Private/)
 assert.equal(controlMusic(m,'local'),'login')
 assert.equal(controlMusic(m,'target0'),'chosen')
 assert.equal(controlMusic(m,'target1'),'device')
 assert.deepEqual(m.calls,['b'])
})
test('Control can refresh an empty device list without playback rights or repeated authorization',()=>{
 const m={...player(),spotifyDevices:[],spotifyCanControl:false,autoLocal:true,localAllowed:false}
 assert.equal(controlMusic(m,'refresh'),'sent')
 assert.equal(controlMusic(m,'next'),'consent')
 assert.equal(controlMusic({...m,autoLocal:false},'next'),'device')
 assert.deepEqual(m.calls,['refresh'])
})
test('Control disallows arbitrary commands and avoids replaying a busy or disconnected player',()=>{
 const m=player()
 for(const key of [null,{},'logout','disconnectSpotify','previous;','target-1','target100',''])assert.equal(controlMusic(m,key),'blocked')
 assert.equal(controlMusic({...m,spotifyBusy:true},'next'),'busy')
 assert.equal(controlMusic({...m,spotifyConnected:false},'toggle'),'login')
 assert.equal(controlMusic({...m,spotifyDeviceId:'b'},'resume'),'remote')
 assert.deepEqual(m.calls,[])
 assert.equal(controlMusic(m,'toggle'),'sent')
 assert.equal(controlMusic({...m,spotifyPlaying:true},'toggle'),'sent')
 assert.equal(controlMusic(m,'a'.repeat(22)),'sent')
 assert.deepEqual(m.calls,['play','pause','spotify:track:'+'a'.repeat(22)])
})
