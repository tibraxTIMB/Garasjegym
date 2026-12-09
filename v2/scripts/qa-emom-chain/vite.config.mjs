import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import {fileURLToPath} from 'node:url'
export default defineConfig({plugins:[react()],cacheDir:process.env.GG_J_CACHE_DIR,resolve:{alias:[{find:/^(?:\.\.\/)*\.?\/?lib\/supabase\.js$/,replacement:fileURLToPath(new URL('./supabase.js',import.meta.url))}]}})
