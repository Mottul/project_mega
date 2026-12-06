import { describe, expect, it } from 'vitest'
import { MODULES } from '../led-wall/data'
import {
  EIGENES,
  FAUSTREGELN,
  GRENZEN,
  LESBAR,
  abstand,
  modulZu,
  schrift,
  type AbstandEingabe,
  type Lesbar
} from './math'

// Beispielwerte wie in docs/WERKZEUGE.md, „Betrachtungsabstand & Schrift“
const led = (modul: string, extra: Partial<AbstandEingabe> = {}): AbstandEingabe => ({
  flaeche: 'led',
  modul,
  pitch: null,
  aufloesung: null,
  breite: 6,
  faustregel: 1,
  ...extra
})
const r1 = (n: number | null): number | null => (n == null ? null : Number(n.toFixed(1)))
const r0 = (n: number | null): number | null => (n == null ? null : Math.round(n))

describe('Abstand', () => {
  it.each([
    ['496-2,0', 2.06, [2.1, 3.1, 4.1], 7.1],
    ['uS2+', 2.6, [2.6, 3.9, 5.2], 8.9],
    ['rX3ioBF', 3.906, [3.9, 5.9, 7.8], 13.4]
  ])(
    '%s: Pixelabstand aus dem Modul, geschlossen ab je Faustregel, keine Pixel ab',
    (m, p, d1, d2) => {
      for (const [i, k] of FAUSTREGELN.entries()) {
        const a = abstand(led(m, { faustregel: k }))
        expect(a.pitch).toBe(p)
        expect(r1(a.geschlossen)).toBe(d1[i])
        expect(r1(a.keinePixel)).toBe(d2)
        expect(a.invalid).toEqual([])
      }
    }
  )

  it('Leinwand 4 m bei 1920 px: 2,08 mm, wie eine Wand mit diesem Pixelabstand', () => {
    const lw = (k: number): ReturnType<typeof abstand> =>
      abstand({ ...led(EIGENES), flaeche: 'leinwand', aufloesung: 1920, breite: 4, faustregel: k })
    expect(lw(1).pitch).toBeCloseTo(2.0833, 4)
    expect(FAUSTREGELN.map((k) => r1(lw(k).geschlossen))).toEqual([2.1, 3.1, 4.2])
    expect(r1(lw(1).keinePixel)).toBe(7.2)
    expect(lw(1).pixelBreite).toBe(1920)
    expect(lw(1).module).toBeNull()
  })

  it('Pixel und Module in der Breite: bei einem Modul ganze Module × Pixel je Modul', () => {
    const a = abstand(led('uS2+'))
    expect(a.module).toBe(12)
    // 12 × 192, nicht 6 m ÷ 2,6 mm = 2308
    expect(a.pixelBreite).toBe(2304)
    expect(r1(abstand(led('496-2,0')).module)).toBe(12.1)
    // eigenes Modul: Breite ÷ Pixelabstand, keine Module
    const eigen = abstand(led(EIGENES, { pitch: 2.5 }))
    expect(eigen.pixelBreite).toBe(2400)
    expect(eigen.module).toBeNull()
  })

  it('ohne Breite: die Abstände ja, Pixel und Module nicht; die Leinwand braucht sie', () => {
    const a = abstand(led('uS2+', { breite: null }))
    expect(r1(a.geschlossen)).toBe(2.6)
    expect(a.pixelBreite).toBeNull()
    expect(a.module).toBeNull()
    const lw = abstand({ ...led(EIGENES), flaeche: 'leinwand', aufloesung: 1920, breite: null })
    expect(lw.pitch).toBeNull()
    expect(lw.geschlossen).toBeNull()
    expect(lw.keinePixel).toBeNull()
    expect(lw.invalid).toEqual([])
  })

  it('eigenes Modul ohne Pixelabstand: kein Ergebnis, aber auch nichts rot (leer ist nie ein Fehler)', () => {
    const a = abstand(led(EIGENES))
    expect(a.pitch).toBeNull()
    expect(a.geschlossen).toBeNull()
    expect(a.invalid).toEqual([])
  })

  it('Grenzen: außerhalb rot und ohne Ergebnis, die Ränder selbst gehen', () => {
    const [pMin, pMax] = GRENZEN.pitch
    expect(abstand(led(EIGENES, { pitch: pMin })).invalid).toEqual([])
    expect(abstand(led(EIGENES, { pitch: pMax })).invalid).toEqual([])
    for (const p of [0, 0.49, 40.1, -2, Number.NaN]) {
      const a = abstand(led(EIGENES, { pitch: p }))
      expect(a.invalid, String(p)).toEqual(['pitch'])
      expect(a.geschlossen).toBeNull()
      expect(a.pixelBreite).toBeNull()
    }
    for (const b of [0, 0.09, 100.5, -6]) {
      const a = abstand(led('uS2+', { breite: b }))
      expect(a.invalid, String(b)).toEqual(['breite'])
      expect(a.pixelBreite).toBeNull()
      // die Abstände hängen nicht an der Breite
      expect(r1(a.geschlossen)).toBe(2.6)
    }
    const lw = (n: number): ReturnType<typeof abstand> =>
      abstand({ ...led(EIGENES), flaeche: 'leinwand', aufloesung: n, breite: 4 })
    expect(lw(GRENZEN.aufloesung[0]).invalid).toEqual([])
    expect(lw(GRENZEN.aufloesung[1]).invalid).toEqual([])
    for (const n of [319, 16385, 1920.5, 0]) {
      expect(lw(n).invalid, String(n)).toEqual(['aufloesung'])
      expect(lw(n).pitch).toBeNull()
    }
  })

  it('der Pixelabstand von Hand zählt nur bei „eigenes“, die Auflösung nur bei der Leinwand', () => {
    expect(abstand(led('uS2+', { pitch: 99, aufloesung: 5 })).invalid).toEqual([])
    expect(abstand(led('uS2+', { pitch: 99 })).pitch).toBe(2.6)
  })

  it('nur Module aus den Daten, nie etwas vom Prototyp', () => {
    expect(modulZu('uS2+')).toBe(MODULES['uS2+'])
    expect(modulZu('toString')).toBeNull()
    expect(modulZu('constructor')).toBeNull()
    expect(abstand(led('toString')).pitch).toBeNull()
  })

  it('immer: keine Pixel erst hinter „geschlossen“, für jedes Modul und jede Faustregel', () => {
    for (let p = GRENZEN.pitch[0]; p <= GRENZEN.pitch[1]; p += 0.37) {
      for (const k of FAUSTREGELN) {
        const a = abstand(led(EIGENES, { pitch: p, faustregel: k }))
        expect(a.keinePixel!).toBeGreaterThan(a.geschlossen!)
      }
    }
  })
})

