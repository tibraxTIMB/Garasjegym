import {readFileSync,readdirSync,existsSync} from 'node:fs'
import {resolve,relative,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
const repo=resolve(dirname(fileURLToPath(import.meta.url)),'../..')
const manifest=JSON.parse(readFileSync(resolve(repo,'v2/docs/freiwerk-audit-register.json'),'utf8'))
const slash=p=>p.replaceAll('\\','/')
function walk(dir){if(!existsSync(dir))return [];return readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(resolve(dir,e.name)):[slash(relative(repo,resolve(dir,e.name)))])}
const matches=p=>/^v2\/src\/.*\.(jsx|tsx|js|ts|css)$/.test(p)||/^v2\/(?:[^/]+\.html|public\/.*\.(html|js|css|json)|supabase\/templates\/.*\.html|docs\/prototypes\/.*\.html)$/.test(p)||/^[^/]+\.html$/.test(p)||/^src\/.*\.(js|jsx|ts|tsx|css)$/.test(p)
const actual=[...new Set([...walk(resolve(repo,'v2/src')),...walk(resolve(repo,'v2/public')),...walk(resolve(repo,'v2/supabase/templates')),...walk(resolve(repo,'v2/docs/prototypes')),...walk(resolve(repo,'src')),...readdirSync(repo).filter(p=>p.endsWith('.html')),...readdirSync(resolve(repo,'v2')).filter(p=>p.endsWith('.html')).map(p=>'v2/'+p)])].filter(matches).sort()
const registered=new Map(manifest.files.map(row=>[row.path,row]))
if(registered.size!==manifest.files.length)throw Error('Duplicate register paths')
const count=(s,re)=>[...s.matchAll(re)].length
const rows=actual.map(path=>{
 const bytes=readFileSync(resolve(repo,path)),s=bytes.toString('utf8'),entry=registered.get(path)
 const contentSha256=createHash('sha256').update(bytes).digest('hex')
 const approved=entry?.state==='approved'&&entry.reviewedSha256===contentSha256&&manifest.requiredChecks.every(key=>entry.checks?.[key]==='pass')&&Array.isArray(entry.evidence)&&entry.evidence.length>0
 return {path,contentSha256,state:approved?'approved':entry?.state==='approved'?'invalid-approval':entry?.state||'unregistered',approved,counts:{inputs:count(s,/<input\b/g),numeric:count(s,/<FlowNumberInput\b/g),dateTime:count(s,/<DnaDateTimeInput\b|<input\b[^>]*type=["'](?:date|time|datetime-local)["']/g),choice:count(s,/<DnaChoice\b/g),selects:count(s,/<select\b|<GarageSelect\b/g),disclosures:count(s,/<details\b/g),dialogs:count(s,/role=["'](?:alertdialog|dialog)["']/g),checkboxes:count(s,/type=["']checkbox["']/g),nativeConfirm:count(s,/window\.confirm\(/g),gestureHandlers:count(s,/onTouch(?:Start|End)|useSwipeGesture\b|onPointerDown\s*=/g)}}
})
const removed=[...registered.keys()].filter(p=>!actual.includes(p))
const result={baseline:manifest.baseline,total:rows.length,approved:rows.filter(r=>r.approved).length,unregistered:rows.filter(r=>r.state==='unregistered').map(r=>r.path),removed,rows}
if(process.argv.includes('--json'))console.log(JSON.stringify(result,null,2))
else console.log('FREIWERK: '+result.total+' files; '+result.approved+' approved; '+result.unregistered.length+' unregistered; '+removed.length+' removed. Static inventory only; not a device test.')
if(process.argv.includes('--inventory')&&(result.unregistered.length||removed.length)){console.error('FREIWERK inventory mismatch: '+JSON.stringify({unregistered:result.unregistered,removed:result.removed}));process.exitCode=1}
if(process.argv.includes('--full-audit')&&(result.approved!==result.total||removed.length)){console.error('FREIWERK exhaustive audit: every current surface requires evidenced individual approval.');process.exitCode=1}
if(process.argv.includes('--candidate')||process.argv.includes('--release')){
 const cp=manifest.riskBasedCheckpoint, errors=[]
 const required=['data-role-build','policy','synchron','training-journey','responsive']
 if(result.unregistered.length||removed.length||rows.some(r=>r.state==='invalid-approval'))errors.push('Inventory mismatch or invalid individual approval.')
 if(!cp||cp.version!==1||cp.baseline!==manifest.baseline||!(/^[a-f0-9]{40}$/.test(cp.testedCommit||''))||!(/^[a-f0-9]{40}$/.test(cp.testedTree||'')))errors.push('Missing or invalid risk-based checkpoint.')
 else{
  const groups=Array.isArray(cp.groups)?cp.groups:[]
  for(const id of required){
   const g=groups.filter(x=>x.id===id)
   if(g.length!==1||g[0].result!=='pass'||!Number.isSafeInteger(g[0].runId)||g[0].runId<=0||!g[0].scope?.trim())errors.push('Missing successful scoped evidence: '+id)
  }
  const tree=spawnSync('git',['rev-parse',cp.testedCommit+'^{tree}'],{cwd:repo,encoding:'utf8'})
  if(tree.status!==0||tree.stdout.trim()!==cp.testedTree)errors.push('Tested commit/tree not verified; use full checkout.')
  const excluded=['v2/docs/FREIWERK-TOTALREFORM.md','v2/docs/freiwerk-audit-register.json','v2/scripts/freiwerk-audit.mjs'].map(p=>':(exclude)'+p)
  const diff=spawnSync('git',['diff','--quiet',cp.testedCommit,'--','.',...excluded],{cwd:repo})
  if(diff.status!==0)errors.push('Tracked repository contents differ from tested candidate or cannot be checked.')
  const untracked=spawnSync('git',['ls-files','--others','--exclude-standard'],{cwd:repo,encoding:'utf8'})
  if(untracked.status!==0||untracked.stdout.trim())errors.push('Untracked non-ignored files or inability to check them; use clean checkout.')
  if(!Array.isArray(cp.isolatedBlockers)||cp.isolatedBlockers.length)errors.push('Unresolved or undocumented isolated blockers.')
  if(!Array.isArray(cp.releaseBlockers))errors.push('Release blockers not explicitly recorded.')
  else if(process.argv.includes('--release')&&cp.releaseBlockers.length)errors.push(...cp.releaseBlockers)
 }
 if(errors.length){console.error('FREIWERK risk gate: '+errors.join(' | '));process.exitCode=1}
 else console.log('FREIWERK scoped isolated evidence gate passed; not production authorization.')
}
