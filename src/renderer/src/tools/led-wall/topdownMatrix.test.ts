// B29: Keine Beschriftung der Curving-Zeichnung überlappt – geprüft am fertigen Markup über eine
// Matrix aus Formen und Größen (Arbeitsfläche, PDF, Curving-Rechner im Fenster und am Handy).
// Der Test liest das SVG selbst aus (Texte, Module, Linien) und schätzt die Breite einer
// Beschriftung mit einer eigenen Tabelle – bewusst unabhängig vom Code der Zeichnung.

import { describe, expect, it } from 'vitest'
import { computeModuleShapes, measureArc } from './math'
import { topDownMarkup, type TopDownOptions } from './topdown'

interface Kasten {
  x0: number
  y0: number
  x1: number
  y1: number
}
interface P {
  x: number
  y: number
}
interface Text {
  text: string
  farbe: string
  kasten: Kasten
}
interface Linie {
  a: P
  b: P
  farbe: string
}
interface Gelesen {
  /** gerenderte Größe (px) */
  breite: number
  hoehe: number
  /** sichtbarer Bereich in px */
  bereich: Kasten
  texte: Text[]
  module: P[][]
  linien: Linie[]
}

const GOLD = '#eab308'
const VIOLET = '#8b5cf6'

/** Breite einer Beschriftung (px), großzügig geschätzt: Ziffern und Buchstaben 0,6 em, Satzzeichen
 *  und Leerzeichen 0,3 em, „°“ 0,4 em, „m“ und Pfeil 0,9 em */
