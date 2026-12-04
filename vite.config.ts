/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// base: './' keeps asset paths relative, so the build works from any sub-path
// (GitHub Pages project site, file server, …). Routing uses HashRouter.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    // Lazily loaded study-notes chunks (weekNN) carry their PNG figures as data URIs and are
    // fetched only when a week's notes are opened; they are expected to exceed the 500 kB default.
    chunkSizeWarningLimit: 600,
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
