import { describe, expect, it } from 'vitest'
import { istGespeicherterName } from './dateiname'

describe('istGespeicherterName', () => {
  it('nimmt die Namen, die die App vergibt', () => {
    expect(istGespeicherterName('3f2c9a1e-7b44-4c1a-9d2e-0a1b2c3d4e5f.mp4')).toBe(true)
    expect(istGespeicherterName('clip_01.hap.mov')).toBe(true)
    expect(istGespeicherterName('.versteckt')).toBe(true)
  })

  it('weist „.“ und „..“ ab – sie wären der Ordner selbst oder sein Elternordner', () => {
    for (const name of ['.', '..', '...']) expect(istGespeicherterName(name), name).toBe(false)
  })

  it('weist Pfade, Leerzeichen, Steuerzeichen und Leeres ab', () => {
    for (const name of ['', '../x.mp4', 'a/b', 'a\b', 'a b.mp4', 'a\u0000.mp4', 'C:x', 'ä.mp4']) {
      expect(istGespeicherterName(name), JSON.stringify(name)).toBe(false)
    }
  })
})
