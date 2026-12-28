const CACHE_PREFIX = 'garasjegym-app-shell-'
// A fresh cache also discards older shell assets and cached partial media responses.
const CACHE_NAME = CACHE_PREFIX + 'v27-werkstatt-admin-boundary'
const APP_SCOPE = '/Garasjegym/'
const SHELL_FILES = [
  APP_SCOPE,
  APP_SCOPE + 'manifest.webmanifest',
  APP_SCOPE + 'garasjegym-49-192.png',
  APP_SCOPE + 'garasjegym-49-512.png',
  APP_SCOPE + 'garasjegym-49-maskable-512.png',
  APP_SCOPE + 'garasjegym-49-favicon-48.png',
  APP_SCOPE + 'garasjegym-49-apple-180.png',
]

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME)
    await cache.addAll(SHELL_FILES)
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys
      .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map(key => caches.delete(key)))
    // Remove only the retired experimental assets, never the user's training drafts or standard WAVs.
    try{
      const audioCache=await caches.open('garasjegym-training-audio-v1')
      const requests=await audioCache.keys()
      await Promise.all(requests.filter(r=>new URL(r.url).pathname.startsWith(APP_SCOPE+'audio/gazelle-pr-ki-v1/')).map(r=>audioCache.delete(r)))
    }catch{}
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin || !url.pathname.startsWith(APP_SCOPE)) return

  // Let the browser request byte ranges directly. Cached 206 responses can
  // break HTML5 video seeking/playback (especially on Android Chrome).
  if (request.headers.has('range') ||
      request.destination === 'video' || request.destination === 'audio' ||
      /\.(mp4|m4v|webm|mp3|m4a|wav|ogg)$/i.test(url.pathname)) return

  // Admin entry and nested routes are online-only: never cache their HTML as the mobile app shell.
  if (url.pathname===APP_SCOPE+'admin'||url.pathname.startsWith(APP_SCOPE+'admin/'))return

  // Test laboratory must never replace the production app-shell cache.
  if (url.pathname===APP_SCOPE+'tablet-lab.html'||url.pathname.startsWith(APP_SCOPE+'tablet-lab-assets/'))return

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request)
        if (response.ok && url.pathname===APP_SCOPE) {
          const cache = await caches.open(CACHE_NAME)
          await cache.put(APP_SCOPE, response.clone())
        }
        return response
      } catch {
        return (await caches.match(request))
          || (await caches.match(APP_SCOPE))
          || Response.error()
      }
    })())
    return
  }

  event.respondWith((async () => {
    const cached = await caches.match(request)
    if (cached) return cached

    try {
      const response = await fetch(request)
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME)
        await cache.put(request, response.clone())
      }
      return response
    } catch {
      return Response.error()
    }
  })())
})

const assignmentIdPattern=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
self.addEventListener('push',event=>{
 let id
 try{id=event.data.json().assignment}catch{}
 event.waitUntil(self.registration.showNotification('GarasjeGym · Ny WOD',{
  body:'Trykk for å opna økta frå PT.',icon:APP_SCOPE+'garasjegym-49-192.png',
  tag:assignmentIdPattern.test(id)?'wod-'+id:'gg-wod',data:{assignment:id}
 }))
})
self.addEventListener('notificationclick',event=>{
 const id=event.notification.data?.assignment
 event.notification.close()
 if(!assignmentIdPattern.test(id))return
 event.waitUntil((async()=>{
  const windows=await self.clients.matchAll({type:'window'})
  const existing=windows.find(c=>new URL(c.url).pathname===APP_SCOPE&&!new URL(c.url).searchParams.has('office'))
  if(existing){
   await existing.focus()
   existing.postMessage({type:'gg-wod-assignment',id})
   return
  }
  await self.clients.openWindow(APP_SCOPE+'?ggWod='+encodeURIComponent(id))
 })())
})
