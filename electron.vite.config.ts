import { resolve } from 'path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { ohneInlineSkripte } from './src/shared/csp'

// 'unsafe-inline' im script-src braucht nur der Vite-Dev-Server (React-Refresh-Präambel).
// Der Build hat keine Inline-Skripte – dort streichen, sonst ließe die CSP jede spätere
// HTML-Injektion im Renderer als Skript laufen. Wirft, wenn die CSP fehlt (Build hält an).
const prodCsp: Plugin = {
  name: 'mottulbox-prod-csp',
  apply: 'build',
  transformIndexHtml: { order: 'post', handler: ohneInlineSkripte }
}

// main + preload werden als CommonJS gebaut (kein "type":"module" in package.json),
// damit better-sqlite3 (nativ, CJS) per require und pdfjs-dist (ESM) per dynamischem
// import() problemlos genutzt werden koennen. Beide sind in `dependencies` und werden
// NICHT gebundelt, sondern zur Laufzeit aus node_modules geladen (`build.externalizeDeps`,
// bei main und preload ab Werk an – das frühere externalizeDepsPlugin ist veraltet).
export default defineConfig({
  main: {
    build: {
      rollupOptions: {
        // Optionales NDI-Binding (bewusst NICHT in dependencies; wird zur Laufzeit
        // per require probiert) -> nicht bundeln/auflösen, sonst bricht der Build.
        external: ['grandiose']
      }
    },
    resolve: {
      alias: { '@shared': resolve('src/shared') }
    }
  },
  preload: {
    resolve: {
      alias: { '@shared': resolve('src/shared') }
    }
  },
  renderer: {
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer/src'),
        '@shared': resolve('src/shared')
      }
    },
    plugins: [react(), prodCsp]
  }
})
