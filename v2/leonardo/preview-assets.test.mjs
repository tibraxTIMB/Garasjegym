import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,existsSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {copyPreviewAssets} from './preview-assets.mjs'

test('media and backup assets preserved; PWA and executable entrypoints omitted; collision rejected',()=>{
 const root=mkdtempSync(path.join(tmpdir(),'volt-assets-'))
 try{
  const from=path.join(root,'public'),to=path.join(root,'dist')
  mkdirSync(path.join(from,'audio'),{recursive:true})
  for(const n of ['sw.js','manifest.webmanifest','index.html','logo.png','audio/start.wav','audio/help.html'])writeFileSync(path.join(from,n),n)
  assert.deepEqual(copyPreviewAssets(from,to).sort(),['audio/help.html','index.html','manifest.webmanifest','sw.js'])
  assert.equal(readFileSync(path.join(to,'logo.png'),'utf8'),'logo.png')
  assert.equal(readFileSync(path.join(to,'audio/start.wav'),'utf8'),'audio/start.wav')
  assert.equal(existsSync(path.join(to,'sw.js')),false)
  assert.throws(()=>copyPreviewAssets(from,to),/EEXIST/)
 }finally{rmSync(root,{recursive:true,force:true})}
})
