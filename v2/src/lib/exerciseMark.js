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
 if(ex.is_rest||ex.is_complex||String(ex.category||'').toLowerCase()==='complex'||!n)return null
 // Specific names first: never let a barbell or a box mask the movement.
 const rules=[
 ['burpee',/burpee/],['wallSit',/wall sit|veggsitt/],['frontSquat',/front squat|frontbøy|goblet squat/],['jump',/jump squat/],['lunge',/split squat/],['squat',/squat|knebøy/],
 ['rdl',/romanian deadlift|\brdl\b|stiff leg|strake mark/],['deadlift',/deadlift|markløft/],
 ['jerk',/jerk/],['snatch',/snatch|rykk/],['clean',/\bclean\b|vending/],['pushPress',/push press/],['frontSquat',/thruster/],
 ['incline',/incline.*press|skråbenk/],['bench',/bench press|benkpress/],['overhead',/overhead press|shoulder press|military press|strict press|skulderpress/],
 ['pushup',/push ?up|armheving/],['step',/step ?up|step over|oppsteg/],['jump',/box jump|box over|broad jump|jump squat/],
 ['swing',/swing/],['carry',/carry|farmers walk|farmers carry/],['lunge',/lunge|utfall|split squat/],
 ['pullup',/pull ?up|chin ?up/],['hang',/dead hang/],['dip',/\bdips?\b/],['rollout',/rollout|roll out/],
 ['deadBug',/dead bug/],['bridge',/glute bridge|hip thrust|seteløft/],['legRaise',/leg raise|beinhev/],['situp',/sit ?up|crunch/],['plank',/plank/],
 ['row',/rowing|rowerg|romaskin|^row$|concept.?2/],['uprightRow',/upright row/],['trx',/trx.*row|slynge.*roing/],['bentRow',/\brow\b|roing/],['curl',/curl/],
 ['rope',/jump rope|hoppetau|double under|single under/],['bike',/bike|sykkel/],['run',/\brun\b|running|løp|jog/],
 ['throw',/wall ball|ball throw|ball slam/],['calf',/calf raise|tåhev/],['trx',/trx|slynge/],['stretch',/stretch|tøying/]]
 const pose=rules.find(([,re])=>re.test(n))?.[0]
 if(!pose)return null
 let gear=/\bkb\b|kettlebell|goblet/.test(s)?'kb':/\bdb\b|dumbbell|manual/.test(s)?'db':/landmine/.test(s)?'landmine':/ez.?bar/.test(s)?'ez':/barbell|stang|stong|vektstong/.test(s)?'bar':/medicine.?ball|medisinball|wall ball/.test(s)?'ball':/band|strikk/.test(s)?'band':'none'
 if(gear==='none'&&/^(back squat|front squat|deadlift|bench press|push press|hang clean|power clean|power snatch)$/.test(n))gear='bar'
 return {pose,gear}
}
