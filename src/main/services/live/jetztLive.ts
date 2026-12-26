// „Jetzt live“ auf dem Startbildschirm (F25): was gerade hinausgeht, je Weg ein Eintrag – und
// jeden davon einzeln beenden. Ob ein Weg läuft, entscheidet derselbe Stand wie bei „Wirklich
// beenden?“ (beenden/laufend.ts); hier kommt dazu, wohin er geht und wie man ihn beendet.
//
// Gemeldet wird jeder Wechsel sofort: Die Handler von Testbild, Player und Timer und die Fenster mit
// Ton stoßen liveAbgleich an. Was niemand meldet (Zuschauer eines Streams, ein abgesteckter
// Monitor), findet der Takt des Wachhaltens (energie/wachhalten.ts).

import { BrowserWindow } from 'electron'
import { isDeepStrictEqual } from 'node:util'
import { Channels } from '@shared/ipc-contracts'
import { LIVE_KENNUNGEN, type LiveAusgabe, type LiveKennung } from '@shared/live'
import { testbildKurz } from '@shared/testbilder'
import { fensterMitTon, laufendStand } from '../beenden/laufend'
import type { LaufendStand, RendererAktiv } from '../beenden/laufendText'
import { sendeAn } from '../broadcast'
import { logLine } from '../log'
import { closePattern, getCurrentConfig, patternWindow } from '../pattern/patternWindow'
import { getPlayerNdiStatus, stopPlayerNdi } from '../player/playerNdi'
import { haeltDannAn } from '../player/playerState'
import { getPlayerStreamStatus, stopPlayerStream } from '../player/playerStream'
import { closePlayerOutput, playerOutputWindow } from '../player/playerWindow'
import { getTimerState } from '../timer/stageTimer'
import { getTimerNdiStatus, stopTimerNdi } from '../timer/timerNdi'
import { getTimerStreamStatus, stopTimerStream } from '../timer/timerStream'
import { closeTimerOutput, timerOutputWindow } from '../timer/timerWindow'
import { nachVorn } from '../windows/appWindows'
import { ausgabeOrt } from '../windows/outputWindow'

/** `wohin` und `was` fragt nur, wer läuft: Der Status von NDI lüde sonst das NDI-Modul */
interface Weg extends Pick<LiveAusgabe, 'werkzeug' | 'name'> {
  laeuft: (s: LaufendStand) => boolean
  wohin: () => string
  was: () => string | null
  danach?: () => string | null
  beenden: () => void
}

const PLAYER = {
  werkzeug: 'video-player',
  name: 'Video-Player',
  danach: () => (haeltDannAn() ? 'Der Player hält an.' : null)
}
const TIMER = {
  werkzeug: 'stage-timer',
  name: 'Stage-Timer',
  danach: () => (getTimerState().running ? 'Der Timer läuft weiter.' : null)
}

const sendetAls = (quelle: string): string => `sendet als „${quelle}“`
const zuschauer = (n: number): string =>
  n === 0 ? 'niemand schaut zu' : n === 1 ? '1 Gerät schaut zu' : `${n} Geräte schauen zu`

function testbild(): string | null {
  const c = getCurrentConfig()
  return c && `${testbildKurz(c.pattern)} · ${c.width} × ${c.height}`
}

/** Ton entsteht im Fenster des Werkzeugs: Dort endet er auch, wie mit „Stopp“ im Werkzeug */
function tonWeg(key: RendererAktiv, werkzeug: string, name: string, was: string): Weg {
  return {
    werkzeug,
    name,
    laeuft: (s) => s.renderer.includes(key),
    wohin: () => 'Ton',
    was: () => was,
    beenden: () => {
      for (const wc of fensterMitTon(key)) sendeAn(wc, Channels.live.onTonBeenden, key)
    }
  }
}

