(function(action,attempt=0){
 if(location.origin!=='https://tibraxtimb.github.io'||!location.pathname.startsWith('/Garasjegym/')||(document.hidden&&action!==0))return 'idle';
 const show=x=>x&&x.getClientRects().length>0&&getComputedStyle(x).visibility!=='hidden';
 const panels=Array.from(document.querySelectorAll('.gg-live-timer')).filter(show);
 if(action>=33&&action<=39){
   const visible=s=>Array.from(document.querySelectorAll(s)).filter(show);
   if(panels.length||visible('[role=dialog],dialog[open],.ongoing-workout-return,form input:focus,textarea:focus').length)return 'blocked';
   const names={34:['Gruppetimar'],35:['PT Studio'],36:['Treningslogg'],38:['WOD-bibliotek','Finn ei økt'],39:['Treningsplan']};
   let options=action===33?visible('button[data-gg-kachel-daily]'):visible('.gg-home-zones button').filter(b=>names[action]?.includes(b.textContent.trim()));
   if(options.length===1&&!options[0].disabled){options[0].click();return 'sent'}
   if(options.length>1)return 'blocked';
   if(!visible('.gg-home-zones').length&&attempt<10){
     const home=visible('.app-mobile-nav button[aria-label="Heim"]');
     if(home.length===1&&!home[0].disabled&&home[0].getAttribute('aria-current')!=='page')home[0].click();
   }
   return 'wait';
 }
 if(panels.length!==1)return 'idle';
 const root=panels[0],find=s=>root.querySelector(s);
 const dock=find('.gg-timer-secondary-actions[data-state]');
 if(!dock)return 'idle';
 const st=dock.dataset.state;
 const label=(find('.gg-live-timer__time-label')?.textContent||'').trim().toUpperCase();
 let phase=st==='ready'?'ready':st==='complete'?'done':st==='paused'?'paused':st==='countdown'?'prepare':
 st==='running'?(/KVILE|HVILE|BYTE|BYTTE|PAUSE|NESTE START|REST|TRANSITION/.test(label)?'rest':'work'):'idle';
 if(action===0){
   if(phase==='rest'&&/ATT\b|IGJEN|NESTE START|LEFT|REMAIN/.test(label)){
     const node=find('.gg-live-timer__time-label');
     const clock=find('.gg-live-timer__time-value')||find('.gg-live-timer__time')||find('.gg-live-timer__clock')||node?.parentElement;
     const raw=(clock?.textContent||'').trim().toUpperCase().replace(label,'').trim();
     if(/^(?:0{1,2}:)?00:0[0-5]$/.test(raw)||/^[1-5]\s*(?:S|SEK)?$/.test(raw))return 'soon';
   }
   return phase;
 }
 const unique=re=>{
   const matches=Array.from(root.querySelectorAll?.('button')||[]).filter(b=>show(b)&&re.test((b.getAttribute('aria-label')||b.textContent||'').trim()));
   return matches.length===1?matches[0]:null;
 };
 const overlays=Array.from(document.querySelectorAll('[role=dialog],dialog[open],.gg-live-timer__drawer')).filter(show);
 const close=find('button[aria-label="Lukk øvingslista"]');
 if(overlays.length&&!(action===3&&overlays.length===1&&show(close)&&overlays[0].contains(close)))return 'blocked';
 let target=null;
 if(action===1){
   if(st==='ready')target=find('.gg-dock-primary');
   else if(st==='running'||st==='paused'){
     target=find('.gg-live-timer__pause');
     if(!show(target))target=unique(st==='paused'?/^(hald fram|fortset[t]?|vidare|resume|start igjen)( økta| klokka)?$/i:/^(pause|set på pause|pause økta|pause klokka)$/i);
   }
 }
 if(action===2&&phase==='work'){
   let b=find('button.gg-manual-action');
   if(b&&/^RUNDE FULLFØRT/.test(b.getAttribute('aria-label')||'')&&
     /^AMRAP$/i.test((find('.gg-live-timer__identity strong')?.textContent||'').trim()))target=b;
 }
 if(action===5&&phase==='work')target=unique(/^(sett fullført|fullfør sett|registrer sett|godkjenn sett|\+ sett)$/i);
 if(action===2&&phase==='work'&&!target)target=unique(/^(registrer runde|\+ runde|legg til runde)$/i);
 if(action===3)target=show(close)?close:find('button[aria-label="Vis WOD og øvingar"]');
 if(action===3&&!show(target))target=unique(/^(vis øvingar|vis øvingane|øvingar|øvelser|vis wod)$/i);
 if(!show(target)||target.disabled||target.getAttribute('aria-disabled')==='true')return 'blocked';
 let rect=target.getBoundingClientRect();
 if(rect.bottom<0||rect.top>=globalThis.innerHeight){
   target.scrollIntoView({block:'center',behavior:'instant'});rect=target.getBoundingClientRect();
 }
 const hit=document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2);
 if(!hit||!target.contains(hit))return 'blocked';
 target.click();return 'sent';
})
