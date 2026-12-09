import React,{useState} from 'react'
import {createRoot} from 'react-dom/client'
import WodBuilder from '../../src/components/WodBuilder.jsx'
import WodCard from '../../src/components/WodCard.jsx'
import Training from '../../src/components/Training.jsx'
import {MusicProvider} from '../../src/components/Music.jsx'
import {applyFreiwerkProfile} from '../../src/lib/freiwerkProfile.js'
import '../../src/styles.css'
import '../../src/app-shell-mobile.css'
import '../../src/styles/freiwerk.css'
applyFreiwerkProfile(document.documentElement,true)
function App(){
 const [mode,setMode]=useState('builder'),[launch,setLaunch]=useState(null),[count,setCount]=useState(0)
 return <MusicProvider memberId="demo-admin"><main className="simple-app-main">
 {mode==='builder'&&<>{new URLSearchParams(location.search).has('direct')?<WodBuilder planContext={{clientName:'Testmedlem',sessionTitle:'Isolert kontrakt'}} onSavePlanWod={p=>{window.syntheticWod=structuredClone({...p,id:'synthetic-wod',is_archived:false});setCount(n=>n+1)}}/>:<WodBuilder onSaved={()=>setCount(n=>n+1)}/>}{count>0&&<button onClick={()=>setMode('preview')}>Sjå lagra prøve-WOD</button>}</>}
 {mode==='preview'&&<WodCard wod={window.syntheticWod} memberId="demo-admin" onLaunch={()=>{setLaunch(window.syntheticWod.id);setMode('training')}} onClose={()=>setMode('builder')}/>}
 {mode==='training'&&<Training memberId="demo-admin" launchWodId={launch} onLaunchConsumed={()=>setLaunch(null)} onTimerSnapshot={snapshot=>{window.timerEvidence=snapshot}}/>}
 </main></MusicProvider>
}
createRoot(document.getElementById('root')).render(<App/>)