const WEGE: Record<LiveKennung, Weg> = {
  'player:ausgabe': {
    ...PLAYER,
    laeuft: (s) => s.player.ausgabe,
    wohin: () => ausgabeOrt(playerOutputWindow()),
    was: () => null,
    beenden: () => closePlayerOutput()
  },
  'player:ndi': {
    ...PLAYER,
    laeuft: (s) => s.player.ndi,
    wohin: () => 'NDI',
    was: () => sendetAls(getPlayerNdiStatus().config.name),
    beenden: () => stopPlayerNdi()
  },
  'player:stream': {
    ...PLAYER,
    laeuft: (s) => s.player.stream,
    wohin: () => 'Stream',
    was: () => zuschauer(getPlayerStreamStatus().clients),
    beenden: () => stopPlayerStream()
  },
  'timer:ausgabe': {
    ...TIMER,
    laeuft: (s) => s.timer.ausgabe,
    wohin: () => ausgabeOrt(timerOutputWindow()),
    was: () => null,
    beenden: () => closeTimerOutput()
  },
  'timer:ndi': {
    ...TIMER,
    laeuft: (s) => s.timer.ndi,
    wohin: () => 'NDI',
    was: () => sendetAls(getTimerNdiStatus().config.name),
    beenden: () => stopTimerNdi()
  },
  'timer:stream': {
    ...TIMER,
    laeuft: (s) => s.timer.stream,
    wohin: () => 'Stream',
    was: () => zuschauer(getTimerStreamStatus().clients),
    beenden: () => stopTimerStream()
  },
  'testbild:ausgabe': {
    werkzeug: 'test-patterns',
    name: 'Testbild',
    laeuft: (s) => s.testbild,
    wohin: () => ausgabeOrt(patternWindow()),
    was: testbild,
    beenden: () => closePattern()
  },
  'testton:ton': tonWeg('testton', 'tone-generator', 'Testton', 'läuft'),
  'jingle:ton': tonWeg('jingle', 'jingle-player', 'Jingle-Player', 'spielt')
}

/** Was jetzt hinausgeht, frisch gesammelt */
export function jetztLive(s: LaufendStand = laufendStand()): LiveAusgabe[] {
  return LIVE_KENNUNGEN.filter((id) => WEGE[id].laeuft(s)).map((id) => {
    const { werkzeug, name, wohin, was, danach } = WEGE[id]
    return { id, werkzeug, name, wohin: wohin(), was: was(), danach: danach?.() ?? null }
  })
}

let gemeldet: LiveAusgabe[] = []
let melden: (stand: LiveAusgabe[]) => void = () => {}

export function setLiveSink(fn: (stand: LiveAusgabe[]) => void): void {
  melden = fn
}

/** Etwas kann sich geändert haben – gemeldet wird nur, was wirklich anders ist */
export function liveAbgleich(s?: LaufendStand): void {
  const stand = jetztLive(s)
  if (isDeepStrictEqual(stand, gemeldet)) return
  gemeldet = stand
  melden(stand)
}

const kennung = (id: unknown): LiveKennung | undefined => LIVE_KENNUNGEN.find((k) => k === id)

/**
 * Einen Weg beenden, nach dem gefragt wurde. Zwischen Frage und Antwort kann ein anderes Fenster ihn
 * geschlossen oder auf einen anderen Monitor gelegt haben: Geht er inzwischen woandershin, bleibt er
 * offen, und die Antwort ist der Stand von jetzt – danach ist neu zu fragen. Sonst `null`.
 */
export function liveBeenden(id: unknown, wohin: unknown): LiveAusgabe | null {
  const k = kennung(id)
  const jetzt = k && jetztLive().find((a) => a.id === k)
  if (!k || !jetzt) return null
  if (jetzt.wohin !== wohin) return jetzt
  logLine('[live] beendet:', `${jetzt.name} · ${jetzt.wohin}`)
  WEGE[k].beenden()
  return null
}

/** Das Fenster, in dem der Ton entsteht, nach vorn holen */
export function liveZeigen(id: unknown): void {
  const key = id === 'testton:ton' ? 'testton' : id === 'jingle:ton' ? 'jingle' : null
  if (!key) return
  const [wc] = fensterMitTon(key)
  const win = wc && BrowserWindow.fromWebContents(wc)
  if (win) nachVorn(win)
}
