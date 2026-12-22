import { runInNewContext } from 'node:vm'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MediaItem, PlayerState, StageTimerState } from '@shared/types'
import { JINGLE_MOBILE_PAGE } from '../jingle/jingleRemotePage'
import { MOBILE_PAGE } from '../player/remotePage'
import { parsePlayerRemoteCommand } from '../player/remoteCommand'
import { TIMER_MOBILE_PAGE } from '../timer/timerRemotePage'

// Welchen Befehl schickt eine Steuerseite, wenn man einen Knopf antippt? (Paket B17: den
// Zielzustand, den der Knopf zeigt, nie „umschalten“ – sonst dreht ein zweiter Tipp bei trägem
// WLAN den ersten wieder um.) Das Skript der Seite läuft hier in einer kleinen Nachbildung des
// Browsers: Elemente zum Antippen, `mbVerbindung` liefert den Zustand, `fetch` schreibt mit.

vi.mock('electron', () => ({ app: { getPath: () => '/tmp', isPackaged: false } }))
// Player ohne Datenbank und Einstellungsdatei (wie playerState.test.ts)
const MEDIUM = { id: 'A', kind: 'image', title: 'A', durationSec: null } as unknown as MediaItem
vi.mock('../player/mediaLibrary', () => ({ getMedia: () => MEDIUM }))
vi.mock('../store', () => ({
  getSettings: () => ({ player: { imageDurationSec: 10, transition: 'cut', transitionMs: 500 } }),
  setSettings: () => {}
}))

type Handler = (e: unknown) => void

class Element {
  dataset: Record<string, string> = {}
  style: Record<string, string> = {}
  className = ''
  textContent = ''
  value = ''
  disabled = false
  onclick: Handler | null = null
  kinder: Element[] = []
  handler: Record<string, Handler[]> = {}
  classList = { add: () => {}, remove: () => {} }
  constructor(public tag = 'div') {}
  get innerHTML(): string {
    return ''
  }
  set innerHTML(_html: string) {
    this.kinder = []
  }
  addEventListener(art: string, f: Handler): void {
    ;(this.handler[art] ??= []).push(f)
  }
  appendChild(e: Element): void {
    this.kinder.push(e)
  }
  /** Kennt nur, was die Seiten brauchen: 'button' und '[data-…]', ohne Eltern */
  closest(sel: string): Element | null {
    const daten = /^\[data-([\w-]+)\]$/.exec(sel)?.[1]
    return (daten ? daten in this.dataset : sel === this.tag) ? this : null
  }
  getAttribute(name: string): string | null {
    return this.dataset[name.replace(/^data-/, '')] ?? null
  }
}

/** Öffnet eine Steuerseite; `zustand()` ist der Stand vom Server, `gesendet` die Befehle. */
function oeffnen(html: string): {
  zustand: (s: unknown) => void
  tippen: (ziel: string | Element) => void
  element: (id: string) => Element
  gesendet: string[]
  befehle: () => unknown[]
} {
  const js = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map((m) => m[1])
    .find((s) => s.includes('mbVerbindung({'))
  if (!js) throw new Error('Skript der Seite nicht gefunden')

  const ids = new Map<string, Element>()
  const element = (id: string): Element => {
    let e = ids.get(id)
    if (!e) {
      // Tag und data-Attribute wie im HTML der Seite
      const tag = new RegExp(`<(\\w+)[^>]*\\sid="${id}"[^>]*>`).exec(html)
      e = new Element(tag?.[1])
      for (const [, k, v] of (tag?.[0] ?? '').matchAll(/data-([\w-]+)="([^"]*)"/g)) e.dataset[k] = v
      ids.set(id, e)
    }
    return e
  }
  const bereiche = new Map<string, Element>()
  const gesendet: string[] = []
  let zustand: (s: unknown) => void = () => {}
  runInNewContext(js, {
    document: {
      body: new Element('body'),
      getElementById: element,
      createElement: (tag: string) => new Element(tag),
      querySelector: (sel: string) => {
        if (!bereiche.has(sel)) bereiche.set(sel, new Element())
        return bereiche.get(sel)
      }
    },
    mbVerbindung: (o: { onState: (s: unknown) => void }) => {
      zustand = o.onState
    },
    fetch: (url: string, init?: { body: string }) => {
      if (url === 'api/command' && init) gesendet.push(init.body)
      return Promise.resolve({ json: () => [] })
    },
    localStorage: { getItem: () => null, setItem: () => {} },
    confirm: () => true,
    setInterval: () => 0,
    setTimeout: () => 0
  })
  return {
    zustand: (s) => zustand(s),
    tippen: (ziel) => {
      const target = typeof ziel === 'string' ? element(ziel) : ziel
      const e = { target, stopPropagation: () => {} }
      // ein gesperrter Knopf löst im Browser nichts aus
      if (target.disabled) return
      target.onclick?.(e)
      // danach die Bereiche, die für ihre Knöpfe zuhören (z. B. .transport)
      for (const x of [target, ...bereiche.values()]) x.handler.click?.forEach((f) => f(e))
    },
    element,
    gesendet,
    befehle: () => gesendet.map((b) => JSON.parse(b) as unknown)
  }
}

