// Experimental decision support. No clinical thresholds or tissue recovery scores.
import {daysBefore,recoveryAdvice} from './lifePerformance.js'
import {recoveryExposure} from './recoveryExposure.js'
import {recoveryDose} from './recoveryDose.js'
import {recoveryExerciseTrend} from './recoveryExerciseTrend.js'
import {recoveryMechanicalExposure} from './recoveryMechanicalExposure.js'
import {recoveryActivityContext} from './recoveryActivityContext.js'

export const RECOVERY_MODEL_VERSION='0.6.0'
const config={
 hrvMs:{label:'HRV',direction:-1,min:1,max:300,floor:3,source:'hrv'},
 restingBpm:{label:'Kvilepuls',direction:1,min:20,max:250,floor:3,source:'summary'},
 stress:{label:'Stress',direction:1,min:0,max:100,floor:5,source:'summary'},
 sleepSeconds:{label:'Søvn',direction:-1,min:0,max:86400,floor:1800,source:'sleep'}
}
const median=xs=>{const s=[...xs].sort((a,b)=>a-b),m=Math.floor(s.length/2);return s.length%2?s[m]:(s[m-1]+s[m])/2}
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
// 24 preceding days, separate 4-day observation window. Each calendar day
// contributes once. Conflicting duplicates are discarded, not averaged.
export function personalSignal(rows,key,today){
 const c=config[key]
 if(!c||!validDate(today))return null
 const byDate=new Map()
 for(const row of Array.isArray(rows)?rows:[]){
  const d=row?.date,v=row?.[key]
  if(!validDate(d)||d<daysBefore(today,27)||d>today||key==='stress'&&d===today||!Number.isFinite(v)||v<c.min||v>c.max)continue
  if(!byDate.has(d))byDate.set(d,v)
  else if(byDate.get(d)!==v)byDate.set(d,null)
 }
 const values=[...byDate.entries()].filter(([,v])=>v!==null).sort(([a],[b])=>a.localeCompare(b))
 const base=values.filter(([d])=>d<daysBefore(today,3)).map(([,v])=>v)
 const current=values.filter(([d])=>d>=daysBefore(today,3))
 const result={key,label:c.label,baselineDays:base.length,recentDays:current.length,lastDate:current.at(-1)?.[0]??null,baseline:null,recent:null,latest:current.at(-1)?.[1]??null,acute:false,status:'insufficient'}
 if(base.length<14||!current.length||result.lastDate<daysBefore(today,1))return result
 const centre=median(base),recent=median(current.map(([,v])=>v)),mad=median(base.map(v=>Math.abs(v-centre)))
 // Conservative, provisional engineering thresholds: not physiological norms.
 const threshold=Math.max(c.floor,2.5*1.4826*mad)
 const beyond=current.filter(([,v])=>c.direction*(v-centre)>=threshold).length
 const fresh=key==='stress'?result.lastDate===daysBefore(today,1):result.lastDate===today
 // Two consecutive adverse readings matter even if each misses the single-day alert.
 const consecutive=fresh&&current.length>=2&&current.at(-2)[0]===daysBefore(result.lastDate,1)
  &&current.slice(-2).every(([,v])=>c.direction*(v-centre)>=threshold)
 const acute=consecutive||fresh&&c.direction*(result.latest-centre)>=Math.max(2*c.floor,threshold)
 return {...result,baseline:centre,recent,acute,status:current.length<3?'insufficient':beyond>=3&&c.direction*(recent-centre)>=threshold?'changed':'no-persistent-change'}
}
export function recoveryIntelligence({today,checkin,history=null,health=null}={}){
 const valid=validDate(today)
 if(!valid)return {version:RECOVERY_MODEL_VERSION,level:'unknown',label:'Avgrensa datagrunnlag',reason:'Dato manglar.',signals:[],local:[],quality:{history:'missing',garmin:'missing'}}
 const logs=Array.isArray(history?.logs)?history.logs:null
 const exposure=recoveryExposure(logs,{today,partial:history?.partial===true})
 const dose=recoveryDose(logs,{today,partial:history?.partial===true})
 const exerciseTrend=recoveryExerciseTrend(logs,{today,partial:history?.partial===true})
 const mechanical=recoveryMechanicalExposure(logs,{today,partial:history?.partial===true})
 const local=exposure.status==='available'?exposure.patterns.filter(p=>p.days3>=2&&p.days7>=3):[]
 // Never use data fetched on a previous calendar day or sources known to have failed.
 // The caller passes fetch date derived using the authenticated user's calendar.
 const verified=health?.fetchedDay===today&&health?.status==='read-only'&&Array.isArray(health.days)
 const signals=Object.keys(config).map(key=>personalSignal(verified&&health.sources?.[config[key].source]==='available'?health.days:[],key,today))
 const changed=signals.filter(s=>s.status==='changed')
 const usable=signals.filter(s=>s.status!=='insufficient')
 const quality={history:logs===null?'missing':exposure.partial?'partial':'available',garmin:usable.length===0?'missing':usable.length<signals.length?'partial':'available'}
 const activity=recoveryActivityContext(history,health,today,mechanical)
 const own=recoveryAdvice({checkin,logs,today})
 const info={version:RECOVERY_MODEL_VERSION,signals,local,quality,exerciseTrend,mechanical,activity,effortDifference:dose.effortDifference??null}
 // Subjective symptoms override sensor and history guidance. Missing check-in
 // never implies the user feels well. No score or claim a tissue is recovered.
 if(['rest','adapt','light'].includes(own.level))return {...info,...own}
 if(mechanical.higher.length&&changed.length)return {...info,level:'review',label:'Vurder ei lettare økt',reason:mechanical.higher.slice(0,2).map(x=>x.label).join(', ')+': fleire registrerte dagar enn tidlegare, samtidig med endra '+changed.map(x=>x.label).join(', ')+'. Vurder dagsform og variasjon.'}
 if(local.length&&changed.length)return {...info,level:'review',label:'Vurder ei lettare økt',reason:'Gjenteken øvingseksponering ('+local.map(x=>x.label).join(', ')+') og endra '+changed.map(x=>x.label).join(', ')+'. Vurder variasjon og dagsform.'}
 if(changed.length&&activity.historyComplete&&activity.newRunDays>0&&activity.impactDays>=3&&activity.impactRecentDays>=2)return {...info,level:'review',label:'Vurder løp og hopp',reason:'Registrert løp/hopp på '+activity.impactDays+' dagar siste veke (Garmin og GG), samtidig med endra '+changed.map(x=>x.label).join(', ')+'. Vurder dagsform og variasjon; dette er ikkje målt vevsbelastning.'}
 if(changed.length)return {...info,level:'review',label:'Følg med på dagsforma',reason:changed.map(x=>x.label).join(', ')+' har endra seg over fleire dagar mot ditt eige normalnivå. Årsaka er ikkje kjend.'}
 if(mechanical.higher.length)return {...info,level:'review',label:'Sjå på rørslevariasjonen',reason:mechanical.higher.slice(0,2).map(x=>x.label).join(', ')+': fleire registrerte dagar enn i dei førre vekene. Dette måler eksponering, ikkje vevsrestitusjon.'}
 if(local.length)return {...info,level:'review',label:'Vurder lokal belastning',reason:'Gjenteken eksponering: '+local.map(x=>x.label).join(', ')+'. Dette er ikkje målt vevsrestitusjon.'}
 if(exerciseTrend.higher.length)return {...info,level:'review',label:'Sjå på øvingsvolumet',reason:exerciseTrend.higher.slice(0,2).map(t=>t.name).join(', ')+': høgare registrert dagsvolum enn tidlegare i perioden. Vurder dagsform og planlagd økt.'}
 if(activity.historyComplete&&activity.combinedDays>=5&&activity.ggDays<5&&activity.garminOnlyDays>0)return {...info,level:'review',label:'Sjå på samla treningsfrekvens',reason:'Garmin og GarasjeGym viser minst '+activity.combinedDays+' registrerte treningsdagar siste veke. Same kalenderdag er berre telt ein gong. Vurder dagsform og planlagd belastning.'}
 if(own.level==='unknown'||own.label==='Vurder ei lettare økt')return {...info,...own}
 if(quality.history!=='available'||quality.garmin!=='available')return {...info,level:'review',label:'Avgrensa datagrunnlag',reason:'Trenings- eller Garmin-data er ufullstendige. Manglande signal er ikkje teikn på full restitusjon.'}
 return {...info,...own}
}
