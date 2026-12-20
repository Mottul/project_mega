// Anordnung des Testbildgenerators – rein und getestet (layout.test.ts): die Raster je Stufe der
// Arbeitsfläche (components/workAreaRaster.ts). Muster und Messungen: docs/PLAN.md („Muster 1:
// Arbeitsfläche“); Abnahme in e2e/testpattern.mjs.

import type { Raster, Stufe } from '@renderer/components/workAreaRaster'

/** Namen der zwei Felder (CSS grid-template-areas) */
export type TestbildFeld = 'vorschau' | 'export'

/**
 * Zwei Felder – Vorschau (was auf die Wand geht) und Export (PNG und Video):
 * - breit und mittel: nebeneinander, der Export als schmales Feld rechts – ein Viertel der
 *   Breite, mindestens 280 px (Knöpfe und Felder stehen dort untereinander), höchstens 360 px. Die
 *   Vorschau bekommt den Rest über die ganze Höhe: Bei 1024 × 600 ist ihr Kasten 682 × 384 px.
 * - schmal: untereinander, die Vorschau zuerst; die Arbeitsfläche scrollt.
 * Die Reihenfolge im DOM bleibt immer gleich, nur die Bereiche wandern: Sonst baute React beim
 * Wechsel der Stufe (Schublade auf, Fenster schmaler) die Zeichenfläche der Vorschau neu auf.
 */
const NEBENEINANDER: Raster<TestbildFeld> = {
  columns: 'minmax(0, 1fr) clamp(280px, 25%, 360px)',
  rows: 'minmax(0, 1fr)',
  areas: [['vorschau', 'export']]
}

export const TESTBILD_RASTER: Record<Stufe, Raster<TestbildFeld>> = {
  breit: NEBENEINANDER,
  mittel: NEBENEINANDER,
  schmal: {
    columns: 'minmax(0, 1fr)',
    rows: 'auto auto',
    areas: [['vorschau'], ['export']]
  }
}
