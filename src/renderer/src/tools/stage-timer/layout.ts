// Anordnung des Stage-Timers – rein und getestet (layout.test.ts): die Raster je Stufe der
// Arbeitsfläche (components/workAreaRaster.ts), ihre Grenzen, die Gesamtdauer und „Danach“ in der
// Bühne. Muster und Messungen: docs/PLAN.md („Muster 1: Arbeitsfläche“); Skizzen in
// docs/bilder/stage-timer-layout-*.svg; Abnahme in e2e/timer-layout.mjs.

import {
  BUEHNE_BREITE,
  GRENZEN,
  type Grenzen,
  type Raster,
  type Stufe
} from '@renderer/components/workAreaRaster'
import type { StageTimerState, TimerSegment } from '@shared/types'

/** Namen der zwei Felder (CSS grid-template-areas); `.` ist eine leere Zelle */
export type TimerFeld = 'buehne' | 'abschnitte'

// Die Bühne ist in den Stufen breit und mittel fest BUEHNE_BREITE (450 px) breit wie beim
// Video-Player (B24), damit die Vorschau in jedem Fenster gleich groß ist – 424 × 239 px, solange
// die Höhe reicht. Fehlt sie (1024 × 600), schrumpft die Vorschau, die Knöpfe bleiben darunter.

/**
 * Zwei Spalten erst ab 900 px Breite der Arbeitsfläche (nicht 760 wie beim Player): Neben der
 * festen Bühne braucht die Liste gut 400 px – Nummer, Redner, Titel, Dauer, Pfeile und ✕ in einer
 * Zeile. Darunter steht alles untereinander, und die Arbeitsfläche scrollt.
 */
export const TIMER_GRENZEN: Grenzen = { ...GRENZEN, mittel: 900 }

const SPALTEN = `${BUEHNE_BREITE}px minmax(0, 1fr)`

/**
 * Timer – Bühne (Vorschau, Transport, Nachricht) und Abschnitte:
 * - breit und mittel: nebeneinander über die ganze Höhe, die Bühne links fest, die Abschnitte
 *   bekommen den Rest; nur ihre Liste scrollt
 * - schmal: untereinander, die Bühne zuerst; die Arbeitsfläche scrollt
 * Die Reihenfolge im DOM bleibt immer gleich, nur die Bereiche wandern: Sonst baute React beim
 * Wechsel der Stufe (Schublade auf, Fenster schmaler) die Vorschau und die Felder neu auf – ein
 * Feld, in das man gerade tippt, verlöre den Fokus.
 */
export const TIMER_RASTER: Record<Stufe, Raster<TimerFeld>> = {
  breit: { columns: SPALTEN, rows: 'minmax(0, 1fr)', areas: [['buehne', 'abschnitte']] },
  mittel: { columns: SPALTEN, rows: 'minmax(0, 1fr)', areas: [['buehne', 'abschnitte']] },
  schmal: { columns: 'minmax(0, 1fr)', rows: 'auto auto', areas: [['buehne'], ['abschnitte']] }
}

/**
 * Uhr – nur die Bühne, am selben Platz und so breit wie beim Timer: Der Umschalter „Timer oder
 * Uhr“ bleibt beim Wechsel unter der Maus, die Vorschau behält ihre Größe.
 */
export const UHR_RASTER: Record<Stufe, Raster<TimerFeld | '.'>> = {
  breit: { columns: SPALTEN, rows: 'minmax(0, 1fr)', areas: [['buehne', '.']] },
  mittel: { columns: SPALTEN, rows: 'minmax(0, 1fr)', areas: [['buehne', '.']] },
  schmal: { columns: 'minmax(0, 1fr)', rows: 'auto', areas: [['buehne']] }
}

/** Gesamtdauer aller Abschnitte in Sekunden (Kopf des Felds „Abschnitte“) */
export function gesamtdauer(segmente: Pick<TimerSegment, 'durationSec'>[]): number {
  return segmente.reduce((sum, s) => sum + s.durationSec, 0)
}

/** Name eines Abschnitts in einer Zeile: Titel und Redner, sonst seine Nummer */
export function abschnittName(s: Pick<TimerSegment, 'title' | 'speaker'>, i: number): string {
  return [s.title.trim(), s.speaker.trim()].filter(Boolean).join(' · ') || `Abschnitt ${i + 1}`
}

/**
 * „Danach: …“ in der Bühne: der Abschnitt nach dem laufenden, „Ende“ nach dem letzten. `null`,
 * solange keiner läuft (keine Abschnitte).
 */
export function danach(state: Pick<StageTimerState, 'segments' | 'current'>): string | null {
  const { segments, current } = state
  if (current < 0 || current >= segments.length) return null
  const i = current + 1
  return i < segments.length ? abschnittName(segments[i], i) : 'Ende'
}
