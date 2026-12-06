import {expansionExercise} from './strengthExpansion.js'
// Display-only exercise identity. Never use a mark to choose scoring or loading.
export function exerciseMark(ex={}){
 const n=String(ex.name||ex.exercise_name||'').toLowerCase(),e=String(ex.equipment||'').toLowerCase(),c=String(ex.category||'').toLowerCase(),b=String(ex.body_area||'').toLowerCase(),s=n+' '+e
 if(ex.is_rest||n==='pause')return 'pause'
 if(ex.is_complex||c==='complex')return 'complex'
 if(/leg.?raise|beinhev|hollow|plank|crunch|sit.?up|dead bug|rollout|toes.to.bar/.test(n))return 'core'
 if(/box.?jump|box.?over|step.?up|plyo.?boks/.test(s))return 'box'
 if(/romaskin|rowerg|rowing|concept.?2|^row$/.test(s.trim())||/^row(?:\s|$)/.test(n)&&!/barbell|dumbbell|manual|stong|stang|kettlebell|trx/.test(e))return 'row'
 if(/bike|sykkel/.test(s))return 'bike'
 if(/hoppetau|jump.?rope|double.?under|single.?under/.test(s))return 'rope'
 if(/trx|slynge/.test(s))return 'trx'
 if(/kettlebell|\bkb\b/.test(s))return 'kettlebell'
 if(/dumbbell|manual|\bdb\b/.test(s))return 'dumbbell'
 if(/barbell|vektstong|vektstang|\bstong\b|\bstang\b|landmine|ez.?bar/.test(s))return 'barbell'
 if(/medisinball|medicine.?ball|wall.?ball/.test(s))return 'ball'
 if(/pull.?up|chin.?up|dead.?hang|muscle.?up|ring.?dip/.test(n))return 'hang'
 if(/burpee/.test(n))return 'burpee'
 if(/squat|knebøy|lunge|utfall/.test(n))return 'squat'
 if(/push.?up|armheving/.test(n))return 'push'
 if(/mobilitet|mobility|yoga|pilates|rehab|stretch/.test(c+' '+n))return 'mobility'
 if(/kjerne|mage|core/.test(c+' '+b))return 'core'
 if(/kondisjon|run|løp|ski.?erg/.test(s+' '+c))return 'cardio'
 if(/benk|bench/.test(e))return 'bench'
 return 'body'
}

