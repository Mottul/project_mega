// Anzeige eines gefundenen Geräts: was es über sich meldet, und wonach die Handbuch-Suche sucht.
// Rein, damit es ohne Oberfläche getestet werden kann.

import type { NetDevice } from '@shared/types'
import { herstellerSuchbegriff } from './hersteller'

/** „Midas M32 · FOH · Firmware 4.06“ – Modell, Gerätename und Firmware, soweit das Gerät sie
 *  meldet; ein Name, der nur das Modell wiederholt, entfällt. Nichts gemeldet -> null. */
export function geraeteZeile(d: Pick<NetDevice, 'model' | 'name' | 'firmware'>): string | null {
  const teile: string[] = []
  if (d.model) teile.push(d.model)
  if (d.name && d.name.toLowerCase() !== d.model?.toLowerCase()) teile.push(d.name)
  if (d.firmware) teile.push(`Firmware ${d.firmware}`)
  return teile.length ? teile.join(' · ') : null
}

/** Suchbegriff für die Handbücher: das gemeldete Modell, sonst der Hersteller aus der MAC. */
export function handbuchSuche(d: Pick<NetDevice, 'model' | 'vendor'>): string | null {
  if (d.model) return d.model
  return d.vendor ? herstellerSuchbegriff(d.vendor) : null
}
