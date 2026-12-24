import { describe, expect, it } from 'vitest'
import { hslZuRgb, kontrast, liesHsl, ueber, type Rgb } from './kontrast'

const SCHWARZ: Rgb = [0, 0, 0]
const WEISS: Rgb = [1, 1, 1]

describe('Kontrast (WCAG)', () => {
  it('reicht von 1 : 1 bis 21 : 1, die Reihenfolge ist egal', () => {
    expect(kontrast(WEISS, WEISS)).toBe(1)
    expect(kontrast(SCHWARZ, WEISS)).toBeCloseTo(21, 5)
    expect(kontrast(WEISS, SCHWARZ)).toBeCloseTo(21, 5)
  })

  it('kennt das bekannte Grenzgrau: #767676 auf Weiß 4,54 : 1', () => {
    const grau = 0x76 / 255
    expect(kontrast([grau, grau, grau], WEISS)).toBeCloseTo(4.54, 2)
  })

  it('rechnet HSL in RGB um und liest den Wert einer CSS-Variablen', () => {
    expect(liesHsl('41 96% 44%')).toEqual([41, 96, 44])
    expect(hslZuRgb([0, 100, 50])).toEqual([1, 0, 0])
    // Gold im hellen Design: rgb(220, 152, 4) in der App gemessen
    expect(hslZuRgb(liesHsl('41 96% 44%')).map((c) => Math.round(c * 255))).toEqual([220, 152, 4])
  })

  it('legt eine Farbe mit Deckkraft über einen Grund', () => {
    expect(ueber(SCHWARZ, WEISS, 0)).toEqual(WEISS)
    expect(ueber(SCHWARZ, WEISS, 1)).toEqual(SCHWARZ)
    expect(ueber(SCHWARZ, WEISS, 0.25)).toEqual([0.75, 0.75, 0.75])
  })
})
