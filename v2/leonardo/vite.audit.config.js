import {defineConfig} from 'vite'
import base from '../vite.video-demo.config.js'
import {fileURLToPath} from 'node:url'
export default defineConfig({
 ...base,
 root:fileURLToPath(new URL('../',import.meta.url)),
 plugins:[...base.plugins,{
  name:'volt-audit-entry',
  transformIndexHtml:{order:'pre',handler(html,ctx){
   return ctx.path.endsWith('/ui-audit.html')?html.replace('/src/uiAuditMain.jsx','/leonardo/audit-main.jsx'):html
  }}
 }],
 optimizeDeps:{...base.optimizeDeps,entries:['leonardo/audit-main.jsx','ui-audit.html']},
 resolve:{...base.resolve,dedupe:['react','react-dom']},
})
