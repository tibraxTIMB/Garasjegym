// Narrow bridge for the embedded player. Never return the provider or OAuth data.
export function controlMusic(m,id){
 if(typeof id!=='string'||!(/^[A-Za-z0-9]{22}$/.test(id)||['resume','state','connect','previous','toggle','next','local','refresh'].includes(id)||/^target[0-9]{1,2}$/.test(id)))return 'blocked';
 if(!m)return 'missing';
 const devices=(m.spotifyDevices||[]).filter(d=>d.id&&!d.is_restricted).slice(0,30);
 if(id==='state')return {
   linked:!!m.spotifyConnected,busy:!!m.spotifyBusy,playing:!!m.spotifyPlaying,
   title:String(m.spotifyTrack?.name||'').slice(0,90),
   error:String(m.spotifyError||'').slice(0,180),
   autoLocal:!!m.autoLocal,local:!!m.localAllowed,selected:m.spotifyDeviceId?devices.findIndex(d=>d.id===m.spotifyDeviceId):-2,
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
   if(device!==(m.control?m.manual:m.spotifyDeviceId))m.setSpotifyDeviceId(device);
   return 'chosen';
 }
 if(!m.spotifyCanControl&&id!=='refresh')return 'device';
 try{
   const job=id.length===22?m.playTrack({uri:'spotify:track:'+id}):
      m.spotifyAction(id==='resume'?'play':id==='toggle'?(m.spotifyPlaying?'pause':'play'):id);
   Promise.resolve(job).catch(()=>{});
   return 'sent';
 }catch(e){return 'blocked'}
}