const PLAYER = {
  playing: false,
  index: 0,
  playlist: [{ ...MEDIUM, width: 1920, height: 1080, fitMode: 'blur' }],
  positionSec: 0,
  durationSec: 0,
  loop: 'all',
  shuffle: false,
  muted: false,
  volume: 1,
  transition: 'cut'
}

describe('Video-Player am Handy: jeder Knopf schickt, was er zeigt', () => {
  it.each([
    ['Play', { playing: false }, 'play', { type: 'play' }],
    ['Pause', { playing: true }, 'play', { type: 'pause' }],
    ['Zufall an', { shuffle: false }, 'shuffle', { type: 'setShuffle', shuffle: true }],
    ['Zufall aus', { shuffle: true }, 'shuffle', { type: 'setShuffle', shuffle: false }],
    ['Stumm', { muted: false }, 'mute', { type: 'setMuted', muted: true }],
    ['Ton an', { muted: true }, 'mute', { type: 'setMuted', muted: false }],
    ['Schleife: Alle → Eines', { loop: 'all' }, 'loop', { type: 'setLoop', loop: 'one' }],
    ['Schleife: Eines → Aus', { loop: 'one' }, 'loop', { type: 'setLoop', loop: 'none' }],
    ['Schleife: Aus → Alle', { loop: 'none' }, 'loop', { type: 'setLoop', loop: 'all' }]
  ])('%s – auch beim zweiten Tipp derselbe Befehl', (_name, stand, knopf, befehl) => {
    const s = oeffnen(MOBILE_PAGE)
    s.zustand({ ...PLAYER, ...stand })
    s.tippen(knopf)
    s.tippen(knopf)
    expect(s.befehle()).toEqual([befehl, befehl])
    // und der Server nimmt ihn an
    expect(parsePlayerRemoteCommand(s.gesendet[0])).toEqual(befehl)
  })

  it('folgt dem Zustand: nach „spielt“ schickt derselbe Knopf Pause', () => {
    const s = oeffnen(MOBILE_PAGE)
    s.zustand({ ...PLAYER, playing: false })
    s.tippen('play')
    s.zustand({ ...PLAYER, playing: true })
    s.tippen('play')
    expect(s.befehle()).toEqual([{ type: 'play' }, { type: 'pause' }])
  })

  it('Weiter und Zurück bleiben, wie sie sind (zweimal tippen heißt zwei Titel)', () => {
    const s = oeffnen(MOBILE_PAGE)
    s.zustand(PLAYER)
    s.tippen('next')
    s.tippen('next')
    s.tippen('prev')
    expect(s.befehle()).toEqual([{ type: 'next' }, { type: 'next' }, { type: 'prev' }])
  })

  it('vor dem ersten Stand schicken die Knöpfe nichts – was sie bewirken, ist unbekannt', () => {
    const s = oeffnen(MOBILE_PAGE)
    for (const knopf of ['play', 'loop', 'shuffle', 'mute']) s.tippen(knopf)
    expect(s.befehle()).toEqual([])
  })

  it('zweimal schnell tippen: Der Player spielt', async () => {
    const player = await import('../player/playerState')
    const befehl = (b: string): void => {
      const cmd = parsePlayerRemoteCommand(b)
      if (cmd) player.applyCommand(cmd)
    }
    const stand = (): PlayerState => player.getPlayerState()
    player.applyCommand({ type: 'add', mediaIds: ['A'] })
    player.applyCommand({ type: 'goto', index: 0 })
    player.applyCommand({ type: 'pause' })
    expect(stand().playing).toBe(false)

    const s = oeffnen(MOBILE_PAGE)
    s.zustand(structuredClone(stand()))
    s.tippen('play')
    s.tippen('play')
    s.gesendet.splice(0).forEach(befehl)
    expect(stand().playing).toBe(true)

    // ebenso zurück: zweimal auf „Pause“ hält an
    s.zustand(structuredClone(stand()))
    s.tippen('play')
    s.tippen('play')
    s.gesendet.splice(0).forEach(befehl)
    expect(stand().playing).toBe(false)
  })
})

