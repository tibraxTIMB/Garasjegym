import '../styles/spotify-control.css'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import {
  Music2, Headphones, Disc3, Play, Pause, SkipBack, SkipForward, LogIn, LogOut,
  ExternalLink, RefreshCw, Search, ListMusic, Zap, Radio, Waves, Leaf, X,
  LoaderCircle, ChevronRight, Check, Settings2
} from 'lucide-react'
import { connectDevices,connectPreference,connectTarget,controlWebView,sendPlayback } from '../lib/spotifyConnect.js'
import { controlMusic } from '../lib/controlMusic.js'
import { supabase } from '../lib/supabase.js'
import { localSession, supportsLocal, targetPlayer } from '../lib/spotifyLocal.js'
import { chooseSpotifyDevice, isUsableSpotifyDevice, spotifyErrorMessage, readSpotifyDeviceState } from '../lib/spotifyDevices.js'
import { clearSpotifyOAuthSession, readSpotifyOAuthSession, writeSpotifyOAuthSession } from '../lib/spotifyOAuthStorage.js'
import { shouldDiscardSpotifyRefreshToken, spotifyRefreshErrorMessage } from '../lib/spotifyTokens.js'

const MusicContext = createContext(null)
const TOKEN_KEY_PREFIX = 'garasjegym:spotify-token:'
const VERIFIER_KEY = 'garasjegym:spotify-verifier'
const STATE_KEY = 'garasjegym:spotify-state'
const SPOTIFY_API = 'https://api.spotify.com/v1'
const REDIRECT_URI = () => window.location.origin + window.location.pathname

export const SPOTIFY_GENRES = [
  { id:'hard-rock', label:'Hard Rock', Icon:Music2 },
  { id:'turbo-balkan', label:'Turbo Balkan', Icon:Zap },
  { id:'90s-indie', label:'90s Indie', Icon:Disc3 },
  { id:'90s-dance', label:'90s Dance', Icon:Radio },
  { id:'trance', label:'Trance', Icon:Waves },
  { id:'relax', label:'Relax', Icon:Leaf },
]

