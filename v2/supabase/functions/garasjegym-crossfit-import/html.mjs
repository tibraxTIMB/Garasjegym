// Permission-gated HTML adapter. The caller, not this module, performs I/O.
// Parse only the date-marked WOD and explicit prescriptions; never infer a
// timer, load, scaling option, or movement from coach/editorial prose.
export const WORKOUT_URL='https://www.crossfit.com/workout/'
const fail=message=>{throw Error(message)}
const clean=s=>s.replace(/\r/g,'').replace(/[\t\u00a0 ]+/g,' ').trim()
const entityMap={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',ndash:'–',mdash:'—',rsquo:'’',lsquo:'‘',rdquo:'”',ldquo:'“',female:'♀',male:'♂',times:'×'}
function entities(s){return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,(all,k)=>{
 if(k[0]!=='#')return entityMap[k.toLowerCase()]??all
 const n=k[1].toLowerCase()==='x'?parseInt(k.slice(2),16):parseInt(k.slice(1),10)
 return n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):all
})}
function stripIgnored(html){return html.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style|template|noscript|nav|footer|svg)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'')}
function linesHTML(html){return entities(html.replace(/<\/?(?:p|div|section|article|li|ul|ol|h[1-6]|strong-block|blockquote|br|hr)\b[^>]*>/gi,'\n').replace(/<[^>]+>/g,'')).split('\n').map(clean).filter(Boolean)}
const dateHeading=/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\s+(\d{6})$/i
export function extractDay(html,date){
 if(typeof html!=='string'||html.length>2_000_000||!/^\d{4}-\d{2}-\d{2}$/.test(date))fail('Invalid HTML or date')
 const asDate=new Date(date+'T12:00:00Z')
 if(!Number.isFinite(asDate.getTime())||asDate.toISOString().slice(0,10)!==date)fail('Invalid date')
 const weekday=new Intl.DateTimeFormat('en-US',{weekday:'long',timeZone:'UTC'}).format(asDate)
 const target=date.slice(2).replace(/-/g,'')
 const body=stripIgnored(html)
 // Actual archive publishes weekday + YYMMDD headings; a changed structure
 // is intentionally not guessed. No partial page from another day is accepted.
 const headers=[...body.matchAll(/<h([2-4])\b[^>]*>([\s\S]*?)<\/h\1\s*>/gi)].map(m=>({index:m.index,end:m.index+m[0].length,text:linesHTML(m[2]).join(' ')})).filter(m=>dateHeading.test(m.text))
 const matches=headers.filter(h=>dateHeading.exec(h.text)[2]===target)
 if(!matches.length)return null
 if(matches.length!==1||dateHeading.exec(matches[0].text)[1].toLowerCase()!==weekday.toLowerCase())fail('Ambiguous date heading')
 const h=matches[0],next=headers.find(x=>x.index>h.index)
 const segment=body.slice(h.end,next?.index??body.length)
 return linesHTML(segment)
}
const option=/^(intermediate|beginner) option\s*:\s*(.*)$/i
const ignoredHeading=/^(?:stimulus and strategy|scaling|coaching tips|tips|resources|find a gym|comments|post (?:your |results?|time|score|load)|compare to|compare with)(?:\b|:)/i
const terminal=/^(?:resources|find a gym|comments|related|share this workout|about crossfit)(?:\b|:)/i
function sections(lines){
 const out={rx:[]};let level='rx',accept=true
 for(const l of lines){
  const m=option.exec(l)
  if(m){level=m[1].toLowerCase();if(out[level])fail('Duplicate scaling heading');out[level]=[];accept=true;if(m[2])out[level].push(m[2]);continue}
  if(terminal.test(l))break
  if(ignoredHeading.test(l)){accept=false;continue}
  if(accept)out[level].push(l)
 }
 return out
}
const singular=s=>s.replace(/\b(air squats|squats|pull-ups|push-ups|burpees|thrusters|deadlifts|box step-ups|sit-ups|wall balls|lunges|swings|cleans|presses)\b/gi,m=>({'air squats':'air squat',squats:'squat','pull-ups':'pull-up','push-ups':'push-up',burpees:'burpee',thrusters:'thruster',deadlifts:'deadlift','box step-ups':'box step-up','sit-ups':'sit-up','wall balls':'wall ball',lunges:'lunge',swings:'swing',cleans:'clean',presses:'press'})[m.toLowerCase()])
function measurement(s){const m=/^(\d+(?:\.\d+)?)\s*(lb|kg)$/i.exec(s);if(!m)fail('Invalid weight');return {value:Number(m[1]),unit:m[2].toLowerCase()}}
function parseMovement(line,sequence){
 let text=line,load=null
 const weight=text.match(/\s*\((\d+(?:\.\d+)?\s*(?:lb|kg))\)\s*$/i)
 if(weight){load=measurement(weight[1]);text=text.slice(0,weight.index).trim()}
 const dist=/^(\d+(?:\.\d+)?)\s*[- ]?\s*(m|meters?|km|kilometers?|mi|miles?|ft|feet|foot)\s+(.+)$/i.exec(text)
 const cal=/^(\d+)\s*[- ]?\s*(?:cal|calories|calorie)\s+(.+)$/i.exec(text)
 const sec=/^(\d+)\s*[- ]?\s*(seconds?|secs?|s|minutes?|mins?|min)\s+(.+)$/i.exec(text)
 const reps=/^(\d+)\s+(?:reps?\s+of\s+)?(.+)$/i.exec(text)
 let result
 if(sequence){if(/^\d/.test(text))fail('Mixed rep ladder');result={exercise:text,reps:sequence}}
 else if(dist){const units={m:'m',meter:'m',meters:'m',km:'km',kilometer:'km',kilometers:'km',mi:'mi',mile:'mi',miles:'mi',ft:'ft',feet:'ft',foot:'ft'};result={exercise:dist[3],distance:{value:Number(dist[1]),unit:units[dist[2].toLowerCase()]}}}
 else if(cal)result={exercise:cal[2],calories:Number(cal[1])}
 else if(sec)result={exercise:sec[3],durationSeconds:Number(sec[1])*(/^m/i.test(sec[2])?60:1)}
 else if(reps)result={exercise:reps[2],reps:Number(reps[1])}
 else fail('Unrecognized prescription')
 // Arbitrary notes, punctuation, unparsed secondary doses and mixed activities
 // must never masquerade as a movement. Catalogue verification follows.
 if(!/^[a-z][a-z -]{0,75}$/i.test(result.exercise))fail('Ambiguous movement title')
 result.exercise=singular(result.exercise.trim())
 if(load)result.load=load
 return result
}
export function parseVariant(lines,level){
 if(!lines.length)fail('Missing variant')
 let first=lines[0],format,rounds,durationSeconds,timeCapSeconds,sequence,periodSeconds
 // Optional descriptive workout title is deliberately not guessed: the
 // first line is required to contain an executable format.
 let m
 if((m=/^(?:complete )?as many rounds(?: and reps)? as possible in (\d+) minutes? (?:of|:)\s*:?$/i.exec(first))||(m=/^(?:AMRAP\s+(\d+)\s*(?:min(?:utes?)?)|(?:complete )?(\d+)[- ]minute AMRAP)\s*(?:of)?\s*:?$/i.exec(first))){format='AMRAP';durationSeconds=60*Number(m[1]||m[2])}
 else if((m=/^(\d+) rounds? for time(?: of)?\s*:?$/i.exec(first))){format='For Time';rounds=Number(m[1])}
 else if(/^for time\s*:?$/i.test(first)){format='For Time';rounds=1}
 else if((m=/^(\d+(?:[-–]\d+)+) reps? for time(?: of)?\s*:?$/i.exec(first))){format='For Time';sequence=m[1].split(/[-–]/).map(Number);rounds=sequence.length}
 else if((m=/^every (\d+) minutes? for (\d+) minutes?\s*:?$/i.exec(first))){format='EMOM';periodSeconds=Number(m[1])*60;durationSeconds=Number(m[2])*60}
 else if((m=/^every minute on the minute for (\d+) minutes?\s*:?$/i.exec(first))){format='EMOM';periodSeconds=60;durationSeconds=Number(m[1])*60}
 else fail('Unsupported or ambiguous workout format')
 const items=[];let men=null,women=null
 for(const raw of lines.slice(1)){
  if((m=/^(?:time cap\s*:?|cap the time at)\s*(\d+) minutes?\.?$/i.exec(raw))){if(timeCapSeconds!=null||format!=='For Time')fail('Ambiguous time cap');timeCapSeconds=Number(m[1])*60;continue}
  // The global women/men weight is safe only with a single movement,
  // since applying it across a multi-movement WOD can change the workout.
  if((m=/^♀\s*(\d+(?:\.\d+)?\s*(?:lb|kg))\s*(?:♂\s*(\d+(?:\.\d+)?\s*(?:lb|kg)))?$/i.exec(raw))){if(women||men)fail('Repeated load');women=measurement(m[1]);if(m[2])men=measurement(m[2]);continue}
  if((m=/^♂\s*(\d+(?:\.\d+)?\s*(?:lb|kg))$/i.exec(raw))){if(men)fail('Repeated load');men=measurement(m[1]);continue}
  items.push(parseMovement(raw,sequence))
 }
 if(!items.length)fail('No movements')
 if(men||women){if(!men||!women||items.length!==1||items[0].load)fail('Ambiguous global load');Object.assign(items[0],{loadMen:men,loadWomen:women})}
 return {level,title:format,format,...(rounds!=null?{rounds}:{}),...(durationSeconds!=null?{durationSeconds}:{}),...(periodSeconds!=null?{periodSeconds}:{}),...(timeCapSeconds!=null?{timeCapSeconds}:{}),items}
}
export function parseDailyHtml(html,date){
 const lines=extractDay(html,date)
 if(lines===null)return null
 const base={version:1,source:'CrossFit.com',date,url:WORKOUT_URL}
 if(/^rest day\.?$/i.test(lines[0]||''))return {...base,kind:'rest',variants:[]}
 const source=sections(lines),rx=parseVariant(source.rx,'rx')
 const variants=[rx]
 for(const level of ['intermediate','beginner']){
  const section=source[level];if(!section)continue
  if(section.length===1&&/^same as rx(?:['’]d)?\.?$/i.test(section[0]))variants.push({...structuredClone(rx),level})
  else variants.push(parseVariant(section,level))
 }
 return {...base,kind:'workout',variants}
}
