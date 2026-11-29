import React from 'react'
import {createRoot} from 'react-dom/client'
import App from '../src/App.jsx'
import MobileNativeControls from '../src/components/MobileNativeControls.jsx'
import '../src/styles.css'
import '../src/app-shell-mobile.css'
import '../src/styles/freiwerk.css'
import VoltUiShell,{initializeUiShell} from './VoltUiShell.jsx'
initializeUiShell()
// Isolated preview: no service worker or production credentials.
createRoot(document.getElementById('root')).render(
 <React.StrictMode><VoltUiShell><MobileNativeControls/><App/></VoltUiShell></React.StrictMode>
)
