/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Production only: the Ďalšie testy banks embed chart PNGs as data URIs (~1.5 MB). Loading them
 * eagerly would put them into the startup bundle, so each image is moved into its own lazily
 * imported chunk and chart.src becomes `lazy-image:<questionId>` (resolved by resolveChartImage).
 * Source JSON stays untouched; dev server and tests use it as is.
 */
function lazyChartImages(): Plugin {
  const BANK_RE = /[\\/]src[\\/]data[\\/]questions[\\/]additional[\\/]week\d+\.json$/
  // Virtual ids must not end in ".json", otherwise the built-in JSON plugin would parse the JS output.
  const BANK = '\0lazy-bank:'
  const BANK_SUFFIX = '.mjs'
  const IMG = '\0lazy-chart-img:'
  const images = new Map<string, string>()
  return {
    name: 'lazy-chart-images',
    apply: 'build',
    enforce: 'pre',
    async resolveId(source, importer) {
      if (source.startsWith('virtual:lazy-chart-img/')) return IMG + source.slice('virtual:lazy-chart-img/'.length)
      if (!source.endsWith('.json') || !importer) return null
      const r = await this.resolve(source, importer, { skipSelf: true })
      return r && BANK_RE.test(r.id) ? BANK + r.id + BANK_SUFFIX : null
    },
    load(id) {
      if (id.startsWith(IMG)) return `export default ${JSON.stringify(images.get(id.slice(IMG.length)))}`
      if (!id.startsWith(BANK)) return null
      const bank = JSON.parse(readFileSync(id.slice(BANK.length, -BANK_SUFFIX.length), 'utf8'))
      const loaders: string[] = []
      for (const q of bank.questions ?? []) {
        const c = q?.chart
        if (c?.kind !== 'image' || typeof c.src !== 'string' || !c.src.startsWith('data:image/png;base64,')) continue
        images.set(q.id, c.src)
        c.src = `lazy-image:${q.id}`
        loaders.push(`${JSON.stringify(q.id)}: () => import(${JSON.stringify(`virtual:lazy-chart-img/${q.id}`)}).then((m) => m.default)`)
      }
      return `export default ${JSON.stringify(bank)}\nexport const chartImages = { ${loaders.join(', ')} }\n`
    },
  }
}

// base: './' keeps asset paths relative, so the build works from any sub-path
// (GitHub Pages project site, file server, …). Routing uses HashRouter.
export default defineConfig({
  base: './',
  plugins: [lazyChartImages(), react(), tailwindcss()],
  build: {
    // Lazily loaded study-notes chunks (weekNN) and Ďalšie testy chart images (lazy-chart-img)
    // carry PNGs as data URIs and are fetched only when opened; they may exceed the 500 kB default.
    chunkSizeWarningLimit: 800,
    rolldownOptions: {
      output: {
        // Split large, rarely changing vendor code into separate cacheable chunks.
        codeSplitting: {
          groups: [
            { name: 'charts', test: /node_modules[\\/](recharts|d3-|victory-vendor|es-toolkit|immer|@reduxjs|redux|reselect|decimal\.js)/ },
            { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|scheduler|cookie|set-cookie-parser)[\\/]/ },
          ],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/tests/setup.ts'],
    css: false,
    restoreMocks: true,
  },
})