function getClientId() {
  return import.meta.env.VITE_SPOTIFY_CLIENT_ID || '82eb64ec22074235a0a29ffc937d9053'
}
function getTokenKey(memberId) { return TOKEN_KEY_PREFIX + (memberId || 'guest') }
function readToken(memberId) {
  try { return JSON.parse(localStorage.getItem(getTokenKey(memberId)) || 'null') }
  catch { return null }
}
function saveToken(memberId, token) {
  try { localStorage.setItem(getTokenKey(memberId), JSON.stringify(token)) }
  catch { /* Nettlesaren kan blokkera lokal lagring. */ }
}
function clearToken(memberId) {
  try { localStorage.removeItem(getTokenKey(memberId)) }
  catch { /* Ignorer manglande tilgang til lokal lagring. */ }
}
function randomString(length = 64) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  const bytes = crypto.getRandomValues(new Uint8Array(length))
  return Array.from(bytes, byte => chars[byte % chars.length]).join('')
}
async function sha256(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return btoa(String.fromCharCode(...new Uint8Array(digest))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
function trackFromPlayback(data) {
  const item = data?.item
  if (!item) return null
  return {
    id:item.id,
    uri:item.uri,
    name:item.name,
    artists:item.artists?.map(artist => artist.name) || [],
    album:item.album?.name || '',
    imageUrl:item.album?.images?.[0]?.url || '',
    durationMs:item.duration_ms || 0,
    progressMs:data.progress_ms || 0,
    externalUrl:item.external_urls?.spotify || '',
  }
}
function shortSpotifyError(data, status, response) {
  return spotifyErrorMessage(status, data, response?.headers?.get('Retry-After') || '')
}

export function MusicProvider({ children, memberId = null, autoLocal:localRequested=false }) {
  const control=controlWebView(globalThis.navigator?.userAgent)
  const autoLocal=localRequested&&!control
  const [manual,setManual]=useState('')
  const [activeOutput,setActiveOutput]=useState(null)
  const preference=useRef('')
  const command=useRef(null)
  const generation=useRef(0)
  const snapshot=useRef(null)
  const [outputWarning,setOutputWarning]=useState('')
  const clientId = getClientId()
  const [spotifyToken, setSpotifyToken] = useState(() => readToken(memberId))
  const [spotifyProfile, setSpotifyProfile] = useState(null)
  const [spotifyTrack, setSpotifyTrack] = useState(null)
  const [spotifyPlaying, setSpotifyPlaying] = useState(false)
  const [spotifyDevices, setSpotifyDevices] = useState([])
  const [spotifyDeviceId, updateTarget] = useState('')
  const local=useRef(null)
  const target=useRef('')
  const stopLocal=useCallback(()=>{
    const session=local.current
    local.current=null
    session?.dispose()
  },[])
  const acceptPlayback=useCallback(state=>{
    const {playback}=state
    const devices=control?connectDevices(state):state.availableDevices
    snapshot.current=state
    setSpotifyDevices(devices)
    const selected=control?connectTarget(devices,target.current):null
    if(control)updateTarget(target.current||selected?.id||'')
    else if(!autoLocal)updateTarget(current=>target.current||chooseSpotifyDevice(devices,current))
    const active=isUsableSpotifyDevice(playback?.device)&&playback.device.is_active?playback.device:null
    const personal=active&&(control?selected?.id===active.id:(!autoLocal&&!target.current)||active.id===(target.current||local.current?.id))
    setActiveOutput(active)
    setSpotifyTrack(personal?trackFromPlayback(playback):null)
    setSpotifyPlaying(Boolean(personal&&playback.is_playing))
    setOutputWarning(personal&&playback.is_playing&&active.volume_percent===0?'Spotify-volumet på vald eining er 0. Skru opp i Spotify.':'')
  },[autoLocal,control])
  const setSpotifyDeviceId=useCallback(id=>{
    generation.current++
    command.current=null
    setSpotifyBusy(false)
    target.current=id
    if(control){
      setManual(id)
      if(preference.current)try{
        if(id)localStorage.setItem(preference.current,id)
        else localStorage.removeItem(preference.current)
      }catch{/* The session still remembers the user's choice. */}
      if(snapshot.current)acceptPlayback(snapshot.current)
      else updateTarget(id)
      setSpotifyError('')
      return
    }
    if(!autoLocal){
      if(snapshot.current)acceptPlayback(snapshot.current)
      else updateTarget(id)
      return
    }
    stopLocal()
    updateTarget(id)
    setSpotifyPlaying(false)
    setSpotifyTrack(null)
    setSpotifyError('')
  },[stopLocal,autoLocal,control,acceptPlayback])
  useEffect(()=>{
    currentScope.current=memberId
    return ()=>{
      generation.current++
      command.current=null
      currentScope.current=null
      preference.current=''
      snapshot.current=null
      target.current=''
      stopLocal()
    }
  },[memberId,stopLocal])
  const [spotifyPlaylists, setSpotifyPlaylists] = useState([])
  const [spotifyStatus, setSpotifyStatus] = useState('Kople til din private Spotify-konto.')
  const [spotifyBusy, setSpotifyBusy] = useState(false)
  const [spotifyError, setSpotifyError] = useState('')
  const [selectedPlaylist, setSelectedPlaylist] = useState('')
  const [genrePlaylists, setGenrePlaylists] = useState({})
  const [activeGenre, setActiveGenre] = useState('')

  const refreshJobs = useRef(new Map())
  const currentScope = useRef(memberId)
  currentScope.current = memberId

  const refreshAccessToken = useCallback(token => {
    if (!token?.refresh_token) return Promise.reject(new Error('Spotify-økta er utløpt. Kople til på nytt.'))
    const key = getTokenKey(memberId)
    const pending = refreshJobs.current.get(key)
    if (pending?.token === token.refresh_token) return pending.promise
    const job = {token:token.refresh_token,promise:null}
    job.promise = (async () => {
      const response = await fetch('https://accounts.spotify.com/api/token', {
        method:'POST',
        headers:{'Content-Type':'application/x-www-form-urlencoded'},
        body:new URLSearchParams({
          grant_type:'refresh_token',
          refresh_token:token.refresh_token,
          client_id:getClientId(),
        }),
      })
      const refreshed = await response.json().catch(() => ({}))
      if (currentScope.current !== memberId) throw new Error('Spotify-økta er ikkje lenger aktiv.')
      const current = readToken(memberId)
      if (!current?.access_token) throw new Error('Spotify-kontoen er ikkje lenger kopla til.')
      if (current.access_token !== token.access_token || current.refresh_token !== token.refresh_token) return current
      if (!response.ok) {
        if (shouldDiscardSpotifyRefreshToken(response.status, refreshed)) {
          stopLocal()
          clearToken(memberId)
          setSpotifyToken(null)
        }
        throw new Error(spotifyRefreshErrorMessage(response.status, refreshed))
      }
      if (typeof refreshed.access_token !== 'string' || !refreshed.access_token) {
        throw new Error('Spotify returnerte ikkje ny tilgang. Prøv igjen om litt.')
      }
      const next = {
        ...token,
        ...refreshed,
        refresh_token:refreshed.refresh_token || token.refresh_token,
        expires_at:Date.now() + Number(refreshed.expires_in || 3600) * 1000,
      }
      saveToken(memberId,next)
      setSpotifyToken(next)
      return next
    })().finally(() => {
      if (refreshJobs.current.get(key) === job) refreshJobs.current.delete(key)
    })
    refreshJobs.current.set(key,job)
    return job.promise
  },[memberId])

  const spotifyRequest = useCallback(async (path, options = {}, retry = true) => {
    if(currentScope.current!==memberId)throw new Error("Spotify-økta er avslutta.")
    let token = readToken(memberId)
    if (!token?.access_token) throw new Error('Spotify-kontoen er ikkje kopla til.')
    if (!token.expires_at || Date.now() > token.expires_at - 60000) {
      token = await refreshAccessToken(token)
    }
    if(currentScope.current!==memberId||readToken(memberId)?.access_token!==token.access_token)throw new Error("Spotify-økta er avslutta.")
    const controller=new AbortController()
    const timer=setTimeout(()=>controller.abort(),12000)
    const response = await fetch(path.startsWith('http') ? path : SPOTIFY_API + path, {
      signal:controller.signal,
      ...options,
      headers:{
        Authorization:'Bearer ' + token.access_token,
        ...(options.body ? {'Content-Type':'application/json'} : {}),
        ...options.headers,
      },
    }).catch(error=>{
      if(error.name==='AbortError')throw new Error('Spotify svara ikkje. Sjekk avspelinga før du prøver igjen.')
      throw error
    }).finally(()=>clearTimeout(timer))
    if (response.status === 401 && retry && token.refresh_token) {
      const current = readToken(memberId)
      if (!current?.access_token) throw new Error('Spotify-kontoen er ikkje lenger kopla til.')
      if (current.access_token === token.access_token) await refreshAccessToken(current)
      return spotifyRequest(path,options,false)
    }
    if (response.status === 204) return null
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw Object.assign(new Error(shortSpotifyError(data,response.status,response)),{status:response.status})
    return data
  },[memberId,refreshAccessToken])

  const loadSpotifyData = useCallback(async () => {
    try {
      const ticket=generation.current
      const profile = await spotifyRequest('/me')
      if(currentScope.current!==memberId||!readToken(memberId)?.access_token)return
      if(control){
        const key=connectPreference(memberId,profile?.id)
        if(key!==preference.current){
          preference.current=key
          let id=''
          if(key)try{id=localStorage.getItem(key)||''}catch{/* Device storage can be unavailable. */}
          target.current=id
          setManual(id)
          updateTarget(id)
        }
      }
      setSpotifyProfile(profile)
      const state=await readSpotifyDeviceState(spotifyRequest)
      if(ticket===generation.current&&!command.current)acceptPlayback(state)
      setSpotifyStatus('Tilkopla ' + (profile.display_name || 'Spotify'))
      const pages = []
      let offset = 0
      for (let pageNumber=0; pageNumber<20; pageNumber+=1) {
        const page = await spotifyRequest('/me/playlists?limit=50&offset='+offset)
        const items = page?.items || []
        pages.push(...items)
        if (!page?.next || !items.length) break
        offset += items.length
      }
      setSpotifyPlaylists(pages)
    } catch (error) {
      setSpotifyError(error.message || 'Kunne ikkje henta Spotify-data.')
      setSpotifyStatus('Spotify-data er mellombels utilgjengeleg.')
    }
  },[spotifyRequest,control,memberId,acceptPlayback])

  useEffect(() => {
    preference.current=''
    snapshot.current=null
    setActiveOutput(null)
    setOutputWarning('')
    setSpotifyToken(readToken(memberId))
    setSpotifyProfile(null)
    setSpotifyTrack(null)
    setSpotifyPlaying(false)
    setSpotifyDevices([])
    setSpotifyDeviceId('')
    setSpotifyPlaylists([])
    setSelectedPlaylist('')
    setGenrePlaylists({})
    setActiveGenre('')
    setSpotifyError('')
    setSpotifyStatus('Kople til din private Spotify-konto.')
  },[memberId])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const oauthError = params.get('error')
    if (oauthError) {
      setSpotifyError(oauthError==='access_denied' ? 'Du avbraut Spotify-innlogginga.' : 'Spotify avviste innlogginga: '+oauthError)
      window.history.replaceState({},document.title,REDIRECT_URI())
      return
    }
    const code = params.get('code')
    const state = params.get('state')
    if (!code) return
    const { state: expectedState, verifier } = readSpotifyOAuthSession(sessionStorage, STATE_KEY+":"+memberId, VERIFIER_KEY+":"+memberId)
    const cleanUrl = REDIRECT_URI()
    window.history.replaceState({},document.title,cleanUrl)
    if (!expectedState || state!==expectedState || !verifier) {
      setSpotifyError('Spotify-innlogginga kunne ikkje stadfestast. Prøv å kople til på nytt.')
      return
    }
    clearSpotifyOAuthSession(sessionStorage, STATE_KEY+":"+memberId, VERIFIER_KEY+":"+memberId)
    ;(async()=>{
      try {
        const response = await fetch('https://accounts.spotify.com/api/token',{
          method:'POST',
          headers:{'Content-Type':'application/x-www-form-urlencoded'},
          body:new URLSearchParams({
            client_id:getClientId(),
            grant_type:'authorization_code',
            code,
            redirect_uri:cleanUrl,
            code_verifier:verifier,
          }),
        })
        const token = await response.json().catch(()=>({}))
        if (!response.ok) throw new Error(token.error_description || 'Spotify kunne ikkje fullføre innlogginga.')
        const saved = {...token,expires_at:Date.now()+Number(token.expires_in||3600)*1000}
        if(currentScope.current!==memberId)return
        saveToken(memberId,saved)
        setSpotifyToken(saved)
        setSpotifyStatus('Spotify er kopla til.')
        setSpotifyError('')
      } catch(error) {
        setSpotifyError(error.message || 'Spotify-innlogginga feila.')
      }
    })()
  },[memberId])

  useEffect(() => {
    if (spotifyToken?.access_token) loadSpotifyData()
  },[spotifyToken?.access_token,loadSpotifyData])

  useEffect(() => {
    if (!memberId) return
    let live = true
    supabase.from('member_preferences')
      .select('spotify_genre_playlists')
      .eq('user_id',memberId)
      .maybeSingle()
      .then(({data,error})=>{
        if (!live) return
        if (!error) setGenrePlaylists(data?.spotify_genre_playlists || {})
      })
    return ()=>{live=false}
  },[memberId])

  useEffect(() => {
    if (!spotifyToken?.access_token) return undefined
    let live = true
    let inflight=false
    const update=async()=>{
      if (!live||inflight||document.visibilityState==='hidden') return
      if(command.current)return
      const ticket=generation.current
      inflight=true
      try {
        const state=await readSpotifyDeviceState(spotifyRequest)
        if (!live||command.current||generation.current!==ticket) return
        acceptPlayback(state)
      } catch { /* Preserve last known state; explicit refresh reports errors. */ }
      finally {inflight=false}
    }
    const timer=window.setInterval(update,20000)
    window.addEventListener('focus',update)
    document.addEventListener('visibilitychange',update)
    return ()=>{live=false;window.clearInterval(timer);window.removeEventListener('focus',update);document.removeEventListener('visibilitychange',update)}
  },[spotifyToken?.access_token,spotifyRequest,acceptPlayback])

  const connectSpotify = useCallback(async () => {
    try {
      if(!memberId)throw new Error('Logg inn i GarasjeGym først.')
      const verifier = randomString(64)
      const state = randomString(32)
      if (!writeSpotifyOAuthSession(sessionStorage, STATE_KEY+":"+memberId, VERIFIER_KEY+":"+memberId, state, verifier)) {
        throw new Error('Nettlesaren blokkerer mellombels lagring. Tillat nettstadslagring og prøv igjen.')
      }
      const challenge = await sha256(verifier)
      const params = new URLSearchParams({
        client_id:getClientId(),
        response_type:'code',
        redirect_uri:REDIRECT_URI(),
        code_challenge_method:'S256',
        code_challenge:challenge,
        state,
        scope:(autoLocal?'streaming user-read-email ':'')+'user-read-private playlist-read-private playlist-read-collaborative user-read-playback-state user-modify-playback-state user-read-currently-playing',
      })
      window.location.assign('https://accounts.spotify.com/authorize?'+params.toString())
    } catch(error) {
      setSpotifyError(error.message || 'Kunne ikkje starta Spotify-innlogginga.')
    }
  },[memberId])

  const disconnectSpotify = useCallback(() => {
    clearToken(memberId)
    snapshot.current=null
    setActiveOutput(null)
    setOutputWarning('')
    setSpotifyToken(null)
    setSpotifyProfile(null)
    setSpotifyTrack(null)
    setSpotifyPlaying(false)
    setSpotifyPlaylists([])
    setSpotifyDevices([])
    setSpotifyDeviceId('')
    preference.current=''
    setSelectedPlaylist('')
    setActiveGenre('')
    setSpotifyStatus('Spotify fråkopla.')
    setSpotifyError('')
  },[memberId])

  const prepareLocal=useCallback(async (activate=true)=>{
    const own=()=>!!memberId&&currentScope.current===memberId&&!!readToken(memberId)?.access_token
    if(!autoLocal||target.current||!own())throw new Error('Denne eininga er ikkje vald.')
    if(!supportsLocal(readToken(memberId)))throw new Error('Trykk «Godkjenn avspeling her» for å spela på denne eininga med Spotify Premium.')
    if(!local.current){
      const session=localSession(async()=>{
        let t=readToken(memberId)
        if(!own()||local.current!==session)throw new Error()
        if(!t.expires_at||Date.now()>t.expires_at-60000)t=await refreshAccessToken(t)
        if(!own()||local.current!==session)throw new Error()
        return t.access_token
      },message=>{
        if(local.current!==session)return
        setSpotifyError(message)
        if(!session.id){stopLocal();setSpotifyPlaying(false)}
      })
      local.current=session
    }
    const session=local.current
    try{await session.ready(activate)}
    catch(e){if(local.current===session)stopLocal();throw e}
    if(local.current!==session||!own())throw new Error('Spotify-økta er avslutta.')
    return session
  },[autoLocal,memberId,refreshAccessToken,stopLocal])

  const runCommand=useCallback(async work=>{
    if(command.current)return
    const ticket=++generation.current
    command.current=ticket
    const valid=()=>command.current===ticket&&currentScope.current===memberId&&!!readToken(memberId)?.access_token
    setSpotifyBusy(true)
    setSpotifyError('')
    try{await work(valid)}
    catch(error){
      if(command.current===ticket)setSpotifyError(error.message||'Spotify-handlinga feila.')
    }finally{
      if(command.current===ticket){command.current=null;setSpotifyBusy(false)}
    }
  },[memberId])

  const execute=useCallback(async(valid,action,body,genreId='')=>{
    const activate=action==='play'
    const checked=async(path,options)=>{
      if(!valid())throw new Error('Spotify-økta er avslutta.')
      const result=await spotifyRequest(path,options)
      if(!valid())throw new Error('Spotify-økta er avslutta.')
      return result
    }
    const discover=async()=>{
      const state=await readSpotifyDeviceState(checked)
      if(!valid())throw new Error('Spotify-økta er avslutta.')
      acceptPlayback(state)
      return state
    }
    if(action==='refresh'){
      if(!spotifyProfile)await loadSpotifyData()
      await discover();return
    }
    let id,session
    const stillSelected=()=>valid()&&(!session||local.current===session&&session.id===id)
    if(control){
      if(!spotifyProfile)throw new Error('Ventar på Spotify-kontoen. Prøv igjen om litt.')
      const state=await discover()
      const devices=connectDevices(state)
      const selected=connectTarget(devices,target.current)
      if(!selected)throw new Error(target.current?'Den valde eininga er fråkopla. Opna Spotify eller vel ei anna eining.':'Vel ei Spotify-eining eller start ein låt i Spotify-appen.')
      id=selected.id
      if(!target.current&&spotifyDeviceId&&id!==spotifyDeviceId)throw new Error('Aktiv Spotify-eining har endra seg. Sjekk valet før du prøver igjen.')
      // Never transfer unpinned playback to an idle endpoint.
      if(!target.current&&!selected.is_active)throw new Error('Vel ei aktiv Spotify-eining.')
    }else if(!autoLocal||spotifyDeviceId){
      const {availableDevices}=await discover()
      id=target.current||chooseSpotifyDevice(availableDevices,spotifyDeviceId)
      if(!id||!availableDevices.some(d=>d.id===id))throw new Error('Opna Spotify på vald eining eller vel ei anna eining.')
    }else{
      session=await prepareLocal()
      id=session.id
    }
    try{
      const active=snapshot.current?.playback?.device
      if(session||!active?.is_active||active.is_restricted||active.id!==id){
        await targetPlayer(checked,id,activate&&(!control||!!target.current),stillSelected)
      }
    }catch(error){
      if(error.status===404&&stillSelected())await discover()
      throw error
    }
    await sendPlayback({request:checked,id,action,body,valid:stillSelected,update:acceptPlayback,known:snapshot.current?.availableDevices})
    if(!stillSelected())return
    if(body){
      setSelectedPlaylist(body.context_uri||'')
      setActiveGenre(genreId)
      if(genreId&&body.context_uri)await checked('/me/player/shuffle?state=true&device_id='+encodeURIComponent(id),{method:'PUT'}).catch(()=>{})
    }
  },[autoLocal,control,spotifyProfile,spotifyDeviceId,spotifyRequest,prepareLocal,acceptPlayback,loadSpotifyData])

  const spotifyAction=useCallback(action=>{
    if(['play','pause','next','previous','refresh'].includes(action))return runCommand(valid=>execute(valid,action))
  },[execute,runCommand])
  const playPlaylist=useCallback((uri,genreId='')=>{
    if(uri)return runCommand(valid=>execute(valid,'play',{context_uri:uri},genreId))
  },[execute,runCommand])
  const playTrack=useCallback((track,genreId='')=>{
    if(track?.uri)return runCommand(valid=>execute(valid,'play',{uris:[track.uri],position_ms:0},genreId))
  },[execute,runCommand])

  const searchSpotify = useCallback(async query=>{
    const value=String(query||'').trim()
    if (value.length<2) return {tracks:[],artists:[]}
    const result=await spotifyRequest('/search?q='+encodeURIComponent(value)+'&type=track,artist&limit=10')
    return {
      tracks:result?.tracks?.items||[],
      artists:result?.artists?.items||[],
    }
  },[spotifyRequest])

  const getPlaylistItems = useCallback(async playlistId=>{
    if (!playlistId) return []
    const result=await spotifyRequest('/playlists/'+encodeURIComponent(playlistId)+'/items?limit=50')
    return (result?.items||[]).map(row=>row?.item||row?.track).filter(item=>item&&item.type==='track')
  },[spotifyRequest])

  const saveGenrePlaylist = useCallback(async(genreId,playlistUri)=>{
    if (!memberId) throw new Error('Logg inn på nytt for å lagra sjangerknappane.')
    const updated={...genrePlaylists}
    if (playlistUri) updated[genreId]=playlistUri
    else delete updated[genreId]
    const {error}=await supabase.from('member_preferences').upsert({
      user_id:memberId,
      spotify_genre_playlists:updated,
      updated_at:new Date().toISOString(),
    },{onConflict:'user_id'})
    if (error) throw error
    setGenrePlaylists(updated)
    if (activeGenre===genreId) setActiveGenre('')
  },[memberId,genrePlaylists,activeGenre])

  const playGenre = useCallback(async genreId=>{
    const uri=genrePlaylists[genreId]
    if (uri) { await playPlaylist(uri,genreId); return }
    const queries={
      'hard-rock':'hard rock',
      'turbo-balkan':'turbo folk balkan',
      '90s-indie':'1990s indie rock',
      '90s-dance':'1990s dance eurodance',
      trance:'trance',
      relax:'ambient chillout relaxation'
    }
    const genre=SPOTIFY_GENRES.find(item=>item.id===genreId)
    return runCommand(async valid=>{
      const query=queries[genreId]||genre?.label||genreId
      const playlistResults=await spotifyRequest('/search?q='+encodeURIComponent(query)+'&type=playlist&limit=10').catch(()=>null)
      const playlists=(playlistResults?.playlists?.items||[]).filter(p=>p?.uri&&Number(p.tracks?.total??p.items?.total??1)>0)
      if(playlists.length)return execute(valid,'play',{context_uri:playlists[Math.floor(Math.random()*playlists.length)].uri},genreId)
      const result=await searchSpotify(query)
      const uris=[...new Set(result.tracks.map(t=>t.uri).filter(Boolean))]
      if(uris.length<2)throw new Error('Fann ikkje nok låtar. Vel ei speleliste for '+(genre?.label||'sjangeren')+'.')
      for(let i=uris.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[uris[i],uris[j]]=[uris[j],uris[i]]}
      return execute(valid,'play',{uris,position_ms:0},genreId)
    })
  },[genrePlaylists,playPlaylist,searchSpotify,spotifyRequest,execute,runCommand])

  const value = useMemo(()=>({
    clientId,
    spotifyConfigured:Boolean(clientId),
    autoLocal,prepareLocal,control,manual,activeOutput,
    localAllowed:autoLocal&&supportsLocal(spotifyToken),
    spotifyConnected:Boolean(spotifyToken?.access_token),
    spotifyProfile,
    spotifyTrack,
    spotifyPlaying,
    spotifyDevices:local.current?.id?spotifyDevices.filter(d=>d.id!==local.current.id):spotifyDevices,
    spotifyDeviceId,
    setSpotifyDeviceId,
    spotifyPlaylists,
    spotifyStatus,
    spotifyBusy,
    spotifyError:spotifyError||outputWarning,
    setSpotifyError,
    spotifyCanControl:spotifyDeviceId?spotifyDevices.some(device=>device.id===spotifyDeviceId):autoLocal&&supportsLocal(spotifyToken),
    connectSpotify,
    disconnectSpotify,
    spotifyAction,
    playPlaylist,
    playTrack,
    searchSpotify,
    getPlaylistItems,
    selectedPlaylist,
    genrePlaylists,
    saveGenrePlaylist,
    playGenre,
    activeGenre,
  }),[
    autoLocal,prepareLocal,control,manual,activeOutput,outputWarning,clientId,spotifyToken,spotifyProfile,spotifyTrack,spotifyPlaying,spotifyDevices,spotifyDeviceId,
    spotifyPlaylists,spotifyStatus,spotifyBusy,spotifyError,connectSpotify,disconnectSpotify,
    spotifyAction,playPlaylist,playTrack,searchSpotify,getPlaylistItems,selectedPlaylist,
    genrePlaylists,saveGenrePlaylist,playGenre,activeGenre
  ])
  useEffect(()=>{
    if(!memberId||!navigator.userAgent.includes('GGControl/'))return
    const handle=id=>controlMusic(value,id)
    window.ggControlMusic=handle
    return ()=>{if(window.ggControlMusic===handle)delete window.ggControlMusic}
  },[memberId,value])
  return <MusicContext.Provider value={value}>{children}</MusicContext.Provider>
}

