const fs=require('fs'),assert=require('assert/strict')
global.location={origin:'https://tibraxtimb.github.io',pathname:'/Garasjegym/'}
let clicks=0
const target={getClientRects:()=>[1],getBoundingClientRect:()=>({}),contains:x=>x===target,click:()=>clicks++,getAttribute:k=>k==='aria-label'?'RUNDE FULLFØRT':null}
const state={state:'ready'},label={textContent:'ARBEID ATT'},fmt={textContent:'AMRAP'}
const map={'.gg-timer-secondary-actions[data-state]':{dataset:state},'.gg-live-timer__time-label':label,'.gg-dock-primary':target,'.gg-live-timer__pause':target,'button.gg-manual-action':target,'.gg-live-timer__identity strong':fmt,'button[aria-label="Vis WOD og øvingar"]':target}
let modal=false
global.getComputedStyle=()=>({visibility:'visible'})
global.document={querySelectorAll:s=>s==='.gg-live-timer'?[{...target,querySelector:k=>map[k]}]:modal?[target]:[],elementFromPoint:()=>target}
const control=eval(fs.readFileSync('app/src/main/assets/gg.js','utf8'))
assert.equal(control(1),'sent')
state.state='countdown';assert.equal(control(1),'blocked');assert.equal(control(0),'prepare')
state.state='running';assert.equal(control(0),'work');assert.equal(control(2),'sent')
fmt.textContent='For Time';assert.equal(control(2),'blocked')
label.textContent='KVILE ATT';assert.equal(control(0),'rest');assert.equal(control(2),'blocked')
state.state='paused';assert.equal(control(0),'paused');assert.equal(control(1),'sent')
modal=true;assert.equal(control(1),'blocked');modal=false
state.state='complete';assert.equal(control(0),'done');assert.equal(control(1),'blocked')
location.pathname='/other';assert.equal(control(1),'idle');assert.equal(clicks,3)
console.log('GG timer mapping OK')
location.pathname='/Garasjegym/'
state.state='running'
assert.equal(control(3),'sent')
modal=true
map['button[aria-label="Lukk øvingslista"]']=target
assert.equal(control(3),'sent')
assert.equal(control(1),'blocked')
assert.equal(clicks,5)
modal=false
assert.equal(control(33),'blocked')
const daily={...target,textContent:'Dagens WOD'}
const group={...target,textContent:'Gruppetimar'}
const nodes={'button[data-gg-kachel-daily]':[daily],'.gg-home-zones button':[group]}
document.querySelectorAll=s=>nodes[s]||[]
assert.equal(control(33),'sent')
assert.equal(control(34),'sent')
assert.equal(control(35),'wait')
nodes['[role=dialog],dialog[open],.ongoing-workout-return,form input:focus,textarea:focus']=[target]
assert.equal(control(34),'blocked')
assert.equal(clicks,7)
document.querySelectorAll=s=>s==='.gg-live-timer'?[{...target,querySelector:k=>map[k]}]:[]
document.hidden=true
assert.equal(control(1),'idle')
state.state='running'
let clock=map['.gg-live-timer__time-value']={textContent:'00:06'}
label.textContent='KVILE ATT'
assert.equal(control(0),'rest')
clock.textContent='00:05';assert.equal(control(0),'soon')
clock.textContent='01:05';assert.equal(control(0),'rest')
clock.textContent='00:04';label.textContent='ARBEID ATT';assert.equal(control(0),'work')
label.textContent='KVILE';assert.equal(control(0),'rest')
state.state='paused';assert.equal(control(0),'paused')
document.hidden=false;state.state='running';label.textContent='ARBEID ATT'
let buttons=[target]
document.querySelectorAll=s=>s==='.gg-live-timer'?[{...target,querySelector:k=>map[k],querySelectorAll:()=>buttons}]:[]
target.getAttribute=k=>k==='aria-label'?'Registrer sett':null
assert.equal(control(5),'sent')
buttons=[target,target];assert.equal(control(5),'blocked')
buttons=[target];target.getAttribute=k=>k==='aria-label'?'Registrer runde':null
assert.equal(control(2),'sent')
state.state='paused';delete map['.gg-live-timer__pause']
target.getAttribute=k=>k==='aria-label'?'Hald fram':null
assert.equal(control(1),'sent')
target.getAttribute=k=>k==='aria-label'?'Avslutt':null
assert.equal(control(1),'blocked')
const music=eval(fs.readFileSync('app/src/main/assets/music.js','utf8'))
const sample='A'.repeat(22)
let selected=[]
const manager={spotifyAction(){},playTrack:x=>selected.push(x.uri)}
const root={__reactContainer$test:{stateNode:{current:{child:{memoizedProps:{value:manager}}}}}}
document.getElementById=()=>root
assert.equal(music(sample),'login')
manager.spotifyConnected=true;assert.equal(music(sample),'device')
manager.spotifyCanControl=true;manager.spotifyBusy=true;assert.equal(music(sample),'busy')
manager.spotifyBusy=false;assert.equal(music('invalid'),'blocked')
assert.equal(music(sample),'sent')
assert.deepEqual(selected,['spotify:track:'+sample])
document.getElementById=()=>null;assert.equal(music(sample),'missing')
console.log('Spotify mock and GG action tests passed')
document.getElementById=()=>root
const actions=[]
manager.spotifyAction=a=>actions.push(a)
manager.spotifyDevices=[{id:'id1',name:'Redmi'},{id:'bad',is_restricted:true}]
manager.setSpotifyDeviceId=id=>manager.spotifyDeviceId=id
manager.spotifyDeviceId='id1'
manager.localAllowed=true
manager.spotifyPlaying=true
manager.spotifyTrack={name:'Test'}
manager.spotifyError='Testfeil'
assert.deepEqual(music('state'),{linked:true,busy:false,playing:true,title:'Test',error:'Testfeil',local:true,selected:0,names:['Redmi']})
assert.equal(music('local'),'chosen')
assert.equal(manager.spotifyDeviceId,'')
assert.equal(music('target1'),'device')
assert.equal(music('target0'),'chosen')
assert.equal(manager.spotifyDeviceId,'id1')
music('toggle');manager.spotifyPlaying=false;music('toggle');music('next');music('previous');music('refresh')
assert.deepEqual(actions,['pause','play','next','previous','refresh'])
let login=0;manager.connectSpotify=()=>login++
document.querySelector=()=>target;assert.equal(music('connect'),'workout');assert.equal(login,0)
document.querySelector=()=>null;assert.equal(music('connect'),'connect');assert.equal(login,1)
location.origin='https://example.org';assert.equal(music('toggle'),'blocked')
console.log('GG player state, transport, device selection and login tests passed')
location.origin='https://tibraxtimb.github.io'
manager.spotifyDeviceId='id1'
assert.equal(music('resume'),'remote')
manager.spotifyDeviceId=''
manager.spotifyPlaying=true
assert.equal(music('resume'),'playing')
manager.spotifyPlaying=false
manager.spotifyConnected=false
assert.equal(music('resume'),'login')
manager.spotifyConnected=true
assert.equal(music('resume'),'sent')
assert.deepEqual(actions,['pause','play','next','previous','refresh','play'])
