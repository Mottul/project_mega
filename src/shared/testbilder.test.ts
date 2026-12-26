import { describe, expect, it } from 'vitest'
import { PATTERN_OPTIONS, testbildKurz } from './testbilder'

describe('Namen der Testbilder', () => {
  it('kurz ohne den Zusatz in Klammern', () => {
    expect(testbildKurz('bars-smpte')).toBe('Farbbalken SMPTE')
    expect(testbildKurz('mapping')).toBe('Mapping-Testbild')
    expect(testbildKurz('avsync')).toBe('AV-Sync: Blitz + Piep')
  })

  it('jeder hat einen, und keiner gleicht einem anderen', () => {
    const kurz = PATTERN_OPTIONS.map((o) => testbildKurz(o.value))
    expect(kurz.filter((n) => n === '' || /[()]/.test(n))).toEqual([])
    expect(new Set(kurz).size).toBe(PATTERN_OPTIONS.length)
  })
})
