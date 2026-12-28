import {ChevronRight,Hand,HeartPulse,Monitor,Music2,RotateCcw,Timer as TimerIcon,House,List,Maximize2,Minimize2,Plus,Settings,Volume2,VolumeX} from 'lucide-react'

const settings=['settings','audio','display','timing','reset','music','pulse','actions']

export default function TimerHeader({formatLabel,originLabel,stagePanel,setStagePanel,soundOn,toggleSound,browserFullscreen,toggleBrowserFullscreen,returnToApp,onEditWorkout}){
  return <header className="gg-live-timer__header">
        <div className="gg-live-timer__identity"><span className="gg-live-timer__brand">GARASJEGYM</span><strong>{formatLabel}</strong><span className="gg-live-timer__origin">{originLabel}</span></div>
        <div className="gg-live-timer__tools">
          {onEditWorkout&&<button type="button" onClick={onEditWorkout} aria-label="Legg til øving eller WOD" title="Legg til øving eller WOD"><Plus size={21}/></button>}
          <button type="button" className={stagePanel==='wod'?'is-selected':''} onClick={()=>setStagePanel(value=>value==='wod'?null:'wod')} aria-label="Vis WOD og øvingar" title="Vis WOD og øvingar" aria-expanded={stagePanel==='wod'}><List size={21}/></button>
          <button type="button" onClick={toggleSound} aria-label={soundOn?'Slå av lydsignal frå timeren':'Slå på lydsignal frå timeren'} title={soundOn?'Timerlyd på':'Timerlyd av'}>{soundOn?<Volume2 size={21}/>:<VolumeX size={21}/>}</button>
          <button type="button" onClick={toggleBrowserFullscreen} aria-label={browserFullscreen?'Vis nettlesarfelt':'Skjul nettlesarfelt – ekte fullskjerm'} title="Fullskjerm">{browserFullscreen?<Minimize2 size={21}/>:<Maximize2 size={21}/>}</button>
          <button type="button" className={settings.includes(stagePanel)?'is-selected':''} onClick={()=>setStagePanel(value=>settings.includes(value)?null:'settings')} aria-label="Timerinnstillingar" title="Timerinnstillingar" aria-expanded={settings.includes(stagePanel)}><Settings size={19}/></button>
          <button type="button" onClick={returnToApp} aria-label="Til oversikt – økta held fram" title="Til oversikt – økta held fram"><House size={20}/></button>
        </div>
      </header>
}

export function TimerSettingsMenu({setStagePanel,soundLabel,actionLabel,timingLabel}){
  return <nav className="gg-timer-menu-list" aria-label="Vel innstilling">
          <button type="button" onClick={()=>setStagePanel('audio')}><Volume2 size={20}/><span><b>Lyd og signal</b><small>{soundLabel}</small></span><ChevronRight size={17}/></button>
          <button type="button" onClick={()=>setStagePanel('music')}><Music2 size={20}/><span><b>Musikkstudio</b><small>Stor Spotify-spelar</small></span><ChevronRight size={17}/></button>
          <button type="button" onClick={()=>setStagePanel('pulse')}><HeartPulse size={20}/><span><b>Puls og intensitet</b><small>Sensor og live-visning</small></span><ChevronRight size={17}/></button>
          <button type="button" onClick={()=>setStagePanel('actions')}><Hand size={20}/><span><b>Betening under trening</b><small>{actionLabel}</small></span><ChevronRight size={17}/></button>
          <button type="button" onClick={()=>setStagePanel('display')}><Monitor size={20}/><span><b>Klokke og visning</b><small>Storleik, farge, fullskjerm</small></span><ChevronRight size={17}/></button>
          <button type="button" onClick={()=>setStagePanel('timing')}><TimerIcon size={20}/><span><b>Øktoppsett</b><small>{timingLabel}</small></span><ChevronRight size={17}/></button>
          <button type="button" onClick={()=>setStagePanel('reset')}><RotateCcw size={20}/><span><b>Nullstill økta</b><small>Med stadfesting</small></span><ChevronRight size={17}/></button>
        </nav>
}
