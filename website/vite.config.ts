import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

// https://vite.dev/config/
export default defineConfig({
  root: './web',
  // El .env vive en la raíz del proyecto (website/), no en web/: sin esto
  // Vite (root=./web) no lo lee y los builds salen sin VITE_API_BASE_URL.
  envDir: fileURLToPath(new URL('.', import.meta.url)),
  build:{
    outDir: fileURLToPath(new URL('./dist', import.meta.url)),
  },
  plugins: [
    vue(),
    // vueDevTools(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./web/src', import.meta.url)),
    },
  },
})
