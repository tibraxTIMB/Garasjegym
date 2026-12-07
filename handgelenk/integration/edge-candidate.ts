import {createClient} from 'npm:@supabase/supabase-js@2.119.2'
import {createWatchCandidate} from './supabase-watch-adapter.mjs'
const url=Deno.env.get('SUPABASE_URL')||''
const secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||''
const enabled: boolean = true // H62 approved pilot; disable by restoring H58 gate
const saveEnabled: boolean = true // H63 full individual result sync; rollback restores false
const nativeEnabled: boolean = Deno.env.get('GG_WATCH_NATIVE_ENABLED')!=='false' // Approved native workout delivery pilot; explicit false disables
const origins=['https://tibraxtimb.github.io'] // Exact production Pages origin
const client=enabled&&url&&secret?createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}}):undefined
const nativeReceiptEnabled = false // Native receipt storage not activated
const shortPairingEnabled = true // Negotiated short-code protocol, legacy fallback retained
const controlEnabled = true // Owner-authorized DUALWERK pilot; per-watch opt-in still required
Deno.serve(createWatchCandidate({client,issuer:url+'/auth/v1',enabled:enabled&&!!client&&origins.length>0,saveEnabled,nativeEnabled,nativeReceiptEnabled,controlEnabled,shortPairingEnabled,allowedOrigins:origins}))
