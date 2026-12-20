import { describe, expect, it } from 'vitest'
import {
  polygonTrifft,
  streckeTrifft,
  textBreite,
  textKasten,
  ueberlappt,
  umschliessend,
  weiter
} from './beschriftung'

describe('textBreite (Breite einer Beschriftung, großzügig geschätzt)', () => {
  it('Ziffern 0,6 em, Komma 0,3 em, Grad 0,4 em', () => {
    expect(textBreite('2,5°', 10)).toBeCloseTo(19)
    expect(textBreite('10°', 10)).toBeCloseTo(16)
  })
  it('„m“ und der Pfeil breiter, Leerzeichen schmal', () => {
    expect(textBreite('h: 0,390 m', 10)).toBeCloseTo(51)
    expect(textBreite('↓ P', 10)).toBeCloseTo(18)
  })
})

describe('textKasten', () => {
  it('mittig um den Punkt, 1,2-fache Schriftgröße hoch', () => {
    expect(textKasten(100, 50, '10°', 10)).toEqual({ x0: 92, y0: 44, x1: 108, y1: 56 })
  })
  it('mit „start“ beginnt er am Punkt', () => {
    expect(textKasten(100, 50, '10°', 10, 'start')).toEqual({ x0: 100, y0: 44, x1: 116, y1: 56 })
  })
})

describe('Kästen, Strecken und Polygone', () => {
  const k = { x0: 0, y0: 0, x1: 10, y1: 10 }

  it('Überlappung zählt, Berührung nicht', () => {
    expect(ueberlappt(k, { x0: 5, y0: 5, x1: 15, y1: 15 })).toBe(true)
    expect(ueberlappt(k, { x0: 10, y0: 0, x1: 20, y1: 10 })).toBe(false)
    expect(ueberlappt(weiter(k, 1), { x0: 10, y0: 0, x1: 20, y1: 10 })).toBe(true)
  })

  it('Strecke durch, ganz darin, daneben', () => {
    expect(streckeTrifft({ x: -5, y: 5 }, { x: 15, y: 5 }, k)).toBe(true)
    expect(streckeTrifft({ x: 2, y: 2 }, { x: 3, y: 3 }, k)).toBe(true)
    expect(streckeTrifft({ x: -5, y: 12 }, { x: 15, y: 12 }, k)).toBe(false)
    expect(streckeTrifft({ x: -5, y: -1 }, { x: 1, y: -10 }, k)).toBe(false)
  })

  it('Polygon: Rand schneidet, Kasten liegt darin oder ganz daneben', () => {
    const dreieck = [
      { x: 5, y: -5 },
      { x: 20, y: 5 },
      { x: 5, y: 15 }
    ]
    expect(polygonTrifft(dreieck, k)).toBe(true)
    const gross = [
      { x: -50, y: -50 },
      { x: 50, y: -50 },
      { x: 50, y: 50 },
      { x: -50, y: 50 }
    ]
    expect(polygonTrifft(gross, k)).toBe(true)
    expect(polygonTrifft(dreieck, { x0: 30, y0: 0, x1: 40, y1: 10 })).toBe(false)
  })

  it('umschließender Kasten um Punkte und Kästen', () => {
    expect(umschliessend([{ x: -3, y: 4 }], [k])).toEqual({ x0: -3, y0: 0, x1: 10, y1: 10 })
  })
})
