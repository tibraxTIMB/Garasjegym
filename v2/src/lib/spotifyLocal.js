let sdkJob
function loadSDK(){
  if(window.Spotify?.Player)return Promise.resolve(window.Spotify.Player)
  if(!sdkJob)sdkJob=new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    const fail=()=>{
      clearTimeout(timer)
      script.remove()
      sdkJob=null
      reject(new Error('Fekk ikkje lasta Spotify. Prøv i Chrome eller vel ei anna eining.'))
    }
    const timer=setTimeout(fail,12000)
    window.onSpotifyWebPlaybackSDKReady=()=>{
      clearTimeout(timer)
      if(window.Spotify?.Player)resolve(window.Spotify.Player)
      else fail()
    }
    script.src='https://sdk.scdn.co/spotify-player.js'
    script.onerror=fail
    document.head.appendChild(script)
  })
  return sdkJob
}

export function supportsLocal(token){
  const scopes=new Set((token?.scope||'').split(/\s+/))
  return ['streaming','user-read-email','user-read-private'].every(s=>scopes.has(s))
}

export function localSession(access,onError,load=loadSDK){
  let player,id='',job,closed=false,cancel
  function dispose(){
    closed=true
    cancel?.('Spotify-økta er avslutta.')
    player?.disconnect()
    id=''
  }
  async function prepare(){
    const Player=await load()
    if(closed)throw new Error('Spotify-økta er avslutta.')
    return new Promise((resolve,reject)=>{
      let settled=false
      const timer=setTimeout(()=>fail('Spotify vart ikkje klar på denne eininga. Prøv i Chrome.'),12000)
      function fail(message){
        clearTimeout(timer)
        id=''
        if(!settled){settled=true;reject(new Error(message))}
        else if(!closed)onError(message)
      }
      cancel=fail
      try{
        player=new Player({
          name:'GarasjeGym · denne eininga',
          getOAuthToken:cb=>Promise.resolve().then(access).then(token=>{
            if(!closed)cb(token)
          }).catch(()=>fail('Kople frå og til Spotify på nytt.'))
        })
        player.addListener('ready',({device_id})=>{
          if(!device_id||closed||settled)return
          clearTimeout(timer)
          id=device_id
          settled=true
          resolve(id)
        })
        player.addListener('not_ready',()=>fail('Lokal Spotify-spelar er fråkopla. Trykk spel på nytt.'))
        player.addListener('account_error',()=>fail('Lokal avspeling krev Spotify Premium.'))
        player.addListener('authentication_error',()=>fail('Kople frå og til Spotify på nytt.'))
        player.addListener('initialization_error',()=>fail('Denne visinga støttar ikkje Spotify. Opne GG i Chrome.'))
        player.addListener('autoplay_failed',()=>{if(!closed)onError('Trykk spel ein gong til for å tillata lyd.')})
        Promise.resolve(player.connect()).then(ok=>{if(!ok)fail('Spotify fekk ikkje kontakt med denne eininga.')}).catch(()=>fail('Kunne ikkje starta Spotify på denne eininga.'))
      }catch(e){fail('Spotify-spelaren kunne ikkje starta.')}
    })
  }
  return {dispose,get id(){return id},async ready(activate=true){
    if(closed)throw new Error('Spotify-økta er avslutta.')
    if(!job)job=prepare()
    if(activate&&player?.activateElement)try{await player.activateElement()}catch{}
    await job
    if(!id||closed)throw new Error('Spotify-spelaren er fråkopla.')
    return id
  }}
}

export async function targetPlayer(request,id,activate,valid,wait=ms=>new Promise(r=>setTimeout(r,ms))){
  if(!id||!valid())throw new Error('Spotify-eininga er ikkje lenger vald.')
  const active=p=>p?.device?.id===id&&!p.device.is_restricted&&p.device.is_active
  if(active(await request('/me/player'))&&valid())return id
  if(!activate||!valid())throw new Error('Trykk spel på denne eininga først.')
  await request('/me/player',{method:'PUT',body:JSON.stringify({device_ids:[id],play:false})})
  for(const ms of [250,500,1000,1500]){
    await wait(ms)
    if(!valid())break
    if(active(await request('/me/player'))&&valid())return id
  }
  throw new Error('Spotify stadfesta ikkje eininga. Prøv spel på nytt.')
}
