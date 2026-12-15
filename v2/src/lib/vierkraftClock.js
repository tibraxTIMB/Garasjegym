// Four concurrent stations, one shared clock.
export function vierkraftFrame(plan,elapsed){
 if(plan?.version!==1||![1,2].includes(plan.active_round)||plan.station_seconds!==240||plan.transition_seconds!==30||plan.round_duration_seconds!==1080||plan.work_seconds!==40||plan.rest_seconds!==20||!Array.isArray(plan.stations)||plan.stations.length!==4||!plan.stations.every((s,i)=>typeof s.title==='string'&&Array.isArray(s.items)&&s.items.length===(i===0?1:4)&&s.items.every(x=>typeof x.name==='string')))return null;
 const t=Math.max(0,Math.min(1080,Math.floor(Number(elapsed)||0)));
 const finished=t===1080,slot=Math.min(3,Math.floor(t/270)),offset=t-slot*270,swap=offset>=240,minute=Math.min(3,Math.floor(offset/60)),second=offset%60,rest=second>=40;
 const phase=finished?'FERDIG':swap?'BYTE STASJON':rest?'KVILE':'ARBEID',remaining=finished?0:swap?270-offset:rest?60-second:40-second;
 const next=(slot+1)%4;
 const cards=plan.stations.map((s,i)=>({title:s.title,station:i+1,athlete:['A','B','C','D'][(i-slot+4)%4],nextAthlete:['A','B','C','D'][(i-next+4)%4],items:s.items.map(x=>x.name),current:i===0?'Row':s.items[minute].name,rowRemaining:i===0&&!swap&&!finished?240-offset:null,rowRest:false,phase:finished?'done':swap?'swap':i===0||!rest?'work':'rest',activeIndex:i===0?0:minute}));
 return {slot:slot+1,round:plan.active_round,phase,remaining,swap,finished,minute:minute+1,cards,boundary:!finished&&t>0&&(offset===0||offset===240||offset<240&&(second===0||second===40)),signal:swap?'station':rest?'rest':'round'};
}