export function useMusic() { return useContext(MusicContext) }

function ConnectOutput({music}){
  const chosen=music.spotifyDevices.find(d=>d.id===music.spotifyDeviceId)
  const active=music.activeOutput
  const model=String(window.ggControlAudioName||'').slice(0,75)
  return <>
    <div className="personal-spotify-selects">
      <label><span><Headphones size={12}/> Spel på</span>
        <select aria-label="Spotify-eining" disabled={music.spotifyBusy} value={music.manual} onChange={e=>music.setSpotifyDeviceId(e.target.value)}>
          <option value="">Følg aktiv Spotify-eining</option>
          {music.manual&&!chosen&&<option value={music.manual}>Fråkopla eining</option>}
          {music.spotifyDevices.map(d=><option key={d.id} value={d.id}>{d.name||'Spotify'}{d.is_active?' · aktiv':''}</option>)}
        </select>
      </label>
    </div>
    <div className="spotify-hint" role="status">
      {chosen?<p>{chosen.is_active?'Aktiv':'Vald'} · {chosen.name||'Spotify'}{active&&active.id!==chosen.id?' · Aktiv no på '+active.name:''}</p>
        :<p>{music.manual?'Vald eining er fråkopla.':'Ingen aktiv Spotify-eining.'} Vel ei eining eller start ein låt i Spotify og gå tilbake hit.</p>}
      <p>For lyd på JBL, vel mobilen eller brettet som er kopla til høgtalaren.{model?' Denne eininga heiter '+model+'.':''}</p>
      <a className="secondary-button" data-gg-spotify-open="" href="https://open.spotify.com/">Opna Spotify</a>
    </div>
  </>
}

