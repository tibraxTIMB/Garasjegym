// Dates follow the user's GarasjeGym calendar, not the UTC midnight boundary.
export function osloDay(now=new Date()) {
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Oslo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
  const part=key=>parts.find(p=>p.type===key)?.value;
  return [part('year'),part('month'),part('day')].join('-');
}
export function daysBefore(date,n) {
  const day=new Date(date+'T12:00:00Z');day.setUTCDate(day.getUTCDate()-n);return day.toISOString().slice(0,10);
}
export function recentMetric(rows,key,today) {
  const inWindow=(r,a,b)=>r.date>=daysBefore(today,a)&&r.date<=daysBefore(today,b)&&Number.isFinite(r[key]);
  const current=rows.filter(r=>inWindow(r,6,0)).sort((a,b)=>a.date.localeCompare(b.date));
  const previous=rows.filter(r=>inWindow(r,13,7));
  const mean=list=>list.reduce((s,x)=>s+x[key],0)/list.length;
  return {latest:current.at(-1)?.[key]??null,date:current.at(-1)?.date??null,coverage:current.length,
    difference:current.length>=4&&previous.length>=4?mean(current)-mean(previous):null,
    points:current.map(r=>({date:r.date,value:r[key]}))};
}
export function recoveryAdvice({checkin,logs=null,today}) {
  if(!checkin||checkin.date!==today)return {level:'unknown',label:'Avgrensa datagrunnlag',reason:'Ingen individuell dagsform er rapportert.'};
  if(checkin.sick)return {level:'rest',label:'Prioriter kvile',reason:'Du har meldt sjukdomskjensle. Vent med hard trening.'};
  if(checkin.pain)return {level:'adapt',label:'Tilpass eller kvil',reason:'Unngå smertefull belastning. Vedvarande smerter bør vurderast fagleg.'};
  if(checkin.sick==null||checkin.pain==null||!checkin.energy||!checkin.sleep)return {level:'unknown',label:'Avgrensa datagrunnlag',reason:'Ingen individuell dagsform er rapportert.'};
  if(checkin.energy==='low'||checkin.sleep==='poor')return {level:'light',label:'Lett dag',reason:'Låg energi eller dårleg søvn talar for mindre belastning.'};
  if(logs===null)return {level:'review',label:'Vurder planlagd økt',reason:'Treningshistorikken er ikkje tilgjengeleg. Ta omsyn til belastninga dei siste dagane.'};
  const days=new Set(logs.map(l=>l.workout_date).filter(d=>d>=daysBefore(today,6)&&d<=today));
  if(days.size>=5)return {level:'review',label:'Vurder ei lettare økt',reason:'Mange registrerte treningsdagar siste veke; dette måler frekvens, ikkje totalbelastning.'};
  return {level:'review',label:'Vurder planlagd økt',reason:'Dagsforma er rapportert god. Ta også omsyn til belastninga og eventuell sjukdom. Dette er ikkje ei medisinsk godkjenning.'};
}
