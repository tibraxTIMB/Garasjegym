const validDate=/^\d{4}-\d{2}-\d{2}$/
const dayLabel=new Intl.DateTimeFormat('nn-NO',{weekday:'short',day:'numeric',month:'short'})

export function dailyWodPresentation(wod,date){
 if(!wod?.id||typeof wod.name!=='string'||!wod.name.trim()||typeof date!=='string'||!validDate.test(date))return null
 const [year,month,day]=date.split('-').map(Number)
 const calendarDay=new Date(date+'T12:00:00')
 if(calendarDay.getFullYear()!==year||calendarDay.getMonth()+1!==month||calendarDay.getDate()!==day)return null
 const timer=wod.timer_settings
 const schema=timer?.workout_schema
 const blocks=schema?.wod_engine?.blocks
 const legacy=schema?.composite_blocks
 const parts=Array.isArray(blocks)&&blocks.length>1?blocks.length:Array.isArray(legacy)&&legacy.length?legacy.length:1
 const min=Number(wod.duration_minutes)
 const seconds=Number(schema?.duration_seconds??timer?.duration_seconds)
 const duration=Number.isFinite(min)&&min>0?min+' min':Number.isFinite(seconds)&&seconds>0
  ?(seconds%60===0?seconds/60+' min':seconds>=60?Math.floor(seconds/60)+' min '+seconds%60+' sek':seconds+' sek'):''
 return {stamp:dayLabel.format(calendarDay),details:[wod.format||schema?.format,duration,parts>1?parts+' delar':''].filter(Boolean).join(' · ')}
}
