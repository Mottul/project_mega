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
      topDownMarkup([5, 5], {
        showChord: true,
        chordHorizontal: true,
        chordLabel: 2.5,
        sagLabel: 0.1
      })
    )
    expect(t).toContain('Sehne: 2,500 m')
    expect(t).toContain('h: 0,100 m')
  })
})

describe('topDownMarkup: Winkel einzeln, je Gruppe oder gar nicht (B29)', () => {
  const fit = fitArcLength(6, 0.5)
  if (!fit) throw new Error('kein Kreissegment')
  const o = fit.options[fit.index]
  const segment = {
    showChord: true,
    chordHorizontal: true,
    chordLabel: o.ca,
    sagLabel: o.sa
  }
  const winkel = (svg: string): string[] => beschriftungen(svg).filter((t) => /°$/.test(t))
  const kreis = Array(36).fill(10)

  it('12 Module in der Arbeitsfläche und im PDF: jeder Winkel einzeln', () => {
    const einzeln = ['2,5°', '2,5°', '2,5°', '2,5°', '2,5°', '5°', '5°']
    for (const opts of [{ fill: true, maxPx: 560, maxHeightPx: 240 }, { maxPx: 470 }]) {
      const svg = topDownMarkup(o.dist.angles, { ...segment, ...opts })
      expect(winkel(svg)).toEqual([...einzeln, '2,5°', '2,5°', '2,5°', '2,5°', '2,5°'])
    }
  })

  it('dieselben 12 Module im Curving-Rechner (327 und 400 px): je Gruppe gleicher Winkel', () => {
    for (const [maxPx, maxHeightPx] of [
      [327, 96],
      [400, 180]
    ]) {
      const svg = topDownMarkup(o.dist.angles, { ...segment, fill: true, maxPx, maxHeightPx })
      expect(winkel(svg), `${maxPx} px`).toEqual(['5 × 2,5°', '2 × 5°', '5 × 2,5°'])
      // Sehne und Stichhöhe fallen nie weg
      expect(beschriftungen(svg)).toContain('Sehne: 5,893 m')
      expect(beschriftungen(svg)).toContain('h: 0,509 m')
    }
  })

  it('genug Platz je Modul: alle Winkel einzeln', () => {
    expect(winkel(topDownMarkup([5, 7.5, 7.5, 5], { maxPx: 327 }))).toEqual([
      '5°',
      '7,5°',
      '7,5°',
      '5°'
    ])
  })

  it('wird es enger, fällt zuerst „↓ Publikum“ weg, dann die Winkel', () => {
    const texte = (h: number): string[] =>
      beschriftungen(topDownMarkup(kreis, { fill: true, maxPx: 327, maxHeightPx: h }))
    expect(texte(240)).toEqual(['36 × 10°', '↓ Publikum'])
    expect(texte(60)).toEqual(['36 × 10°'])
    expect(texte(30)).toEqual([])
  })

  it('die Beschriftungen machen die Wand höchstens halb so groß', () => {
    // Kreis in 60 px Höhe: mit „Publikum“ bliebe er ein Punkt, ohne ist er 37 px groß
    const svg = topDownMarkup(kreis, { fill: true, maxPx: 327, maxHeightPx: 60 })
    const ohne = topDownMarkup(kreis, {
      fill: true,
      maxPx: 327,
      maxHeightPx: 60,
      audienceLabel: false
    })
    expect(svg).toBe(ohne)
  })

  it('`wandMin`: Winkel, die die Wand stärker verkleinern, fallen weg (B70)', () => {
    // Halbkreis aus 6 m in 327 × 144 px: Mit „2 × 12,5°“ links und rechts ist er halb so breit
    const halb = fitArcLength(6, 1.9)
    if (!halb) throw new Error('kein Kreissegment')
    const b = halb.options[halb.index]
    const platz = {
      showChord: true,
      chordHorizontal: true,
      chordLabel: b.ca,
      sagLabel: b.sa,
      fill: true,
      maxPx: 327,
      maxHeightPx: 144
    }
    const svg = (wandMin?: number): string => topDownMarkup(b.dist.angles, { ...platz, wandMin })
    expect(winkel(svg())).toEqual(['2 × 12,5°', '8 × 15°', '2 × 12,5°'])
    expect(winkel(svg(0.85))).toEqual([])
    // Sehne und Stichhöhe bleiben immer
    expect(beschriftungen(svg(0.85))).toEqual(['Sehne: 3,905 m', 'h: 1,901 m'])
    // flacher Bogen: Die Winkel über der Wand kosten nichts und bleiben auch bei 1
    const flach = { ...segment, fill: true, maxPx: 327, maxHeightPx: 96, wandMin: 1 }
    expect(winkel(topDownMarkup(o.dist.angles, flach))).toHaveLength(3)
  })
})

describe('topDownMarkup: gezeichnet in Bildschirm-Pixeln (B29)', () => {
  it('Breite der Zeichnung = Platz, Schrift in px, egal wie breit die Wand ist', () => {
    for (const n of [8, 40]) {
      const svg = topDownMarkup(Array(n).fill(1), {
        fill: true,
        maxPx: 400,
        maxHeightPx: 180,
        showChord: true,
        chordHorizontal: true,
        chordLabel: 1,
        sagLabel: 1
      })
      const [, , w] = (/viewBox="([^"]+)"/.exec(svg)?.[1] ?? '').split(' ').map(Number)
      expect(w).toBeGreaterThan(399)
      expect(w).toBeLessThanOrEqual(400)
      expect(svg).toContain('max-width:400px')
      expect(svg).toContain('font-size="14"')
    }
  })

  it('<path> sind nur die Module, die Pfeile der Maßlinie <polygon> (das E2E zählt Pfade)', () => {
    const svg = topDownMarkup(Array(12).fill(5), {
      maxPx: 560,
      showChord: true,
      chordHorizontal: true,
      chordLabel: 5.893,
      sagLabel: 0.509
    })
    expect(svg.match(/<path /g)).toHaveLength(12)
    expect(svg.match(/<polygon /g)).toHaveLength(2)
    expect(svg).toContain('h: 0,509 m')
  })
})
