// „Jetzt live“ (F25) mit den echten Ausgabefenstern von Testbild, Player und Timer; nachgebaut sind
// nur Electrons Fenster und Bildschirme und die Sender (NDI-Modul, Netz).

import { EventEmitter } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { WebContents } from 'electron'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { LiveAusgabe } from '@shared/live'
import { DEFAULT_PATTERN_CONFIG, type MediaItem } from '@shared/types'

const userData = mkdtempSync(join(tmpdir(), 'mottulbox-live-'))
afterAll(() => rmSync(userData, { recursive: true, force: true }))

const MONITORE = [
  { id: 11, bounds: { x: 0, y: 0, width: 1920, height: 1080 } },
  { id: 22, bounds: { x: 1920, y: 0, width: 1920, height: 1080 } },
  { id: 33, bounds: { x: 3840, y: 0, width: 1280, height: 720 } }
].map((m) => ({ ...m, workArea: m.bounds }))

class Fenster extends EventEmitter {
  static alle: Fenster[] = []
  static fromWebContents = (wc: unknown): Fenster | null =>
    Fenster.alle.find((f) => f.webContents === wc) ?? null
  webContents = Object.assign(new EventEmitter(), { send: vi.fn(), setZoomFactor: () => {} })
  lage: { x: number; y: number; width: number; height: number }
  minimiert = false
  aufrufe: string[] = []
  private zu = false
  constructor(o: { x: number; y: number; width: number; height: number }) {
    super()
    this.lage = { x: o.x, y: o.y, width: o.width, height: o.height }
    Fenster.alle.push(this)
  }
  getBounds = (): Fenster['lage'] => this.lage
  isDestroyed = (): boolean => this.zu
  isMinimized = (): boolean => this.minimiert
  restore = (): void => void this.aufrufe.push('restore')
  show = (): void => void this.aufrufe.push('show')
  focus = (): void => void this.aufrufe.push('focus')
  loadFile = async (): Promise<void> => {}
  /** Electron meldet 'closed' erst nach dem Aufruf */
  close = (): void => {
    if (this.zu) return
    this.zu = true
    queueMicrotask(() => this.emit('closed'))
  }
}

vi.mock('electron', () => ({
  app: {
    getPath: () => userData,
    getAppPath: () => userData,
    isPackaged: false,
    on: () => {}
  },
  BrowserWindow: Fenster,
  screen: {
    getAllDisplays: () => MONITORE,
    getPrimaryDisplay: () => MONITORE[0],
    getCursorScreenPoint: () => ({ x: 10, y: 10 }),
    getDisplayNearestPoint: () => MONITORE[0],
    getDisplayMatching: ({ x }: { x: number }) => MONITORE.filter((m) => m.bounds.x <= x).at(-1)
  },
  shell: {},
  powerMonitor: { on: () => {} }
}))
vi.mock('../log', () => ({ logLine: () => {} }))
// Bibliothek ohne Datenbank: Jede Kennung ist ein Medium
vi.mock('../player/mediaLibrary', () => ({
  getMedia: (id: string) => ({ id, title: id, kind: 'video', durationSec: 60 }) as MediaItem
}))

/** Ein Sender, der sich an- und ausschalten lässt; `gefragt` zählt, wie oft jemand den Status las */
const sender = (
  config = {}
): { an: boolean; clients: number; gefragt: number; config: object } => ({
  an: false,
  clients: 0,
  gefragt: 0,
  config
})
const player = { ndi: sender({ name: 'Mottulbox Player' }), stream: sender() }
const timer = { ndi: sender({ name: 'Mottulbox Timer' }), stream: sender() }
const status = (s: ReturnType<typeof sender>): object => {
  s.gefragt++
  return { config: s.config, clients: s.clients }
}
vi.mock('../player/playerNdi', () => ({
  isPlayerNdiRunning: () => player.ndi.an,
  getPlayerNdiStatus: () => status(player.ndi),
  stopPlayerNdi: () => void (player.ndi.an = false)
}))
vi.mock('../player/playerStream', () => ({
  isPlayerStreamRunning: () => player.stream.an,
  getPlayerStreamStatus: () => status(player.stream),
  stopPlayerStream: () => void (player.stream.an = false)
}))
vi.mock('../timer/timerNdi', () => ({
  isTimerNdiRunning: () => timer.ndi.an,
  getTimerNdiStatus: () => status(timer.ndi),
  stopTimerNdi: () => void (timer.ndi.an = false)
}))
vi.mock('../timer/timerStream', () => ({
  isTimerStreamRunning: () => timer.stream.an,
  getTimerStreamStatus: () => status(timer.stream),
  stopTimerStream: () => void (timer.stream.an = false)
}))

const { jetztLive, liveAbgleich, liveBeenden, liveZeigen, setLiveSink } =
  await import('./jetztLive')