export function motionIdentity(ex={}){
 const n=String(ex.name||ex.exercise_name||'').toLowerCase().replace(/[_–-]/g,' '),e=String(ex.equipment||'').toLowerCase(),s=n+' '+e
 if(ex.is_rest||!n)return null
 if(/\bclusters?\b/.test(n)&&!/cluster sets?/.test(n))return {pose:'cluster',gear:/\bdb\b|dumbbell|manual/.test(s)?'db':'bar'}
 if(ex.is_complex||String(ex.category||'').toLowerCase()==='complex')return null
 const explicit=expansionExercise(ex.name||ex.exercise_name);if(explicit)return {pose:explicit.pose,gear:explicit.gear}
 // Specific names first: never let a barbell or a box mask the movement.
 const rules=[
 ['hipSwitch',/90\/90|hip switches/],['rockBack',/adductor rock back/],['bandWalk',/banded lateral walk/],
 ['bearCrawl',/bear crawl/],['childPose',/child.s pose/],['downDog',/downward dog/],
 ['hipCars',/hip cars/],['prone',/i[ -]?t[ -]?y[ -]?w|rygghev|back extension/],
 ['overhead',/landmine press/],['openBook',/open book/],['pallof',/pallof press/],
 ['shoulderCars',/shoulder cars/],['balance',/single leg balance/],['wallSlide',/wall slides/],
 ['wristCircle',/wrist circles/],['hangingKnee',/hanging knees|hanging knee raise/],['threadNeedle',/thread the needle/],

 ['burpeeBox',/burpee.*box/],['burpeePullup',/burpee.*pull up/],['burpeeJump',/burpee.*broad jump|burpee to target/],
 ['overheadSquat',/overhead squat|snatch balance|squat jerk|squat snatch/],['jeffersonCurl',/jefferson curl/],['cleanPull',/clean (high )?pull|snatch pull|kettlebell high pull/],['clean',/squat clean/],
 ['handstandPushup',/handstand push up|\bhspu\b/],['handstand',/handstand|hand stand/],['floorPress',/floor press/],['bench',/bench press.*flat/],
 ['incline',/incline.*press/],['raise',/lateral raise|front raise|rear delt fly|reverse fly|y fly|pull apart/],
 ['triceps',/triceps|skull crusher/],['pullover',/pullover/],['pulldown',/lat pulldown/],['legPress',/leg press|beinpress/],
 ['devil',/devil press|man maker/],['windmill',/windmill/],['getup',/turkish get up/],
 ['birdDog',/bird dog/],['catCow',/cat cow|cat stretch/],['ankle',/ankle rocks|calf stretch/],
 ['rotation',/external rotation|thoracic rotation|russian twist|criss cross|pilates saw/],
 ['shoulderMobility',/scapular retraction|shoulder pass through/],
 ['sidePlank',/side plank/],['sideLeg',/pilates clam|pilates side kick/],['hollow',/hollow hold|pilates hundred/],
 ['toesBar',/toes to bar|\bt2b\b/],['legRaise',/pilates double leg stretch|pilates single leg stretch/],
 ['situp',/pilates roll up|pilates spine stretch forward/],['bridge',/pilates shoulder bridge/],
 ['sideBend',/pilates mermaid/],['prone',/pilates swan prep|pilates swimming/],
 ['heelSlide',/heel slide|quad set/],['climber',/mountain climber/],
 ['hang',/active hang|flexed arm hang/],['trx',/trx fallout|trx face pull|trx chest press|trx body saw|trx pike/],
 ['hamCurl',/hamstring curl/],['squat',/sit to stand/],['ski',/ski ?erg/],['step',/box step over/],['throw',/medicine ball slam/],

 ['burpee',/burpee/],['wallSit',/wall sit|veggsitt/],['frontSquat',/front squat|front rack squat|frontbøy|goblet squat|bear hug squat/],['jump',/jump squat/],['lunge',/split squat/],['pistol',/pistol squat|\bpistol\b|single leg squat/],['squat',/squat|knebøy/],
 ['rdl',/romanian deadlift|\brdl\b|stiff leg|strake mark/],['deadlift',/deadlift|markløft/],
 ['jerk',/jerk/],['snatch',/snatch|rykk/],['clean',/\bclean\b|vending/],['pushPress',/push press/],['thruster',/thruster/],
 ['incline',/incline.*press|skråbenk/],['bench',/bench press|benkpress/],['overhead',/overhead press|shoulder press|military press|strict press|skulderpress|arnold press/],
 ['pushup',/push ?up|armheving/],['step',/step ?up|step over|oppsteg/],['jump',/box jump|box over|jump squat/],['broadJump',/broad jump|standing long jump/],
 ['aroundWorld',/(?:kettlebell|\bkb\b).*around (?:the )?world|around (?:the )?world.*(?:kettlebell|\bkb\b)/],['swing',/swing/],['carry',/carry|farmers walk|farmers carry/],['lunge',/lunge|utfall|split squat/],
 ['pullup',/pull ?up|chin ?up/],['hang',/dead hang/],['dip',/\bdips?\b/],['rollout',/rollout|roll out/],
 ['deadBug',/dead bug/],['bridge',/glute bridge|hip thrust|seteløft/],['legRaise',/leg raise|beinhev/],['situp',/sit ?up|crunch/],['plank',/plank/],
 ['row',/rowing|rowerg|romaskin|^row$|concept.?2/],['uprightRow',/upright row/],['trx',/trx.*row|slynge.*roing/],['trx',/ring row/],['bentRow',/\brow\b|roing/],['curl',/curl/],
 ['rope',/jump rope|hoppetau|double under|single under/],['bike',/bike|sykkel/],['run',/\brun\b|running|løp|jog/],
 ['throw',/wall ball|ball throw|ball slam/],['calf',/calf raise|tåhev/],['trx',/trx|slynge/],['stretch',/stretch|tøying/]]
 const pose=rules.find(([,re])=>re.test(n))?.[0]
 if(!pose)return null
 let gear=/pull.up.stong|pull.up.bar/.test(s)&&!/(over barbell|barbell)/.test(n)?'none':/medicine.?ball|medisinball|wall ball/.test(n)?'ball':/\bkb\b|kettlebell|goblet/.test(n)?'kb':/\bdb\b|dumbbell|manual/.test(n)?'db':/landmine/.test(s)?'landmine':/ez[ -]?(bar|stong)/.test(s)?'ez':/trx|slynge|ringar|rings/.test(s)?'suspension':/kabel|cable/.test(s)?'cable':/barbell|vektstong|stang|\bstong\b/.test(s)?'bar':/medicine.?ball|medisinball|wall ball/.test(s)?'ball':/\bkb\b|kettlebell/.test(s)?'kb':/\bdb\b|dumbbell|manual/.test(s)?'db':/band|strikk/.test(s)?'band':'none'
 if(pose==='dip'&&/stativ|dip.?bar/.test(e))gear='none'
 if(gear==='none'&&/^(back squat|front squat|deadlift|bench press|push press|hang clean|power clean|power snatch)$/.test(n))gear='bar'
 return {pose,gear}
}