function SpotifyConnectCard({compact=false}) {
  const music=useMusic()
  useEffect(()=>{
    if(music?.localAllowed&&!music.spotifyDeviceId){
      // Register this browser without moving playback until the user presses play.
      const timer=window.setTimeout(()=>music.prepareLocal(false).catch(()=>{}),0)
      return ()=>window.clearTimeout(timer)
    }
  },[music?.localAllowed,music?.spotifyDeviceId,music?.prepareLocal])
  if (!music) return null
  return <section className={'personal-spotify-player'+(compact?' compact':'')}>
    <div className="personal-spotify-player-head">
      <div className="personal-spotify-mark"><Music2 size={compact?15:18}/></div>
      <div className="personal-spotify-account">
        <span className="section-kicker">PRIVAT SPOTIFY</span>
        <strong>{music.spotifyProfile?.display_name||'Din Spotify-profil'}</strong>
        <small>{music.spotifyConnected?music.spotifyStatus:'Ikkje tilkopla'}</small>
      </div>
      {music.spotifyConnected&&<button type="button" className="spotify-disconnect" onClick={music.disconnectSpotify} title="Kople frå Spotify" aria-label="Kople frå Spotify"><LogOut size={14}/></button>}
    </div>
    {music.spotifyConnected ? <>
      <div className="personal-spotify-now">
        <div className="personal-spotify-art">{music.spotifyTrack?.imageUrl&&!compact?<img src={music.spotifyTrack.imageUrl} alt=""/>:<Disc3 size={compact?19:25}/>}</div>
        <div className="personal-spotify-meta">
          <strong>{music.spotifyTrack?.name||'Ingen song spelar no'}</strong>
          <span>{music.spotifyTrack?.artists?.join(', ')||'Vel ei speleliste eller søk etter ein song'}</span>
        </div>
        {music.spotifyTrack?.externalUrl&&<a className="spotify-open-track" href={music.spotifyTrack.externalUrl} target="_blank" rel="noreferrer" aria-label="Opna song i Spotify"><ExternalLink size={13}/></a>}
      </div>
      <div className="personal-spotify-controls">
        <button type="button" onClick={()=>music.spotifyAction('previous')} disabled={music.spotifyBusy||!music.spotifyConnected} aria-label="Førre song"><SkipBack size={compact?14:17}/></button>
        <button type="button" className="spotify-play-button" onClick={()=>music.spotifyAction(music.spotifyPlaying?'pause':'play')} disabled={music.spotifyBusy||!music.spotifyConnected} aria-label={music.spotifyPlaying?'Pause':'Spel av'}>{music.spotifyPlaying?<Pause size={compact?15:18}/>:<Play size={compact?15:18}/>}</button>
        <button type="button" onClick={()=>music.spotifyAction('next')} disabled={music.spotifyBusy||!music.spotifyConnected} aria-label="Neste song"><SkipForward size={compact?14:17}/></button>
        <button type="button" onClick={()=>music.spotifyAction('refresh')} disabled={music.spotifyBusy} aria-label="Oppdater Spotify"><RefreshCw size={compact?13:15}/></button>
      </div>
      {!compact&&music.autoLocal&&(music.spotifyDevices.length>0||music.spotifyDeviceId)&&<div className="personal-spotify-selects">
        <label><span><Headphones size={12}/> Spotify-eining</span><select disabled={music.spotifyBusy} value={music.spotifyDeviceId} onChange={event=>music.setSpotifyDeviceId(event.target.value)}><option value="">Denne eininga · automatisk</option>{music.spotifyDeviceId&&!music.spotifyDevices.some(d=>d.id===music.spotifyDeviceId)&&<option value={music.spotifyDeviceId}>Fråkopla</option>}{music.spotifyDevices.map(device=><option key={device.id} value={device.id}>{device.name}{device.is_active?' · aktiv':''}</option>)}</select></label>
      </div>}
      {music.autoLocal&&!music.spotifyDeviceId&&<div className="spotify-hint">
        {music.localAllowed?(!compact&&'Denne eininga · automatisk'):<button type="button" className="secondary-button" onClick={music.connectSpotify}>Godkjenn avspeling her</button>}
      </div>}
      {music.control&&!compact&&<ConnectOutput music={music}/>}
      {!music.autoLocal&&!music.control&&<>
      {!compact&&<div className="personal-spotify-selects">
        <label><span><Headphones size={12}/> Spotify-eining</span><select disabled={!music.spotifyDevices.length||music.spotifyBusy} value={music.spotifyDeviceId} onChange={event=>music.setSpotifyDeviceId(event.target.value)}><option value="">{music.spotifyDevices.length?'Vel eining …':'Ingen einingar funne'}</option>{music.spotifyDeviceId&&!music.spotifyDevices.some(d=>d.id===music.spotifyDeviceId)&&<option value={music.spotifyDeviceId}>Fråkopla</option>}{music.spotifyDevices.map(device=><option key={device.id} value={device.id}>{device.name}{device.is_active?' · aktiv':''}</option>)}</select></label>
      </div>}
      {!music.spotifyDeviceId&&<div className="spotify-hint"><p>Opna Spotify med same konto, start ein song og gå tilbake hit. GarasjeGym leitar etter eininga på nytt når du kjem tilbake.</p><a className="secondary-button" href="https://open.spotify.com/" target="_blank" rel="noopener noreferrer"><ExternalLink size={14}/> Opna Spotify</a> <button type="button" className="secondary-button" disabled={music.spotifyBusy} onClick={()=>music.spotifyAction('refresh')}>Oppdater einingar</button></div>}
      </>}
    </> : <div className="personal-spotify-connect">
      {!compact&&<p>Kople til din eigen Spotify-profil. GarasjeGym lagrar ikkje Spotify-passord eller deler kontoen med andre.</p>}
      <button type="button" className="spotify-connect-button" onClick={music.connectSpotify}><LogIn size={15}/> Kople til Spotify</button>
    </div>}
    {music.spotifyError&&<div className="spotify-error" role="alert">{music.spotifyError}{music.spotifyConnected&&(/utløpt|tilbakekalla|Kople frå og til/i.test(music.spotifyError)?<button type="button" className="secondary-button" onClick={music.connectSpotify}>Kople til på nytt</button>:<button type="button" className="secondary-button" disabled={music.spotifyBusy} onClick={()=>music.spotifyAction('refresh')}>Oppdater einingar</button>)}</div>}
  </section>
}