const { setRendererAktiv, setRendererAktivSink } = await import('../beenden/laufend')
const { closePattern, openPattern, updatePattern } = await import('../pattern/patternWindow')
const { applyCommand, setPlayerStreamActive } = await import('../player/playerState')
const { closePlayerOutput, openPlayerOutput } = await import('../player/playerWindow')
const { applyTimerCommand } = await import('../timer/stageTimer')
const { closeTimerOutput, openTimerOutput } = await import('../timer/timerWindow')

/** „Video-Player · Monitor 2“ je Eintrag, wie es in der Leiste steht */
const zeilen = (stand = jetztLive()): string[] =>
  stand.map((a) => [a.name, a.wohin, a.was].filter(Boolean).join(' · '))
/** Fenster eines Werkzeugs, in dem Ton läuft */
const werkzeug = (): Fenster => new Fenster({ x: 0, y: 0, width: 400, height: 300 })
const alsWc = (f: Fenster): WebContents => f.webContents as unknown as WebContents
const testbild = {
  ...DEFAULT_PATTERN_CONFIG,
  pattern: 'bars-smpte',
  width: 1920,
  height: 1080
} as const

beforeEach(async () => {
  setLiveSink(() => {})
  setRendererAktivSink(() => {})
  closePattern()
  closePlayerOutput()
  closeTimerOutput()
  for (const f of Fenster.alle) f.webContents.emit('destroyed')
  for (const s of [player.ndi, player.stream, timer.ndi, timer.stream])
    Object.assign(s, { an: false, clients: 0, gefragt: 0 })
  await Promise.resolve()
  Fenster.alle = []
  liveAbgleich()
})

describe('Was gerade hinausgeht', () => {
  it('nichts offen: leer, und nach NDI wird nicht gefragt – das lüde das Modul', () => {
    expect(jetztLive()).toEqual([])
    expect(player.ndi.gefragt + timer.ndi.gefragt).toBe(0)
  })

  it('je Ausgabe ein Eintrag mit Ziel, in fester Reihenfolge – nicht in der des Öffnens', () => {
    openPattern(testbild, 11)
    openTimerOutput(33)
    openPlayerOutput('fenster')
    expect(zeilen()).toEqual([
      'Video-Player · Fenster',
      'Stage-Timer · Monitor 3',
      'Testbild · Monitor 1 · Farbbalken SMPTE · 1920 × 1080'
    ])
    expect(jetztLive().map((a) => a.werkzeug)).toEqual([
      'video-player',
      'stage-timer',
      'test-patterns'
    ])
  })

  it('Monitor abgesteckt: Das Ziel folgt dem Fenster, das Windows verschoben hat', () => {
    openTimerOutput(22)
    expect(zeilen()).toEqual(['Stage-Timer · Monitor 2'])
    Fenster.alle[0].lage = { ...MONITORE[0].bounds }
    expect(zeilen()).toEqual(['Stage-Timer · Monitor 1'])
  })

  it('NDI nennt seine Quelle, der Stream seine Zuschauer', () => {
    Object.assign(player.stream, { an: true })
    timer.ndi.an = true
    Object.assign(timer.stream, { an: true, clients: 1 })
    expect(zeilen()).toEqual([
      'Video-Player · Stream · niemand schaut zu',
      'Stage-Timer · NDI · sendet als „Mottulbox Timer“',
      'Stage-Timer · Stream · 1 Gerät schaut zu'
    ])
    player.stream.clients = 2
    expect(zeilen()[0]).toBe('Video-Player · Stream · 2 Geräte schauen zu')
  })

  it('Ton zählt, solange ein Fenster ihn meldet – geht es zu, ist er weg', () => {
    const [a, b] = [werkzeug(), werkzeug()]
    setRendererAktiv(alsWc(a), 'testton', true)
    setRendererAktiv(alsWc(b), 'jingle', true)
    expect(zeilen()).toEqual(['Testton · Ton · läuft', 'Jingle-Player · Ton · spielt'])
    setRendererAktiv(alsWc(b), 'jingle', false)
    a.webContents.emit('destroyed')
    expect(zeilen()).toEqual([])
  })
})

describe('Melden', () => {
  it('nur, wenn sich etwas ändert: an, anderes Bild, anderer Monitor, zu', () => {
    const gemeldet: string[][] = []
    setLiveSink((stand) => gemeldet.push(zeilen(stand)))
    liveAbgleich()
    expect(gemeldet).toEqual([])

    openPattern(testbild, 22)
    liveAbgleich()
    liveAbgleich()
    updatePattern({ ...testbild, pattern: 'mapping' })
    liveAbgleich()
    openPattern({ ...testbild, pattern: 'mapping' }, 33)
    liveAbgleich()
    closePattern()
    liveAbgleich()
    expect(gemeldet).toEqual([
      ['Testbild · Monitor 2 · Farbbalken SMPTE · 1920 × 1080'],
      ['Testbild · Monitor 2 · Mapping-Testbild · 1920 × 1080'],
      ['Testbild · Monitor 3 · Mapping-Testbild · 1920 × 1080'],
      []
    ])
  })

  it('Ton sofort, auch wenn sein Fenster zugeht', () => {
    const gemeldet: LiveAusgabe[][] = []
    setLiveSink((stand) => gemeldet.push(stand))
    setRendererAktivSink(() => liveAbgleich())
    const f = werkzeug()
    setRendererAktiv(alsWc(f), 'testton', true)
    f.webContents.emit('destroyed')
    expect(gemeldet.map((s) => s.length)).toEqual([1, 0])
  })
})

