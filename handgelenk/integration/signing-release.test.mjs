import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
const file=new URL('../scripts/build-signed-release.sh',import.meta.url)
const source=readFileSync(file,'utf8')
test('stable signing refuses missing key or expected signer; no ephemeral fallback',()=>{
 assert.equal(spawnSync('bash',['-n',file.pathname]).status,0)
 const result=spawnSync('bash',[file.pathname],{env:{PATH:process.env.PATH}})
 assert.notEqual(result.status,0)
 assert.match(result.stderr.toString(),/HG_DEVELOPER_KEY/)
 assert.match(source,/Signer fingerprint mismatch/)
 assert.match(source,/Private key must be outside repository/)
 assert.doesNotMatch(source,/genpkey|genrsa/)
 assert.match(source,/for model in fenix7pro venu3s vivoactive4/)
})
