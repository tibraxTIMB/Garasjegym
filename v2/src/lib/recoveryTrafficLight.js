// Practical, non-clinical training signal. No estimated tissue recovery time,
// injury probability, or permission to train. Positive evidence can raise a flag;
// missing objective evidence cannot create a green light. Optional symptom
// flags can only make a signal more cautious; absence is not absence of symptoms.
import {daysBefore} from './lifePerformance.js'

const labels={green:'Grøn · følg planen',orange:'Oransje · tilpass økta',red:'Raud · prioriter ro',unknown:'Grå · manglar data'}
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
const unique=values=>[...new Set(values.filter(Boolean))]
const axis=(tone,reason)=>({tone,reason})

export function recoveryTrafficLight({today,checkin,history,advice,health}={}){
 const empty=axis('unknown','For lite data')
 if(!validDate(today))return {tone:'unknown',label:labels.unknown,reason:'Dato manglar.',action:'Kontroller dagsform og historikk.',axes:{systemic:empty,training:empty,checkin:empty}}
 const c=checkin?.date===today?checkin:{}
 const low=c.energy==='low'||c.sleep==='poor'
 const self=c.sick===true?axis('red','Du har meldt sjukdomskjensle')
  :c.pain===true?axis('orange','Du har meldt smerte eller ubehag')
  :low?axis('orange','Lite overskot eller dårleg søvn')
  :axis('unknown','Ingen avvik meldt; dagsforma er ikkje føresett')

 const fresh=health?.status==='read-only'&&health.fetchedDay===today&&Array.isArray(health.days)
 const signs=fresh&&Array.isArray(advice?.signals)?advice.signals:[]
 const changed=signs.filter(s=>s?.status==='changed')
 const acute=signs.filter(s=>s?.acute===true&&s.status!=='changed')
 const adverse=unique([...changed,...acute].map(s=>s.label))
 // No green based only on one daily reading or invalid/stale baseline.
 const core=['hrvMs','restingBpm','sleepSeconds']
 const coreReady=core.every(k=>signs.some(s=>s.key===k&&s.status==='no-persistent-change'&&s.lastDate===today))
 const explain=s=>({hrvMs:'Lågare HRV',restingBpm:'Høgare kvilepuls',sleepSeconds:'Kortare søvn',stress:'Høgare stress'}[s.key]||s.label)
 const signReason=[...changed,...acute].map(s=>explain(s)+(s.status==='changed'?' over fleire dagar.':' enn vanleg.')).join(' ')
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
 if(repeated.length)trainingReasons.push('Ofte trena i det siste – '+repeated.slice(0,2).join(', '))
 if(greaterVolume.length)trainingReasons.push('Meir arbeid enn vanleg – '+greaterVolume.slice(0,2).join(', '))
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
  tone='red';reason=[signReason,c.pain===true?'Unngå rørsler som gir smerte.':null,low?'Dagsforma er låg.':null,trainingReasons[0]??null].filter(Boolean).join(' ')
  action='Prioriter ein roleg dag og vurder dagsforma på nytt før neste harde økt.'
 }else if([self,sy,training].some(a=>a.tone==='orange')){
  tone='orange';reason=unique([self.tone==='orange'?self.reason+'.':null,sy.tone==='orange'?sy.reason:null,training.tone==='orange'?training.reason:null]).join(' ')
  action=c.pain===true?'Unngå rørsler som gir smerte, og tilpass eller utset økta.':repeated.length?'Vel andre øvingar eller færre sett for '+repeated.slice(0,2).join(' og ').toLowerCase()+'.':'Start roleg. Kutt eit sett eller kort ned den harde delen.'
 }else if(sy.tone==='green'&&knownFrequency&&!health?.refreshError){
  tone='green';reason='Ingen tydelege varselsignal i dei tilgjengelege dataa.'+(!localKnown?' Øvingsdetaljane er avgrensa.':'')
  action='Vurder dagsforma under oppvarminga før du aukar innsatsen.'
 }else{
  reason=unique([health?.refreshError?'Siste Garmin-henting feila.':null,sy.tone==='unknown'?sy.reason+'.':null,!knownFrequency?'Samla treningshistorikk er avgrensa.':null]).join(' ')
  action='Sjekk søvn og kvilepuls i Garmin. La oppvarminga avgjera intensiteten.'
 }
 return {tone,label:labels[tone],reason,action,axes:{systemic:sy,training,checkin:self},
  flags:{persistent:changed.map(s=>s.label),acute:acute.map(s=>s.label),trainingDays:combined,knownFrequency,localKnown}}
}
