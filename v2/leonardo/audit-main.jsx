// Isolated browser fixtures, never the production entry.
import React from 'react'
import {createRoot} from 'react-dom/client'
import {IonApp,setupIonicReact} from '@ionic/react'
import '@ionic/react/css/core.css'
import '@fontsource-variable/manrope'
import '@fontsource/barlow-condensed/700.css'
import {Audit} from '../src/uiAuditMain.jsx'
import {UiEngineContext} from '../src/components/UiEngineContext.js'
import {voltControls} from './controls.jsx'
import './volt.css'
setupIonicReact({mode:'md'})
document.documentElement.dataset.ggUi='leonardo-c'
createRoot(document.getElementById('root')).render(<IonApp><UiEngineContext.Provider value={voltControls}><Audit/></UiEngineContext.Provider></IonApp>)