function TrackRow({track,onPlay,busy=false,compact=false}) {
  return <article className={'spotify-track-row'+(compact?' compact':'')}>
    <div className="spotify-track-art">{track.album?.images?.[0]?.url?<img src={track.album.images[0].url} alt=""/>:<Disc3 size={16}/>}</div>
    <div className="spotify-track-copy"><strong>{track.name}</strong><small>{(track.artists||[]).map(artist=>artist.name||artist).join(', ')}{track.album?.name?' · '+track.album.name:''}</small></div>
    <button type="button" className="spotify-row-play" onClick={()=>onPlay(track)} disabled={busy} aria-label={'Spel '+track.name}><Play size={14}/></button>
    {track.external_urls?.spotify&&<a href={track.external_urls.spotify} target="_blank" rel="noreferrer" className="spotify-row-link" aria-label="Opna i Spotify"><ExternalLink size={12}/></a>}
  </article>
}

function useDebouncedSpotifySearch(searchSpotify,connected,query,active=true) {
  const [results,setResults]=useState({tracks:[],artists:[]})
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  useEffect(()=>{
    let live=true
    const value=query.trim()
    if (!active||!connected||value.length<2) {
      setResults({tracks:[],artists:[]})
      setBusy(false)
      setError('')
      return ()=>{live=false}
    }
    setBusy(true)
    setError('')
    const timer=window.setTimeout(async()=>{
      try {
        const next=await searchSpotify(value)
        if (live) setResults(next)
      } catch(err) {
        if (live) setError(err.message||'Søket feila.')
      } finally {
        if (live) setBusy(false)
      }
    },350)
    return ()=>{live=false;window.clearTimeout(timer)}
  },[searchSpotify,connected,query,active])
  return {results,busy,error}
}

