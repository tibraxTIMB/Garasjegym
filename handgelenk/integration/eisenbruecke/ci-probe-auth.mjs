// Restricted temporary CI diagnostic. No Garmin credentials leave Supabase.
import {Buffer} from 'node:buffer'
const issuer='https://token.actions.githubusercontent.com'
const audience='https://izwzwvlexqxqewzijhhd.supabase.co/functions/v1/garasjegym-garmin-ci-probe'
const branch='refs/heads/feature/garmin-bruecke-preflight'
const workflow='tibraxTIMB/Garasjegym/.github/workflows/garmin-live-probe.yml@'+branch
export async function verifyProbeToken(token,sha,{fetcher=fetch,now=()=>Date.now()/1000}={}){
 if(typeof token!=='string'||token.length>16000||! /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)||! /^[0-9a-f]{40}$/.test(sha))return false
 try{
  const [head,payload,sig]=token.split('.'),h=JSON.parse(Buffer.from(head,'base64url').toString()),p=JSON.parse(Buffer.from(payload,'base64url').toString())
  if(h.alg!=='RS256'||typeof h.kid!=='string'||h.kid.length>256||p.iss!==issuer||p.aud!==audience||p.repository!=='tibraxTIMB/Garasjegym'||String(p.repository_id)!=='1458658613'||p.ref!==branch||p.sha!==sha||p.workflow_ref!==workflow||p.workflow_sha!==sha||p.event_name!=='push'||p.runner_environment!=='github-hosted'||!Number.isFinite(p.exp)||!Number.isFinite(p.nbf)||!Number.isFinite(p.iat)||p.exp<=now()||p.nbf>now()+30||p.iat>now()+30||p.exp-p.iat>600||now()-p.iat>600)return false
  const r=await fetcher(issuer+'/.well-known/jwks',{redirect:'error',signal:AbortSignal.timeout(10000)})
  if(!r.ok)return false
  const jwks=await r.json(),key=jwks.keys?.find(k=>k.kid===h.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256'))
  if(!key)return false
  const publicKey=await crypto.subtle.importKey('jwk',key,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify'])
  return await crypto.subtle.verify('RSASSA-PKCS1-v1_5',publicKey,Buffer.from(sig,'base64url'),new TextEncoder().encode(head+'.'+payload))
 }catch{return false}
}
export function safeFailure(e){
 const stage=['authentication','activity','download','archive','fit'].includes(e?.garminStage)?e.garminStage:'unknown'
 const code=['http-error','upstream-timeout','upstream-network-error','unexpected-token','expired-token','identity-mismatch','invalid-original-zip','invalid-fit','unexpected-session-count','read-error'].includes(e?.garminCode)?e.garminCode:'unknown-error'
 return {status:'garmin-read-failed',stage,code,upstreamStatus:Number.isInteger(e?.garminStatus)&&e.garminStatus>=100&&e.garminStatus<=599?e.garminStatus:null,writes:0}
}
