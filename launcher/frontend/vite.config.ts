import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath, URL } from 'node:url'

import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import { defineConfig, loadEnv, searchForWorkspaceRoot, type Plugin } from 'vite'

// Modo desarrollo: vite lo activa con `--mode development` (lo hace
// `bun run dev`; tambien a mano). En este modo la app se abre en el
// navegador (localhost) con Vue DevTools y con las noticias de StepLauncher
// leidas de la carpeta local `launcher/News/` en vez del bucket remoto. La
// variable VITE_STEP_MODE=development de .env.development lo deja explicito.
const isDevelopment = (mode: string, env: Record<string, string>): boolean =>
  mode === 'development' || env['VITE_STEP_MODE'] === 'development'

// Carpeta `launcher/News/` (subida un nivel desde `frontend/`).
const newsDir = resolve(fileURLToPath(new URL('..', import.meta.url)), 'News')

// Sirve `launcher/News/` bajo /news-local/ para que el frontend lo lea
// en desarrollo. Se limita a la carpeta News: cualquier ruta que se salga
// (../, rutas absolutas) se rechaza. Solo en desarrollo.
function newsLocalPlugin(): Plugin {
  return {
    name: 'steplauncher:news-local',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? '').split('?')[0] ?? ''
        if (!url.startsWith('/news-local/')) {
          next()
          return
        }
        const relative = decodeURIComponent(url.slice('/news-local/'.length))
        // normalize + comprobar que no escapa de la carpeta News.
        const target = normalize(join(newsDir, relative))
        if (!target.startsWith(newsDir) || !existsSync(target) || !statSync(target).isFile()) {
          res.statusCode = 404
          res.end('no encontrado')
          return
        }
        const types: Record<string, string> = {
          '.json': 'application/json; charset=utf-8',
          '.html': 'text/html; charset=utf-8',
          '.md': 'text/markdown; charset=utf-8',
          '.png': 'image/png',
          '.webp': 'image/webp',
          '.jpg': 'image/jpeg',
          '.jpeg': 'image/jpeg',
          '.svg': 'image/svg+xml',
        }
        res.setHeader('Content-Type', types[extname(target).toLowerCase()] ?? 'application/octet-stream')
        res.setHeader('Cache-Control', 'no-store')
        createReadStream(target).pipe(res)
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // .env.development solo se carga en modo development; en producción no
  // existe ese archivo y sale vacio (sin News local ni DevTools).
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const development = isDevelopment(mode, env)
  return {
    base: './',
    plugins: [vue(), ...(development ? [vueDevTools(), newsLocalPlugin()] : [])],
    define: {
      // Lo lee la fuente de noticias para saber si usa la carpeta local.
      __STEP_DEVELOPMENT__: JSON.stringify(development),
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        '@wailsjs': fileURLToPath(new URL('./bindings/StepLauncher', import.meta.url)),
      },
    },
    server: {
      host: '127.0.0.1',
      port: Number(process.env.WAILS_VITE_PORT) || 9245,
      strictPort: true,
      // Allow list: el raíz del proyecto (src y node_modules) más la carpeta
      // News/ de la raíz del launcher. Ojo: definir `allow` sustituye a los
      // valores por defecto de vite, hay que incluir el raíz explícitamente.
      fs: {
        allow: [searchForWorkspaceRoot(process.cwd()), newsDir],
      },
    },
    build: {
      sourcemap: false,
      cssCodeSplit: true,
      cssMinify: true,
      minify: "esbuild",
      emptyOutDir: true,
      target: "edge111",
      rollupOptions: {
        output: {
          entryFileNames: 'backend/[name]-[hash].js',
          chunkFileNames: 'backend/[name]-[hash].js',
          assetFileNames: (assetInfo) => {
            const name = assetInfo.name ?? ''
            if (name.endsWith('.css')) {
              return 'content/[name]-[hash][extname]'
            }
            return 'content/assets/[name]-[hash][extname]'
          },
        },
      },
    },
  }
})