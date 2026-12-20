// Rechenkern des Curving-Rechners (uS2+): was der Rechner selbst entscheidet – die Antwort je
// Form, die Gruppen der Winkel und welche Eingaben er nicht rechnet. Gerechnet wird mit dem Kern
// des LED-Wall-Konfigurators (led-wall/math.ts, data.ts) – kein zweiter, damit Rechner und
// Konfigurator dieselbe Form bauen. Rein, ohne api: läuft auch in der Handy-PWA.

import { CIRCLE_TABLE, MODULE_W } from '../led-wall/data'
import {
  ARC_MODS_MAX,
  arcOptions,
  calcArc,
  distributeAngles,
  fitArcLength,
  fitRadius,
  measureFootprint,
  radiusBaubar,
  RADIUS_ZU_KLEIN,
  radiusHinweis,
  type ArcFit,
  type ArcResult,
  type RadiusFit
} from '../led-wall/math'

export type Form = 'segment' | 'kreis'
/**
 * Was vorgegeben ist: die Breite als Sehne (gerade gemessen) mit Stichhöhe, als Bogenlänge
 * (entlang der Kurve) mit Stichhöhe – oder die Bogenlänge mit dem Radius (F30)
 */
export type Vorgabe = 'sehne' | 'bogen' | 'radius'
export type CurvingFeld = 'breite' | 'stich' | 'radius'

/**
 * Größte Breite, die der Rechner rechnet (m): das größte Raster des Konfigurators. Darüber
 * dauerte eine Sehne am Handy Sekunden, und eine Wand dieser Größe gibt es nicht.
 */
export const BREITE_MAX = ARC_MODS_MAX * MODULE_W

/** Gleiche Winkel nebeneinander, von links nach rechts („5 × 2,5°“) */
export interface WinkelGruppe {
  anzahl: number
  winkel: number
}

interface Gemeinsam {
  mods: number
  /** Radius (m): beim Segment der des Kreises mit gleicher Bogenlänge und gleichem Gesamtwinkel */
  r: number
  /** Winkel je Modul von links nach rechts */
  angles: number[]
  gruppen: WinkelGruppe[]
  /** Fläche der gebauten Form in der Draufsicht samt Modultiefe (m) */
  flaecheB: number
  flaecheT: number
}

export type CurvingAntwort =
  | (Gemeinsam & {
      form: 'segment'
      totalDeg: number
      /** Sehne und Stichhöhe der gebauten Form (m) */
      sehne: number
      stich: number
    })
  | (Gemeinsam & {
      form: 'kreis'
      /** gleicher Winkel je Modul (°) */
      jeModul: number
      durchmesser: number
      umfang: number
    })

export interface CurvingEingabe {
  form: Form
  vorgabe: Vorgabe
  /** Bogenlänge bzw. Sehne (m); null = leer oder unlesbar */
  breite: number | null
  /** Stichhöhe (m), bei Vorgabe Sehne die größte; null = leer oder unlesbar */
  stich: number | null
  /** Radius (m) bei Vorgabe Radius; null = leer oder unlesbar */
  radius: number | null
  /** Zeile in CIRCLE_TABLE */
  kreis: number
}

export interface CurvingErgebnis {
  /** null = kein Ergebnis („–“, keine Draufsicht) */
  antwort: CurvingAntwort | null
  /** lesbar, aber nicht rechenbar – die Felder zeigen es rot */
  invalid: CurvingFeld[]
  /** alle baubaren Stichhöhen (nur Segment aus Bogenlänge); markiert ist `liste.index` */
  liste: ArcFit | null
  /** Stichhöhe außerhalb der Liste: gebaut wird die Form an ihrem Rand */
  rand: 'tiefste' | 'flachste' | null
  /** Vorgabe Radius: gebaute Form und wie weit sie neben dem Kreis liegt */
  kreisFit: RadiusFit | null
  /** Vorgabe Radius: Hinweis im Grenzfall (zu klein, mehr als ein Halbkreis, zu flach) */
  hinweis: string | null
}

/** Gleiche Nachbarn zusammenfassen. `distributeAngles` vergibt höchstens zwei Winkel in drei
 *  Gruppen (die größeren mittig) – die Zeile im Rechner bricht deshalb nicht um. */
