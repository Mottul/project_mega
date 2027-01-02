import { describe, expect, it } from 'vitest'
import { CIRCLE_TABLE } from '../led-wall/data'
import { curving, type CurvingAntwort } from './math'
import { zeichnung } from './zeichnung'

const leer = { breite: null, stich: null, radius: null, kreis: 0 }
function segment(breite: number, stich: number): CurvingAntwort {
  const a = curving({ ...leer, form: 'segment', vorgabe: 'bogen', breite, stich }).antwort
  if (!a) throw new Error(`kein Segment aus ${breite} m und ${stich} m`)
  return a
}
const kreise = CIRCLE_TABLE.map((z, kreis): [string, CurvingAntwort] => [
  `Kreis aus ${z.mods} Modulen`,
  curving({ ...leer, form: 'kreis', vorgabe: 'bogen', kreis }).antwort!
])
/** flach bis Halbkreis, 3 bis 20 m */
const segmente = [
  [3, 0.2],
  [3, 0.9],
  [6, 0.25],
  [6, 0.5],
  [6, 1],
  [6, 1.9],
  [12, 1],
  [12, 3],
  [20, 6]
].map(([b, s]): [string, CurvingAntwort] => [`${b} m mit ${s} m Stichhöhe`, segment(b, s)])

/** Breite der Wand in der Zeichnung (px) – gelesen aus dem Markup, ohne Maße und Beschriftung */
function wandBreite(svg: string): number {
  const [, , w] = (/viewBox="([^"]+)"/.exec(svg)?.[1] ?? '').split(' ').map(Number)
  const k = Number(/max-width:([\d.]+)px/.exec(svg)?.[1]) / w
  const x = [...svg.matchAll(/<path d="([^"]*)"/g)].flatMap((m) =>
    (m[1].match(/-?[\d.]+/g) ?? []).map(Number).filter((_, i) => i % 2 === 0)
  )
  return (Math.max(...x) - Math.min(...x)) * k
}
const winkel = (svg: string): string[] =>
  [...svg.matchAll(/<text[^>]*>([^<]*°)<\/text>/g)].map((m) => m[1])

// Der Rahmen ist am Handy mit 393 px Breite 327 px breit und je nach Platz 96 bis 144 px hoch
// (Segment) bzw. bis 240 px (Kreis)
describe('Draufsicht am Handy: groß und gleichmäßig (B70)', () => {
  it('Kreissegmente sind alle etwa gleich breit, ob flach oder Halbkreis', () => {
    for (const [name, a] of segmente) {
      const b = wandBreite(zeichnung(a, 327, 144))
      // vorher 127 px (6 m als Halbkreis) bis 236 px
      expect(b, name).toBeGreaterThanOrEqual(200)
      expect(b, name).toBeLessThanOrEqual(240)
    }
  })

  it('auf einem niedrigen Handy bleibt ein Halbkreis so groß, wie 96 px es zulassen', () => {
    // vorher 107 und 120 px: „2 × 12,5°“ links und rechts vom Bogen nahmen die Breite
    expect(wandBreite(zeichnung(segment(6, 1.9), 327, 96))).toBeGreaterThan(140)
    expect(wandBreite(zeichnung(segment(3, 0.9), 327, 96))).toBeGreaterThan(155)
  })

  it('Vollkreise füllen die Höhe, auch in 96 px', () => {
    for (const [name, a] of kreise) {
      // vorher 54 bis 72 px
      expect(wandBreite(zeichnung(a, 327, 96)), name).toBeGreaterThanOrEqual(88)
      expect(wandBreite(zeichnung(a, 327, 215)), name).toBeGreaterThanOrEqual(170)
    }
  })

  it('wo Platz ist, stehen die Winkel in der Zeichnung', () => {
    // flacher Bogen am Handy: sie stehen über der Wand und machen sie nicht kleiner
    expect(winkel(zeichnung(segment(6, 0.5), 327, 96))).toEqual(['5 × 2,5°', '2 × 5°', '5 × 2,5°'])
    expect(winkel(zeichnung(kreise[2][1], 327, 215))).toEqual(Array(12).fill('30°'))
    // im Fenster am PC auch am Halbkreis jeder einzeln
    expect(winkel(zeichnung(segment(6, 1.9), 400, 178))).toHaveLength(12)
  })
})
