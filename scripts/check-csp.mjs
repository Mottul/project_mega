// Prüft die gebauten index.html von App (out/renderer) und Rechner-PWA (out-pwa): Im script-src
// der CSP darf kein 'unsafe-inline' stehen. Die Build-Plugins streichen es (src/shared/csp.ts) –
// diese Prüfung fängt ab, wenn ein späterer Umbau das Plugin aushebelt (anderes Plugin danach,
// geänderte Reihenfolge), ohne dass der Build scheitert.
// Aufruf nach `npm run build` und `npm run pwa:build`: npm run check:csp (läuft auch in der CI).

import { readFileSync } from 'node:fs'

const DATEIEN = ['out/renderer/index.html', 'out-pwa/index.html']
let fehler = 0

for (const datei of DATEIEN) {
  let html
  try {
    html = readFileSync(datei, 'utf8')
  } catch {
    console.error(`${datei}: fehlt – vorher bauen`)
    fehler++
    continue
  }
  const csp = /<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]*)"/i.exec(html)?.[1]
  const script = csp
    ?.split(';')
    .map((s) => s.trim())
    .find((s) => /^script-src(\s|$)/.test(s))
  if (!script) {
    console.error(`${datei}: keine CSP mit script-src`)
    fehler++
  } else if (script.split(/\s+/).includes("'unsafe-inline'")) {
    console.error(`${datei}: script-src enthält 'unsafe-inline' (${script})`)
    fehler++
  }
}

process.exit(fehler ? 1 : 0)
