// A Bluetooth output and a Spotify Connect endpoint are different things.
// Only an explicit choice or the current active Spotify device may receive audio.
import {isUsableSpotifyDevice,readSpotifyDeviceState} from './spotifyDevices.js'

export const controlWebView = ua => /\bGGControl\//.test(ua||'')
export function connectPreference(member,account) {
  return member&&account?'garasjegym:spotify-output:'+encodeURIComponent(member)+':'+encodeURIComponent(account):''
}
export function connectDevices({availableDevices,playback}) {
  const active=playback?.device
  return availableDevices.filter(d=>isUsableSpotifyDevice(d)&&!(active?.id===d.id&&active.is_restricted)).map(d=>{
    if(!active?.is_active)return d
    return d.id===active.id?{...d,...active}:{...d,is_active:false}
  })
}
export function connectTarget(devices,manual=''){
  const available=devices.filter(isUsableSpotifyDevice)
  if(manual)return available.find(d=>d.id===manual)||null
  const active=available.filter(d=>d.is_active)
  // An abandoned browser SDK can still be advertised after a WebView restart.
  return active.length===1&&active[0].name!=='GarasjeGym · denne eininga'?active[0]:null
}

const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const lost='Spotify-eininga er fråkopla. Opna Spotify på eininga eller vel ei anna eining.'
const same=(playback,id)=>playback?.device?.id===id&&playback.device.is_active&&!playback.device.is_restricted

function confirmed(playback,id,action,body){
  if(!same(playback,id))return false
  if(action==='pause')return playback.is_playing===false
  if(action!=='play')return true
  if(!playback.is_playing)return false
  if(body?.uris)return body.uris.includes(playback.item?.uri)||body.uris.includes(playback.item?.linked_from?.uri)
  if(body?.context_uri&&playback.context?.uri)return body.context_uri===playback.context.uri
  return true
}

// Only an explicit, rejected play can be retried. A 204, network timeout or slow
// status update never causes a second play, transfer, skip or previous command.
export async function sendPlayback({request,id,action,body,valid,update,known,wait=delay}){
  const check=()=>{if(!id||!valid())throw new Error('Spotify-eininga er ikkje lenger vald.')}
  async function read(full=false){
    check()
    const state=full||!known?await readSpotifyDeviceState(request):{availableDevices:known,playback:await request('/me/player')}
    known=state.availableDevices
    check()
    update(state)
    return state
  }
  const endpoint='/me/player/'+action+'?device_id='+encodeURIComponent(id)
  const options={method:action==='next'||action==='previous'?'POST':'PUT'}
  if(body)options.body=JSON.stringify(body)
  check()
  try{await request(endpoint,options)}
  catch(error){
    if(error.status!==404)throw error
    await wait(400)
    const state=await read(true)
    const output=connectTarget(connectDevices(state),id)
    if(!output)throw new Error(lost)
    if(action!=='play')throw error
    if(confirmed(state.playback,id,action,body))return
    if(!output.is_active||!same(state.playback,id))throw new Error(lost)
    check()
    await request(endpoint,options)
  }
  for(const ms of [350,650,1200]){
    await wait(ms)
    const state=await read(ms===1200)
    if(confirmed(state.playback,id,action,body))return
  }
  throw new Error('Spotify stadfesta ikkje handlinga på vald eining. Sjekk avspelinga i Spotify.')
}
