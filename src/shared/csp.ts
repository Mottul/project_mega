// CSP der gebauten index.html (App und Rechner-PWA). 'unsafe-inline' im script-src braucht nur
// der Vite-Dev-Server (React-Refresh-Präambel); der Build hat keine Inline-Skripte (Vite lagert
// Module aus). Bleibt es im Build stehen, ließe die CSP jede spätere HTML-Injektion als Skript
// laufen – deshalb streichen die Build-Plugins es mit dieser Funktion.

const CSP_META = /<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]*)"/i

/** Inhalt der CSP aus einer index.html; null, wenn keine da ist. */
export function cspAusHtml(html: string): string | null {
  return CSP_META.exec(html)?.[1] ?? null
}

/** Quellen des script-src einer CSP (leer, wenn es fehlt). */
export function scriptSrc(csp: string): string[] {
  const teil = csp
    .split(';')
    .map((s) => s.trim())
    .find((s) => /^script-src(\s|$)/.test(s))
  return teil ? teil.split(/\s+/).slice(1) : []
}

/**
 * Streicht 'unsafe-inline' aus dem script-src der CSP in `html`. Wirft, wenn keine CSP oder kein
 * script-src da ist: Eine geänderte index.html soll den Build anhalten, statt dass die
 * Ersetzung still nicht mehr greift (so war es vorher mit einer festen Zeichenkette).
 */
export function ohneInlineSkripte(html: string): string {
  const csp = cspAusHtml(html)
  if (csp === null) throw new Error('CSP: keine Content-Security-Policy in index.html gefunden')
  if (scriptSrc(csp).length === 0) throw new Error('CSP: kein script-src in index.html gefunden')
  const neu = csp
    .split(';')
    .map((teil) => {
      const t = teil.trim()
      if (!/^script-src(\s|$)/.test(t)) return t
      return t
        .split(/\s+/)
        .filter((q) => q !== "'unsafe-inline'")
        .join(' ')
    })
    .filter((t) => t !== '')
    .join('; ')
  return html.replace(CSP_META, (ganz, alt: string) => ganz.replace(alt, () => `${neu};`))
}
