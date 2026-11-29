import {defineConfig} from 'vite'
import base from '../vite.video-demo.config.js'
import {fileURLToPath} from 'node:url'
export default defineConfig({
 ...base,
 root:fileURLToPath(new URL('../',import.meta.url)),
 plugins:[...base.plugins,{
  name:'volt-audit-entry',
  transformIndexHtml:{order:'pre',handler(html,ctx){
   if(ctx.path.endsWith('/ui-audit.html'))return html.replace('/src/uiAuditMain.jsx','/leonardo/audit-main.jsx')
   if(ctx.path.endsWith('/video-demo.html'))return html.replace('/src/videoDemoMain.jsx','/leonardo/demo-main.jsx')
   return html
  }}
 }],
 build:{...base.build,outDir:'feldtest-dist',rollupOptions:{input:[fileURLToPath(new URL('../video-demo.html',import.meta.url)),fileURLToPath(new URL('../ui-audit.html',import.meta.url))]}},
 optimizeDeps:{...base.optimizeDeps,entries:['leonardo/audit-main.jsx','leonardo/demo-main.jsx','ui-audit.html','video-demo.html']},
 resolve:{...base.resolve,dedupe:['react','react-dom']},
})
