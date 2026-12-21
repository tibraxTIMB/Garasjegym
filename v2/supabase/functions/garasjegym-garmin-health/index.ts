import { createHandler, createReader } from './health-reader.mjs';
const env=(k:string)=>Deno.env.get(k)??'';
const enabled=env('GG_GARMIN_HEALTH_ENABLED')==='true';
const key=env('GG_GARMIN_PERSONAL_KEY');
const url=env('SUPABASE_URL');
function publishable(){try{return JSON.parse(env('SUPABASE_PUBLISHABLE_KEYS')).default||env('SUPABASE_ANON_KEY')}catch{return env('SUPABASE_ANON_KEY')}}
const anon=publishable();
async function authenticate(jwt:string) {
  if(!url||!anon)return null;
  const res=await fetch(url+'/auth/v1/user',{headers:{Authorization:'Bearer '+jwt,apikey:anon},redirect:'error',signal:AbortSignal.timeout(10000)});
  return res.ok?res.json():null;
}
Deno.serve(createHandler({enabled,owner:env('GG_GARMIN_CLOUD_OWNER'),origin:env('GG_GARMIN_CLOUD_ORIGIN'),authenticate,read:enabled&&key?createReader({apiKey:key}):null}));
