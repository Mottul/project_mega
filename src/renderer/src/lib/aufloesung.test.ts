import { describe, expect, it } from 'vitest'
import { AUFLOESUNG_VORGABEN, normMass } from './aufloesung'

describe('normMass', () => {
  const frei = { min: 2, max: 16384, gerade: false }
  const video = { min: 16, max: 8192, gerade: true }

  it('rundet auf ganze Pixel', () => {
    expect(normMass(1919.6, frei)).toBe(1920)
  })

  it('nimmt mit „gerade“ die gerade Zahl darunter (Video-Encoder)', () => {
    expect(normMass(1081, video)).toBe(1080)
    expect(normMass(1080, video)).toBe(1080)
  })

  it('hält die Grenzen – auch für eine LED-Wand über dem Höchstwert', () => {
    expect(normMass(20160, video)).toBe(8192)
    expect(normMass(1, frei)).toBe(2)
    expect(normMass(7, video)).toBe(16)
  })
})

describe('AUFLOESUNG_VORGABEN', () => {
  it('beschriftet jede Vorgabe mit ihren Maßen', () => {
    for (const v of AUFLOESUNG_VORGABEN) expect(v.label).toBe(`${v.breite} × ${v.hoehe}`)
  })
})