describe('Stage-Timer am Handy: jeder Knopf schickt, was er zeigt', () => {
  let timer: typeof import('../timer/stageTimer')
  let parse: typeof import('../timer/timerRemoteServer').parseTimerCommand
  const stand = (): StageTimerState => structuredClone(timer.getTimerState())
  const befehl = (b: string): void => {
    const cmd = parse(b)
    if (cmd) timer.applyTimerCommand(cmd)
  }

  beforeEach(async () => {
    vi.resetModules()
    timer = await import('../timer/stageTimer')
    parse = (await import('../timer/timerRemoteServer')).parseTimerCommand
    timer.applyTimerCommand({
      type: 'setSegments',
      segments: [{ id: 'a', speaker: 'Anna', title: 'Keynote', durationSec: 300 }]
    })
    return () => timer.disposeTimer()
  })

  it('„Start“ schickt start, „Pause“ schickt pause – auch beim zweiten Tipp', () => {
    const s = oeffnen(TIMER_MOBILE_PAGE)
    s.zustand(stand())
    expect(s.element('toggle').textContent).toBe('Start')
    s.tippen('toggle')
    s.tippen('toggle')
    expect(s.befehle()).toEqual([{ type: 'start' }, { type: 'start' }])
    s.gesendet.splice(0).forEach(befehl)
    expect(timer.getTimerState().running).toBe(true)

    s.zustand(stand())
    expect(s.element('toggle').textContent).toBe('Pause')
    s.tippen('toggle')
    s.tippen('toggle')
    expect(s.befehle()).toEqual([{ type: 'pause' }, { type: 'pause' }])
    s.gesendet.splice(0).forEach(befehl)
    // Pause bleibt Pause (Schild auf der Bühne), auch nach dem zweiten Befehl
    expect(timer.getTimerState()).toMatchObject({ running: false, pausiert: true })
  })

  it('vor dem ersten Stand schickt Start nichts', () => {
    const s = oeffnen(TIMER_MOBILE_PAGE)
    s.tippen('toggle')
    expect(s.befehle()).toEqual([])
  })
})

describe('Jingles am Handy: Pads', () => {
  const pad = (toggle: boolean): Record<string, unknown> => ({
    id: 'p1',
    label: 'Tusch',
    color: '#fff',
    loaded: true,
    toggle
  })
  const bank = (toggle: boolean, playing: string[]): Record<string, unknown> => ({
    connected: true,
    bankName: 'Bank',
    columns: 2,
    pads: [pad(toggle)],
    playing
  })

  it('Pad im Modus „Toggle“: zweimal schnell tippen startet, statt gleich wieder zu stoppen', () => {
    const s = oeffnen(JINGLE_MOBILE_PAGE)
    s.zustand(bank(true, []))
    s.tippen(s.element('grid').kinder[0])
    s.tippen(s.element('grid').kinder[0])
    const an = { type: 'setPlaying', padId: 'p1', playing: true }
    expect(s.befehle()).toEqual([an, an])
  })

  it('Pad im Modus „Toggle“, das läuft: Tippen stoppt', () => {
    const s = oeffnen(JINGLE_MOBILE_PAGE)
    s.zustand(bank(true, ['p1']))
    s.tippen(s.element('grid').kinder[0])
    expect(s.befehle()).toEqual([{ type: 'setPlaying', padId: 'p1', playing: false }])
  })

  it('Pad im Modus „One-Shot“ spielt bei jedem Tipp von vorn, auch wenn es läuft', () => {
    const s = oeffnen(JINGLE_MOBILE_PAGE)
    s.zustand(bank(false, ['p1']))
    s.tippen(s.element('grid').kinder[0])
    expect(s.befehle()).toEqual([{ type: 'trigger', padId: 'p1' }])
  })
})
