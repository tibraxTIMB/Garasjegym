import React from 'react'
import {createRoot} from 'react-dom/client'
import {supabase} from './lib/supabase.js'
import AdminPortal from './components/AdminPortal.jsx'
import './styles.css'
import './components/werkstatt.css'
import './components/admin-portal.css'
// Separate HTML entry. No Android navigation, timer, registration or mobile startup.
// A root-scoped legacy worker may still control this page until it updates.
if(import.meta.env.PROD&&'serviceWorker' in navigator){
 navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL).then(r=>r?.update()).catch(()=>{})
}
createRoot(document.getElementById('root')).render(<React.StrictMode><AdminPortal client={supabase}/></React.StrictMode>)
