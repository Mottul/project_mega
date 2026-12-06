// Rechenkern von „Betrachtungsabstand & Schrift“ (G1): ab welchem Abstand eine LED-Wand oder
// Leinwand geschlossen wirkt, ab wann man keine Pixel mehr sieht und wie groß Schrift für den
// hintersten Platz sein muss – in Millimetern, Pixeln der Wand und PowerPoint-Punkten.
// Pixelabstand, Breite und Auflösung der Module kommen aus den Daten des LED-Wall-Konfigurators
// (led-wall/data.ts) – kein zweites Wissen über Module, wie beim Curving-Rechner. Rein, ohne api:
// läuft auch in der Handy-PWA.

import { MODULES, type LedModule } from '../led-wall/data'

export type Flaeche = 'led' | 'leinwand'
export type Lesbar = 'knapp' | 'gut' | 'entspannt'

/** Wahl „eigenes“ statt eines Moduls aus MODULES: der Pixelabstand von Hand */
export const EIGENES = 'eigen'

/** Eine Bogenminute im Bogenmaß */
const BOGENMINUTE = Math.PI / (180 * 60)

/**
 * „Bild wirkt geschlossen ab“: Meter Abstand je Millimeter Pixelabstand. 1 ist die Faustregel der
 * LED-Branche; Matthias empfand sie als zu knapp (6. Dezember 2026), daher 1,5 und 2 zur Wahl.
 * Ein Pixel erscheint dann unter etwa 3,4′, 2,3′ bzw. 1,7′.
 */
export const FAUSTREGELN = [1, 1.5, 2] as const

/**
 * Winkel (Bogenminuten), unter dem ein Großbuchstabe am hintersten Platz erscheint. Geprüft am
 * 6. Dezember 2026: Extron nennt für Text auf Videowänden mindestens 10′ (knapp), seine Faustregel
 * „1 Zoll je 15 Fuß“ sind etwa 19′ (gut); AVIXA rechnet für Text mit Abstand ÷ 200, etwa 17′.
 */
export const LESBAR: Record<Lesbar, number> = { knapp: 10, gut: 20, entspannt: 30 }

/** Versalhöhe ÷ Schriftgröße: bei Arial und Helvetica etwa 0,72, schmalere Schriften weniger */
export const VERSAL_ANTEIL = 0.7

/** Breite einer PowerPoint-Folie 16:9 in Punkten (13,333 Zoll × 72) */
export const FOLIE_PT = 960

/** So viele Pixel braucht ein Großbuchstabe mit Kantenglättung, damit er sauber aussieht */
export const MIN_PIXEL = 10

/** Was der Rechner rechnet; außerhalb ist das Feld rot und es gibt kein Ergebnis */
export const GRENZEN = {
  /** Pixelabstand (mm) */
  pitch: [0.5, 40],
  /** Breite der Wand bzw. des Bildes (m) */
  breite: [0.1, 100],
  /** Pixel in der Breite des Bildes (nur ganze) */
  aufloesung: [320, 16384],
  /** Hinterster Platz (m) */
  abstand: [0.5, 300]
} as const satisfies Record<string, readonly [number, number]>

const drin = (v: number, [min, max]: readonly [number, number]): boolean => v >= min && v <= max

/** Modul aus MODULES – nur eigene Schlüssel, nie etwas vom Prototyp („toString“) */
export function modulZu(key: string): LedModule | null {
  return Object.prototype.hasOwnProperty.call(MODULES, key) ? MODULES[key] : null
}

export type AbstandFeld = 'pitch' | 'breite' | 'aufloesung'

export interface AbstandEingabe {
  flaeche: Flaeche
  /** Schlüssel aus MODULES oder EIGENES (nur LED-Wand) */
  modul: string
  /** Pixelabstand von Hand (mm), nur LED-Wand mit EIGENES */
  pitch: number | null
  /** Pixel in der Breite des Bildes, nur Leinwand */
  aufloesung: number | null
  /** Breite der Wand bzw. des Bildes (m) */
  breite: number | null
  /** m Abstand je mm Pixelabstand (FAUSTREGELN) */
  faustregel: number
}

