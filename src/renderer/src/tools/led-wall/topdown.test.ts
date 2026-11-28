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

describe('topDownMarkup: Winkel am Modul nur, wenn alle hineinpassen (Curving-Rechner)', () => {
  const fit = fitArcLength(6, 0.5)
  if (!fit) throw new Error('kein Kreissegment')
  const o = fit.options[fit.index]
  // wie im Curving-Rechner: ganze Breite, feste Höhe
  const opts = {
    showChord: true,
    chordHorizontal: true,
    chordLabel: o.ca,
    sagLabel: o.sa,
    fill: true,
    maxHeightPx: 96
  }
  const winkel = (svg: string): string[] => beschriftungen(svg).filter((t) => /^[\d,]+°$/.test(t))

  it('12 Module am Handy (327 px, je 25 px) und im Fenster (380 px): keine Winkel', () => {
    for (const maxPx of [327, 380]) {
      const svg = topDownMarkup(o.dist.angles, { ...opts, maxPx, angleLabelsIfRoom: true })
      expect(winkel(svg), `${maxPx} px`).toEqual([])
      // Sehne und Stichhöhe bleiben
      expect(beschriftungen(svg)).toContain('Sehne: 5,893 m')
      expect(beschriftungen(svg)).toContain('h: 0,509 m')
    }
  })

  it('genug Platz je Modul: alle Winkel wie ohne Option', () => {
    const wenige = topDownMarkup([5, 7.5, 7.5, 5], { maxPx: 327, angleLabelsIfRoom: true })
    expect(winkel(wenige)).toEqual(['5°', '7,5°', '7,5°', '5°'])
    expect(wenige).toBe(topDownMarkup([5, 7.5, 7.5, 5], { maxPx: 327 }))
  })

  it('ohne Option ist das Markup gleich wie heute (Konfigurator und PDF)', () => {
    const svg = topDownMarkup(o.dist.angles, { ...opts, maxPx: 327 })
    expect(winkel(svg)).toHaveLength(12)
    expect(topDownMarkup(o.dist.angles, { ...opts, maxPx: 327, angleLabelsIfRoom: false })).toBe(
      svg
    )
  })
})
