// Vorgaben und Rechnung des Auflösungs-Bausteins (components/AufloesungFeld.tsx) – rein, ohne
// React und `api`, damit Rechenkerne der Werkzeuge (video-generator/presets.ts) und Tests sie
// laden können.

export interface AufloesungVorgabe {
  breite: number
  hoehe: number
  label: string
}

/** Die Vorgaben, die alle Werkzeuge anbieten (quer, 16:9) */
export const AUFLOESUNG_VORGABEN: AufloesungVorgabe[] = [
  { breite: 1280, hoehe: 720, label: '1280 × 720' },
  { breite: 1920, hoehe: 1080, label: '1920 × 1080' },
  { breite: 2560, hoehe: 1440, label: '2560 × 1440' },
  { breite: 3840, hoehe: 2160, label: '3840 × 2160' }
]

/**
 * Ein Maß, wie das Werkzeug es annimmt: ganze Pixel, mit `gerade` die nächste gerade Zahl darunter
 * (Video-Encoder), in den Grenzen – auch für Werte aus Monitor und LED-Wand, die über `max` liegen
 * können.
 */
export function normMass(
  v: number,
  grenzen: { min: number; max: number; gerade: boolean }
): number {
  const n = grenzen.gerade ? Math.floor(v / 2) * 2 : Math.round(v)
  return Math.min(grenzen.max, Math.max(grenzen.min, n))
}
