import {emomIntervalSeconds,isEmomFormat} from './wodEngine.js'
import {updateCompositeEmom} from './compositeWod.js'

export const EMOM_INTERVAL_ISSUE='Intervall må vera frå 0:05 til 60:00, i heile sekund.'
const EMOM_DURATION_ISSUE='Set ei positiv øktlengd i heile sekund.'
const validInterval=seconds=>Number.isInteger(seconds)&&seconds>=5&&seconds<=3600
const clock=seconds=>Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')

// A preset chooses a duration; there is no separate planned-round count in an individual EMOM.
// Offer whole intervals on either side of the entered total, without changing the input.
export function builderEmomTimingIssue(total,interval,maxSuggestion=Infinity){
 if(!validInterval(interval))return EMOM_INTERVAL_ISSUE
 if(!Number.isInteger(total)||total<=0)return EMOM_DURATION_ISSUE
 if(total>=interval&&total%interval===0)return ''
 const lower=Math.floor(total/interval)
 const suggestions=[lower,lower+1].filter(n=>n>0&&n*interval<=maxSuggestion).map(n=>n+' × '+clock(interval)+' = '+clock(n*interval))
 const mismatch=clock(total)+' går ikkje opp i intervall på '+clock(interval)+'.'
 return suggestions.length?mismatch+' Vel til dømes '+suggestions.join(' eller ')+'.':mismatch
}

export function standaloneEmomTimingIssue(intervalMinutes,intervalSeconds,totalMinutes,totalSeconds){
 const [im,is,tm,ts]=[intervalMinutes,intervalSeconds,totalMinutes,totalSeconds].map(Number)
 const isPart=value=>Number.isInteger(value)&&value>=0
 if(!isPart(im)||!isPart(is)||is>59)return EMOM_INTERVAL_ISSUE
 if(!isPart(tm)||!isPart(ts)||ts>59)return EMOM_DURATION_ISSUE
 return builderEmomTimingIssue(tm*60+ts,im*60+is)
}

export function compositeAuthoringEmomIssue(part){
 if(!isEmomFormat(part?.format)||part.session_timer_settings)return ''
 // As opposed to legacy playback, explicit invalid editor input must not fall back.
 const raw=part.emomIntervalSeconds??part.interval?.work_every_seconds??emomIntervalSeconds(part.format,part.interval)
 const seconds=Number(part.minutes)*60
 const rounded=Math.round(seconds)
 return builderEmomTimingIssue(Math.abs(seconds-rounded)<0.001?rounded:seconds,Number(raw),180*60)
}

export function updateBuilderCompositeEmom(part,patch){
 const next={...part,...patch}
 // Keep an explicitly invalid editor interval until that input is corrected. Unrelated
 // edits must not normalize it through the legacy fallback and silently change the plan.
 if(isEmomFormat(part?.format)&&isEmomFormat(next.format)&&part.emomIntervalSeconds!=null&&
    !validInterval(Number(part.emomIntervalSeconds))){
  if(!Object.hasOwn(patch,'emomIntervalSeconds'))return next
  // Fix the interval only; a previous invalid interval cannot define a round count.
  return updateCompositeEmom(part,{minutes:part.minutes,...patch})
 }
 return updateCompositeEmom(part,patch)
}
