// Self-selected workout prescription preference; never an authorization claim.
export const DOSE_PROFILE_KEY='gg_dose_variant'
export function doseProfile(value){return ['men','women'].includes(value)?value:'common'}
export function userDoseProfile(user){return doseProfile(user?.user_metadata?.[DOSE_PROFILE_KEY])}
const has=v=>v!==null&&v!==undefined&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=0
export function prescribedKg(dose,variant='common'){
 if(dose?.loadMode!=='kg')return null
 const m=dose.loadKgMen,k=dose.loadKgWomen
 if(!has(m)&&!has(k))return has(dose.loadKg)?String(dose.loadKg):null
 if(variant==='men')return has(m)?String(m):null
 if(variant==='women')return has(k)?String(k):null
 return has(m)&&has(k)&&Number(m)===Number(k)?String(m):null
}
// Kilograms always describe one implement. A missing count keeps the
// unmodified behaviour of older WODs and the result editor's carry defaults.
export function prescribedImplementCount(dose,item){
 if(dose?.implementCount===1||dose?.implementCount===2)return dose.implementCount
 return item?.load_per_implement===true?2:undefined
}
export function prescribedKgLabel(dose,variant='common',item){
 if(dose?.loadMode!=='kg')return ''
 const double=prescribedImplementCount(dose,item)===2
 const label=value=>double?'2×'+String(value).replace('.',',')+' kg':value+' kg'
 const kg=prescribedKg(dose,variant)
 if(kg!==null)return label(kg)
 if(variant!=='common')return 'Vekt ikkje programmert'
 return [has(dose.loadKgMen)?'M '+label(dose.loadKgMen):'',has(dose.loadKgWomen)?'K '+label(dose.loadKgWomen):''].filter(Boolean).join(' / ')
}
export async function saveDoseProfile(auth,actorId,variant){
 if(!actorId||!['common','men','women'].includes(variant))throw Error('Ugyldig doseringsprofil.')
 const current=await auth.getUser()
 if(current.error||current.data?.user?.id!==actorId)throw Error('Innlogginga kunne ikkje stadfestast.')
 const result=await auth.updateUser({data:{[DOSE_PROFILE_KEY]:variant==='common'?null:variant}})
 if(result.error||result.data?.user?.id!==actorId||userDoseProfile(result.data.user)!==variant)throw Error('Doseringsprofilen kunne ikkje lagrast.')
 return result.data.user
}

const validHeight=v=>has(v)&&Number(v)>0&&Number(v)<=300
function standardBoxHeightExercise(ex={}){return /box[\s-]*(?:jump|step[\s-]*up|step[\s-]*over|over)|burpee[\s-]*box|(?:boks|kasse)[\s-]*(?:hopp|steg)|(?:step[\s-]*up|step[\s-]*over).*?(?:box|boks|kasse)/i.test(ex.name||ex.exercise_name||'')||(/box|boks|kasse/i.test(ex.equipment||'')&&/step.?up|step.?over/i.test(ex.name||ex.exercise_name||''))}
// Adjustable support height is useful even without a jump or step-up.
// Do not suggest a standard jump height for exercises using a box as support.
export function boxHeightExercise(ex={}){
 const name=String(ex.name||ex.exercise_name||'')
 return standardBoxHeightExercise(ex)||/\bbox\s+(?:elevated mountain climber|pike push.up|incline push.up|decline push.up|glute bridge|squat|knee tuck)\b|\bseated box knee tuck\b/i.test(name)||(/box|boks|kasse/i.test(ex.equipment||'')&&/copenhagen plank|bulgarian split squat/i.test(name))
}
export const BOX_HEIGHT_PRESETS=Object.freeze([50,60,75])
const heightDefaults={rx:[60,50],scaled:[50,50],foundation:[50,50]}
export function boxHeightDefaults(ex,level){
 if(!standardBoxHeightExercise(ex)||!heightDefaults[level])return {heightCm:'',heightCmMen:'',heightCmWomen:''}
 const profile=ex.prescription_profiles?.levels?.[level]||{},[m,k]=heightDefaults[level]
 return {heightCm:'',heightCmMen:String(validHeight(profile.men_cm)?Number(profile.men_cm):m),heightCmWomen:String(validHeight(profile.women_cm)?Number(profile.women_cm):k)}
}
export function heightChoices(dose){
 if(!dose)return []
 const m=validHeight(dose.heightCmMen)?String(Number(dose.heightCmMen)):null,k=validHeight(dose.heightCmWomen)?String(Number(dose.heightCmWomen)):null
 if(m!==null||k!==null){if(m!==null&&m===k)return [{id:'common',value:m,label:m+' cm'}];return [...(m!==null?[{id:'men',value:m,label:'M '+m+' cm'}]:[]),...(k!==null?[{id:'women',value:k,label:'K '+k+' cm'}]:[])]}
 return validHeight(dose.heightCm)?[{id:'common',value:String(Number(dose.heightCm)),label:Number(dose.heightCm)+' cm'}]:[]
}
export function prescribedHeight(dose,variant='common'){const choices=heightChoices(dose);return (choices.find(x=>x.id===variant)||choices.find(x=>x.id==='common'))?.value??null}
export function prescribedHeightLabel(dose,variant='common'){const h=prescribedHeight(dose,variant);return h!==null?h+' cm':variant==='common'?heightChoices(dose).map(x=>x.label).join(' / '):''}