function textBreite(text: string, px: number): number {
  let em = 0
  for (const z of text) {
    if (/[,.:;' ]/.test(z)) em += 0.3
    else if (z === '°') em += 0.4
    else if (z === 'm' || z === '↓') em += 0.9
    else em += 0.6
  }
  return em * px
}

function attr(s: string, name: string): string | null {
  const m = new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(s)
  return m ? m[1] : null
}

function lies(svg: string): Gelesen {
  const vb = (attr(svg.slice(0, svg.indexOf('>')), 'viewBox') ?? '').split(' ').map(Number)
  const breite = Number(/max-width:([\d.]+)px/.exec(svg)?.[1])
  const k = breite / vb[2] // px je SVG-Einheit
  const px = (n: number): number => n * k
  const texte: Text[] = [...svg.matchAll(/<text([^>]*)>([^<]*)<\/text>/g)].map((m) => {
    const a = m[1]
    const fs = px(Number(attr(a, 'font-size')))
    const x = px(Number(attr(a, 'x')))
    const y = px(Number(attr(a, 'y')))
    const w = textBreite(m[2], fs)
    const anker = attr(a, 'text-anchor') ?? 'start'
    const x0 = anker === 'middle' ? x - w / 2 : anker === 'end' ? x - w : x
    const mitte = attr(a, 'dominant-baseline') === 'central'
    const y0 = mitte ? y - 0.6 * fs : y - 0.95 * fs
    return {
      text: m[2],
      farbe: attr(a, 'fill') ?? '',
      kasten: { x0, y0, x1: x0 + w, y1: y0 + 1.2 * fs }
    }
  })
  const module: P[][] = [...svg.matchAll(/<path([^>]*)\/>/g)]
    .filter((m) => /fill="rgba\((234,179,8|20,184,166),/.test(m[1]))
    .map((m) => {
      const zahlen = (attr(m[1], 'd') ?? '').match(/-?[\d.]+(?:e-?\d+)?/g)?.map(Number) ?? []
      const pts: P[] = []
      for (let i = 0; i + 1 < zahlen.length; i += 2)
        pts.push({ x: px(zahlen[i]), y: px(zahlen[i + 1]) })
      return pts
    })
  const linien: Linie[] = [...svg.matchAll(/<line([^>]*)\/>/g)].map((m) => ({
    a: { x: px(Number(attr(m[1], 'x1'))), y: px(Number(attr(m[1], 'y1'))) },
    b: { x: px(Number(attr(m[1], 'x2'))), y: px(Number(attr(m[1], 'y2'))) },
    farbe: attr(m[1], 'stroke') ?? ''
  }))
  return {
    breite,
    hoehe: (breite * vb[3]) / vb[2],
    bereich: { x0: px(vb[0]), y0: px(vb[1]), x1: px(vb[0] + vb[2]), y1: px(vb[1] + vb[3]) },
    texte,
    module,
    linien
  }
}

/** Kasten um `d` px verkleinert – Berührung und Kantenglättung zählen nicht als Überlappung */
const innen = (k: Kasten, d = 0.5): Kasten => ({
  x0: k.x0 + d,
  y0: k.y0 + d,
  x1: k.x1 - d,
  y1: k.y1 - d
})
const ueberlappt = (a: Kasten, b: Kasten): boolean =>
  a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1

/** Schneidet die Strecke a–b den Kasten? (Liang-Barsky) */
function streckeSchneidet(a: P, b: P, k: Kasten): boolean {
  let t0 = 0
  let t1 = 1
  const dx = b.x - a.x
  const dy = b.y - a.y
  const pr: [number, number][] = [
    [-dx, a.x - k.x0],
    [dx, k.x1 - a.x],
    [-dy, a.y - k.y0],
    [dy, k.y1 - a.y]
  ]
  for (const [p, q] of pr) {
    if (p === 0) {
      if (q < 0) return false
    } else {
      const t = q / p
      if (p < 0) t0 = Math.max(t0, t)
      else t1 = Math.min(t1, t)
      if (t0 > t1) return false
    }
  }
  return true
}

function punktImPolygon(p: P, poly: P[]): boolean {
  let drin = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]
    const b = poly[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x)
      drin = !drin
  }
  return drin
}

function kastenTrifftPolygon(k: Kasten, poly: P[]): boolean {
  for (let i = 0; i < poly.length; i++) {
    if (streckeSchneidet(poly[i], poly[(i + 1) % poly.length], k)) return true
  }
  return punktImPolygon({ x: (k.x0 + k.x1) / 2, y: (k.y0 + k.y1) / 2 }, poly)
}

/** konvexe Hülle (monotone Kette) */
function huelle(pts: P[]): P[] {
  const p = [...pts].sort((a, b) => a.x - b.x || a.y - b.y)
  const kreuz = (o: P, a: P, b: P): number => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
  const unten: P[] = []
  for (const q of p) {
    while (unten.length >= 2 && kreuz(unten[unten.length - 2], unten[unten.length - 1], q) <= 0)
      unten.pop()
    unten.push(q)
  }
  const oben: P[] = []
  for (const q of [...p].reverse()) {
    while (oben.length >= 2 && kreuz(oben[oben.length - 2], oben[oben.length - 1], q) <= 0)
      oben.pop()
    oben.push(q)
  }
  return [...unten.slice(0, -1), ...oben.slice(0, -1)]
}

// ---- die Matrix ----

type Art = 'segment' | 'kreis' | 'bogen'
const n = (k: number, a: number): number[] => Array(k).fill(a)
const FORMEN: [string, number[], Art][] = [
  ['12 × 2,5°', n(12, 2.5), 'segment'],
  ['12 × 7,5°', n(12, 7.5), 'segment'],
  ['8 × 10°', n(8, 10), 'segment'],
  ['40 × 1° (20 m)', n(40, 1), 'segment'],
  ['gerade Module, 8 × 5° in der Mitte', [...n(4, 0), ...n(8, 5), ...n(4, 0)], 'segment'],
  ['Vollkreis 36 × 10°', n(36, 10), 'kreis'],
  ['Bogen ohne Sehne 10 × 5°', n(10, 5), 'bogen'],
  ['Bogen ohne Sehne, andere Richtung 12 × −5°', n(12, -5), 'bogen']
]
interface Groesse {
  name: string
  opts: TopDownOptions
  /** Curving-Rechner: Winkel dürfen wegfallen, sie stehen in der Zeile darunter */
  rechner: boolean
}
const GROESSEN: Groesse[] = [
  {
    name: 'Arbeitsfläche 560 × 240',
    opts: { fill: true, maxPx: 560, maxHeightPx: 240 },
    rechner: false
  },
  { name: 'PDF hoch 470', opts: { maxPx: 470 }, rechner: false },
  { name: 'PDF quer 620', opts: { maxPx: 620 }, rechner: false },
  {
    name: 'Curving-Rechner 400 × 180',
    opts: { fill: true, maxPx: 400, maxHeightPx: 180 },
    rechner: true
  },
  {
    name: 'Curving-Rechner Handy 327 × 96',
    opts: { fill: true, maxPx: 327, maxHeightPx: 96, wandMin: 0.85 },
    rechner: true
  },
  // Handy mit Platz (B70): Segment und Kreis
  {
    name: 'Curving-Rechner Handy 327 × 144',
    opts: { fill: true, maxPx: 327, maxHeightPx: 144, wandMin: 0.85 },
    rechner: true
  },
  {
    name: 'Curving-Rechner Handy 327 × 215',
    opts: { fill: true, maxPx: 327, maxHeightPx: 215 },
    rechner: true
  }
]

/** Optionen wie in Konfigurator, PDF und Curving-Rechner */
function optionen(angles: number[], art: Art, g: Groesse): TopDownOptions {
  if (art === 'segment') {
    const m = measureArc(computeModuleShapes(angles))
    return {
      ...g.opts,
      showChord: true,
      chordHorizontal: true,
      chordLabel: m.chord,
      sagLabel: m.sag
    }
  }
  if (art === 'kreis' && g.rechner) return { ...g.opts, audienceLabel: false }
  return { ...g.opts }
}

/** Gruppen gleicher Winkel nebeneinander, gerade Module ohne Beschriftung */
function gruppen(angles: number[]): { anzahl: number; winkel: number }[] {
  const out: { anzahl: number; winkel: number }[] = []
  for (const w of angles) {
    const last = out[out.length - 1]
    if (last && last.winkel === w) last.anzahl++
    else out.push({ anzahl: 1, winkel: w })
  }
  return out.filter((g) => g.winkel !== 0)
}
const grad = (w: number): string =>
  `${Math.abs(w).toLocaleString('de-DE', { maximumFractionDigits: 2 })}°`

describe('Curving-Zeichnung: keine Beschriftung überlappt (B29)', () => {
  for (const [form, angles, art] of FORMEN) {
    for (const g of GROESSEN) {
      describe(`${form} · ${g.name}`, () => {
        const opts = optionen(angles, art, g)
        const z = lies(topDownMarkup(angles, opts))
        const fall = `${form} · ${g.name}`
        const winkel = z.texte.filter((t) => t.farbe === GOLD)

        it('passt in den vorgesehenen Platz', () => {
          expect(z.breite).toBeLessThanOrEqual((opts.maxPx ?? 620) + 0.5)
          if (opts.maxHeightPx) expect(z.hoehe).toBeLessThanOrEqual(opts.maxHeightPx + 1)
        })

        it('jede Beschriftung liegt ganz in der Zeichnung', () => {
          for (const t of z.texte) {
            const k = innen(t.kasten)
            expect(
              k.x0 >= z.bereich.x0 &&
                k.x1 <= z.bereich.x1 &&
                k.y0 >= z.bereich.y0 &&
                k.y1 <= z.bereich.y1,
              `${fall}: „${t.text}“ ragt hinaus`
            ).toBe(true)
          }
        })

        it('keine Beschriftung überlappt eine andere', () => {
          for (let i = 0; i < z.texte.length; i++) {
            for (let j = i + 1; j < z.texte.length; j++) {
              const a = z.texte[i]
              const b = z.texte[j]
              expect(
                ueberlappt(innen(a.kasten), innen(b.kasten)),
                `${fall}: „${a.text}“ überlappt „${b.text}“`
              ).toBe(false)
            }
          }
        })

        it('keine Beschriftung liegt auf einem Modul oder einer Linie', () => {
          for (const t of z.texte) {
            const k = innen(t.kasten)
            expect(
              z.module.some((poly) => kastenTrifftPolygon(k, poly)),
              `${fall}: „${t.text}“ liegt auf einem Modul`
            ).toBe(false)
            for (const l of z.linien) {
              expect(
                streckeSchneidet(l.a, l.b, k),
                `${fall}: „${t.text}“ liegt auf einer Linie`
              ).toBe(false)
            }
          }
        })

        it('Winkel stehen außerhalb der Kurve', () => {
          const h = huelle(z.module.flat())
          for (const t of winkel) {
            const mitte = { x: (t.kasten.x0 + t.kasten.x1) / 2, y: (t.kasten.y0 + t.kasten.y1) / 2 }
            expect(punktImPolygon(mitte, h), `${fall}: „${t.text}“ innerhalb der Kurve`).toBe(false)
          }
        })

        it('Winkel ganz oder gar nicht: einzeln, je Gruppe oder keine', () => {
          const texte = winkel.map((t) => t.text).sort()
          const gebogen = angles.filter((a) => a !== 0)
          const einzeln = gebogen.map(grad).sort()
          const jeGruppe = gruppen(angles)
            .map((gr) => (gr.anzahl > 1 ? `${gr.anzahl} × ${grad(gr.winkel)}` : grad(gr.winkel)))
            .sort()
          const erlaubt = g.rechner ? [einzeln, jeGruppe, []] : [einzeln, jeGruppe]
          expect(erlaubt, `${fall}: ${texte.join(' ')}`).toContainEqual(texte)
        })

        if (art === 'segment') {
          it('Sehne und Stichhöhe stehen immer da, die Stichhöhe als Maßlinie neben der Wand', () => {
            const texte = z.texte.map((t) => t.text)
            expect(texte.some((t) => t.startsWith('Sehne: '))).toBe(true)
            const h = z.texte.find((t) => t.text.startsWith('h: '))
            expect(h, fall).toBeDefined()
            const rechts = Math.max(...z.module.flat().map((p) => p.x))
            // senkrechte Maßlinie rechts neben der Wand, „h“ daneben
            const mass = z.linien.filter(
              (l) => l.farbe === VIOLET && Math.abs(l.a.x - l.b.x) < 0.01 && l.a.x > rechts
            )
            expect(mass, `${fall}: keine Maßlinie neben der Wand`).toHaveLength(1)
            expect(h!.kasten.x0, fall).toBeGreaterThan(mass[0].a.x)
          })
        }

        if (art !== 'segment' && !g.rechner) {
          it('„↓ Publikum“ steht unter der Zeichnung', () => {
            const pub = z.texte.find((t) => t.text === '↓ Publikum')
            expect(pub, fall).toBeDefined()
            const unten = Math.max(...z.module.flat().map((p) => p.y))
            expect(pub!.kasten.y0).toBeGreaterThan(unten)
          })
        }
      })
    }
  }
})
