import {Watch} from 'lucide-react'
import {watchTimerLabel} from '../lib/dualwerk-view.js'
import './dualwerk.css'
export const watchTimerEnabled=import.meta.env.VITE_GG_WATCH_ENABLED==='true'&&import.meta.env.VITE_GG_DUALWERK_ENABLED==='true'
export default function WatchTimerBadge({state='local',expanded=false,onClick}){
 const label=watchTimerLabel(state)
 return <button type="button" className={'gg-watch-timer-badge is-'+state} aria-label={label} title={label} aria-expanded={expanded} onClick={onClick}><Watch size={20} aria-hidden="true"/>{state!=='local'&&<span className="gg-watch-state-dot" aria-hidden="true"/>}</button>
}
