import {createClient} from 'npm:@supabase/supabase-js@2.119.2'
import {createWatchCandidate} from './supabase-watch-adapter.mjs'
const url=Deno.env.get('SUPABASE_URL')||''
const secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||''
const enabled=Deno.env.get('GG_WATCH_ENABLED')==='true'
const nativeEnabled=Deno.env.get('GG_WATCH_NATIVE_ENABLED')==='true'
const nativeReceiptEnabled=Deno.env.get('GG_WATCH_NATIVE_RECEIPT_ENABLED')==='true'
const dualwerkEnabled=Deno.env.get('GG_WATCH_DUALWERK_ENABLED')==='true'
const saveEnabled=Deno.env.get('GG_WATCH_SAVE_ENABLED')==='true'
const shortPairingEnabled=Deno.env.get('GG_WATCH_SHORT_PAIRING_ENABLED')==='true'
const origins=(Deno.env.get('GG_WATCH_ORIGINS')||'').split(',').map(x=>x.trim()).filter(Boolean)
const client=enabled&&url&&secret?createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}}):undefined
Deno.serve(createWatchCandidate({client,issuer:url+'/auth/v1',enabled:enabled&&!!client&&origins.length>0,saveEnabled,nativeEnabled,nativeReceiptEnabled,dualwerkEnabled,shortPairingEnabled,allowedOrigins:origins}))
