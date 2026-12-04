// Optional local pilot. Garmin credentials stay on the user's PC.
// Only a locally authenticated account + a deliberately paired GG owner can use it.
import {GarminClient,Garmin,FileTokenStore} from 'garminconnect-js'
import {EXERCISES} from 'garminconnect-js/exercises'
import {join} from 'node:path'
import {homedir} from 'node:os'
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
import {createInterface} from 'node:readline/promises'
import {Writable} from 'node:stream'
import {createPersonalReader} from './personal-reader.mjs'
import {createPilotSafetyGate} from './pilot-safety-gate.mjs'
import {openJournal} from './local-journal.mjs'
import {createGarminTransport,createLocalBridge} from './local-bridge.mjs'
const root=join(homedir(),'.garasjegym-eisenbruecke')
mkdirSync(root,{recursive:true,mode:0o700})
const tokenDir=join(root,'garmin-tokens');mkdirSync(tokenDir,{recursive:true,mode:0o700})
const rl=createInterface({input:process.stdin,output:process.stdout})
const client=new GarminClient({tokenStore:new FileTokenStore(tokenDir),retries:0,timeoutMs:10000})
try{
 if(!await client.loadTokens()){
  if(!process.argv.includes('--login'))throw Error('Garmin session missing. Start with --login locally.')
  const email=await rl.question('Garmin e-post: ')
  rl.close()
  // Password prompt stays local; no CLI args, logs or GG browser form.
  process.stdout.write('Garmin passord (skjult): ')
  const hidden=createInterface({input:process.stdin,output:new Writable({write(_chunk,_encoding,done){done()}}),terminal:true})
  const password=await hidden.question('');hidden.close();process.stdout.write('\n')
  const login=await client.login(email,password)
  if(login.state==='mfa_required'){
   const mfa=createInterface({input:process.stdin,output:process.stdout})
   try{await client.resumeLogin(login.mfaState,await mfa.question('Garmin MFA-kode: '))}finally{mfa.close()}
  }
 }
}catch{rl.close();console.error('Garmin-innlogging eller tokenlast feila. Ingen data er endra.');process.exit(1)}
rl.close()
const garmin=new Garmin(client)
const p=await garmin.getUserProfile()
if(!Number.isSafeInteger(p.profileId)||p.profileId<=0)throw Error('Garmin account could not be identified')
const prompt=createInterface({input:process.stdin,output:process.stdout})
console.log('Garmin-konto: '+p.displayName)
const owner=(await prompt.question('GG-brukar-ID (frå EISENBRÜCKE i appen): ')).trim()
if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(owner))throw Error('Invalid GG owner ID')
const binding=join(root,'account-binding.json'),pair={garminProfile:p.profileId,owner}
if(existsSync(binding)){
 const previous=JSON.parse(readFileSync(binding,'utf8'))
 if(previous.garminProfile!==pair.garminProfile||previous.owner!==pair.owner)throw Error('Account binding differs. Do not mix accounts.')
}else{
 if((await prompt.question('Kople desse to kontoane? Skriv JA: ')).trim()!=='JA')throw Error('Not approved')
 writeFileSync(binding,JSON.stringify(pair),{flag:'wx',mode:0o600})
}
let allowWrites=false,beforeWrite=null
if(process.argv.includes('--pilot-write')){
 allowWrites=(await prompt.question('Uoffisiell Garmin-integrasjon. Tillat ei eksplisitt godkjend oppdatering av eksisterande sett? Skriv JA: ')).trim()==='JA'
 if(allowWrites){
  const keyPath=(await prompt.question('Sti til privat Garmin Personal API-nøkkelfil (ikkje sjølve nøkkelen): ')).trim()
  try{beforeWrite=createPilotSafetyGate({reader:createPersonalReader({apiKey:readFileSync(keyPath,'utf8').trim()}),backupRoot:join(root,'original-fit-backups')})}catch{allowWrites=false;console.error('Offisiell lesetilgang manglar. Berre lesing.')}
 }
}
prompt.close()
const journal=openJournal(root,p.profileId)
const bridge=createLocalBridge({owner,transport:createGarminTransport(garmin,EXERCISES),journal,allowWrites,beforeWrite,authorizeWrite:async()=>{
 const consent=await client.connectapi('/gdprconsent-service/feature/UPLOAD')
 return consent?.userOption==='opt-in'
}})
bridge.server.once('error',()=>{journal.close();console.error('Kunne ikkje starta lokal bru.');process.exitCode=1})
bridge.listen()
console.log('EISENBRÜCKE · '+(allowWrites?'kontrollert pilot':'berre lesing'))
console.log('Lokal tilkoplingskode: '+bridge.code)
console.log('Bruk koden i GarasjeGym. Ikkje del koden.')
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>bridge.server.close(()=>{journal.close();process.exit(0)}))
