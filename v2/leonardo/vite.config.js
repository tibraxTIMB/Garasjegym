import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import {fileURLToPath} from 'node:url'
import {copyPreviewAssets} from './preview-assets.mjs'

export default defineConfig({
  base:'/Garasjegym/',
  plugins:[react(),{
    name:'volt-preview-public-assets',
    apply:'build',
    closeBundle(){
      const omitted=copyPreviewAssets(
        fileURLToPath(new URL('../public/',import.meta.url)),
        fileURLToPath(new URL('./dist/',import.meta.url))
      )
      console.log('VOLT preview omitted PWA/HTML entries:',omitted.join(', '))
    }
  }],
  // Isolated build: don't copy the production service worker or manifest.
  publicDir:false,
  envDir:fileURLToPath(new URL('./',import.meta.url)),
  resolve:{dedupe:['react','react-dom']},
  server:{fs:{allow:[fileURLToPath(new URL('../',import.meta.url))]}},
})
