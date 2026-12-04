// Package only reviewed cloud modules, no credentials or account data.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
const root=fileURLToPath(new URL('./',import.meta.url))
const arg=process.argv[2];if(!arg||existsSync(arg))throw Error('Use a new output directory')
const out=resolve(arg),target=resolve(out,'functions/garasjegym-garmin-cloud'),manifest={}
mkdirSync(target,{recursive:true})
for(const file of ['cloud-edge.ts','cloud-dashboard-probe.mjs','cloud-handler.mjs','cloud-probe.mjs','personal-reader.mjs','original-fit-zip.mjs','b19-fit.mjs','e03-e06-sync.mjs','e01-catalogue.json']){
 const content=readFileSync(resolve(root,file),'utf8'),name=file==='cloud-edge.ts'?'index.ts':file
 writeFileSync(resolve(target,name),content,{flag:'wx'})
 manifest[name]=createHash('sha256').update(content).digest('hex')
}
writeFileSync(resolve(out,'SHA256.json'),JSON.stringify(manifest,null,2)+'\n')
writeFileSync(resolve(out,'READ-ME.md'),readFileSync(resolve(root,'CLOUD-C01-C08.md'),'utf8'))
