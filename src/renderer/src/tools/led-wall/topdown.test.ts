import { describe, expect, it } from 'vitest'
import { fitArcLength } from './math'
import { topDownMarkup } from './topdown'

/** Inhalt aller Beschriftungen (<text>) des Markups */
function beschriftungen(svg: string): string[] {
  return [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1])
}

describe('topDownMarkup: Beschriftungen mit Komma (B15)', () => {
  // 6 m Bogenlänge, Stichhöhe 0,5 m: 12 Module, 35° (je 2,5° und 5°), Sehne 5,893 m, h 0,509 m
  const fit = fitArcLength(6, 0.5)
  if (!fit) throw new Error('kein Kreissegment')
  const o = fit.options[fit.index]
  const svg = topDownMarkup(o.dist.angles, {
    showChord: true,
    chordHorizontal: true,
    chordLabel: o.ca,
    sagLabel: o.sa
  })

  it('35°-Segment aus 12 Modulen: Winkel, Sehne und Stichhöhe mit Komma', () => {
    expect(o.totalDeg).toBe(35)
    expect(o.mods).toBe(12)
    const texte = beschriftungen(svg)
    expect(texte).toContain('2,5°')
    expect(texte).toContain('5°')
    expect(texte).toContain('Sehne: 5,893 m')
    expect(texte).toContain('h: 0,509 m')
  })

  it('keine Beschriftung mit Dezimalpunkt', () => {
    const texte = beschriftungen(svg)
    expect(texte.length).toBeGreaterThan(12)
    expect(texte.filter((t) => /\d\.\d/.test(t))).toEqual([])
  })

  it('Sehne und Stichhöhe behalten drei Stellen, auch mit Nullen am Ende', () => {
    const t = beschriftungen(
      topDownMarkup([5, 5], { showChord: true, chordLabel: 2.5, sagLabel: 0.1 })
    )
    expect(t).toContain('Sehne: 2,500 m')
    expect(t).toContain('h: 0,100 m')
  })
})
