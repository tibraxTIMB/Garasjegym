import React from 'react'
import {createRoot} from 'react-dom/client'
import {Demo} from '../src/videoDemoMain.jsx'
import '../src/styles/freiwerk.css'
import VoltUiShell,{initializeUiShell} from './VoltUiShell.jsx'
initializeUiShell()
createRoot(document.getElementById('root')).render(<VoltUiShell><Demo/></VoltUiShell>)
