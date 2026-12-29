import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

const fallbackSite = 'https://3mcursos-eja.vercel.app'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const site = (env.VITE_SITE_URL || fallbackSite).replace(/\/$/, '')

  return {
    base: '/',
    define: { __VERCEL_PREVIEW__: JSON.stringify(process.env.VERCEL_ENV === 'preview') },
    build: {
      rollupOptions: {
        output: {
          // Bibliotecas em arquivos próprios: mudar o site não obriga o visitante a baixá-las de novo.
          manualChunks: {
            react: ['react', 'react-dom', 'react-router-dom'],
            supabase: ['@supabase/supabase-js'],
          },
        },
      },
    },
    plugins: [
      react(),
      {
        name: 'site-url',
        transformIndexHtml(html) {
          // A logo vai dentro do HTML para aparecer na hora, sem esperar outro arquivo.
          const logo = readFileSync(resolve('src/assets/logo-3m-cursos.webp')).toString('base64')
          return html.replaceAll(fallbackSite, site).replace('__LOGO__', `data:image/webp;base64,${logo}`)
        },
        closeBundle() {
          for (const file of ['robots.txt', 'sitemap.xml']) {
            const path = resolve('dist', file)
            try {
              const current = readFileSync(path, 'utf8')
              writeFileSync(path, current.replaceAll(fallbackSite, site))
            } catch {
              /* o arquivo público pode não ter sido copiado em builds parciais */
            }
          }
        },
      },
    ],
  }
})
