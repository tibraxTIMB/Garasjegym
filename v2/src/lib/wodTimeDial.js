export function dialValueFromPoint(x, y, maximum = 60) {
  // Noon is the maximum, and clockwise movement advances from 1 to maximum.
  const angle = (Math.atan2(x, -y) + Math.PI * 2) % (Math.PI * 2)
  const value = Math.round(angle / (Math.PI * 2) * maximum)
  return value === 0 ? maximum : Math.max(1, Math.min(maximum, value))
}

export function clampWodDuration(value, maximum = 600) {
  const n = Number(value)
  return Number.isFinite(n) ? Math.max(1, Math.min(maximum, Math.round(n))) : 1
}

export function wodFormatNeedsTime(format) {
  return !['Strength', 'Superset', 'Complex', 'Eigen økt', 'Samansett økt'].includes(format)
}

export function wodTimePresets(unit='min',maximum=600){
 return (unit==='sek'?[10,20,30,40,45,60,90]:[5,8,10,12,15,20,30,45]).filter(n=>n<=maximum)
}

/** Exact seconds for composite duration fields stored as fractional minutes. */
export function wodMinuteParts(value){
 const total=Math.max(0,Math.round((Number(value)||0)*60))
 return {minutes:Math.floor(total/60),seconds:total%60,total}
}
export function wodMinutesFromParts(minutes,seconds,maximum=180){
 const m=Number(minutes),s=Number(seconds)
 if(!Number.isInteger(m)||!Number.isInteger(s)||m<0||s<0||s>59||m*60+s>maximum*60)return null
 return String((m*60+s)/60)
}
export function wodEmomCount(minutes,period){
 const {total}=wodMinuteParts(minutes),p=Number(period)
 return Number.isInteger(p)&&p>=5&&total>0&&total%p===0?total/p:null
}