export interface Abstand {
  /** Pixelabstand (mm) */
  pitch: number | null
  /** Bild wirkt geschlossen ab (m) */
  geschlossen: number | null
  /** Keine Pixel mehr zu sehen ab (m) */
  keinePixel: number | null
  /**
   * Pixel in der Breite: bei einem Modul Module × Pixel je Modul (12 uS2+ sind 2304 px, nicht
   * 6 m ÷ 2,6 mm = 2308), bei der Leinwand die Auflösung, sonst Breite ÷ Pixelabstand
   */
  pixelBreite: number | null
  /** Module in der Breite, nur bei einem Modul aus MODULES */
  module: number | null
  /** Felder mit lesbarem, aber unbrauchbarem Wert – mit ihnen wird nicht gerechnet */
  invalid: AbstandFeld[]
}

/** Karte „Abstand“: Pixelabstand und die beiden Abstände, dazu Pixel und Module in der Breite */
export function abstand(e: AbstandEingabe): Abstand {
  const invalid: AbstandFeld[] = []
  const breite = e.breite != null && drin(e.breite, GRENZEN.breite) ? e.breite : null
  if (e.breite != null && breite == null) invalid.push('breite')
  let pitch: number | null = null
  let pixelBreite: number | null = null
  let module: number | null = null

  if (e.flaeche === 'leinwand') {
    const n = e.aufloesung
    const ok = n != null && Number.isInteger(n) && drin(n, GRENZEN.aufloesung)
    if (n != null && !ok) invalid.push('aufloesung')
    if (ok) {
      pixelBreite = n
      if (breite != null) pitch = (breite * 1000) / n
    }
  } else {
    const m = modulZu(e.modul)
    if (m) {
      pitch = m.pitch
      if (breite != null) {
        module = (breite * 1000) / m.dimW
        pixelBreite = module * m.resX
      }
    } else {
      const p = e.pitch
      const ok = p != null && drin(p, GRENZEN.pitch)
      if (p != null && !ok) invalid.push('pitch')
      if (ok) {
        pitch = p
        if (breite != null) pixelBreite = (breite * 1000) / p
      }
    }
  }

  const regel = (FAUSTREGELN as readonly number[]).includes(e.faustregel) ? e.faustregel : null
  return {
    pitch,
    geschlossen: pitch != null && regel != null ? pitch * regel : null,
    // ab hier trennt auch ein scharfes Auge (Sehschärfe 1,0: eine Bogenminute) zwei Pixel nicht
    keinePixel: pitch != null ? pitch / 1000 / Math.tan(BOGENMINUTE) : null,
    pixelBreite,
    module,
    invalid
  }
}

export type SchriftFeld = 'abstand'

export interface SchriftEingabe {
  /** Hinterster Platz (m) */
  abstand: number | null
  lesbar: Lesbar
  /** Pixelabstand (mm) aus der Karte „Abstand“ */
  pitch: number | null
  /** Pixel in der Breite der Wand aus der Karte „Abstand“ */
  pixelBreite: number | null
}

export interface Schrift {
  /** Versalhöhe (mm) */
  versal: number | null
  /** Versalhöhe in Pixeln der Wand */
  pixel: number | null
  /** Schriftgröße auf der Wand (px) */
  schriftPx: number | null
  /** Schriftgröße in PowerPoint, wenn die Folie (16:9) die ganze Breite der Wand füllt */
  pt: number | null
  /** Weniger als MIN_PIXEL Pixel für einen Großbuchstaben */
  zuWenigPixel: boolean
  invalid: SchriftFeld[]
}

/** Karte „Schrift“: h = 2 · d · tan(α ÷ 2), daraus Pixel, Schriftgröße und Punkte */
export function schrift(e: SchriftEingabe): Schrift {
  const d = e.abstand != null && drin(e.abstand, GRENZEN.abstand) ? e.abstand : null
  const invalid: SchriftFeld[] = e.abstand != null && d == null ? ['abstand'] : []
  const alpha = LESBAR[e.lesbar] * BOGENMINUTE
  const versal = d != null ? 2 * d * Math.tan(alpha / 2) * 1000 : null
  const pixel = versal != null && e.pitch != null ? versal / e.pitch : null
  const schriftPx = pixel != null ? pixel / VERSAL_ANTEIL : null
  const pt =
    schriftPx != null && e.pixelBreite != null && e.pixelBreite > 0
      ? (schriftPx * FOLIE_PT) / e.pixelBreite
      : null
  return {
    versal,
    pixel,
    schriftPx,
    pt,
    zuWenigPixel: pixel != null && pixel < MIN_PIXEL,
    invalid
  }
}
