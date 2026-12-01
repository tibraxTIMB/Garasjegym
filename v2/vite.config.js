import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import {fileURLToPath} from 'node:url'

// Candidate defaults to VOLT; the existing release order still gates deployment.
// GG_UI_ENGINE=native is the deterministic build-time rollback.
const engine=process.env.GG_UI_ENGINE||'leonardo-c'
if(!['native','leonardo-c'].includes(engine))throw Error('Unsupported GG_UI_ENGINE: '+engine)
const shell=fileURLToPath(new URL(engine==='leonardo-c'?'./leonardo/VoltUiShell.jsx':'./src/components/NativeUiShell.jsx',import.meta.url))
export default defineConfig({
 base:'/Garasjegym/',
 plugins:[react()],
 build:{rollupOptions:{input:{app:fileURLToPath(new URL('./index.html',import.meta.url)),admin:fileURLToPath(new URL('./admin/index.html',import.meta.url))}}},
 resolve:{alias:{'@gg-ui-shell':shell},dedupe:['react','react-dom']},
})
