import {useEffect,useState} from 'react'
import {Users} from 'lucide-react'
import {supabase} from '../lib/supabase.js'
import {readWorkoutTeammates,teammateName} from '../lib/workoutTeammates.js'
import './workout-teammate.css'

export function TeammateLine({log}){
 const name=teammateName(log)
 return name?<small className="gg-workout-teammate"><Users size={15} aria-hidden="true"/><span>På lag med <b>{name}</b></span></small>:null
}

// The detail dialog can also open from outside the history list.
export function WorkoutTeammate({workout,memberId}){
 const [resolved,setResolved]=useState(null)
 const id=workout.id,linked=workout.teammateName
 useEffect(()=>{
  if(!memberId||!id||linked)return
  let active=true
  readWorkoutTeammates(supabase,[id],()=>active).then(names=>{
   if(active)setResolved({memberId,id,teammateName:names.get(id)})
  })
  return ()=>{active=false}
 },[memberId,id,linked])
 const direct=resolved?.id===id&&resolved?.memberId===memberId&&resolved?.teammateName
 return <TeammateLine log={linked||!direct?workout:resolved}/>
}
