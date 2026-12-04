// Package the exact reviewed local source graph, not a new implementation.
import {readFileSync,writeFileSync,mkdirSync,existsSync,realpathSync} from 'node:fs';
import {resolve,dirname,relative,isAbsolute,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=realpathSync(fileURLToPath(new URL('../../',import.meta.url)));
const arg=process.argv[2];if(!arg)throw Error('Output directory required');
const out=resolve(arg);if(existsSync(out)||out===root||out.startsWith(root+sep))throw Error('Use a new external directory');
const entry='handgelenk/integration/edge-candidate.ts', files=new Map();
const allowedExternal=new Set(['node:crypto','npm:@supabase/supabase-js@2.119.2']);
function include(name){
 if(files.has(name))return;
 if(!/^(handgelenk\/integration\/(edge-candidate\.ts|supabase-watch-adapter\.mjs|bruecke\.mjs|minimalwerk\.mjs|ghost\.mjs|dualwerk\.mjs|dualwerk-pg-store\.mjs)|handgelenk\/nativwerk\/(native-download|watch-plan-fit|workout-fit)\.mjs|handgelenk\/integration\/eisenbruecke\/e01-catalogue\.json|v2\/src\/lib\/[A-Za-z0-9_-]+\.js)$/.test(name))throw Error('Unexpected dependency: '+name);
 const absolute=resolve(root,name);
 if(realpathSync(absolute)!==absolute)throw Error('Unexpected symlink');
 const source=readFileSync(absolute,'utf8');files.set(name,source);
 if(/\bimport\s*\(/.test(source))throw Error('Dynamic import requires review');
 for(const m of source.matchAll(/(?:\bfrom\s*|\bimport\s*)['"]([^'"]+)['"]/g)){
  const spec=m[1];if(allowedExternal.has(spec))continue;
  if(!spec.startsWith('.'))throw Error('Unexpected external: '+spec);
  const next=relative(root,resolve(dirname(absolute),spec)).split(sep).join('/');
  if(isAbsolute(next)||next.startsWith('../'))throw Error('Dependency outside root');
  include(next);
 }
}
include(entry);
const prefix='functions/garasjegym-watch/';
const all=new Map([...files].map(([name,source])=>[prefix+name,source]));
all.set(prefix+'index.ts',"import './"+entry+"'\n");
all.set('REVIEW-SQL/watch-pg-candidate.sql',readFileSync(resolve(root,'handgelenk/integration/watch-pg-candidate.sql'),'utf8'));
all.set('REVIEW-SQL/h67-device-pairing.sql',readFileSync(resolve(root,'handgelenk/integration/h67-device-pairing.sql'),'utf8'));
all.set('REVIEW-SQL/h69-sync.sql',readFileSync(resolve(root,'handgelenk/integration/h69-sync.sql'),'utf8'));
all.set('REVIEW-SQL/h73-identity-candidate.sql',readFileSync(resolve(root,'handgelenk/integration/h73-identity-candidate.sql'),'utf8'));
all.set('REVIEW-SQL/nativwerk-pg-candidate.sql',readFileSync(resolve(root,'handgelenk/integration/nativwerk-pg-candidate.sql'),'utf8'));
all.set('REVIEW-SQL/nativwerk-save-pg-candidate.sql',readFileSync(resolve(root,'handgelenk/integration/nativwerk-save-pg-candidate.sql'),'utf8'));
all.set('REVIEW-SQL/dualwerk-pg-candidate.sql',readFileSync(resolve(root,'handgelenk/integration/dualwerk-pg-candidate.sql'),'utf8'));
all.set('READ-ME.txt',[
 'GarasjeGym watch deployment candidate — no credentials or production data.',
 'Supabase function garasjegym-watch: gateway JWT verification must be disabled only for this function because the watch uses opaque device tokens. Member HTTP handler verifies Supabase Auth JWT; watch HTTP handler verifies device token, except one-time pairing.',
 'Keep GG_WATCH_ENABLED unset/false until additive SQL and real member RLS checks are approved. Use only trusted SUPABASE_URL and platform-managed service role; set exact GG_WATCH_ORIGINS before enabling.',
 'Web flag VITE_GG_WATCH_ENABLED=true only after endpoint and real member verification. Fixture builds are not production releases.',
 'DUALWERK is separately disabled by default; keep GG_WATCH_DUALWERK_ENABLED unset until pilot checks.',
 'Rollback: disable server flag and web flag; preserve watch-private state and saved results. Do not drop tables or undo workout logs.',
 'Never use fixture SQL on live project. Hardware and permanent signing are separate acceptance gates.'
].join('\n')+'\n');
const manifest={};for(const [name,source] of [...all].sort(([a],[b])=>a.localeCompare(b))){const dest=resolve(out,name);mkdirSync(dirname(dest),{recursive:true});writeFileSync(dest,source,{flag:'wx'});manifest[name]=createHash('sha256').update(source).digest('hex')}
writeFileSync(resolve(out,'SHA256.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
console.log('WATCH candidate packaged: '+files.size+' source modules; no deployment');
