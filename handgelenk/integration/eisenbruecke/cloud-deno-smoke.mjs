// Execute actual Deno-compatible modules with synthetic data only.
import {Buffer} from 'node:buffer'
import {createPersonalReader} from './personal-reader.mjs'
import {scanFit,fitCRC} from './b19-fit.mjs'
import {probeActivity} from './cloud-probe.mjs'
import {createCloudHandler} from './cloud-handler.mjs'
const h=Buffer.alloc(14);h[0]=14;h[1]=32;h.write('.FIT',8)
const body=Buffer.from([0x40,0,0,18,0,1,5,1,0,0,10,0x41,0,0,20,0,1,3,1,2,1,70])
h.writeUInt32LE(body.length,4);h.writeUInt16LE(fitCRC(h.subarray(0,12)),12)
const prefix=Buffer.concat([h,body]),crc=Buffer.alloc(2);crc.writeUInt16LE(fitCRC(prefix))
const original=Buffer.concat([prefix,crc])
if(scanFit(original).filter(r=>!r.definition).length!==2)throw Error('Deno FIT parse')
const now=()=>1796370000000,jwt='a.'+Buffer.from(JSON.stringify({exp:now()/1000+86400})).toString('base64url')+'.c'
let calls=0
const actualReader=createPersonalReader({apiKey:'fixture',now,fetcher:async(url,o)=>{calls++;if(!String(url).startsWith('https://personal.connectapi.garmin.com/'))throw Error('unexpected host');return o.method==='POST'?new Response(jwt):Response.json({activityId:123})}})
if((await actualReader.get(123)).activityId!==123||calls!==2)throw Error('Deno reader auth')
const origin='https://tibraxtimb.github.io',owner='10000000-0000-4000-8000-000000000001'
const handler=createCloudHandler({enabled:true,owner,origin,pilotId:'123',authenticate:async()=>({id:owner}),reader:{get:actualReader.get,downloadOriginal:async()=>original},probe:probeActivity,prepare:async()=>{throw Error('not used')}})
const req=new Request('https://example.test',{method:'POST',headers:{origin,authorization:'Bearer '+'a'.repeat(30),'content-type':'application/json'},body:'{"action":"probe"}'})
const response=await handler(req),data=await response.json()
if(response.status!==200||data.status!=='official-read-verified'||data.sensorRecords!==1||data.writes!==0)throw Error('Deno cloud probe failed')
console.log('Deno cloud runtime smoke passed; zero external network calls and zero writes')
