// Akku-Warnung während der Show: auf Akku, während etwas läuft (dieselbe Liste wie Wachhalten und
// Rückfrage beim Beenden). Geprüft im Takt des Wachhaltens (energie/wachhalten.ts), gemeldet wird
// nur ein Wechsel – die Fenster färben damit ihre Kopfzeile, den Stand lesen sie selbst
// (navigator.getBattery, den kennt der main nicht).

import { app, powerMonitor } from 'electron'
import {
  akkuWarnung,
  gleicheWarnung,
  KEINE_AKKU_WARNUNG,
  type AkkuWarnung
} from '@shared/showCheck'

/** Für die E2E-Tests: MOTTULBOX_TEST_AKKU=1 tut so, als liefe der Rechner auf Akku */
const testAkku = (): boolean => !app.isPackaged && process.env.MOTTULBOX_TEST_AKKU === '1'

export function aufAkku(): boolean {
  return testAkku() || powerMonitor.isOnBatteryPower()
}

let stand: AkkuWarnung = KEINE_AKKU_WARNUNG
let melden: ((w: AkkuWarnung) => void) | null = null

export function setAkkuSink(sink: (w: AkkuWarnung) => void): void {
  melden = sink
}

export function akkuStand(): AkkuWarnung {
  return stand
}

/** Aus dem Takt des Wachhaltens: was läuft (laufendesAus) */
export function akkuAbgleich(laufend: string[]): void {
  const neu = akkuWarnung(aufAkku(), laufend)
  if (gleicheWarnung(neu, stand)) return
  stand = neu
  melden?.(neu)
}