function GenreButtons({music,compact=false}) {
  return <div className={'spotify-genre-buttons'+(compact?' compact':'')}>
    {SPOTIFY_GENRES.map(genre=>{
      const Icon=genre.Icon
      const configured=Boolean(music.genrePlaylists[genre.id])
      const active=music.activeGenre===genre.id
      return <button type="button" key={genre.id} className={active?'selected':''} title={configured?genre.label:genre.label+' – finn og start ei musikkø automatisk'} aria-label={genre.label} aria-pressed={active} disabled={!music.spotifyConnected||music.spotifyBusy} onClick={()=>music.playGenre(genre.id)}>
        <Icon size={compact?13:16}/><span>{genre.label}</span>
      </button>
    })}
  </div>
}

export function Music() {
  const music=useMusic()
  const [tab,setTab]=useState('search')
  const [query,setQuery]=useState('')
  const [playlistQuery,setPlaylistQuery]=useState('')
  const [selectedPlaylistId,setSelectedPlaylistId]=useState('')
  const [playlistItems,setPlaylistItems]=useState([])
  const [playlistItemsBusy,setPlaylistItemsBusy]=useState(false)
  const [playlistItemsError,setPlaylistItemsError]=useState('')
  const [savingGenre,setSavingGenre]=useState('')
  const search=useDebouncedSpotifySearch(music.searchSpotify,music.spotifyConnected,query,tab==='search')
  const visiblePlaylists=useMemo(()=>music.spotifyPlaylists.filter(playlist=>(playlist.name||'').toLowerCase().includes(playlistQuery.toLowerCase())),[music.spotifyPlaylists,playlistQuery])
  const selectedPlaylist=music.spotifyPlaylists.find(playlist=>playlist.id===selectedPlaylistId)

  async function openPlaylist(playlist) {
    setSelectedPlaylistId(playlist.id)
    setPlaylistItems([])
    setPlaylistItemsError('')
    setPlaylistItemsBusy(true)
    try {
      const items=await music.getPlaylistItems(playlist.id)
      setPlaylistItems(items)
    } catch(error) {
      setPlaylistItemsError(error.message||'Klarte ikkje henta songane i spelelista.')
    } finally {
      setPlaylistItemsBusy(false)
    }
  }

  async function changeGenre(genreId,uri) {
    setSavingGenre(genreId)
    music.setSpotifyError('')
    try {
      await music.saveGenrePlaylist(genreId,uri)
    } catch(error) {
      music.setSpotifyError(error.message||'Kunne ikkje lagra sjangerkoplinga.')
    } finally {
      setSavingGenre('')
    }
  }

  return <div className="music-page">
    <div className="music-heading">
      <div className="music-heading-icon"><Headphones size={22}/></div>
      <div><span className="section-kicker">GARASJEGYM · DIN MUSIKK</span><h2>Spotify</h2><p>Enkel musikkstyring – direkte frå treningsmodus.</p></div>
    </div>
    <SpotifyConnectCard/>
    <div className="music-personal-use-note"><Headphones size={14}/> For personleg lytting på di eiga eining og med eigne hovudtelefonar. Ikkje bruk integrasjonen til felles/offentleg avspeling.</div>
    {music.spotifyConnected&&<>
      <GenreButtons music={music}/>
      <nav className="music-tabs" aria-label="Spotify-funksjonar">
        <button type="button" className={tab==='search'?'selected':''} onClick={()=>setTab('search')}><Search size={14}/> Søk</button>
        <button type="button" className={tab==='playlists'?'selected':''} onClick={()=>setTab('playlists')}><ListMusic size={14}/> Spelelister</button>
        <button type="button" className={tab==='genres'?'selected':''} onClick={()=>setTab('genres')}><Settings2 size={14}/> Sjangerknappar</button>
      </nav>
      {tab==='search'&&<section className="spotify-content-panel">
        <label className="spotify-search-field"><Search size={16}/><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Søk etter song eller artist …"/>{query&&<button type="button" onClick={()=>setQuery('')} aria-label="Tøm søk"><X size={14}/></button>}</label>
        {query.trim().length<2?<p className="spotify-panel-hint">Skriv minst to teikn for å søka i Spotify-katalogen.</p>:search.busy?<div className="spotify-panel-loading"><LoaderCircle size={16} className="spin"/> Søkjer …</div>:search.error?<div className="spotify-error">{search.error}</div>:<>
          {search.results.tracks.length>0&&<div className="spotify-results-group"><h4>Songar</h4>{search.results.tracks.map(track=><TrackRow key={track.id} track={track} onPlay={music.playTrack} busy={music.spotifyBusy}/>)}</div>}
          {search.results.artists.length>0&&<div className="spotify-results-group"><h4>Artistar</h4>{search.results.artists.map(artist=><article className="spotify-artist-row" key={artist.id}><div className="spotify-artist-art">{artist.images?.[0]?.url?<img src={artist.images[0].url} alt=""/>:<Music2 size={16}/>}</div><strong>{artist.name}</strong>{artist.external_urls?.spotify&&<a href={artist.external_urls.spotify} target="_blank" rel="noreferrer">Opna i Spotify <ExternalLink size={12}/></a>}</article>)}</div>}
          {!search.results.tracks.length&&!search.results.artists.length&&<div className="empty-state">Ingen songar eller artistar fannst.</div>}
        </>}
      </section>}
      {tab==='playlists'&&<section className="spotify-content-panel">
        <label className="spotify-search-field"><Search size={16}/><input value={playlistQuery} onChange={event=>setPlaylistQuery(event.target.value)} placeholder="Filtrer speelistene dine …"/>{playlistQuery&&<button type="button" onClick={()=>setPlaylistQuery('')} aria-label="Tøm filter"><X size={14}/></button>}</label>
        <div className="spotify-playlist-browser">
          <div className="spotify-playlist-list">{visiblePlaylists.length?visiblePlaylists.map(playlist=><article className={'spotify-playlist-row '+(selectedPlaylistId===playlist.id?'selected':'')} key={playlist.id}>
            <button type="button" className="spotify-playlist-open" onClick={()=>openPlaylist(playlist)}>
              <span className="spotify-playlist-art">{playlist.images?.[0]?.url?<img src={playlist.images[0].url} alt=""/>:<ListMusic size={17}/>}</span>
              <span><strong>{playlist.name}</strong><small>{playlist.tracks?.total??playlist.items?.total??'–'} songar</small></span>
            </button>
            <button type="button" className="spotify-row-play" title="Spel speleliste på vald Spotify-eining" onClick={()=>music.playPlaylist(playlist.uri)} disabled={music.spotifyBusy}><Play size={14}/></button>
          </article>):<div className="empty-state">Ingen spelelister passar søket.</div>}</div>
          {selectedPlaylist&&<aside className="spotify-playlist-detail">
            <div className="spotify-playlist-detail-head"><strong>{selectedPlaylist.name}</strong><button type="button" onClick={()=>setSelectedPlaylistId('')} aria-label="Lukk speleliste"><X size={14}/></button></div>
            {playlistItemsBusy?<div className="spotify-panel-loading"><LoaderCircle size={15} className="spin"/> Hentar songar …</div>:playlistItemsError?<div className="spotify-error">{playlistItemsError}</div>:playlistItems.length?playlistItems.slice(0,50).map((track,index)=><TrackRow key={track.id||track.uri||index} track={track} onPlay={music.playTrack} busy={music.spotifyBusy} compact/>):<div className="empty-state">Ingen songar å visa.</div>}
          </aside>}
        </div>
      </section>}
      {tab==='genres'&&<section className="spotify-content-panel">
        <div className="spotify-section-intro"><strong>Kopla hurtigknappane til spelelister</strong><span>Vel kva av speelistene dine kvar sjanger skal starta. Valet blir lagra på GarasjeGym-profilen din.</span></div>
        <div className="spotify-genre-settings">{SPOTIFY_GENRES.map(genre=>{
          const Icon=genre.Icon
          return <label className="spotify-genre-setting" key={genre.id}><span className="spotify-genre-setting-name"><Icon size={17}/><strong>{genre.label}</strong></span><select value={music.genrePlaylists[genre.id]||''} disabled={savingGenre===genre.id} onChange={event=>changeGenre(genre.id,event.target.value)}><option value="">Ikkje kopla</option>{music.spotifyPlaylists.map(playlist=><option key={playlist.id} value={playlist.uri}>{playlist.name}</option>)}</select>{savingGenre===genre.id&&<small>Lagrar …</small>}</label>
        })}</div>
      </section>}
    </>}
    <p className="music-footnote">Kvar medlem koplar til sin eigen Spotify-konto. Tilgangsdata og sjangerkoplingar blir haldne separate per GarasjeGym-brukar. Spotify-passord blir aldri lagra i GarasjeGym.</p>
  </div>
}

