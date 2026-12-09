import React,{useState} from 'react'
import {createRoot} from 'react-dom/client'
import PersonalCalendar from '../../src/components/PersonalCalendar.jsx'
import '../../src/styles.css'
import '../../src/styles/mobile/calendar-unified.css'
const staff=new URLSearchParams(location.search).get('role')==='staff'
function Fixture(){
 const [last,setLast]=useState('')
 const profile={id:staff?'fixture-coach':'fixture-member',role:staff?'admin':'member',active:true,membership_status:'approved'}
 return <main><PersonalCalendar profile={profile} onPlanDay={staff?(day,action)=>setLast(action+':'+day):undefined} onOpenClass={id=>setLast('class:'+id)} onOpenPT={(client,session)=>setLast('pt:'+client+':'+session)} onOpenDaily={id=>setLast('daily:'+id)} onOpenProgramSession={e=>setLast('program:'+e.id)}/><output aria-label="Handling">{last}</output></main>
}
createRoot(document.getElementById('root')).render(<Fixture/>)
