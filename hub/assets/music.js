(function(id){
 if(location.origin!=='https://tibraxtimb.github.io'||!location.pathname.startsWith('/Garasjegym/')||!(/^[A-Za-z0-9]{22}$/.test(id)||['resume','state','connect','previous','toggle','next','local','refresh'].includes(id)||/^target[0-9]{1,2}$/.test(id)))return 'blocked';
 // Use the existing GG MusicProvider in this WebView. No credentials leave GG.
 function provider(){
   const root=document.getElementById('root');
   if(!root)return null;
   const key=Object.getOwnPropertyNames(root).find(k=>k.startsWith('__reactContainer$'));
   const current=root[key]?.stateNode?.current;
   if(!current)return null;
   const pending=[current];
   let count=0;
   while(pending.length&&++count<6000){
     const f=pending.pop();
     const m=f.memoizedProps?.value;
     if(m&&typeof m.playTrack==='function'&&typeof m.spotifyAction==='function')return m;
     if(f.sibling)pending.push(f.sibling);
     if(f.child)pending.push(f.child);
   }
   return null;
 }
 const m=provider();
 if(!m)return 'missing';
 const devices=(m.spotifyDevices||[]).filter(d=>d.id&&!d.is_restricted).slice(0,30);
 if(id==='state')return {
   linked:!!m.spotifyConnected,busy:!!m.spotifyBusy,playing:!!m.spotifyPlaying,
   title:String(m.spotifyTrack?.name||'').slice(0,90),
   error:String(m.spotifyError||'').slice(0,180),
   local:!!m.localAllowed,selected:m.spotifyDeviceId?devices.findIndex(d=>d.id===m.spotifyDeviceId):-2,
   names:devices.map(d=>String(d.name||'Spotify').slice(0,60))
 };
 if(m.spotifyBusy)return 'busy';
 if(id==='connect'&&typeof m.connectSpotify==='function'){
   if(document.hidden||document.querySelector('.gg-live-timer'))return 'workout';
   m.connectSpotify();return 'connect';
 }
 if(!m.spotifyConnected)return 'login';
 if(m.autoLocal&&!m.spotifyDeviceId&&!m.localAllowed&&id!=='refresh'&&!id.startsWith('target'))return 'consent';
 if(id==='resume'){
   if(m.spotifyDeviceId)return 'remote';
   if(m.spotifyPlaying)return 'playing';
   if(!m.localAllowed||!m.spotifyCanControl)return 'device';
 }
 if(id==='local'||id.startsWith('target')){
   if(id==='local'&&!m.localAllowed)return 'login';
   const device=id==='local'?'':devices[Number(id.slice(6))]?.id;
   if(device===undefined||typeof m.setSpotifyDeviceId!=='function')return 'device';
   if(device!==m.spotifyDeviceId)m.setSpotifyDeviceId(device);
   return 'chosen';
 }
 if(!m.spotifyCanControl&&id!=='refresh')return 'device';
 try{
   const job=id.length===22?m.playTrack({uri:'spotify:track:'+id}):
      m.spotifyAction(id==='resume'?'play':id==='toggle'?(m.spotifyPlaying?'pause':'play'):id);
   Promise.resolve(job).catch(()=>{});
   return 'sent';
 }catch(e){return 'blocked'}
})
