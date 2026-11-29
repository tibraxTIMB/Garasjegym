import React from 'react'
import {IonApp,setupIonicReact} from '@ionic/react'
import '@ionic/react/css/core.css'
import '@fontsource-variable/manrope'
import '@fontsource/barlow-condensed/700.css'
import {UiEngineContext} from '../src/components/UiEngineContext.js'
import {voltControls} from './controls.jsx'
import {applyFreiwerkProfile} from '../src/lib/freiwerkProfile.js'
import './volt.css'

export function initializeUiShell(){
 setupIonicReact({mode:'md'})
 applyFreiwerkProfile(document.documentElement,true)
 document.documentElement.dataset.ggUi='leonardo-c'
}
export default function VoltUiShell({children}){
 return <IonApp><UiEngineContext.Provider value={voltControls}>{children}</UiEngineContext.Provider></IonApp>
}