describe('Beenden', () => {
  it('schließt genau die eine Ausgabe, die anderen bleiben', () => {
    openPlayerOutput(22)
    openTimerOutput(33)
    timer.stream.an = true
    expect(liveBeenden('timer:ausgabe', 'Monitor 3')).toBeNull()
    expect(zeilen()).toEqual([
      'Video-Player · Monitor 2',
      'Stage-Timer · Stream · niemand schaut zu'
    ])
    expect(liveBeenden('timer:stream', 'Stream')).toBeNull()
    expect(liveBeenden('player:ausgabe', 'Monitor 2')).toBeNull()
    expect(jetztLive()).toEqual([])
    expect(Fenster.alle.every((f) => f.isDestroyed())).toBe(true)
  })

  it('gilt nur dem Ziel, nach dem gefragt wurde: inzwischen auf Monitor 3 – bleibt offen', () => {
    openPlayerOutput(22)
    openPlayerOutput(33)
    const jetzt = liveBeenden('player:ausgabe', 'Monitor 2')
    expect(jetzt).toMatchObject({ id: 'player:ausgabe', wohin: 'Monitor 3' })
    expect(zeilen()).toEqual(['Video-Player · Monitor 3'])
    expect(liveBeenden('player:ausgabe', 'Monitor 3')).toBeNull()
    expect(jetztLive()).toEqual([])
  })

  it('schon zu oder unbekannt: nichts passiert', () => {
    openTimerOutput(22)
    expect(liveBeenden('player:ausgabe', 'Monitor 2')).toBeNull()
    for (const fremd of ['constructor', '', null, 3, { id: 'timer:ausgabe' }])
      expect(liveBeenden(fremd, 'Monitor 2')).toBeNull()
    expect(zeilen()).toEqual(['Stage-Timer · Monitor 2'])
  })

  it('Ton endet in dem Fenster, in dem er läuft – kein anderes bekommt etwas', () => {
    const [ton, jingle, still] = [werkzeug(), werkzeug(), werkzeug()]
    setRendererAktiv(alsWc(ton), 'testton', true)
    setRendererAktiv(alsWc(jingle), 'jingle', true)
    setRendererAktiv(alsWc(still), 'testton', false)
    liveBeenden('testton:ton', 'Ton')
    expect(ton.webContents.send.mock.calls).toEqual([['live:tonBeenden', 'testton']])
    expect(jingle.webContents.send).not.toHaveBeenCalled()
    expect(still.webContents.send).not.toHaveBeenCalled()
  })
})

describe('Was danach mit dem Ablauf ist (für die Rückfrage)', () => {
  const danach = (): (string | null)[] => jetztLive().map((a) => a.danach)

  it('der Timer läuft weiter – nur gesagt, wenn er läuft', () => {
    openTimerOutput(22)
    expect(danach()).toEqual([null])
    applyTimerCommand({
      type: 'setSegments',
      segments: [{ id: 'a', speaker: '', title: '', durationSec: 60 }]
    })
    applyTimerCommand({ type: 'start' })
    expect(danach()).toEqual(['Der Timer läuft weiter.'])
    applyTimerCommand({ type: 'resetAll' })
    expect(danach()).toEqual([null])
  })

  it('der Player hält an, wenn er dann nirgends mehr zu sehen ist – und genau dann tut er es', () => {
    openPlayerOutput(22)
    expect(danach()).toEqual([null])
    applyCommand({ type: 'replace', mediaIds: ['A'] })
    applyCommand({ type: 'play' })
    expect(danach()).toEqual(['Der Player hält an.'])

    player.stream.an = true
    setPlayerStreamActive(true)
    expect(danach()).toEqual([null, null])
    liveBeenden('player:ausgabe', 'Monitor 2')
    expect(danach()).toEqual(['Der Player hält an.'])
    player.stream.an = false
    setPlayerStreamActive(false)
    openPlayerOutput(22)
    // angehalten: Zu sagen gibt es nichts mehr
    expect(danach()).toEqual([null])
  })
})

describe('Fenster mit Ton nach vorn holen', () => {
  it('auch aus der Taskleiste; für Ausgaben und ohne Ton passiert nichts', () => {
    const f = werkzeug()
    f.minimiert = true
    liveZeigen('testton:ton')
    expect(f.aufrufe).toEqual([])
    setRendererAktiv(alsWc(f), 'testton', true)
    liveZeigen('testton:ton')
    expect(f.aufrufe).toEqual(['restore', 'show', 'focus'])
    openTimerOutput(22)
    for (const id of ['timer:ausgabe', 'jingle:ton', undefined]) liveZeigen(id)
    expect(Fenster.alle.flatMap((x) => x.aufrufe)).toHaveLength(3)
  })
})
