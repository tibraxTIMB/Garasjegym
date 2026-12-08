// Explicit measured, uninterrupted segment; never extrapolate from a WOD timer.
export const ERG_DISTANCES=[100,500,1000,2000,5000,10000]
export const ERG_TIMES=[60,240,600,720,1200,1800,3600]
const positive=value=>value!=null&&String(value).trim()!==''&&Number.isFinite(Number(value))&&Number(value)>0
export function ergAttempt(meters,seconds){
 if(!positive(meters)||!positive(seconds))return null
 return {meters:Number(meters),seconds:Number(seconds)}
}
export function ergAttemptError(item){
 const m=String(item?.ergMeters??'').trim(),s=String(item?.ergSeconds??'').trim()
 if(!m&&!s)return ''
 return ergAttempt(m,s)?'':'Oppgi både faktisk distanse og tid for den samanhengande målinga.'
}
export function ergRecordCandidates(attempt){
 const a=ergAttempt(attempt?.meters,attempt?.seconds)
 if(!a)return []
 const result=[]
 if(ERG_DISTANCES.includes(a.meters))result.push({key:'erg_distance_'+a.meters,label:'Raskaste '+a.meters+' m',unit:'sek',value:a.seconds,direction:'min'})
 if(ERG_TIMES.includes(a.seconds))result.push({key:'erg_time_'+a.seconds,label:'Lengst på '+a.seconds/60+' min',unit:'m',value:a.meters,direction:'max'})
 return result
}
