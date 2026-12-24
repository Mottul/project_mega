// Akzent als Schrift im hellen Design (B13): lesbar auf jedem Grund, auf dem die App ihn setzt, und
// noch derselbe Farbton. Die Gründe kommen aus assets/main.css – ändert sich dort die Seite,
// fällt es hier auf.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ACCENTS, accentCss, schriftAufHell } from './accent'
import { hslZuRgb, kontrast, liesHsl, ueber } from './kontrast'

const css = readFileSync(join(__dirname, '..', 'assets', 'main.css'), 'utf8')

/** Wert einer Variablen in main.css: zuerst steht dort der dunkle, dann der helle */
const wert = (name: string): { dunkel: string; hell: string } => {
  const [dunkel, hell] = [...css.matchAll(new RegExp(`--${name}:\\s*([^;]+);`, 'g'))].map(
    (m) => m[1]
  )
  return { dunkel, hell }
}

const farbe = (hsl: string): ReturnType<typeof hslZuRgb> => hslZuRgb(liesHsl(hsl))

describe('Akzent als Schrift im hellen Design', () => {
  it.each(ACCENTS)('$label ist auf Karte, Seite und getönten Knöpfen lesbar (4,5 : 1)', (a) => {
    const schrift = farbe(schriftAufHell(a.light.p))
    for (const grund of ['card', 'background', 'muted']) {
      const g = farbe(wert(grund).hell)
      expect(kontrast(schrift, g), `auf ${grund}`).toBeGreaterThanOrEqual(4.5)
      if (grund === 'muted') continue
      // `bg-primary/10` (gewählt), `/15` (Reiter, Modi) und `/20` (Badge)
      for (const ton of [0.1, 0.15, 0.2]) {
        const getoent = ueber(farbe(a.light.p), g, ton)
        expect(
          kontrast(schrift, getoent),
          `auf ${ton * 100} % Ton über ${grund}`
        ).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it.each(ACCENTS)('$label behält Farbton und Sättigung und wird nie heller', (a) => {
    const [h, s, l] = liesHsl(a.light.p)
    const [h2, s2, l2] = liesHsl(schriftAufHell(a.light.p))
    expect([h2, s2]).toEqual([h, s])
    expect(l2).toBeLessThanOrEqual(l)
    expect(l2).toBeGreaterThan(0)
  })

  it('was schon lesbar ist, bleibt, wie es ist', () => {
    expect(schriftAufHell('220 10% 36%')).toBe('220 10% 36%')
  })

  it('dunkel ist die Schrift der Akzent selbst, Flächen und Rahmen bleiben in beiden', () => {
    for (const a of ACCENTS) {
      const [dunkel, hell] = accentCss(a).split(':root.light')
      expect(dunkel).toContain(`--primary:${a.dark.p};`)
      expect(dunkel).toContain(`--primary-text:${a.dark.p};`)
      expect(hell).toContain(`--primary:${a.light.p};`)
      expect(hell).toContain(`--primary-text:${schriftAufHell(a.light.p)};`)
    }
  })

  it('die Vorgabe in main.css (Gold, bis der gewählte Akzent gesetzt ist) stimmt überein', () => {
    const gold = ACCENTS[0]
    expect(wert('primary')).toEqual({ dunkel: gold.dark.p, hell: gold.light.p })
    expect(wert('primary-text')).toEqual({
      dunkel: gold.dark.p,
      hell: schriftAufHell(gold.light.p)
    })
  })
})
