// Farbreihe des Startbildschirms (assets/kategorien.css, farben.ts): Kategorie-Titel (B31) und
// Favoriten-Kategorien. Je Farbe ein Wert für dunkel und hell, lesbar auf Seite und Karte, auch
// im getönten Block einer Favoriten-Kategorie, und keine Farbe, die schon Status trägt.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CATEGORY_LABELS } from '@renderer/tools/types'
import { FARBE, FARBEN, KATEGORIE_FARBE } from './farben'

const assets = join(__dirname, '..', 'assets')
const css = (name: string): string => readFileSync(join(assets, name), 'utf8')

type Hsl = [number, number, number]
type Rgb = [number, number, number]

/** Variablen „--name: H S% L%“ eines Blocks (`:root {` bzw. `:root.light {`) */
function block(text: string, selector: string): Record<string, Hsl> {
  const start = text.indexOf(`${selector} {`)
  expect(start, `${selector} fehlt`).toBeGreaterThanOrEqual(0)
  const inhalt = text.slice(start, text.indexOf('}', start))
  const out: Record<string, Hsl> = {}
  for (const m of inhalt.matchAll(/--([\w-]+):\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%/g)) {
    out[m[1]] = [Number(m[2]), Number(m[3]), Number(m[4])]
  }
  return out
}

/** HSL -> sRGB, Kanäle 0 bis 1 */
function rgb([h, s, l]: Hsl): Rgb {
  const sat = s / 100
  const lig = l / 100
  const a = sat * Math.min(lig, 1 - lig)
  const kanal = (n: number): number => {
    const k = (n + h / 30) % 12
    return lig - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
  }
  return [kanal(0), kanal(8), kanal(4)]
}

/** Farbe mit Deckkraft `alpha` über einem Grund (wie `bg-kat-blau/10`) */
const mischen = (farbe: Rgb, grund: Rgb, alpha: number): Rgb =>
  farbe.map((c, i) => alpha * c + (1 - alpha) * grund[i]) as Rgb

function luminanz(c: Rgb): number {
  const lin = c.map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]
}

function kontrast(a: Rgb, b: Rgb): number {
  const [x, y] = [luminanz(a), luminanz(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

const abstand = (a: number, b: number): number => {
  const d = Math.abs(a - b) % 360
  return Math.min(d, 360 - d)
}

/** Deckkraft der Fläche aus der Klasse („bg-kat-blau/10“ -> 0,1) */
const deckkraft = (klasse: string): number => Number(/\/(\d+)$/.exec(klasse)?.[1]) / 100

const themen = [
  { name: 'dunkel', selector: ':root' },
  { name: 'hell', selector: ':root.light' }
] as const

describe('Farbreihe: Zuordnung', () => {
  it('jede Kategorie des Katalogs hat eine Farbe, jede eine andere', () => {
    expect(Object.keys(KATEGORIE_FARBE).sort()).toEqual(Object.keys(CATEGORY_LABELS).sort())
    const farben = Object.values(KATEGORIE_FARBE)
    expect(new Set(farben).size).toBe(farben.length)
  })

  it('jede Farbe hat ihre Klassen ausgeschrieben (Tailwind findet nur ganze Namen)', () => {
    for (const f of FARBEN) {
      const k = FARBE[f]
      expect([k.text, k.strich, k.punkt]).toEqual([
        `text-kat-${f}`,
        `border-kat-${f}`,
        `bg-kat-${f}`
      ])
      expect(k.flaeche).toMatch(new RegExp(`^bg-kat-${f}/\\d+$`))
      expect(k.rahmen).toMatch(new RegExp(`^border-kat-${f}/\\d+$`))
    }
  })
})

describe.each(themen)('Farbreihe, $name', ({ selector }) => {
  const werte = block(css('kategorien.css'), selector)
  const grund = block(css('main.css'), selector)
  const farben = Object.fromEntries(Object.entries(werte).map(([k, v]) => [k, rgb(v)]))
  const flaeche = (name: string): Rgb => rgb(grund[name])

  it('jede Farbe der Reihe hat einen Wert, keine mehr', () => {
    expect(Object.keys(werte).sort()).toEqual(FARBEN.map((f) => `kat-${f}`).sort())
  })

  it('Symbol und Strich heben sich ab: mindestens 3 : 1 auf Seite und Karte', () => {
    // 3 : 1 gilt für Grafik (WCAG 1.4.11) – der Text des Titels bleibt in der Schriftfarbe
    for (const [name, f] of Object.entries(farben)) {
      for (const grundName of ['background', 'card']) {
        expect(kontrast(f, flaeche(grundName)), `${name} auf ${grundName}`).toBeGreaterThanOrEqual(
          3
        )
      }
    }
  })

  it('getönter Block einer Favoriten-Kategorie: Schrift, Symbol und Strich bleiben lesbar', () => {
    for (const f of FARBEN) {
      const farbe = farben[`kat-${f}`]
      const block = mischen(farbe, flaeche('background'), deckkraft(FARBE[f].flaeche))
      // Hinweis „Werkzeuge hierher ziehen“ und Zahl im Titel: gedämpfte Schrift, 4,5 : 1
      expect(
        kontrast(flaeche('muted-foreground'), block),
        `${f}: gedämpfte Schrift`
      ).toBeGreaterThanOrEqual(4.5)
      expect(kontrast(flaeche('foreground'), block), `${f}: Schrift`).toBeGreaterThanOrEqual(4.5)
      expect(kontrast(farbe, block), `${f}: Symbol und Strich`).toBeGreaterThanOrEqual(3)
    }
  })

  it('kein Rot, Bernstein oder Grün – die tragen Status (danger, warning, success)', () => {
    for (const [name, [h, s]] of Object.entries(werte)) {
      if (s < 25) continue // Grau hat keinen Farbton
      expect(h >= 345 || h <= 15, `${name}: Rot`).toBe(false)
      expect(h >= 20 && h <= 55, `${name}: Bernstein`).toBe(false)
      expect(h >= 90 && h <= 170, `${name}: Grün`).toBe(false)
      // und nicht nah an den Statusfarben dieses Themas
      for (const status of ['danger', 'warning', 'success']) {
        expect(abstand(h, grund[status][0]), `${name} nah an ${status}`).toBeGreaterThan(20)
      }
    }
  })

  it('die Farben sind voneinander zu unterscheiden (Farbton mindestens 25° auseinander)', () => {
    const bunt = Object.entries(werte).filter(([, [, s]]) => s >= 25)
    for (const [i, [a, [ha]]] of bunt.entries()) {
      for (const [b, [hb]] of bunt.slice(i + 1)) {
        expect(abstand(ha, hb), `${a} und ${b}`).toBeGreaterThanOrEqual(25)
      }
    }
  })
})
