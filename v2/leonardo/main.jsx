import React from 'react'
import {createRoot} from 'react-dom/client'
import {IonApp,setupIonicReact} from '@ionic/react'
import '@ionic/react/css/core.css'
import '@fontsource-variable/manrope'
import '@fontsource/barlow-condensed/700.css'
import App from '../src/App.jsx'
import {UiEngineContext} from '../src/components/UiEngineContext.js'
import {voltControls} from './controls.jsx'
import MobileNativeControls from '../src/components/MobileNativeControls.jsx'
import '../src/styles.css'
import '../src/app-shell-mobile.css'
import '../src/styles/freiwerk.css'
import {applyFreiwerkProfile} from '../src/lib/freiwerkProfile.js'
import './volt.css'

setupIonicReact({mode:'md'})
applyFreiwerkProfile(document.documentElement,true)
document.documentElement.dataset.ggUi='leonardo-c'
// The real App owns auth, navigation, timer, results and data. No demo model.
// No service-worker registration in this parallel entry.
createRoot(document.getElementById('root')).render(
  <React.StrictMode><IonApp><UiEngineContext.Provider value={voltControls}><MobileNativeControls/><App/></UiEngineContext.Provider></IonApp></React.StrictMode>
)
