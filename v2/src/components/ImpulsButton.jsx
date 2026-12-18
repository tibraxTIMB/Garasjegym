import {useEffect,useRef,useState} from 'react'
import {Zap} from 'lucide-react'
import {supabase} from '../lib/supabase.js'
import './impuls.css'

async function loadExercises(){
 const {data,error}=await supabase.from('exercises').select('id,name,category,equipment,video_url,body_area,description,is_rehab,prescription_profiles').eq('is_active',true).order('name')
 if(error)throw error
 return data||[]
}
async function loadLogs(){
 const {data:{user},error:authError}=await supabase.auth.getUser()
 if(authError||!user)throw Error('Logg inn på nytt.')
 const start=new Date()
 start.setDate(start.getDate()-6)
 const date=[start.getFullYear(),String(start.getMonth()+1).padStart(2,'0'),String(start.getDate()).padStart(2,'0')].join('-')
 const {data,error}=await supabase.from('workout_logs').select('id,workout_date,score_rounds,result_data,workout_exercises(exercise_id,exercise_name,sort_order,workout_sets(set_number,reps,time_seconds))').eq('member_id',user.id).gte('workout_date',date).order('workout_date',{ascending:false}).limit(100)
 if(error)throw error
 return data||[]
}
export default function ImpulsButton({onUse}){
 const dispose=useRef(null),sequence=useRef(0)
 const [failed,setFailed]=useState(false)
 useEffect(()=>()=>{sequence.current++;dispose.current?.()},[])
 async function open(){
  const token=++sequence.current
  setFailed(false)
  try{
   const {openImpuls}=await import('./impulsPanel.js')
   if(token!==sequence.current)return
   dispose.current?.()
   dispose.current=openImpuls({loadExercises,loadLogs,onUse})
  }catch{setFailed(true)}
 }
 return <><button type="button" className="secondary-button iw-open" aria-haspopup="dialog" onClick={open}><Zap size={16} aria-hidden="true"/>HurtigWOD</button>{failed&&<small role="alert">Kunne ikkje opna HurtigWOD. Prøv igjen.</small>}</>
}
