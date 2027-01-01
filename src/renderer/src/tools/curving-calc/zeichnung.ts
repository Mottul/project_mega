// Die Draufsicht des Curving-Rechners: was sie bei welchem Platz zeigt – rein und getestet.

import { topDownMarkup } from '../led-wall/topdown'
import type { CurvingAntwort } from './math'

/**
 * Unter dieser Höhe (px) geht in der Zeichnung die Größe vor (B70): Winkel, die die Wand um mehr
 * als ein Siebtel kleiner machen, fallen weg – sie stehen in der Zeile darunter. Am Handy war
 * ein Halbkreis sonst halb so breit wie ein flacher Bogen, weil links und rechts von ihm Winkel
 * stehen. In der hohen Zeichnung (Fenster, Kreis am Handy) ist auch mit Winkeln genug Platz.
 */
const NIEDRIG = 150
const WAND_MIN_NIEDRIG = 0.85

/** SVG der Draufsicht für einen Rahmen von `breite` × `hoehe` px */
export function zeichnung(a: CurvingAntwort, breite: number, hoehe: number): string {
  const platz = {
    fill: true,
    maxPx: breite,
    maxHeightPx: hoehe,
    wandMin: hoehe < NIEDRIG ? WAND_MIN_NIEDRIG : undefined
  }
  return topDownMarkup(
    a.angles,
    a.form === 'segment'
      ? {
          ...platz,
          showChord: true,
          chordHorizontal: true,
          chordLabel: a.sehne,
          sagLabel: a.stich
        }
      : { ...platz, audienceLabel: false }
  )
}
