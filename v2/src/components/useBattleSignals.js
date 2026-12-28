import {useEffect,useRef,useState} from 'react'
import {countdownSignal,TRAINING_AUDIO_PROFILES} from '../lib/timerCues.js'
import {playPackSignal,stopPackAudio,unlockSoundPack} from '../lib/trainingAudio.js'

const prefix='garasjegym.timer.'
function read(key){
 try{return localStorage.getItem(prefix+key)}catch{return null}
}
export function useTimerPreference(key,initial,encode=String){
 const [value,setValue]=useState(()=>initial(read(key)))
 function change(next){
  try{localStorage.setItem(prefix+key,encode(next))}catch{}
  setValue(next)
 }
 return [value,change]
}

export default function useBattleSignals({left,running,remaining,ended,automatic,events,turnSize}){
 const [soundOn,setSound]=useTimerPreference('sound_enabled',v=>v!=='off'&&read('audio_profile')!=='silent',v=>v?'on':'off')
 const [volume,setVolume]=useTimerPreference('sound_volume',v=>v!=null&&Number(v)>=0&&Number(v)<=100?Number(v):100)
 const [ticks,setTicks]=useTimerPreference('countdown_audio',v=>v!=='off',v=>v?'on':'off')
 const [vibrate,setVibrate]=useTimerPreference('vibration',v=>v==='on',v=>v?'on':'off')
 const [profile,setProfile]=useTimerPreference('audio_profile',v=>TRAINING_AUDIO_PROFILES.includes(v)&&v!=='silent'?v:'personal')
 const [warning,setWarning]=useState('')
 const audio=useRef(null)
 const previous=useRef({left,running,ended,events,remaining})
 function unlock(){
  try{
   const Context=window.AudioContext||window.webkitAudioContext
   if(!audio.current)audio.current=new Context()
   unlockSoundPack(audio.current,profile).catch(()=>{})
  }catch{setWarning('Lyd er ikkje tilgjengeleg på denne eininga.')}
 }
 function cue(signal,test=false){
  if(!signal||(!ticks&&signal.startsWith('tick-')))return
  if(vibrate&&!signal.startsWith('tick-'))navigator.vibrate?.(signal==='finish'?[140,80,140]:80)
  if(!soundOn||!volume)return
  if(!audio.current)unlock()
  playPackSignal(audio.current,signal,volume,profile,{format:'For Time',preview:test})
   .then(ok=>{if(ok)setWarning('')}).catch(()=>setWarning('Kunne ikkje spela timerlyden. Prøv «Test lyd».'))
 }
 function toggleSound(){
  if(soundOn)stopPackAudio(audio.current)
  else{
   if(!volume)setVolume(100)
   if(read('audio_profile')==='silent')setProfile(profile)
   unlock()
  }
  setSound(!soundOn)
 }
 useEffect(()=>()=>{stopPackAudio(audio.current);audio.current?.close?.().catch(()=>{});audio.current=null},[])
 useEffect(()=>{
  const prev=previous.current
  previous.current={left,running,ended,events,remaining}
  if(ended&&!prev.ended&&automatic)cue('finish')
  else if(left!==prev.left&&(left||running))cue(countdownSignal(left))
  else if(running&&events.length>prev.events.length){
   const team=events.at(-1).team
   cue(events.filter(e=>e.team===team).length%turnSize?'registered':'station')
  }else if(running&&remaining!==prev.remaining&&remaining>0)cue(countdownSignal(remaining))
 },[left,running,remaining,ended,automatic,events,turnSize])
 function action(name){
  if(name==='cancel'||name==='pause'||name==='reset')stopPackAudio(audio.current)
  if(soundOn&&(name==='start'||name==='countdown'||name==='resume'))unlock()
  if(name==='start')cue('start')
 }
 return {profile,setProfile,soundOn,toggleSound,volume,setVolume,ticks,setTicks,vibrate,setVibrate,warning,action,test:()=>cue('start',true)}
}
