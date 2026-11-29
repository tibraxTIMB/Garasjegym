import {readdirSync,mkdirSync,copyFileSync,lstatSync,constants} from 'node:fs'
import path from 'node:path'

// Copy public runtime media, fonts, icons and backup downloads without
// bringing production PWA registration or executable HTML entrypoints into
// the preview. A collision is a build error, not a silent overwrite.
export function copyPreviewAssets(source,target){
 const omitted=[]
 function walk(from,to){
  mkdirSync(to,{recursive:true})
  for(const name of readdirSync(from)){
   const src=path.join(from,name),dst=path.join(to,name),stat=lstatSync(src)
   if(stat.isSymbolicLink())throw Error('Unexpected public asset symlink: '+src)
   if(stat.isDirectory()){walk(src,dst);continue}
   if(!stat.isFile())throw Error('Unexpected asset: '+src)
   if(/\.(?:html?|webmanifest)$/i.test(name)||/^(?:sw|service-worker)(?:[.-]|$)/i.test(name)){
    omitted.push(path.relative(source,src));continue
   }
   copyFileSync(src,dst,constants.COPYFILE_EXCL)
  }
 }
 walk(source,target)
 return omitted
}
