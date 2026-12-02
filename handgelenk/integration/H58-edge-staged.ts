import {createClient} from 'npm:@supabase/supabase-js@2.119.2'
import {createWatchCandidate} from './supabase-watch-adapter.mjs'
const url=Deno.env.get('SUPABASE_URL')||''
const secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||''
const enabled: boolean = false // H58 staged deployment: hard-disabled until live acceptance gate
const origins=(Deno.env.get('GG_WATCH_ORIGINS')||'').split(',').map(x=>x.trim()).filter(Boolean)
const client=enabled&&url&&secret?createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}}):undefined
Deno.serve(createWatchCandidate({client,issuer:url+'/auth/v1',enabled:enabled&&!!client&&origins.length>0,allowedOrigins:origins}))
