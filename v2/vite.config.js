import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import {fileURLToPath} from 'node:url'

// Explicit build-time opt-in only. The normal production pipeline remains
// on the native renderer until a separate approved release changes it.
const engine=process.env.GG_UI_ENGINE||'native'
if(!['native','leonardo-c'].includes(engine))throw Error('Unsupported GG_UI_ENGINE: '+engine)
const shell=fileURLToPath(new URL(engine==='leonardo-c'?'./leonardo/VoltUiShell.jsx':'./src/components/NativeUiShell.jsx',import.meta.url))
export default defineConfig({
 base:'/Garasjegym/',
 plugins:[react()],
 resolve:{alias:{'@gg-ui-shell':shell},dedupe:['react','react-dom']},
})
