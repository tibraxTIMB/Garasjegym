// Practical, non-clinical training signal. No estimated tissue recovery time,
// injury probability, or permission to train. Positive evidence can raise a flag;
// missing evidence cannot create a green light. Rules are provisional.
import {daysBefore} from './lifePerformance.js'

const labels={green:'Grøn · stabilt målebilete',orange:'Oransje · tilpass økta',red:'Raud · prioriter ro',unknown:'Grå · avgrensa grunnlag'}
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
const unique=values=>[...new Set(values.filter(Boolean))]
const axis=(tone,reason)=>({tone,reason})

export function recoveryTrafficLight({today,checkin,history,advice,health}={}){
 const empty=axis('unknown','For lite data')
 if(!validDate(today))return {tone:'unknown',label:labels.unknown,reason:'Dato manglar.',action:'Kontroller dagsform og historikk.',axes:{systemic:empty,training:empty,checkin:empty}}
 const c=checkin?.date===today?checkin:{}
 const complete=typeof c.sick==='boolean'&&typeof c.pain==='boolean'&&['low','normal','high'].includes(c.energy)&&['poor','normal','good'].includes(c.sleep)
 const low=c.energy==='low'||c.sleep==='poor'
 const self=c.sick===true?axis('red','Du har meldt sjukdomskjensle')
  :c.pain===true?axis('orange','Du har meldt smerte eller ubehag')
  :low?axis('orange','Lite overskot eller dårleg søvn')
  :complete?axis('green','God rapportert dagsform'):axis('unknown','Svar på dagsformspørsmåla')

 const fresh=health?.status==='read-only'&&health.fetchedDay===today&&Array.isArray(health.days)
 const signs=fresh&&Array.isArray(advice?.signals)?advice.signals:[]
 const changed=signs.filter(s=>s?.status==='changed')
 const acute=signs.filter(s=>s?.acute===true&&s.status!=='changed')
 const adverse=unique([...changed,...acute].map(s=>s.label))
 // No green based only on one daily reading or invalid/stale baseline.
 const core=['hrvMs','restingBpm','sleepSeconds']
 const coreReady=core.every(k=>signs.some(s=>s.key===k&&s.status==='no-persistent-change'&&s.lastDate===today))
 const signReason=adverse.length?adverse.join(', ')+': avvik frå ditt eige målte normalnivå.':''
 const physiologicalCore=changed.some(s=>s.key==='hrvMs'||s.key==='restingBpm')
 const sy=changed.length>=3&&physiologicalCore?axis('red',signReason)
  :adverse.length?axis('orange',signReason)
  :coreReady?axis('green','HRV, kvilepuls og søvn: ingen tydelege ugunstige avvik i målingane')
  :axis('unknown','Treng dagens HRV, kvilepuls og søvn samt eige normalnivå')

 const knownHistory=Array.isArray(history?.logs)&&history.partial!==true
 const ggDays=new Set((Array.isArray(history?.logs)?history.logs:[]).filter(l=>l?.id&&validDate(l.workout_date)&&l.workout_date>=daysBefore(today,6)&&l.workout_date<=today).map(l=>l.workout_date))
 const act=advice?.activity
 const combined=Number.isFinite(act?.combinedDays)?Math.max(ggDays.size,act.combinedDays):ggDays.size
 const highFrequency=combined>=5
 const repeated=unique([...(advice?.local??[]).map(p=>p.label),...(advice?.mechanical?.higher??[]).map(p=>p.label)])
 const greaterVolume=unique((advice?.exerciseTrend?.higher??[]).map(p=>p.name))
 const trainingReasons=[]
 if(highFrequency)trainingReasons.push('Minst '+combined+' registrerte treningsdagar siste veke')
 if(repeated.length)trainingReasons.push('Gjenteken rørsleeksponering: '+repeated.slice(0,2).join(', '))
 if(greaterVolume.length)trainingReasons.push('Større registrert øvingsvolum: '+greaterVolume.slice(0,2).join(', '))
 // This checks calendar/source coverage, not completeness of every set.
 const knownFrequency=knownHistory&&act?.historyComplete===true&&act.status==='available'
 const localKnown=advice?.quality?.history==='available'
 const training=trainingReasons.length?axis('orange',trainingReasons.join('. ')+'.')
  :knownFrequency&&localKnown?axis('green','Ingen tydeleg registrert opphoping i dei siste sju dagane')
  :axis('unknown',knownFrequency?'Individuelle øvingsdetaljar er avgrensa':'Samla aktivitetsdekning er avgrensa')

 // An orange signal needs just one supported concern; stronger guidance needs
 // convergence of persistent markers, symptoms or registered training density.
 // Red means prioritize a lighter/rest day, never a diagnosis or a ban.
 let tone='unknown',reason='',action=''
 if(self.tone==='red'){
  tone='red';reason=self.reason+'.';action='Prioriter kvile og utset hard trening.'
 }else if(sy.tone==='red'||changed.length>=2&&physiologicalCore&&(low||highFrequency||repeated.length>0)){
  tone='red';reason=[signReason,low?'Dagsforma er låg.':null,trainingReasons[0]??null].filter(Boolean).join(' ')
  action='Prioriter ein roleg dag og vurder dagsforma på nytt før neste harde økt.'
 }else if([self,sy,training].some(a=>a.tone==='orange')){
  tone='orange';reason=unique([self.tone==='orange'?self.reason+'.':null,sy.tone==='orange'?sy.reason:null,training.tone==='orange'?training.reason:null]).join(' ')
  action=c.pain===true?'Unngå rørsler som gir smerte, og tilpass eller utset økta.':repeated.length?'Vurder ei lettare økt eller andre rørslemønster.':'Vurder lettare intensitet eller volum i dag.'
 }else if(self.tone==='green'&&sy.tone==='green'&&knownFrequency){
  tone='green';reason='Ingen tydelege varselsignal i dei tilgjengelege dataa.'+(!localKnown?' Øvingsdetaljane er avgrensa.':'')
  action='Vurder den planlagde økta etter dagsform; tilpass ved ubehag.'
 }else{
  reason=unique([self.tone==='unknown'?self.reason+'.':null,sy.tone==='unknown'?sy.reason+'.':null,!knownFrequency?'Samla treningshistorikk er avgrensa.':null]).join(' ')
  action='Hent oppdaterte data og sjekk dagsforma.'
 }
 return {tone,label:labels[tone],reason,action,axes:{systemic:sy,training,checkin:self},
  flags:{persistent:changed.map(s=>s.label),acute:acute.map(s=>s.label),trainingDays:combined,knownFrequency,localKnown}}
}
