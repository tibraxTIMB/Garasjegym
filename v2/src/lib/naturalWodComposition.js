import {COMPOSITE_BLOCK_FORMATS,compositeBlockDuration,compositeSamspelConfig} from './compositeWod.js'
import {isEmomFormat} from './wodEngine.js'
export function mainPartFromDraft(d){
 const format=isEmomFormat(d.format)?'EMOM':d.format
 if(!COMPOSITE_BLOCK_FORMATS.includes(format))throw Error('Dette formatet kan ikkje brukast som øktdel enno.')
 if(d.customUseSets&&format==='Eigen økt')throw Error('Bruk Styrke for sett-programmering i ei samansett økt.')
 if(['Couplet','Triplet'].includes(format)&&d.combinationMode==='Open')throw Error('Vel ei tidsramme for hovudøkta først.')
 const block={id:'a',title:'Del A',format,transitionMode:'manual',transitionSeconds:0,
 minutes:isEmomFormat(format)?Number(d.emomTotalSeconds)/60:Number(d.timeCap),participation:d.participation,participant_count:d.participation==='individual'?1:Number(d.partnerCount),collaboration:d.collaboration,samspel:d.samspel||null,scoreMode:d.samspel?'none':'auto',rounds:d.rounds,combinationMode:d.combinationMode,ladderStart:d.ladderStart,ladderStep:d.ladderStep,ladderDirection:d.ladderDirection,deathByIntervalSeconds:d.deathByIntervalSeconds}
 if(isEmomFormat(format)){
  block.emomIntervalSeconds=Number(d.emomEverySeconds);block.session_preserve_items=true;block.emomLayout=d.emomLayout||'legacy'
  if(!Number.isInteger(block.emomIntervalSeconds)||block.emomIntervalSeconds<5||Number(d.emomTotalSeconds)%block.emomIntervalSeconds!==0)throw Error('Still inn eit gyldig EMOM-intervall og øktlengd først.')
 }
 if(['Intervall','Tabata','Row Intervals','Stasjonssirkel'].includes(format)){
  const station=format==='Stasjonssirkel'
  Object.assign(block,{workSeconds:station?d.stationWork:d.workSeconds,restSeconds:station?d.stationTransition:d.restSeconds,rounds:station?d.stationRounds:d.rounds,includeFinalRest:false})
  block.minutes=compositeBlockDuration(block,Number(station?d.stationCount:d.intervalExerciseCount))/60
 }
 if(d.samspel&&!compositeSamspelConfig(block))throw Error('Denne Samspel-malen kan ikkje kombinerast med andre delar enno. Hovudøkta er uendra.')
 if(!Number.isFinite(block.minutes)||block.minutes<=0||block.minutes>180)throw Error('Vel ei tidsramme på inntil 180 minutt for hovudøkta før du legg til ein del.')
 return block
}
export function singleDraftFromPart(block,items){
 const count=items.filter(x=>!x.is_rest).length,seconds=compositeBlockDuration(block,count),period=Number(block.emomIntervalSeconds||60),death=Number(block.deathByIntervalSeconds||60)
 return {format:block.format,minutes:String(Math.floor(seconds/60)),durationSeconds:String(seconds%60),timeCap:String(block.minutes??''),rounds:String(block.rounds??5),emomIntervalMin:String(Math.floor(period/60)),emomIntervalSec:String(period%60),deathByIntervalMin:String(Math.floor(death/60)),deathByIntervalSec:String(death%60),ladderStart:String(block.ladderStart??(block.format==='Death By'?1:2)),ladderStep:String(block.ladderStep??(block.format==='Death By'?1:2)),ladderDirection:block.ladderDirection||'up',workSeconds:String(block.workSeconds??60),restSeconds:String(block.restSeconds??10),intervalExerciseCount:String(count||1),stationCount:String(count||2),stationWork:String(block.workSeconds??45),stationTransition:String(block.restSeconds??15),stationRounds:String(block.rounds??3),combinationMode:block.combinationMode||'For Time',participation:block.participation||'individual',partnerCount:String(block.participant_count||2),collaboration:block.collaboration||'solo',samspel:block.samspel||null}
}
