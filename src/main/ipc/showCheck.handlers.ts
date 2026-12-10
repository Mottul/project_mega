// Show-Check (G3): Rechner auslesen, Systemseite öffnen, Akku-Warnung für die Kopfzeilen. Die
// Seite kommt aus dem Renderer, also gegen die feste Liste prüfen.

import { powerMonitor, screen } from 'electron'
import { Channels } from '@shared/ipc-contracts'
import { SYSTEM_SEITEN, type SystemSeite } from '@shared/showCheck'
import { broadcast } from '../services/broadcast'
import { akkuStand, setAkkuSink } from '../services/showcheck/akku'
import { oeffneSystemSeite, pruefeSystem } from '../services/showcheck/pruefen'
import { handle } from './kanal'

export function registerShowCheckHandlers(): void {
  handle(Channels.showCheck.pruefen, () => pruefeSystem())
  handle(Channels.showCheck.seite, async (_e, seite: unknown) => {
    if (!SYSTEM_SEITEN.includes(seite as SystemSeite)) return
    await oeffneSystemSeite(seite as SystemSeite)
  })
  handle(Channels.showCheck.akku, () => akkuStand())
  setAkkuSink((w) => broadcast(Channels.showCheck.onAkku, w))

  // Was der Show-Check live nachführt: Netzteil und Monitore (Tongeräte meldet der Renderer selbst)
  const geaendert = (): void => broadcast(Channels.showCheck.onGeaendert)
  powerMonitor.on('on-ac', geaendert)
  powerMonitor.on('on-battery', geaendert)
  screen.on('display-added', geaendert)
  screen.on('display-removed', geaendert)
  screen.on('display-metrics-changed', geaendert)
}
