import {addDays,weekStart,validDate,validTime,osloDay,makeDirectRows} from './ptSchedule.js'
export function weekDates(day){const start=weekStart(day);if(!start)throw Error('Vel gyldig dato.');return Array.from({length:7},(_,i)=>addDays(start,i))}
export function plannedWodOption(wod){
 const name=String(wod?.name||'').trim(),format=String(wod?.format||'').trim()
 const tail=name.split('·').at(-1)?.trim()
 return [name,format&&tail?.toLocaleLowerCase('nn-NO')!==format.toLocaleLowerCase('nn-NO')?format:'',wod?.is_published?'':'Utkast'].filter(Boolean).join(' · ')
}
export function validatePlan({wod,date,time='',deadline='',mode='daily',today=osloDay()}){
 if(!wod?.id||wod.is_archived)throw Error('Vel ein aktiv WOD.')
 if(!validDate(date)||date<today)throw Error('Vel i dag eller ein dato fram i tid.')
 if(time&&!validTime(time))throw Error('Vel gyldig klokkeslett.')
 if(deadline&&(!validDate(deadline)||deadline<date))throw Error('Fristen kan ikkje vera før planlagd dato.')
 if(mode==='daily'&&wod.is_published!==true)throw Error('Publiser WOD-en i biblioteket før han blir felles dags-WOD.')
}
export function dailyChange(existing,values,confirmed=false){
 if(!existing)return 'insert'
 if(existing.wod_id===values.wod_id&&existing.is_published===values.is_published)return 'unchanged'
 if(!confirmed)throw Error('Datoen har allereie ein WOD. Stadfest at du vil erstatta han.')
 return 'update'
}
export async function savePlannedDaily(db,{wod,date,targetClassId=null,published=true,expected=null,confirmed=false}){
 validatePlan({wod,date})
 const {data:{user},error:authError}=await db.auth.getUser()
 if(authError||!user)throw Error('Logg inn på nytt.')
 let query=db.from('wod_daily_schedules').select('id,wod_id,scheduled_date,target_class_id,is_published,updated_at').eq('scheduled_date',date)
 query=targetClassId?query.eq('target_class_id',targetClassId):query.is('target_class_id',null)
 const {data:current,error}=await query.maybeSingle();if(error)throw error
 const values={wod_id:wod.id,scheduled_date:date,target_class_id:targetClassId||null,is_published:published,updated_at:new Date().toISOString()}
 if((current?.id??null)!==(expected?.id??null)||current&&(current.updated_at!==expected?.updated_at||current.wod_id!==expected?.wod_id||current.is_published!==expected?.is_published))throw Error('Planen vart endra. Oppdater veka og prøv igjen.')
 const action=dailyChange(current,values,confirmed)
 if(action==='unchanged')return current
 const result=action==='insert'?await db.from('wod_daily_schedules').insert({...values,created_by:user.id}).select('id').single():await db.from('wod_daily_schedules').update(values).eq('id',current.id).eq('updated_at',current.updated_at).select('id').maybeSingle()
 if(result.error||!result.data?.id)throw result.error||Error('Planen vart endra eller lagring ikkje stadfesta.')
 return result.data
}
export async function savePlannedAssignment(db,{wod,memberId,date,time='',deadline='',note='',requestId}){
 validatePlan({wod,date,time,deadline,mode:'assign'})
 if(typeof requestId!=='string'||!requestId)throw Error('Tildelinga manglar ein gyldig lagrings-ID.')
 const {data:{user},error:authError}=await db.auth.getUser()
 if(authError||!user)throw Error('Logg inn på nytt.')
 const [row]=makeDirectRows({memberId,actorId:user.id,wods:[wod],scheduleDate:date,scheduleTime:time,deadline,note})
 const {data:existing,error}=await db.from('pt_wod_assignments').select('id,status,scheduled_date,scheduled_time,due_date,coach_note,assigned_by,member_id,wod_id').eq('member_id',memberId).eq('wod_id',wod.id).in('status',['assigned','in_progress']).maybeSingle()
 if(error)throw error
 if(existing){
  if(existing.id===requestId&&existing.assigned_by===user.id&&existing.scheduled_date===date&&String(existing.scheduled_time||'').slice(0,5)===time&&(existing.due_date||'')===deadline&&(existing.coach_note||'')===note.trim())return existing
  throw Error('WOD-en er allereie aktivt tildelt kunden. Flytt den eksisterande tildelinga i PT-planen i staden.')
 }
 const result=await db.from('pt_wod_assignments').insert({...row,id:requestId}).select('id').single()
 if(result.error||result.data?.id!==requestId)throw result.error||Error('Tildelinga vart ikkje stadfesta. Prøv att med dei same vala.')
 return result.data
}
export function visibleWeekAssignments(rows,days){return rows.filter(r=>days.includes(r.scheduled_date)&&['assigned','in_progress','completed'].includes(r.status))}
