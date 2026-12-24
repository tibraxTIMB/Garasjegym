(function(id){
 if(location.origin!=='https://tibraxtimb.github.io'||!location.pathname.startsWith('/Garasjegym/')||!/^[A-Za-z0-9]{22}$/.test(id))return 'blocked';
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
 if(!m.spotifyConnected)return 'login';
 if(m.spotifyBusy)return 'busy';
 if(!m.spotifyCanControl)return 'device';
 try{
   Promise.resolve(m.playTrack({uri:'spotify:track:'+id})).catch(()=>{});
   return 'sent';
 }catch(e){return 'blocked'}
})
