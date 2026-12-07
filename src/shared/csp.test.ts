import { readFileSync } from 'fs'
import { describe, expect, it } from 'vitest'
import { cspAusHtml, ohneInlineSkripte, scriptSrc } from './csp'

const html = (csp: string): string =>
  `<head>\n<meta\n  http-equiv="Content-Security-Policy"\n  content="${csp}"\n/>\n</head>`

describe('ohneInlineSkripte', () => {
  it("streicht 'unsafe-inline' nur im script-src", () => {
    const aus = ohneInlineSkripte(
      html(
        "default-src 'self'; script-src 'self' 'unsafe-inline' blob:; style-src 'self' 'unsafe-inline';"
      )
    )
    const csp = cspAusHtml(aus)!
    expect(scriptSrc(csp)).toEqual(["'self'", 'blob:'])
    expect(csp).toContain("style-src 'self' 'unsafe-inline'")
  })

  it('wirft ohne CSP oder ohne script-src', () => {
    expect(() => ohneInlineSkripte('<head></head>')).toThrow(/keine Content-Security-Policy/)
    expect(() => ohneInlineSkripte(html("default-src 'self';"))).toThrow(/kein script-src/)
  })

  it('greift bei den echten index.html von App und PWA', () => {
    for (const datei of ['src/renderer/index.html', 'src/pwa/index.html']) {
      const csp = cspAusHtml(ohneInlineSkripte(readFileSync(datei, 'utf8')))
      expect(csp, datei).not.toBeNull()
      expect(scriptSrc(csp!), datei).toContain("'self'")
      expect(scriptSrc(csp!), datei).not.toContain("'unsafe-inline'")
    }
  })
})
