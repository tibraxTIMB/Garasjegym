// Conservative suggestions, not a recovery percentage or medical diagnosis.
export function recoveryAdvice({checkin,logs=[],today}) {
  if(!checkin||checkin.date!==today)return {level:'unknown',label:'Sjekk dagsforma',reason:'Ingen innsjekk for i dag.'};
  if(checkin.sick===true)return {level:'rest',label:'Prioriter kvile',reason:'Du har meldt sjukdomskjensle. Vent med hard trening.'};
  if(checkin.pain===true)return {level:'adapt',label:'Tilpass eller kvil',reason:'Unngå det som gjer vondt. Vedvarande smerter bør vurderast fagleg.'};
  if(checkin.energy==='low'||checkin.sleep==='poor')return {level:'light',label:'Lett dag',reason:'Låg energi eller dårleg søvn talar for mindre belastning.'};
  const end=Date.parse(today);
  const days=new Set(logs.map(l=>l.workout_date).filter(d=>{const t=Date.parse(d);return t<=end&&t>=end-6*86400000}));
  if(days.size>=5)return {level:'review',label:'Vurder ei lettare økt',reason:'Mange registrerte treningsdagar siste veke; dette er frekvens, ikkje målt belastning.'};
  return {level:'review',label:'Vurder planlagd økt',reason:'Dagsforma er rapportert god. Ta også omsyn til øvingsbelastning og eventuell sjukdom.'};
}