export function winkelGruppen(angles: number[]): WinkelGruppe[] {
  const out: WinkelGruppe[] = []
  for (const winkel of angles) {
    const last = out[out.length - 1]
    if (last && last.winkel === winkel) last.anzahl++
    else out.push({ anzahl: 1, winkel })
  }
  return out
}

function segmentAntwort(a: ArcResult): CurvingAntwort {
  const angles = a.dist.angles
  const fp = measureFootprint(angles, { chordHorizontal: true })
  return {
    form: 'segment',
    mods: a.mods,
    totalDeg: a.totalDeg,
    r: a.r,
    sehne: a.ca,
    stich: a.sa,
    angles,
    gruppen: winkelGruppen(angles),
    flaecheB: fp.width,
    flaecheT: fp.depth
  }
}

function kreisAntwort(zeile: number): CurvingAntwort {
  const row = CIRCLE_TABLE[Math.max(0, Math.min(Math.round(zeile), CIRCLE_TABLE.length - 1))]
  const angles = distributeAngles(360, row.mods).angles
  const fp = measureFootprint(angles)
  return {
    form: 'kreis',
    mods: row.mods,
    jeModul: row.angle,
    r: row.r,
    durchmesser: row.r * 2,
    umfang: row.circ,
    angles,
    gruppen: winkelGruppen(angles),
    flaecheB: fp.width,
    flaecheT: fp.depth
  }
}

const ohne = (
  invalid: CurvingFeld[] = [],
  liste: ArcFit | null = null,
  hinweis: string | null = null
): CurvingErgebnis => ({
  antwort: null,
  invalid,
  liste,
  rand: null,
  kreisFit: null,
  hinweis
})

/** Antwort ohne Liste und ohne Hinweis (Sehne, Kreis) */
const nur = (antwort: CurvingAntwort): CurvingErgebnis => ({
  antwort,
  invalid: [],
  liste: null,
  rand: null,
  kreisFit: null,
  hinweis: null
})

/** Die Antwort des Rechners für Form, Vorgabe und Felder. */
export function curving(e: CurvingEingabe): CurvingErgebnis {
  if (e.form === 'kreis') return nur(kreisAntwort(e.kreis))

  const { breite, stich } = e
  // das zweite Feld: Stichhöhe, bei Vorgabe Radius der Radius (rot schon, bevor die Breite steht)
  const zweites: CurvingFeld = e.vorgabe === 'radius' ? 'radius' : 'stich'
  const zweitesFalsch =
    e.vorgabe === 'radius'
      ? e.radius != null && !radiusBaubar(e.radius)
      : stich != null && stich <= 0
  if (breite == null) return ohne(zweitesFalsch ? [zweites] : [])
  // kein ganzes Modul (die Bogenlänge rundet auf ganze Module) oder größer als das größte Raster
  if (breite < MODULE_W / 2 || breite > BREITE_MAX)
    return ohne(zweitesFalsch ? ['breite', zweites] : ['breite'])

  if (e.vorgabe === 'radius') {
    if (e.radius == null) return ohne()
    if (zweitesFalsch) return ohne(['radius'], null, RADIUS_ZU_KLEIN)
    const kreisFit = fitRadius(breite, e.radius)
    if (!kreisFit) return ohne(['breite'])
    return {
      antwort: segmentAntwort(kreisFit.options[kreisFit.index]),
      invalid: [],
      liste: null,
      rand: null,
      kreisFit,
      hinweis: radiusHinweis(kreisFit, e.radius)
    }
  }

  if (e.vorgabe === 'bogen') {
    // Die Liste gibt es auch ohne gültige Stichhöhe – eine Zeile übernimmt eine
    const liste = fitArcLength(breite, stich ?? Number.NaN)
    if (!liste) return ohne(['breite'])
    if (liste.index < 0) return ohne(zweitesFalsch ? [zweites] : [], liste)
    const rand = liste.outside === 'tiefer' ? 'tiefste' : liste.outside ? 'flachste' : null
    return { ...nur(segmentAntwort(liste.options[liste.index])), liste, rand }
  }

  if (stich == null) return ohne()
  if (zweitesFalsch) return ohne([zweites])
  const arc = calcArc(breite, stich)
  if (arc) return nur(segmentAntwort(arc))
  // Nichts passt: schmaler als ein Modul – sonst flacher, als ein Modul mit 2,5° baut
  const eins = arcOptions(1)[0]
  return ohne(breite + 0.001 < eins.ca ? ['breite'] : ['stich'])
}
