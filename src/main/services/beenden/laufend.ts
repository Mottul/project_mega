// Was läuft gerade? – für die Rückfrage beim Beenden (rueckfrage.ts), gegen das Energiesparen
// (energie/wachhalten.ts) und für „Jetzt live“ auf dem Startbildschirm (live/jetztLive.ts).
// Gesammelt wird aus den Diensten im main; was nur ein Fenster weiß (Testton, Jingle), melden die
// Werkzeuge selbst (api.setAktiv). Die Namen stehen so im Dialog – kurz, in der Sprache der
// Oberfläche.

import type { WebContents } from 'electron'
import { atemVerlorenUm, getAtemStatus } from '../atem/atemService'
import { jobQueue } from '../jobs/queue'
import { previewBusy } from '../convert/videoGenPreview'
import { getNovastarStatus } from '../novastar/novastarService'
import { oscZuletzt } from '../osc/oscService'
import { isPlayerNdiRunning } from '../player/playerNdi'
import { isPlayerStreamRunning } from '../player/playerStream'
import { getPlayerState } from '../player/playerState'
import { laufendeUploads } from '../player/remoteServer'
import { isPatternOpen } from '../pattern/patternWindow'
import { verbundeneGeraete } from '../remote/remoteHttp'
import { isTimerNdiRunning } from '../timer/timerNdi'
import { isTimerStreamRunning } from '../timer/timerStream'
import { getTimerState } from '../timer/stageTimer'
import { laufendesAus, RENDERER_AKTIV, type LaufendStand, type RendererAktiv } from './laufendText'

/** Was die Fenster melden – je Fenster, damit ein geschlossenes nichts zurücklässt */
const imRenderer = new Map<WebContents, Set<RendererAktiv>>()
let geaendert = (): void => {}

/** Ton in einem Fenster fing an oder endete, auch mit dem Fenster */
export function setRendererAktivSink(fn: () => void): void {
  geaendert = fn
}

export function setRendererAktiv(wc: WebContents, key: unknown, an: unknown): void {
  if (!RENDERER_AKTIV.includes(key as RendererAktiv) || typeof an !== 'boolean') return
  let set = imRenderer.get(wc)
  if (!set) {
    set = new Set()
    imRenderer.set(wc, set)
    wc.once('destroyed', () => {
      imRenderer.delete(wc)
      geaendert()
    })
  }
  if (an) set.add(key as RendererAktiv)
  else set.delete(key as RendererAktiv)
  geaendert()
}

/** Die Fenster, in denen dieser Ton gerade läuft */
export function fensterMitTon(key: RendererAktiv): WebContents[] {
  return [...imRenderer].flatMap(([wc, laeuft]) => (laeuft.has(key) ? [wc] : []))
}

/**
 * So lange zählt noch als „läuft“, was kein Ende meldet: OSC nach der letzten Nachricht, der ATEM
 * nach einem Abriss. Danach darf der Rechner schlafen – nach der Show ist der Mischer aus, und
 * keiner trennt vorher.
 */
const NACHLAUF_MS = 10 * 60_000
const ebenNoch = (zeit: number): boolean => Date.now() - zeit < NACHLAUF_MS

function atemVerbindung(): LaufendStand['verbindungen']['atem'] {
  const { phase, simulator } = getAtemStatus()
  if (phase === 'verbunden') return simulator ? 'probe' : 'mischer'
  // Schliefe der Rechner gleich nach einem Aussetzer ein, käme die Verbindung nicht wieder
  return phase === 'verloren' && ebenNoch(atemVerlorenUm()) ? 'verloren' : null
}

/** Der Stand aller Dienste – eine Quelle für die Rückfrage und fürs Wachhalten */
export function laufendStand(): LaufendStand {
  const player = getPlayerState()
  const timer = getTimerState()
  const renderer = new Set<RendererAktiv>()
  for (const s of imRenderer.values()) for (const k of s) renderer.add(k)
  return {
    player: {
      ausgabe: player.outputOpen,
      spielt: player.playing,
      // nur „läuft“: Der volle Status lüde das NDI-Modul, hier fragt das Wachhalten im Takt
      ndi: isPlayerNdiRunning(),
      stream: isPlayerStreamRunning()
    },
    uploads: laufendeUploads(),
    timer: {
      ausgabe: timer.outputOpen,
      laeuft: timer.running,
      ndi: isTimerNdiRunning(),
      stream: isTimerStreamRunning()
    },
    testbild: isPatternOpen(),
    auftraege: jobQueue.count(),
    vorschau: previewBusy(),
    fernsteuerung: verbundeneGeraete(),
    verbindungen: {
      atem: atemVerbindung(),
      novastar: getNovastarStatus().connected,
      osc: ebenNoch(oscZuletzt())
    },
    renderer: [...renderer]
  }
}

export function laufendes(): string[] {
  return laufendesAus(laufendStand())
}
