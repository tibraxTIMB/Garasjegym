// Sikkert bibliotektreff automatisk; liknande øvingar må stadfestast før import.
const normalize=value=>String(value||'').toLocaleLowerCase('nn-NO').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/æ/g,'ae').replace(/ø/g,'o').replace(/å/g,'a').replace(/[^a-z0-9]+/g,' ').trim()
const stem=value=>normalize(value).split(' ').map(word=>word.length>3&&!word.endsWith('ss')?word.replace(/ies$/,'y').replace(/(ches|shes|xes|zes)$/,(end)=>end.slice(0,-2)).replace(/s$/,''):word).join(' ')
import {COMPOSITE_FORMAT} from './compositeWod.js'
import {readEmomHeader,readFixedTiming,isFixedInterval,fixedIntervalSummary} from './wodFormatAdvisor.js'

const aliases=[
 ['row','rowing','roing','romaskin','row erg','concept2 row'],
 ['strict press','striktpress','strictpress'],
 ['push press','pushpress'],
 ['power clean','power cleans','pc'],
 ['hang power clean','hang power cleans','hpc'],
 ['squat clean','squat cleans'],
 ['push jerk','push jerks','pj'],
 ['split jerk','split jerks'],
 ['front squat','front squats','fs'],
 ['front rack reverse lunge','front rack reverse lunges','fr reverse lunge','fr reverse lunges','barbell front rack reverse lunge'],
 ['shoulder to overhead','stoh','s2oh'],
 ['ground to overhead','gtoh','g2oh'],
 ['dumbbell bench press','db bench press'],
 ['kettlebell deadlift','kb deadlift'],
 ['goblet squat','hantel goblet squat','dumbbell goblet squat'],
 ['alternating dumbbell push jerk','alternerande hantel push jerk','hantel push jerk'],
 ['burpee over dumbbell','burpee over hantel','burpees over hantel'],
 ['bear crawl','bjørnekrabb','bjørnegang'],
 ['pull up','pull ups','pullup','pullups','strict pull up','chins'],
 ['push up','push ups','pushup','pushups','armheving','armhevingar'],
 ['air squat','air squats','kroppsvekt kneboy','kroppsvekt squat'],
 ['squat','squats','kneboy','knebøy'],
 ['wall ball','wall balls','wall ball shot','wall ball shots','wallball','wallballs'],
 ['thruster','thrusters'],['burpee','burpees'],
 ['burpee over bar','burpees over bar','burpee over barbell'],['box jump over','box jump overs'],['shuttle run','shuttle runs'],
 ['deadlift','deadlifts','markloft','markløft'],
 ['box jump','box jumps','bokshopp','kassehopp'],
 ['double under','double unders','doubleunders','dobbelthopp','du'],
 ['run','running','loping','løping','jogging'],
 ['kettlebell swing','kettlebell swings','kb swing','kb swings'],
 ['clean and jerk','clean jerk','clean & jerk'],
 ['snatch','snatches'],['sit up','sit ups','situp','situps'],
 ['toes to bar','t2b','ttb'],['handstand push up','handstand push ups','hspu'],
 ['ski erg','ski ergometer','skierg'],
]
const aliasGroup=new Map(aliases.flatMap((group,index)=>group.map(alias=>[stem(alias),index])))
const words=value=>stem(value).split(' ').filter(Boolean)
const editDistance=(a,b)=>{
 const previous=Array.from({length:b.length+1},(_,i)=>i)
 for(let i=1;i<=a.length;i++){
  let diagonal=previous[0];previous[0]=i
  for(let j=1;j<=b.length;j++){
   const old=previous[j]
   previous[j]=Math.min(previous[j]+1,previous[j-1]+1,diagonal+(a[i-1]===b[j-1]?0:1))
   diagonal=old
  }
 }
 return previous[b.length]
}
const matchScore=(query,exercise)=>{
 const a=stem(query),b=stem(exercise.name)
 if(!a||!b)return 0
 if(a===b)return 1
 if(aliasGroup.has(a)&&aliasGroup.get(a)===aliasGroup.get(b))return .97
 const aWords=words(query),bWords=words(exercise.name)
 const overlap=aWords.filter(word=>bWords.includes(word)).length
 const wordScore=overlap/Math.max(aWords.length,bWords.length)
 const editScore=1-editDistance(a,b)/Math.max(a.length,b.length)
 const containing=a.length>=5&&b.length>=5&&(a.includes(b)||b.includes(a))
 let score=Math.max(wordScore*.83,editScore*.82,containing?.74:0)
 if(aliasGroup.has(a)&&aliasGroup.get(a)!==aliasGroup.get(b))score=Math.min(score,.7)
 return score
}
export function suggestWodExercises(query,catalog=[],limit=4){
 return catalog.filter(ex=>ex?.name).map(ex=>({exercise:ex,score:matchScore(query,ex)}))
  .filter(x=>x.score>=.4).sort((a,b)=>b.score-a.score||a.exercise.name.localeCompare(b.exercise.name,'nn-NO')).slice(0,limit)
}
const uniqueExact=candidates=>{const exact=candidates.filter(x=>x.score>=.95);return exact.length===1?exact[0]:null}
const formatFrom=text=>{
 const value=text.toLowerCase()
 const compact=readEmomHeader(text)
 if(compact)return compact.format
 if(/\bamrap\b/.test(value))return 'AMRAP'
 if(/\btabata\b/.test(value))return 'Tabata'
 if(/\be(?:[1-7](?:\.25|\.5|\.75)?)?mom\b/.test(value)){
  const n=value.match(/\be([1-7](?:\.25|\.5|\.75)?)mom\b/)?.[1]
  return n?'E'+n+'MOM':'EMOM'
 }
 if(/\bstation|stasjonssirkel\b/.test(value))return 'Stasjonssirkel'
 if(/\bcomplex\b|kompleks/.test(value))return 'Complex'
 if(/\bintervall|intervals\b/.test(value))return 'Intervall'
 if(/\bfor\s*time\b|\bchipper\b/.test(value))return 'For Time'
 return null
}
const isHeading=line=>/^(?:økt|okt|workout|wod|treningsøkt)\s*(?:[#.:–-]?\s*\d+|\s*[:–-])/i.test(line)
const isInstruction=line=>/^(?:score\b|scoring\b|resultat\b|build\s+to\b|ahap\b|max(?:imum)?\s+(?:unbroken\s+)?reps\b|rest\b|kvile\b|alternate\b)/i.test(line)
const isMetadata=line=>{
 const s=normalize(line)
 return isInstruction(line)||!!readEmomHeader(line)||!!readFixedTiming(line)||/^\d+\s*(?:arbeidsintervall|work intervals)\b/i.test(line)||!s||/^(?:amrap|emom|e[1-7]mom|tabata|for time|chipper|complex|intervall|interval|rx|scaled|foundation|intermediate|exercise|exercises|ovingar|ovelser|movements|warmup|oppvarming|time cap|tidsgrense|reps|repetisjonar|rest|pause|round|rounds|runde|rundar|runder|workout notes|notes|notat)(?:\b|$)/.test(s)
  ||/^\d+\s*(?:min|minutes|minutt|rounds?|rundar|runder|sets?|sett)(?:\s+(?:amrap|emom|for time))?$/.test(s)
  ||/^(?:time cap|tidsgrense|duration|varigheit|tid|total tid|format)\b/.test(s)
  ||/^(?:m|k|men|women|menn|kvinner)\s*\d+\s*(?:kg|lbs?)\b/.test(s)
  ||/^\d+(?:\s*[-–/]\s*\d+){2,}$/.test(line.trim())
  ||/^(?:https?:\/\/|www\.)/i.test(line)
}
// A plus expression with explicit reps is a candidate, never automatically an unbroken complex.
function splitImportGroup(line){
 let raw=String(line||'').trim().replace(/\.\s*(?:originalen|rir|pt-notat|score|resultat).*$/i,'')
 const colon=raw.indexOf(':')
 if(colon>=0&&readEmomHeader(raw.slice(0,colon)))raw=raw.slice(colon+1).trim()
 const outer=raw.match(/^(\d{1,2})\s*[x×]\s*\((.+)\)\s*\.?$/i)
 if(outer)raw=outer[2]
 const parts=raw.split(/\s*\+\s*/).map(x=>x.replace(/[.]+$/,'').trim())
 if(parts.length<2||!parts.every(x=>/^\d{1,3}\s+[\p{L}]/u.test(x)))return null
 return {parts,sets:outer?Number(outer[1]):null}
}
const parseMovementLine=(line,scheme)=>{
 const loadMatch=line.match(/\b(\d+(?:[.,]\d+)?)\s*(kg|kgs|lb|lbs)\b/i)
 const loadKg=loadMatch?Number(loadMatch[1].replace(',','.'))*(/lb/i.test(loadMatch[2])?.45359237:1):null
 let movement=line.replace(/\b\d+(?:[.,]\d+)?\s*(?:kg|kgs|lb|lbs)\b/ig,'').replace(/^\s*(?:[-*•]|\d+[.)])\s+/,'').trim()
 let reps=scheme?scheme.join('-'):null,quantity=null
 const qtyStart=movement.match(/^(\d+(?:[.,]\d+)?)\s*(cal(?:ories)?|kcal|m|meters?|metres?|km|sek(?:und)?|sec(?:onds)?|min(?:utes?|utt)?)\s+(.+)$/i)
 const qtyEnd=movement.match(/^(.+?)\s+(\d+(?:[.,]\d+)?)\s*(cal(?:ories)?|kcal|m|meters?|metres?|km|sek(?:und)?|sec(?:onds)?|min(?:utes?|utt)?)$/i)
 const qty=qtyStart||qtyEnd
 if(qty){
  const value=Number((qtyStart?qty[1]:qty[2]).replace(',','.'))
  const unit=(qtyStart?qty[2]:qty[3]).toLowerCase()
  quantity={value:unit==='km'?value*1000:value,unit:/^(cal|kcal)/.test(unit)?'cal':/^(sek|sec)/.test(unit)?'s':/^min/.test(unit)?'min':'m'}
  movement=(qtyStart?qty[3]:qty[1]).trim();reps=''
 }else{
  const prefix=movement.match(/^(\d+(?:\s*[-–/]\s*\d+)*)\s*(?:x|×)?\s+(.+)$/i)
  if(prefix){reps=prefix[1].replace(/\s/g,'');movement=prefix[2].trim()}
  const suffix=movement.match(/^(.+?)\s+(\d+(?:\s*[-–/]\s*\d+)*)\s*(?:reps?|repetisjonar?)?$/i)
  if(suffix){movement=suffix[1].trim();reps=suffix[2].replace(/\s/g,'')}
 }
 movement=movement.replace(/^[-–*\s]+/,'').replace(/\s+/g,' ').trim()
 return {text:movement,reps:reps??'10',quantity,loadKg}
}

/**
 * Distinguish workout instructions from movement lines. Pain Cave is a
 * multi-format WOD: E3MOM + AMRAP must remain separate on the clock.
 */

/**
 * Import clearly structured A–H workouts without guessing or calling paid AI.
 * Every part keeps its source text; uncertain exercises require admin review.
 */
function parseGeneralComposite(lines,catalog){
 const section=/^(?:del|part|blokk?|block)\s*([A-H])(?:\s*[-–—:.]\s*|\s+|$)(.*)$/i
 const found=lines.map((line,index)=>{const match=line.match(section);return match?{index,letter:match[1].toLowerCase(),title:match[2]?.trim()||''}:null}).filter(Boolean)
 if(found.length<2)return null
 if(found.length>8)throw Error('WOD-importen støttar høgst åtte delar (A–H).')
 const ids=new Set(found.map(x=>x.letter))
 if(ids.size!==found.length)throw Error('Same delbokstav finst fleire gonger. Kontroller A–H.')
 const blocks=[],items=[],warnings=[]
 const add=(name,reps,quantity,block,sourceLine,sets=null,loadKg=null)=>{
  const candidates=suggestWodExercises(name,catalog)
  const exact=uniqueExact(candidates)
  const exercise=exact?.exercise||null
  items.push({name:exercise?.name||name,rawName:name,sourceLine,exercise,reps:String(reps??''),quantity:quantity||null,loadKg,
   block_id:block.id,matched:!!exercise,suggestions:exercise?[]:candidates.map(c=>c.exercise),sets})
 }
 const parseFormat=line=>{
  const text=line.toLowerCase()
  const compact=readEmomHeader(line)
  if(compact)return compact
  const emom=text.match(/\be(1(?:[.,]25)?|[2-7])mom\b(?:\s*[:–-]?\s*(\d{1,3}))?/)
  if(emom)return {format:'E'+emom[1].replace(',','.')+'MOM',minutes:Number(emom[2])||null}
  const amrap=text.match(/\bamrap\b(?:\s*(\d{1,3}))?/)
  if(amrap)return {format:'AMRAP',minutes:Number(amrap[1])||null}
  if(/\btabata\b/.test(text))return {format:'Tabata',minutes:null}
  if(/\bstasjonssirkel|station\s*circuit\b/.test(text))return {format:'Stasjonssirkel',minutes:null}
  if(/\brow\s*intervals\b/.test(text))return {format:'Row Intervals',minutes:null}
  if(/\bintervall|intervals?\b/.test(text))return {format:'Intervall',minutes:null}
  if(/\bsuperset|supersett\b/.test(text))return {format:'Superset',minutes:null}
  if(/\bcomplex|kompleks\b/.test(text))return {format:'Complex',minutes:null}
  if(/\bstrength|styrke\b/.test(text))return {format:'Strength',minutes:null}
  if(/\bchipper\b/.test(text))return {format:'Chipper',minutes:null}
  if(/\bcouplet\b/.test(text))return {format:'Couplet',minutes:null}
  if(/\btriplet\b/.test(text))return {format:'Triplet',minutes:null}
  if(/\bladder\b/.test(text))return {format:'Ladder',minutes:null}
  if(/\bdeath\s*by\b/.test(text))return {format:'Death By',minutes:null}
  if(/\bfor\s*time\b/.test(text))return {format:'For Time',minutes:null}
  if(/\bmobilitet|mobility\b/.test(text))return {format:'Eigen økt',minutes:null}
  return null
 }
 const findDuration=line=> {
  const match=line.match(/\b(?:time\s*cap|tidsgrense|varigheit|duration|tid|cap|inntil)\s*[:–-]?\s*(\d{1,3})\s*(?:min(?:utt)?|minutes?)?\b/i)||
    line.match(/\b(\d{1,3})\s*(?:minutt|min|minutes?)\b/i)
  return match?Number(match[1]):null
 }
 const parseRest=line=>{
  const m=line.match(/^(?:pause|kvile|rest|byte)\s*[:–-]?\s*(\d{1,4})\s*(sek(?:und)?|s|min(?:utt)?)\b/i)||
   line.match(/^(\d{1,4})\s*(sek(?:und)?|s|min(?:utt)?)\s*(?:pause|kvile|rest|byte)\b/i)
  return m?Number(m[1])*(m[2].toLowerCase().startsWith('min')?60:1):null
 }
 for(let j=0;j<found.length;j++){
  const mark=found[j],stop=found[j+1]?.index??lines.length
  const segment=lines.slice(mark.index,stop),block={id:mark.letter,title:'Del '+mark.letter.toUpperCase()+(mark.title?' – '+mark.title:''),format:null,minutes:null,transitionMode:'manual',transitionSeconds:0}
  let parsedInline=false
  const movementLines=[]
  for(const [rowIndex,line] of segment.entries()){
   if(rowIndex===0&&!mark.title)continue
   const pause=parseRest(line)
   if(pause!=null&&j<found.length-1){block.transitionMode='timed';block.transitionSeconds=pause;continue}
   const info=isInstruction(line)?null:parseFormat(line)
   if(info){block.format=info.format;block.minutes=info.minutes||block.minutes;if(info.emomIntervalSeconds)block.emomIntervalSeconds=info.emomIntervalSeconds}
   const group=splitImportGroup(line)
   if(group){
    for(const part of group.parts){const result=parseMovementLine(part,null);add(result.text,result.reps,result.quantity,block,line,group.sets,result.loadKg)}
    parsedInline=true;continue
   }
   if(isInstruction(line))continue
   if(!block.minutes){const minutes=findDuration(line);if(minutes)block.minutes=minutes}
   const pairing=line.match(/:\s*(\d{1,3}\s+[\p{L}][^+;,]{2,75})\s*\+\s*(\d{1,3}\s+[\p{L}][^+;,]{2,75})/iu)
   if(pairing){
    for(const raw of [pairing[1],pairing[2]]){
     const clean=raw.replace(/\.\s*(?:originalen|rir|pt-notat).*$/i,'').trim()
     const result=parseMovementLine(clean,null)
     add(result.text,result.reps,result.quantity,block,line,null,result.loadKg)
    }
    parsedInline=true
    continue
   }
   if(rowIndex===0||info||readFixedTiming(line)||/^\d+\s*(?:arbeidsintervall|work intervals)\b/i.test(line)||/^(?:notat|pt[-\s]?notat|original|skalering|variant|score|resultat|tips|oppvarming|warmup|tempo)\b/i.test(line))continue
   if(suggestWodExercises(line,catalog,1)[0]?.score>=.95&&(readFixedTiming(segment.join('\n'))||/^(?:Intervall|Tabata|Row Intervals|Stasjonssirkel)$/.test(block.format)))movementLines.push(line)
   else if(/^(\d{1,3}(?:\s*x\s*\d{1,3})?\s+(?:\d+(?:[.,]\d+)?\s*(?:m|km|cal|sek)\s+)?[\p{L}])/iu.test(line)){
    movementLines.push(line)
   } else if(!/^(?:\d+\s*(?:min|sek|rundar|rounds|sett)|(?:arbeid|kvile|pause)\b)/i.test(line)&&line.length>8){
    // No guessing: retain instruction for admin rather than introducing a fake movement.
    warnings.push('Kontroller tekst i '+block.title+': '+line.slice(0,90))
   }
  }
  if(!block.format)throw Error('Fann del '+mark.letter.toUpperCase()+', men ikkje eintydig WOD-format. Legg formatet inn i teksten.')
  const timed=/^(?:Intervall|Tabata|Row Intervals|Stasjonssirkel)$/.test(block.format)
  const fixedTiming=readFixedTiming(segment.join('\n'))
  if(fixedTiming)block.fixedTiming=fixedTiming
  if(timed){
   const joint=segment.join(' ')
   const intervals=joint.match(/\b(\d{1,3})\s*(?:\/|sek\s*arbeid\s*[,+]\s*)\s*(\d{1,3})\s*(?:sek)?\b/i)
   const rounds=joint.match(/(?:[x×]\s*|rundar?\s*[:=]?\s*|rounds?\s*[:=]?\s*)(\d{1,2})\b/i)
   if(fixedTiming){block.workSeconds=fixedTiming.workSeconds;block.restSeconds=fixedTiming.restSeconds}
   else if(block.format==='Tabata'){block.workSeconds=20;block.restSeconds=10}
   else {block.workSeconds='';block.restSeconds='';warnings.push('Arbeid/kvile må kontrollerast i '+block.title)}
   if(rounds)block.rounds=Number(rounds[1])
   else if(block.format==='Tabata')block.rounds=8
   else {block.rounds='';warnings.push('Rundar må kontrollerast i '+block.title)}
  }
  for(const line of movementLines){
   const sets=line.match(/^(\d{1,2})\s*[x×]\s*(\d{1,3})\s+(.+)$/i)
   const parsed=parseMovementLine(sets?sets[2]+' '+sets[3]:line,null)
   const bare=!parsed.quantity&&normalize(parsed.text)===normalize(line)
   if(parsed.text&&parsed.text.length<100)add(parsed.text,bare&&(timed||fixedTiming)?'':parsed.reps,parsed.quantity,block,line,sets?Number(sets[1]):null,parsed.loadKg)
  }
  if(!items.some(x=>x.block_id===block.id))throw Error(block.title+' manglar tydelege øvingslinjer. Kontroller OCR-teksten.')
  if(timed){
   const count=items.filter(x=>x.block_id===block.id).length
   const slots=segment.join(' ').match(/\b(\d{1,3})\s*(?:arbeidsintervall|work intervals)\b/i)
   if(slots)block.rounds=Number(slots[1])/count
   const plan=fixedIntervalSummary({...block,exerciseCount:count})
   if(plan)block.minutes=plan.totalSeconds/60
  }
  if(!block.minutes&&!timed)throw Error(block.title+' manglar varigheit eller tidsgrense. Legg inn minutt før import.')
  if(parsedInline&&movementLines.length===0)warnings.push('Kontroller repstal og E*MOM-timer i '+block.title)
  blocks.push(block)
 }
 const personalized=lines.join(' ').match(/\b(?:du|kunden|utøvar|utøvaren|personleg)\s*:\s*[^.]*?(\d{1,2})\s*[-–]\s*(\d{1,2})\s*RIR/i)
 const genericRir=lines.join(' ').match(/\b(\d{1,2})\s*[-–]\s*(\d{1,2})\s*RIR/i)
 const rirTarget=personalized?personalized[1]+'–'+personalized[2]:genericRir?genericRir[1]+'–'+genericRir[2]:''
 if(rirTarget){
  for(const item of items){
   const parent=blocks.find(b=>b.id===item.block_id)
   if(parent&&(/MOM|Strength|Superset|Complex|Eigen økt/.test(parent.format)))item.rirTarget=rirTarget
  }
 }
 const unrecognized=items.filter(item=>!item.matched)
 const candidateTitle=lines[0].replace(/^(?:økt|okt)\s*\d+\s*[-–—:.·]?\s*/i,'').trim()
 const name=found[0].index>0&&candidateTitle.length>2&&candidateTitle.length<100?candidateTitle:'Samansett WOD'
 return {name,format:COMPOSITE_FORMAT,minutes:Math.ceil(blocks.reduce((n,b,i)=>n+(Number(b.minutes)||0)+(i<blocks.length-1&&b.transitionMode==='timed'?Number(b.transitionSeconds)/60:0),0)),rounds:1,blocks,items,ignored:[],warnings,
  notes:'Importert kjeldetekst:\n'+lines.join('\n'),unmatched:unrecognized.map(item=>item.name)}
}

function parseStructuredComposite(lines, catalog) {
 const a=lines.findIndex(line=>/\bdel\s*a\b/i.test(line))
 const b=lines.findIndex((line,i)=>i>a&&/\bdel\s*b\b/i.test(line))
 if(a<0||b<a+1)return null
 const blockA=lines.slice(a,b).join(' ')
 const blockB=lines.slice(b).join(' ')
 const aFormat=blockA.match(/\b(E[1-7]MOM)\s*(\d{1,3})/i)
 const bFormat=blockB.match(/\bAMRAP\s*(\d{1,3})/i)
 if(!aFormat||!bFormat)return null
 const aPair=blockA.match(/(\d{1,2})\s*(striktpress|strict\s*press)\s*\+\s*(\d{1,2})\s*(pushpress|push\s*press)/i)
 if(!aPair)return null
 const blocks=[
  {id:'a',title:lines[a].replace(/^del\s*a\s*[-–:]?\s*/i,'Del A – '),format:aFormat[1].toUpperCase(),minutes:Number(aFormat[2])},
  {id:'b',title:'Del B – AMRAP',format:'AMRAP',minutes:Number(bFormat[1])}
 ]
 const items=[]
 const makeItem=(raw,reps,quantity,blockId,sourceLine,rirTarget='')=>{
  const candidates=suggestWodExercises(raw,catalog)
  const match=uniqueExact(candidates)?.exercise||null
  items.push({name:match?.name||raw,rawName:raw,sourceLine,exercise:match,reps:String(reps||''),quantity:quantity||null,loadKg:null,block_id:blockId,rirTarget,matched:!!match,suggestions:match?[]:candidates.map(x=>x.exercise)})
 }
 const individualized=lines.join(' ').match(/\b(?:du|kunden|utøvar)\s*:\s*[^.]*?([0-9]+)\s*[-–]\s*([0-9]+)\s*RIR/i)
 const rirTarget=individualized?individualized[1]+'–'+individualized[2]:''
 makeItem(aPair[2],aPair[1],null,'a',aPair[0],rirTarget)
 makeItem(aPair[4],aPair[3],null,'a',aPair[0],rirTarget)
 const cutoff=lines.findIndex((line,i)=>i>b&&/^(?:frå originalen|fra originalen|originale vek|pt.notat|skalering|etter økta|etter okt)/i.test(line))
 const end=cutoff>b?cutoff:lines.length
 for (const line of lines.slice(b+1,end)) {
  if(!/^\d{1,3}(?:\s*(?:m|meter|metres|cal|sek))?\s+\S/i.test(line))continue
  const parsed=parseMovementLine(line,null)
  if(parsed.text&&parsed.text.length<70)makeItem(parsed.text,parsed.reps,parsed.quantity,'b',line)
 }
 if(items.length<3)return null
 const sourceName=lines[0].replace(/^\s*(?:ØKT|OKT)\s*\d+\s*(?:[·.\-–:]|\s)\s*/i,'').trim()
 const name=sourceName&&sourceName.length<=100?sourceName:'Samansett WOD'
 return {name,format:COMPOSITE_FORMAT,minutes:blocks.reduce((sum,x)=>sum+x.minutes,0),rounds:1,blocks,items,ignored:[],notes:'Importert kjeldetekst:\n'+lines.join('\n'),unmatched:items.filter(x=>!x.matched).map(x=>x.name)}
}


// Workout-card OCR: recognize semantic anchors, never turn screen furniture into exercises.
const boxUiNoise=line=>/^(?:[⌄∨˅v]|(?:\d{1,2}:\d{2})(?:\s+[\d%]+)*|(?:\d{1,3}\s*%?)|(?:results?\s*(?:\(\d+\))?|log result|history|videos|home|schedule|workouts|social|weight|time|calculator)(?:\s+(?:results?\s*(?:\(\d+\))?|log result|history|videos|home|schedule|workouts|social|weight|time|calculator))*|\(?tc\)?)$/i.test(line)
const boxRft=line=>line.match(/^(\d{1,2})\s*(?:RFT|rounds?\s+for\s+time|rundar\s+for\s+time)\s*:?\s*$/i)
const boxCap=line=>line.match(/^\(?\s*(?:TC|time\s*cap|tidsgrense)\s*[:=]?\s*(\d{1,3})\s*(?:['’′]|min(?:utt|utes?)?)?\s*\)?\s*$/i)
const boxStrengthWindow=line=>line.match(/^(?:i\s+l[øo]pet\s+av|within|in)\s*(\d{1,3})\s*(?:['’′]|min(?:utt|utes?)?)\s*[,.:]?\s*(?:gjer|gj[øo]r|do|complete)?\s*(?:A\s*\+\s*B)?\s*[:.]?\s*$/i)
const boxTop=line=>/^(?:A[.)]\s*)?(?:topp\s*sett|top\s*set)\s*:/i.test(line)
const boxBack=line=>/^(?:B[.)]\s*)?(?:back\s*off\s*set|backoff\s*sett)\b/i.test(line)
const boxLevel=line=>line.match(/^(Elite(?:\s*\(RX\))?|RX|Master|Scaled|Ekspert|Expert|Foundation)\s*:\s*(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)\s*kg(?:\s*\([^)]*\))?\s*$/i)
const boxReference=line=>/^(?:samanlikne med|sammenlikne med|sammenligne med|compare (?:with|to))\s*:/i.test(line)
const boxHeading=line=>line.replace(/\s+(?:WEIGHT|TIME)\s*$/i,'').replace(/[▦▣□]+$/g,'').trim()
function boxItem(name,block,sourceLine,catalog,extra={}){
 const candidates=suggestWodExercises(name,catalog),exercise=uniqueExact(candidates)?.exercise||null
 return {name:exercise?.name||name,rawName:name,sourceLine,exercise,reps:'',quantity:null,loadKg:null,block_id:block.id,matched:!!exercise,suggestions:exercise?[]:candidates.map(x=>x.exercise),...extra}
}
function parseBoxCards(rawLines,catalog,source){
 if(rawLines.some(line=>/^(?:del|part|blokk?|block)\s*[A-H]\b/i.test(line)))return null
 const ignored=[],lines=[]
 for(const line of rawLines){
  if(boxUiNoise(line)){ignored.push(line);continue}
  // OCR can wrap the RIR target onto the next line.
  if(/^\d{1,2}\s*[-–]\s*\d{1,2}\s*RIR$/i.test(line)&&lines.length&&/@\s*$/.test(lines.at(-1))){lines[lines.length-1]+=' '+line;continue}
  lines.push(line)
 }
 const rftIndex=lines.findIndex(boxRft),windowIndex=lines.findIndex(boxStrengthWindow),topIndex=lines.findIndex(boxTop),backIndex=lines.findIndex(boxBack)
 const hasStrength=windowIndex>0&&topIndex>windowIndex&&backIndex>topIndex
 if(rftIndex<0&&!hasStrength)return null
 // A title above the strength window identifies the movement; never infer a missing name.
 const blocks=[],items=[],warnings=[],notes=[]
 if(hasStrength){
  const name=boxHeading(lines[windowIndex-1]),top=lines[topIndex],back=lines[backIndex]
  const topReps=top.match(/:\s*(\d{1,3})\s*reps?\b/i),topRir=top.match(/(\d{1,2})\s*[-–]\s*(\d{1,2})\s*RIR/i),backRir=back.match(/(\d{1,2})\s*[-–]\s*(\d{1,2})\s*RIR/i),reduction=back.match(/[-−–]\s*(\d{1,2}(?:[.,]\d+)?)\s*%/),max=/\bmax(?:imum)?\s*reps\b|\bmaks\s*reps\b/i.test(back)
  if(!name||!topReps||!topRir||!backRir||!reduction||!max)throw Error('Toppsett/backoff er funne, men doseringa er utydeleg. Kontroller kjeldeteksten.')
  const block={id:'a',title:name,format:'Strength',minutes:Number(boxStrengthWindow(lines[windowIndex])[1]),transitionMode:'manual',scoreMode:'auto',source_instructions:[top,back]}
  const side=/\(\s*h\s*\+\s*v\s*\)|per\s+side|kvar\s+side|each\s+side/i.test(top)?'both':''
  items.push(boxItem(name,block,top,catalog,{reps:topReps[1],sets:1,sideMode:side,rirTarget:topRir[1]+'–'+topRir[2],instruction:'Toppsett'}))
  items.push(boxItem(name,block,back,catalog,{reps:'',sets:1,sideMode:side,rirTarget:backRir[1]+'–'+backRir[2],maxReps:true,relativeLoad:{reference:'top_set',reductionPercent:Number(reduction[1].replace(',','.'))},instruction:'Backoff: maks reps · '+reduction[1]+' % lettare enn toppsettet'}))
  blocks.push(block)
 }
 if(rftIndex>=0){
  if(hasStrength&&rftIndex<=backIndex)throw Error('Rekkjefølgja på øktdelane er utydeleg.')
  const start=hasStrength?backIndex+1:0,header=lines.slice(start,rftIndex),cap=[...header,...lines.slice(rftIndex+1)].map(boxCap).find(Boolean)
  const title=boxHeading(header.find(line=>!boxCap(line)&&!boxReference(line)&&!boxUiNoise(line))||'For Time')
  if(!cap&&hasStrength)throw Error('RFT er funne, men tidsgrensa er ikkje tydeleg. Legg inn TC før import.')
  const block={id:hasStrength?'b':'a',title,format:'For Time',minutes:cap?Number(cap[1]):null,rounds:Number(boxRft(lines[rftIndex])[1]),transitionMode:'manual',source_instructions:[]}
  notes.push(...header.filter(boxReference))
  const levels={},scaling=[],unknown=[];let scalingOpen=false
  for(const line of lines.slice(rftIndex+1)){
   if(boxCap(line))continue
   if(/^(?:scaling|skalering)\s*:/i.test(line)){scalingOpen=true;const rest=line.replace(/^[^:]+:\s*/,'');if(rest)scaling.push(rest);continue}
   if(boxReference(line)){notes.push(line);continue}
   const pair=boxLevel(line)
   if(pair){const key=/^(elite|rx)/i.test(pair[1])?'rx':/^(master|scaled)/i.test(pair[1])?'scaled':'foundation';levels[key]={loadKgMen:Number(pair[2].replace(',','.')),loadKgWomen:Number(pair[3].replace(',','.'))};continue}
   if(scalingOpen){scaling.push(line);continue}
   if(/^\d{1,3}\s+[\p{L}]/u.test(line)){
    const parsed=parseMovementLine(line,null)
    items.push(boxItem(parsed.text,block,line,catalog,{reps:parsed.reps,quantity:parsed.quantity,loadKg:parsed.loadKg}))
   }else unknown.push(line)
  }
  if(!items.some(x=>x.block_id===block.id))throw Error('RFT manglar tydelege øvingslinjer.')
  if(unknown.length){warnings.push('Kontroller uklassifiserte linjer i '+title+'.');notes.push(...unknown)}
  for(const row of items.filter(x=>x.block_id===block.id)){
   if(Object.keys(levels).length)row.levelLoads=Object.fromEntries(Object.entries(levels).map(([k,v])=>[k,{...v}]))
   const relevant=scaling.filter(line=>/\bclean/i.test(row.rawName)&&/\bclean/i.test(line)||/\bjerk/i.test(row.rawName)&&/\bjerk/i.test(line))
   if(relevant.length)row.instruction=relevant.join('\n')
  }
  block.source_instructions=scaling
  if(scaling.length)notes.push('Skalering – '+title+':\n'+scaling.join('\n'))
  blocks.push(block)
 }
 const composite=blocks.length>1,block=blocks[0]
 return {name:blocks.map(b=>b.title).join(' + '),format:composite?COMPOSITE_FORMAT:block.format,minutes:composite?blocks.reduce((n,b)=>n+Number(b.minutes||0),0):block.minutes,rounds:composite?1:block.rounds||1,...(composite?{blocks}:{}),items,ignored,warnings,notes:notes.join('\n\n'),sourceText:String(source),workGroups:[],unmatched:items.filter(x=>!x.matched).map(x=>x.name)}
}

// Recognize a shared-cap shuttle buy-in followed by a free-split AMRAP.
// Never interpret the two blocks as two independent 25-minute clocks.
function parseSharedShuttleBuyIn(lines,catalog){
 const a=lines.findIndex(l=>/\bbuy[- ]?in\b/i.test(l)),b=lines.findIndex((l,i)=>i>a&&/^(?:del\s+)?B[.:–-]?\s*AMRAP\b/i.test(l))
 if(a<0||b<0)return null
 const cap=lines.slice(0,a).join(' ').match(/(?:\b(?:ila\.?|innan|within|time cap|tidsgrense)\s*:?\s*)(\d{1,3})\s*(?:['’′]|min(?:utt|utes?)?)/i)
 if(!cap)return null
 const minutes=Number(cap[1]),shuttle=lines.slice(a+1,b).map(l=>l.match(/^(\d{1,3})\s*[x×]\s*(\d{1,4})\s*m\s+(shuttle runs?)\b/i)).find(Boolean)
 if(!shuttle||minutes<1||minutes>180||Number(shuttle[1])<1||Number(shuttle[1])>100||Number(shuttle[2])<1)throw Error('Kontroller felles tidsgrense og tal shuttle runs i buy-in.')
 if(!/\b(?:partner|partnar)\b/i.test(lines[a])||!/\b(?:del arbeid(?:et)? fritt|free split)\b/i.test(lines.slice(b).join(' ')))throw Error('Stadfest samarbeidsform i begge delar av buy-in-økta.')
 const rows=[],make=(raw,reps,id,sourceLine,extra={})=>{const candidates=suggestWodExercises(raw,catalog),exercise=uniqueExact(candidates)?.exercise||null;rows.push({name:exercise?.name||raw,rawName:raw,sourceLine,exercise,reps:String(reps),quantity:null,loadKg:null,block_id:id,matched:!!exercise,suggestions:exercise?[]:candidates.map(x=>x.exercise),...extra})}
 make(shuttle[3],1,'a',shuttle[0],{instruction:shuttle[1]+' × '+shuttle[2]+' m totalt. Byt etter kvar lengd; stadfest éin gong når alle er ferdige.'})
 const levels={}
 for(const line of lines.slice(b+1)){
  const scale=line.match(/^(RX|Mstr|Xprt)\s*:\s*(\d+(?:[.,]\d+)?)\/(\d+(?:[.,]\d+)?)\s*kg,\s*(\d+)\/(\d+)\s*cm\b/i)
  if(scale){const key={rx:'rx',mstr:'scaled',xprt:'foundation'}[scale[1].toLowerCase()];levels[key]={kg:[scale[2].replace(',','.'),scale[3].replace(',','.')],height:[scale[4],scale[5]]};continue}
  const m=line.match(/^(\d{1,3})\s+([\p{L}][\p{L} -]+)$/u);if(m)make(m[2].trim(),m[1],'b',line)
 }
 if(rows.length<2)throw Error('AMRAP manglar øvingar.')
 for(const row of rows.filter(r=>r.block_id==='b')){
  const weight=/^(?:thrusters?|push\s*press)$/i.test(row.rawName),height=/^box jump overs?$/i.test(row.rawName)
  if(weight||height)row.importLevels=Object.fromEntries(Object.entries(levels).map(([key,v])=>[key,weight?{loadMode:'kg',loadKg:'',loadKgMen:v.kg[0],loadKgWomen:v.kg[1]}:{heightCm:'',heightCmMen:v.height[0],heightCmWomen:v.height[1]}]))
 }
 const shared={minutes,participation:'partner',participant_count:2,transitionMode:'manual',transitionSeconds:0}
 const blocks=[{...shared,id:'a',title:'Buy-in',format:'For Time',shared_cap_seconds:minutes*60,rounds:Number(shuttle[1]),collaboration:'you_go_i_go',instruction:shuttle[1]+' × '+shuttle[2]+' m. Byt etter kvar '+shuttle[2]+' m. Stadfest éin gong etter alle lengdene.',scoreMode:'none'},{...shared,id:'b',title:'AMRAP',format:'AMRAP',collaboration:'free_split',instruction:'Del arbeidet fritt. Skår: rundar + reps.'}]
 const name=cap.index===0&&a===1?'Importert partner-WOD':lines[0].length<=80&&!/^(?:ila|innan|within|time cap|tidsgrense)\b/i.test(lines[0])?lines[0]:'Importert partner-WOD'
 return {name,format:COMPOSITE_FORMAT,minutes,rounds:1,blocks,items:rows,ignored:[],unmatched:rows.filter(x=>!x.matched).map(x=>x.name)}
}
export function parseWodImport(source,exerciseCatalog=[]){
 const lines=[]
 for(const line of String(source||'').split(/\r?\n/).map(line=>line.replace(/[•·]/g,' ').trim()).filter(Boolean)){
  if(/^\+\s*\d+\s+/.test(line)&&lines.length)lines[lines.length-1]+=' '+line
  else lines.push(line)
 }
 if(!lines.length)throw new Error('Lim inn WOD-tekst eller last opp ei tekstfil først.')
 const box=parseBoxCards(lines,exerciseCatalog,source)
 if(box)return box
 const shared=parseSharedShuttleBuyIn(lines,exerciseCatalog)
 if(shared)return annotateImportGroups(shared,lines,source)
 const structured=parseGeneralComposite(lines,exerciseCatalog)
 if(structured)return annotateImportGroups(structured,lines,source)
 const composite=parseStructuredComposite(lines,exerciseCatalog)
 if(composite)return annotateImportGroups(composite,lines,source)
 // Do not silently flatten multi-format OCR into one unsafe AMRAP.
 if(lines.some(line=>/\bdel\s*a\b/i.test(line))&&lines.some(line=>/\bdel\s*b\b/i.test(line))&&lines.some(line=>/\bE[1-7]MOM\b/i.test(line))&&lines.some(line=>/\bAMRAP\b/i.test(line)))throw new Error('Fann fleire øktdelar, men teksten var utydeleg. Kontroller OCR-linjene for E3MOM, AMRAP, repetisjonar og øvingsnamn før du importerer.')
 const whole=lines.join('\n')
 const schemeLine=lines.find(line=>/^\s*\d{1,3}\s*[-–/]\s*\d{1,3}(?:\s*[-–/]\s*\d{1,3})+\s*$/.test(line))
 const scheme=schemeLine?.match(/\d{1,3}/g)?.map(Number)||null
 const first=lines[0],firstMovement=parseMovementLine(first,scheme)
 const firstLooksLikeExercise=exerciseCatalog.some(ex=>matchScore(firstMovement.text,ex)>.9)
 const firstIsMetadata=isMetadata(first)||/^\d/.test(first)&&!isHeading(first)
 const name=!firstIsMetadata&&!firstLooksLikeExercise&&first.length<=80?first:'Importert WOD'
 const minutesMatch=whole.match(/\b(?:amrap|emom|time cap[:\s]*|tidsgrense[:\s]*)\s*(\d{1,3})\s*(?:min(?:utt)?|minutes?)?\b|\b(\d{1,3})\s*(?:min(?:utt)?|minutes?)\b/i)
 const header=readEmomHeader(whole)
 const fixedTiming=readFixedTiming(whole)
 const minutes=header?.minutes??(minutesMatch?Number(minutesMatch[1]||minutesMatch[2]):null)
 const roundsMatch=whole.match(/\b(\d{1,2})\s*(?:rounds?|rundar|runder)\b/i)
 const explicitRounds=whole.match(/(?:\b(\d{1,2})\s*(?:rounds?|rundar|runder)\b|[x×]\s*(\d{1,2})\s*(?:rounds?|rundar|runder)\b)/i)
 const rounds=roundsMatch?Number(roundsMatch[1]):explicitRounds?Number(explicitRounds[1]||explicitRounds[2]):1
 const items=[],ignored=[]
 for(const line of lines){
  const group=splitImportGroup(line)
  if(group){
   for(const part of group.parts){
    const {text,reps,quantity,loadKg}=parseMovementLine(part,null)
    const candidates=suggestWodExercises(text,exerciseCatalog),exercise=uniqueExact(candidates)?.exercise||null
    items.push({name:exercise?.name||text,rawName:text,sourceLine:line,exercise,reps,quantity,loadKg,sets:group.sets,matched:!!exercise,suggestions:exercise?[]:candidates.map(x=>x.exercise)})
   }
   continue
  }
  if(line===name||line===schemeLine||isHeading(line)||isMetadata(line)){if(line!==name&&line!==schemeLine)ignored.push(line);continue}
  const {text,reps,quantity,loadKg}=parseMovementLine(line,scheme)
  if(!text||/^\d+$/.test(text)||text.length>90||/^.{0,12}:\s*\d+$/i.test(text)){ignored.push(line);continue}
  const candidates=suggestWodExercises(text,exerciseCatalog)
  const exact=uniqueExact(candidates)
  const exercise=exact?.exercise||null
  items.push({name:exercise?.name||text,rawName:text,sourceLine:line,exercise,reps:!quantity&&normalize(text)===normalize(line)&&(fixedTiming||isFixedInterval(formatFrom(whole)))?'':reps,quantity,loadKg,matched:!!exercise,suggestions:exercise?[]:candidates.map(x=>x.exercise)})
 }
 if(!items.length)throw new Error('Fann ingen sikre øvingslinjer. Kontroller teksten og prøv igjen.')
 const format=formatFrom(whole)||(scheme?'For Time':null)
 const explicitSlots=whole.match(/\b(\d{1,3})\s*(?:arbeidsintervall|work intervals)\b/i)
 const intervalRounds=explicitSlots?Number(explicitSlots[1])/items.length:rounds
 const timing=fixedTiming||(format==='Tabata'?{workSeconds:20,restSeconds:10}:null)
 const chosenRounds=isFixedInterval(format)?(explicitSlots?intervalRounds:roundsMatch||explicitRounds?rounds:format==='Tabata'?8:null):rounds
 const plan=timing&&isFixedInterval(format)?fixedIntervalSummary({...timing,rounds:chosenRounds,exerciseCount:items.length}):null
 return annotateImportGroups({name,format,minutes:minutes??(plan?Math.ceil(plan.totalSeconds/60):null),rounds:chosenRounds,emomIntervalSeconds:header?.emomIntervalSeconds,fixedTiming:timing,items,ignored,notes:'Importert kjeldetekst:\n'+whole,unmatched:items.filter(item=>!item.matched).map(item=>item.name)},lines,source)
}

/** Preserve original source and require a deliberate choice for candidate work groups. */
function annotateImportGroups(draft,lines,original){
 const groups=[]
 const scopes=draft.blocks?.length?draft.blocks:[{id:null,format:draft.format,minutes:draft.minutes,emomIntervalSeconds:draft.emomIntervalSeconds}]
 for(const block of scopes){
  const rows=draft.items.filter(row=>(row.block_id||null)===block.id)
  const sectionStart=block.id?lines.findIndex(line=>new RegExp('^(?:del|part|blokk?|block)\\s*'+block.id+'(?:\\b|[.:–-])','i').test(line)):0
  const next=block.id?lines.findIndex((line,i)=>i>sectionStart&&/^(?:del|part|blokk?|block)\s*[A-H]\b/i.test(line)):-1
  const section=lines.slice(Math.max(0,sectionStart),next<0?lines.length:next)
  const instructions=section.filter(isInstruction)
  if(block.id)block.source_instructions=instructions
  else draft.source_instructions=instructions
  const explicit=/\b(?:unbroken\s+complex|heavy\s+complex|barbell\s+complex|ubrote?\s+kompleks)\b/i.test(section.join(' '))
  const used=new Set()
  const byLine=new Map()
  for(const row of rows){if(splitImportGroup(row.sourceLine)){const key=row.sourceLine;byLine.set(key,[...(byLine.get(key)||[]),row])}}
  const addGroup=(members,explicitComplex)=>{
   if(members.length<2||members.some(row=>row.quantity||!/^\d+$/.test(row.reps)||Number(row.reps)<1))return
   const id='workgroup-'+(groups.length+1)
   members.forEach(row=>{row.work_group_id=id;used.add(row)})
   groups.push({id,block_id:block.id,explicitComplex,format:block.format,minutes:block.minutes,emomIntervalSeconds:block.emomIntervalSeconds,memberCount:members.length})
  }
  for(const members of byLine.values())addGroup(members,explicit)
  if(explicit&&!groups.some(g=>g.block_id===block.id)&&rows.every(row=>!used.has(row)))addGroup(rows,true)
 }
 return {...draft,workGroups:groups,notes:'Importert kjeldetekst:\n'+String(original??lines.join('\n'))}
}
export function importWorkGroupIssue(groups=[],rows=[],modes={}){
 for(const group of groups){
  const mode=modes[group.id]
  const members=rows.filter(row=>row.work_group_id===group.id)
  if(!['sequence','complex'].includes(mode))return 'Vel sekvens eller kompleks for kvar arbeidsgruppe.'
  if(members.length!==group.memberCount)return 'Ei arbeidsgruppe kan ikkje importerast delvis. Vel alle deløvingane.'
  if(mode==='complex'){
   if(['Intervall','Tabata','Row Intervals','Stasjonssirkel','Couplet','Triplet','Ladder','Death By'].includes(group.format))return 'Dette formatet krev separate øvingar. Vel sekvens, eller endra oppsettet før import.'
   if(members.some(row=>row.quantity||!Number.isInteger(Number(row.reps))||Number(row.reps)<1))return 'Kompleks krev positive heile repetisjonar per deløving.'
   const loads=[...new Set(members.map(row=>row.loadKg).filter(x=>x!=null))]
   if(loads.length>1)return 'Kompleks med ulike belastningar må førast som separate øvingar.'
   if(members.some(row=>!row.exercise?.id))return 'Alle deløvingar i komplekset må vera kopla til biblioteket.'
   if(members.some(row=>row.sets!==members[0].sets))return 'Kompleks må ha same settal for alle deløvingar.'
  }
 }
 return ''
}
export function materializeImportGroups(rows,groups=[],modes={}){
 const issue=importWorkGroupIssue(groups,rows,modes);if(issue)throw Error(issue)
 const done=new Set(),out=[]
 for(const row of rows){
  const group=groups.find(g=>g.id===row.work_group_id)
  if(!group){out.push(row);continue}
  const isEmom=/MOM/i.test(group.format||'')
  const period=Number(group.emomIntervalSeconds)||((Number(String(group.format).match(/^E([\d.]+)MOM$/i)?.[1])||1)*60)
  const count=isEmom?Math.floor(Number(group.minutes)*60/period):0
  const minuteSlot=count>0?Array.from({length:count},(_,i)=>i+1).join(','):''
  if(modes[group.id]==='sequence'){out.push({...row,minuteSlot});continue}
  if(done.has(group.id))continue
  done.add(group.id)
  const members=rows.filter(r=>r.work_group_id===group.id)
  const steps=members.map(r=>({exercise_id:r.exercise.id,name:r.exercise.name,reps:Number(r.reps)}))
  const name=steps.map(x=>x.reps+' '+x.name).join(' + ')
  const equipment=[...new Set(members.map(r=>r.exercise.equipment).filter(Boolean))].join(' / ')
  const load=members.find(r=>r.loadKg!=null)?.loadKg??null
  const exercise={id:null,name,category:'Complex',equipment,body_area:'Heile kroppen',is_complex:true,complex_family:'custom',complex_steps:steps}
  out.push({...row,name,rawName:name,exercise,reps:'1',quantity:null,loadKg:load,minuteSlot,sets:row.sets||null,matched:true})
 }
 return out
}
