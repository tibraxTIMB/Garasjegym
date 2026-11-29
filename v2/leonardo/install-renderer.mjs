import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const engine=process.env.GG_UI_ENGINE||'leonardo-c'
if(!['native','leonardo-c'].includes(engine))throw Error('Unsupported GG_UI_ENGINE: '+engine)
if(engine==='leonardo-c'){
 const cli=process.env.npm_execpath
 if(!cli)throw Error('Run the renderer installation through npm run build.')
 const r=spawnSync(process.execPath,[cli,'ci','--ignore-scripts','--no-audit','--no-fund'],{
  cwd:fileURLToPath(new URL('./',import.meta.url)),stdio:'inherit'
 })
 if(r.error)throw r.error
 if(r.status!==0)throw Error('Locked VOLT installation failed: '+r.status)
}
