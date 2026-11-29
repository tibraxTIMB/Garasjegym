import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import {fileURLToPath} from 'node:url'

export default defineConfig({
  base:'/Garasjegym/',
  plugins:[react()],
  // Isolated build: don't copy the production service worker or manifest.
  publicDir:false,
  envDir:fileURLToPath(new URL('./',import.meta.url)),
  resolve:{dedupe:['react','react-dom']},
  server:{fs:{allow:[fileURLToPath(new URL('../',import.meta.url))]}},
})