export function MusicMiniPlayer({liveCompact=false}) {
  const music=useMusic()
  const [toolsOpen,setToolsOpen]=useState(false)
  const [toolsTab,setToolsTab]=useState('search')
  const [query,setQuery]=useState('')
  const [playlistQuery,setPlaylistQuery]=useState('')
  const search=useDebouncedSpotifySearch(music.searchSpotify,music.spotifyConnected,query,toolsOpen&&toolsTab==='search')
  const visiblePlaylists=music.spotifyPlaylists.filter(playlist=>(playlist.name||'').toLowerCase().includes(playlistQuery.toLowerCase()))

  return <div className={liveCompact?'timer-music-stack timer-music-stack--live':'timer-music-stack'}>
    <div className="timer-spotify-mini-line">
      <div className="timer-spotify-mini-track"><Music2 size={15}/><span><strong>{music?.spotifyTrack?.name||'Spotify'}</strong><small>{music?.spotifyTrack?.artists?.join(', ')|| (music?.spotifyConnected?(music.spotifyDeviceId?'Vald Spotify-eining':music.autoLocal?'Denne eininga':'Spotify'):'Kople til profilen din')}</small></span></div>
      {music?.spotifyConnected&&music.autoLocal&&!music.spotifyDeviceId&&!music.localAllowed?<button type="button" className="spotify-mini-connect" onClick={music.connectSpotify}>Godkjenn Spotify</button>:music?.spotifyConnected?<div className="timer-spotify-mini-controls">
        <button type="button" onClick={()=>music.spotifyAction('previous')} disabled={music.spotifyBusy||!music.spotifyConnected} aria-label="Førre song"><SkipBack size={13}/></button>
        <button type="button" className="main" onClick={()=>music.spotifyAction(music.spotifyPlaying?'pause':'play')} disabled={music.spotifyBusy||!music.spotifyConnected} aria-label={music.spotifyPlaying?'Pause':'Spel av'}>{music.spotifyPlaying?<Pause size={14}/>:<Play size={14}/>}</button>
        <button type="button" onClick={()=>music.spotifyAction('next')} disabled={music.spotifyBusy||!music.spotifyConnected} aria-label="Neste song"><SkipForward size={13}/></button>
      </div>:<button type="button" className="spotify-mini-connect" onClick={music.connectSpotify}><LogIn size={13}/> Kople til</button>}
      <button type="button" className={'timer-spotify-tools-toggle'+(toolsOpen?' selected':'')} onClick={()=>setToolsOpen(value=>!value)} aria-expanded={toolsOpen} aria-label={toolsOpen?'Lukk musikkval':'Opna musikkval: søk, spelelister og sjanger'} title="Fleire musikkval">{toolsOpen?<X size={14}/>:<ListMusic size={16}/>}</button>
    </div>
    {!liveCompact&&<GenreButtons music={music} compact/>}
    {toolsOpen&&<div className="spotify-mini-tools" role="dialog" aria-label="Spotify-søk og spelelister">
      <div className="spotify-mini-tools-head"><strong>Musikkval · Spotify</strong><button type="button" onClick={()=>setToolsOpen(false)} aria-label="Lukk"><X size={14}/></button></div>
      {!music.spotifyConnected?<div className="empty-state">Kople til Spotify-profilen for å søka og sjå spelelister.</div>:<>
        <nav className="spotify-mini-tabs"><button type="button" className={toolsTab==='search'?'selected':''} onClick={()=>setToolsTab('search')}><Search size={12}/> Søk</button><button type="button" className={toolsTab==='playlists'?'selected':''} onClick={()=>setToolsTab('playlists')}><ListMusic size={12}/> Spelelister</button><button type="button" className={toolsTab==='genres'?'selected':''} onClick={()=>setToolsTab('genres')}><Music2 size={12}/> Sjanger</button></nav>
        {toolsTab==='search'?<>
          <label className="spotify-search-field"><Search size={13}/><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Song eller artist …"/></label>
          {query.trim().length>=2&&search.busy&&<div className="spotify-panel-loading"><LoaderCircle size={13} className="spin"/> Søkjer …</div>}
          {search.error&&<div className="spotify-error">{search.error}</div>}
          {search.results.tracks.slice(0,5).map(track=><TrackRow key={track.id} track={track} onPlay={music.playTrack} busy={music.spotifyBusy} compact/>)}
          {search.results.artists.slice(0,3).map(artist=><article className="spotify-artist-row compact" key={artist.id}><strong>{artist.name}</strong>{artist.external_urls?.spotify&&<a href={artist.external_urls.spotify} target="_blank" rel="noreferrer">Opna <ExternalLink size={11}/></a>}</article>)}
          {query.trim().length>=2&&!search.busy&&!search.error&&!search.results.tracks.length&&!search.results.artists.length&&<small className="spotify-panel-hint">Ingen treff.</small>}
        </>:toolsTab==='genres'?<GenreButtons music={music} compact/>:<>
          <label className="spotify-search-field"><Search size={13}/><input value={playlistQuery} onChange={event=>setPlaylistQuery(event.target.value)} placeholder="Filtrer spelelister …"/></label>
          <div className="spotify-mini-playlists">{visiblePlaylists.slice(0,10).map(playlist=><div className="spotify-mini-playlist" key={playlist.id}><span><strong>{playlist.name}</strong><small>{playlist.tracks?.total??playlist.items?.total??'–'} songar</small></span><button type="button" onClick={()=>music.playPlaylist(playlist.uri)} disabled={music.spotifyBusy} aria-label={'Spel '+playlist.name}><Play size={13}/></button></div>)}</div>
        </>}
      </>}
    </div>}
    {music?.spotifyError&&!toolsOpen&&<small className="spotify-mini-error">{music.spotifyError}</small>}
  </div>
}
