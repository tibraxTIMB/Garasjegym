const validId=id=>typeof id==='string'&&/^[1-9][0-9]{0,19}$/.test(id)
// Some trusted Garmin/legacy adapters return safe integers; never coerce
// arrays, objects or unsafe numbers that may represent a different activity.
export function nativeActivityId(value){
 if(validId(value))return value
 return Number.isSafeInteger(value)&&value>0?String(value):null
}
