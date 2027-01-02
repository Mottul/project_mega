// Offene Tastatur am Handy (B70): was die Seite dafür im Kopf und im CSS braucht. Ohne Gerät lässt
// sich die Tastatur nicht öffnen – hier steht fest, woran das Verhalten hängt (Skill rechner-pwa).
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const quer =
  /\bquer: \{ raw: '([^']+)' \}/.exec(readFileSync('tailwind.config.js', 'utf8'))?.[1] ?? ''
const breiteAb = Number(/\(min-width: (\d+)px\)/.exec(quer)?.[1] ?? 0)
const hoeheBis = Number(/\(max-height: (\d+)px\)/.exec(quer)?.[1])
/** Gilt die Anordnung „Handy quer“ in einer Seite dieser Größe? */
const istQuer = (b: number, h: number): boolean =>
  /\(orientation: landscape\)/.test(quer) && b > h && b >= breiteAb && h <= hoeheBis

describe('Handy-Seite mit offener Tastatur (B70)', () => {
  it('die Seite wird unter Android niedriger, statt unter die Tastatur zu reichen', () => {
    const html = readFileSync('src/pwa/index.html', 'utf8')
    const viewport = /<meta\s+name="viewport"\s+content="([^"]*)"/.exec(html)?.[1] ?? ''
    const teile = viewport.split(',').map((t) => t.trim())
    expect(teile).toContain('interactive-widget=resizes-content')
    expect(teile).toContain('width=device-width')
    expect(teile).toContain('viewport-fit=cover')
  })

  it('hochkant mit Tastatur gilt nicht als quer, obwohl die Seite dann breiter als hoch ist', () => {
    // Chrome im Tab: 360 × 690, mit Tastatur bleiben 346 px; das größte Handy ist 480 px breit
    expect(istQuer(360, 346)).toBe(false)
    expect(istQuer(393, 300)).toBe(false)
    expect(istQuer(480, 400)).toBe(false)
  })

  it('ein gedrehtes Handy ist quer, auch das kleinste und mit Tastatur', () => {
    expect(istQuer(844, 390)).toBe(true)
    expect(istQuer(568, 320)).toBe(true)
    expect(istQuer(844, 150)).toBe(true)
    // ein Tablet nicht
    expect(istQuer(1024, 768)).toBe(false)
  })

  it('Kopfzeile (pwa.css) und RTA (`quer:` in Tailwind) haben dieselbe Grenze', () => {
    const css = readFileSync('src/pwa/pwa.css', 'utf8')
    const regeln = [...css.matchAll(/@media (\(orientation: landscape\)[^{]*?) \{/g)].map(
      (m) => m[1]
    )
    expect(regeln).toEqual([quer])
  })
})
