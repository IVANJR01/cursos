import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

const fallbackSite = 'https://termine-seus-estudos.vercel.app'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const site = (env.VITE_SITE_URL || fallbackSite).replace(/\/$/, '')

  return {
    base: '/',
    define: { __VERCEL_PREVIEW__: JSON.stringify(process.env.VERCEL_ENV === 'preview') },
    plugins: [
      react(),
      {
        name: 'site-url',
        transformIndexHtml(html) {
          return html.replaceAll(fallbackSite, site)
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
