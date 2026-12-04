// B19G/H: official personal read-only bridge, independent of unofficial writer.
// node start-personal-fit.mjs /private/key-file <own GG UUID>
import {readFile} from 'node:fs/promises'
import {createInterface} from 'node:readline/promises'
import {createPersonalReader} from './personal-reader.mjs'
import {createLocalBridge} from './local-bridge.mjs'
try{
 const [keyPath,owner,...rest]=process.argv.slice(2)
 if(!keyPath||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(owner??'')||rest.length)throw Error('usage')
 const prompt=createInterface({input:process.stdin,output:process.stdout})
 try{if((await prompt.question('Stadfest at den private Garmin-nøkkelen og GG-brukaren høyrer til deg. Skriv JA: ')).trim()!=='JA')throw Error('not approved')}finally{prompt.close()}
 const personalReader=createPersonalReader({apiKey:(await readFile(keyPath,'utf8')).trim()})
 const bridge=createLocalBridge({owner,personalReader,personalOnly:true})
 bridge.server.once('error',()=>{console.error('Kunne ikkje starta lokal bru.');process.exitCode=1})
 bridge.server.once('listening',()=>{console.log('EISENBRÜCKE · offisiell lesetilgang. Ingen Garmin-skriving.');console.log('Lokal tilkoplingskode: '+bridge.code)})
 bridge.listen()
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>bridge.server.close(()=>process.exit(0)))
}catch{console.error('Kontroller lokal nøkkelfil og eigen GG-brukar-ID. Ingen data er endra.');process.exitCode=1}
