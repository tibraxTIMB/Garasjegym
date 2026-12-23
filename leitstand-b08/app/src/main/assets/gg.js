(function(action){
 if(location.origin!=='https://tibraxtimb.github.io'||!location.pathname.startsWith('/Garasjegym/')||document.hidden)return 'idle';
 const show=x=>x&&x.getClientRects().length>0&&getComputedStyle(x).visibility!=='hidden';
 const panels=Array.from(document.querySelectorAll('.gg-live-timer')).filter(show);
 if(panels.length!==1)return 'idle';
 const root=panels[0],find=s=>root.querySelector(s);
 const dock=find('.gg-timer-secondary-actions[data-state]');
 if(!dock)return 'idle';
 const st=dock.dataset.state;
 const label=(find('.gg-live-timer__time-label')?.textContent||'').trim().toUpperCase();
 let phase=st==='ready'?'ready':st==='complete'?'done':st==='paused'?'paused':st==='countdown'?'prepare':
 st==='running'?(/KVILE|BYTE|PAUSE|NESTE START/.test(label)?'rest':'work'):'idle';
 if(action===0)return phase;
 const overlays=Array.from(document.querySelectorAll('[role=dialog],dialog[open],.gg-live-timer__drawer')).filter(show);
 const close=find('button[aria-label="Lukk øvingslista"]');
 if(overlays.length&&!(action===3&&overlays.length===1&&show(close)&&overlays[0].contains(close)))return 'blocked';
 let target=null;
 if(action===1){
   if(st==='ready')target=find('.gg-dock-primary');
   else if(st==='running'||st==='paused')target=find('.gg-live-timer__pause');
 }
 if(action===2&&phase==='work'){
   let b=find('button.gg-manual-action');
   if(b&&/^RUNDE FULLFØRT/.test(b.getAttribute('aria-label')||'')&&
     /^AMRAP$/i.test((find('.gg-live-timer__identity strong')?.textContent||'').trim()))target=b;
 }
 if(action===3)target=show(close)?close:find('button[aria-label="Vis WOD og øvingar"]');
 if(!show(target)||target.disabled||target.getAttribute('aria-disabled')==='true')return 'blocked';
 const rect=target.getBoundingClientRect();
 const hit=document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2);
 if(!hit||!target.contains(hit))return 'blocked';
 target.click();return 'sent';
})