describe('Schrift', () => {
  // hinterster Platz 20 m, uS2+, Wand 6 m breit (12 Module, 2304 px)
  const wand = abstand(led('uS2+'))
  const bei = (lesbar: Lesbar, d: number | null = 20): ReturnType<typeof schrift> =>
    schrift({ abstand: d, lesbar, pitch: wand.pitch, pixelBreite: wand.pixelBreite })

  it.each([
    ['knapp', 58, 22, 32, 13],
    ['gut', 116, 45, 64, 27],
    ['entspannt', 175, 67, 96, 40]
  ] as const)(
    '%s: Versalhöhe, Pixel der Wand, Schriftgröße, PowerPoint',
    (l, mm, px, schriftPx, pt) => {
      const s = bei(l)
      expect(r0(s.versal)).toBe(mm)
      expect(r0(s.pixel)).toBe(px)
      expect(r0(s.schriftPx)).toBe(schriftPx)
      expect(r0(s.pt)).toBe(pt)
      expect(s.zuWenigPixel).toBe(false)
      expect(s.invalid).toEqual([])
    }
  )

  it('h = 2 · d · tan(α ÷ 2): je Meter 2,9 · 5,8 · 8,7 mm', () => {
    expect((Object.keys(LESBAR) as Lesbar[]).map((l) => r1(bei(l, 1).versal))).toEqual([
      2.9, 5.8, 8.7
    ])
  })

  it('ohne Breite der Wand: Millimeter und Pixel, aber keine Punkte', () => {
    const s = schrift({ abstand: 20, lesbar: 'gut', pitch: 2.6, pixelBreite: null })
    expect(r0(s.pixel)).toBe(45)
    expect(s.pt).toBeNull()
  })

  it('ohne Pixelabstand: nur die Versalhöhe', () => {
    const s = schrift({ abstand: 20, lesbar: 'gut', pitch: null, pixelBreite: null })
    expect(r0(s.versal)).toBe(116)
    expect(s.pixel).toBeNull()
    expect(s.schriftPx).toBeNull()
    expect(s.zuWenigPixel).toBe(false)
  })

  it('unter 10 Pixeln für einen Großbuchstaben: Hinweis', () => {
    // 5 m, knapp: 14,5 mm ÷ 2,6 mm = 5,6 px
    expect(bei('knapp', 5).zuWenigPixel).toBe(true)
    expect(bei('gut', 20).zuWenigPixel).toBe(false)
  })

  it('Grenzen des Abstands: außerhalb rot und ohne Ergebnis, leer ohne Ergebnis und nicht rot', () => {
    expect(bei('gut', GRENZEN.abstand[0]).invalid).toEqual([])
    expect(bei('gut', GRENZEN.abstand[1]).invalid).toEqual([])
    for (const d of [0, 0.4, 301, -20, Number.NaN]) {
      expect(bei('gut', d).invalid, String(d)).toEqual(['abstand'])
      expect(bei('gut', d).versal).toBeNull()
    }
    expect(bei('gut', null).invalid).toEqual([])
    expect(bei('gut', null).versal).toBeNull()
  })

  it('Leinwand: Punkte hängen nur an Versalhöhe und Bildbreite, nicht an der Auflösung', () => {
    const pt = (n: number): number | null => {
      const a = abstand({ ...led(EIGENES), flaeche: 'leinwand', aufloesung: n, breite: 4 })
      return schrift({ abstand: 20, lesbar: 'gut', pitch: a.pitch, pixelBreite: a.pixelBreite }).pt
    }
    expect(pt(1280)).toBeCloseTo(pt(3840)!, 9)
  })
})
