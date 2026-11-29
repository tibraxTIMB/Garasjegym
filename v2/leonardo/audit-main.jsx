// Isolated browser fixtures; use the same renderer initializer as production.
import React from 'react'
import {createRoot} from 'react-dom/client'
import {Audit} from '../src/uiAuditMain.jsx'
import VoltUiShell,{initializeUiShell} from './VoltUiShell.jsx'
initializeUiShell()
createRoot(document.getElementById('root')).render(<VoltUiShell><Audit/></VoltUiShell>)
