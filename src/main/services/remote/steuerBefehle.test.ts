import { runInNewContext } from 'node:vm'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MediaItem, PlayerState, StageTimerState } from '@shared/types'
import { JINGLE_MOBILE_PAGE } from '../jingle/jingleRemotePage'
import { MOBILE_PAGE } from '../player/remotePage'
import { parsePlayerRemoteCommand } from '../player/remoteCommand'
import { TIMER_MOBILE_PAGE } from '../timer/timerRemotePage'

// Welchen Befehl schickt eine Steuerseite, wenn man einen Knopf antippt? (Paket B17: den
// Zielzustand, den der Knopf zeigt, nie „umschalten“ – sonst dreht ein zweiter Tipp bei trägem
// WLAN den ersten wieder um. Paket B40: Ein doppelter Tipp auf ✕ entfernt nur einen Titel.) Das
// Skript der Seite läuft hier in einer kleinen Nachbildung des Browsers: Elemente zum Antippen,
// `mbVerbindung` liefert den Zustand, `fetch` schreibt mit, die Uhr stellt der Test.

vi.mock('electron', () => ({ app: { getPath: () => '/tmp', isPackaged: false } }))
// Player ohne Datenbank und Einstellungsdatei (wie playerState.test.ts)
const MEDIUM = { id: 'A', kind: 'image', title: 'A', durationSec: null } as unknown as MediaItem
vi.mock('../player/mediaLibrary', () => ({
  getMedia: (id: string) => ({ ...MEDIUM, id, title: id })
}))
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
  eltern: Element | null = null
  handler: Record<string, Handler[]> = {}
  classList = { add: () => {}, remove: () => {} }
  constructor(public tag = 'div') {}
  get innerHTML(): string {
    return ''
  }
  /** Baut die Elemente mit data-Attributen, `disabled` und ihrem eigenen Text nach – genug, um
   *  Knöpfe darin zu lesen und anzutippen */
  set innerHTML(html: string) {
    this.kinder = []
    const offen: Element[] = [this] // das innerste zuerst
    const teile = html.matchAll(/<(\/?)(\w+)([^>]*?)(\/?)>([^<]*)/g)
    for (const [, zu, tag, attribute, leer, text] of teile) {
      if (zu) offen.shift()
      else {
        const e = new Element(tag)
        for (const [, k, v] of attribute.matchAll(/data-([\w-]+)="([^"]*)"/g)) e.dataset[k] = v
        e.disabled = /\sdisabled(?=\s|$)/.test(attribute)
        offen[0].appendChild(e)
        if (!leer) offen.unshift(e)
      }
      offen[0].textContent += text
    }
  }
  addEventListener(art: string, f: Handler): void {
    ;(this.handler[art] ??= []).push(f)
  }
  appendChild(e: Element): void {
    e.eltern = this
    this.kinder.push(e)
  }
  /** Kennt nur, was die Seiten brauchen: 'button' und '[data-…]' */
  closest(sel: string): Element | null {
    const daten = /^\[data-([\w-]+)\]$/.exec(sel)?.[1]
    if (daten ? daten in this.dataset : sel === this.tag) return this
    return this.eltern?.closest(sel) ?? null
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
  /** Die Uhr der Seite (`performance.now`) weiterstellen */
  warten: (ms: number) => void
  /** Der Rechner meldet eine neue Bibliothek, die Seite holt sie sich */
  bibliothek: (ids: string) => Promise<void>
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
  let nachricht: (m: { type: string }) => void = () => {}
  let medien: MediaItem[] = []
  let uhr = 1000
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
    mbVerbindung: (o: {
      onState: (s: unknown) => void
      onMessage?: (m: { type: string }) => void
    }) => {
      zustand = o.onState
      if (o.onMessage) nachricht = o.onMessage
    },
    fetch: (url: string, init?: { body: string }) => {
      if (url === 'api/command' && init) gesendet.push(init.body)
      return Promise.resolve({ json: () => (url === 'api/library' ? medien : []) })
    },
    localStorage: { getItem: () => null, setItem: () => {} },
    confirm: () => true,
    performance: { now: () => uhr },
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
      // danach die Bereiche, die für ihre Knöpfe zuhören: die Eltern (Playlist) und, was die
      // Seite per querySelector holt (.transport)
      const hoeren = [...bereiche.values()]
      for (let x: Element | null = target; x; x = x.eltern) hoeren.push(x)
      for (const x of hoeren) x.handler.click?.forEach((f) => f(e))
    },
    element,
    warten: (ms) => {
      uhr += ms
    },
    bibliothek: async (ids) => {
      medien = ids.split(' ').flatMap((id) => (id ? [{ ...MEDIUM, id, title: id }] : []))
      nachricht({ type: 'library' })
      await new Promise((r) => setImmediate(r)) // die Antwort auf „fetch“ ist verarbeitet
    },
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

describe('Video-Player am Handy: gespeicherte Playlists zählen, was noch da ist (B48)', () => {
  const GESPEICHERT = {
    ...PLAYER,
    savedPlaylists: [
      { name: 'Gala', mediaIds: ['A', 'B', 'A'] },
      { name: 'Pause', mediaIds: ['C', 'D'] }
    ]
  }
  let s: ReturnType<typeof oeffnen>
  /** Name und Zahl je Reiter */
  const reiter = (): string[] =>
    s
      .element('playlists')
      .kinder.map(
        (k) => `${k.textContent} ${k.kinder[0]?.textContent ?? ''}${k.disabled ? ', gesperrt' : ''}`
      )
  const hinweis = (): boolean => s.element('plhint').style.display !== 'none'

  beforeEach(() => {
    s = oeffnen(MOBILE_PAGE)
    s.zustand(GESPEICHERT)
  })

  it('Bibliothek noch nicht geladen: alle zählen voll, keine ist gesperrt', () => {
    expect(reiter()).toEqual(['Gala 3', 'Pause 2'])
    expect(hinweis()).toBe(false)
  })

  it('alles da: nur die Zahl; dasselbe Medium zweimal zählt zweimal', async () => {
    await s.bibliothek('A B C D')
    expect(reiter()).toEqual(['Gala 3', 'Pause 2'])
    expect(hinweis()).toBe(false)
  })

  it('am Rechner gelöscht: Der Reiter zählt weniger, ohne neuen Stand vom Player', async () => {
    await s.bibliothek('A B C D')
    await s.bibliothek('A C D')
    expect(reiter()).toEqual(['Gala 2 von 3', 'Pause 2'])
    s.tippen(s.element('playlists').kinder[0])
    expect(s.befehle()).toEqual([{ type: 'replace', mediaIds: ['A', 'B', 'A'] }])
  })

  it('keines mehr da: gesperrt, die Seite sagt warum, ein Tipp schickt nichts', async () => {
    await s.bibliothek('A B')
    expect(reiter()).toEqual(['Gala 3', 'Pause 0 von 2, gesperrt'])
    expect(hinweis()).toBe(true)
    s.tippen(s.element('playlists').kinder[1])
    expect(s.befehle()).toEqual([])
    // wieder importiert: wieder frei
    await s.bibliothek('A B C')
    expect(reiter()).toEqual(['Gala 3', 'Pause 1 von 2'])
    expect(hinweis()).toBe(false)
  })
})

describe('Video-Player am Handy: ✕ entfernt nur den Titel, auf den getippt wurde (B40)', () => {
  let player: typeof import('../player/playerState')
  let s: ReturnType<typeof oeffnen>

  /** Der Rechner schickt seinen Stand, die Seite zeigt ihn */
  const zeigen = (): void => s.zustand(structuredClone(player.getPlayerState()))
  /** Die Befehle der Seite kommen am Rechner an */
  const ankommen = (): void =>
    s.gesendet.splice(0).forEach((b) => {
      const cmd = parsePlayerRemoteCommand(b)
      if (cmd) player.applyCommand(cmd)
    })
  /** ✕ der Zeile antippen, die gerade an diesem Platz steht – wie ein Finger auf derselben Stelle */
  const x = (zeile: number): void => {
    const knopf = s.element('playlist').kinder[zeile]?.kinder.find((e) => 'remove' in e.dataset)
    if (!knopf) throw new Error(`kein ✕ in Zeile ${zeile + 1}`)
    s.tippen(knopf)
  }
  const liste = (): string =>
    player
      .getPlayerState()
      .playlist.map((m) => m.id)
      .join(' ')
  const laeuft = (): string | undefined => {
    const { playing, playlist, index } = player.getPlayerState()
    return playing ? playlist[index]?.id : undefined
  }
  /** Playlist laden, einen Platz abspielen, Seite öffnen und zeigen – ✕ ist danach frei */
  const starte = (ids: string, laufend: number): void => {
    player.applyCommand({ type: 'replace', mediaIds: ids.split(' ') })
    player.applyCommand({ type: 'goto', index: laufend })
    player.applyCommand({ type: 'play' })
    s = oeffnen(MOBILE_PAGE)
    zeigen()
    s.warten(1000)
  }

  beforeEach(async () => {
    vi.resetModules()
    player = await import('../player/playerState')
  })

  // Abstand der Tipps; die neue Liste kommt erst danach an
  it.each([120, 400])('träges WLAN, zweiter Tipp nach %i ms: nur A ist weg', (abstand) => {
    starte('A B C', 2)
    x(0)
    s.warten(abstand)
    x(0)
    ankommen()
    expect(liste()).toBe('B C')
    expect(laeuft()).toBe('C')
  })

  it.each([50, 150, 299])(
    'schnelles WLAN, zweiter Tipp %i ms nach dem Nachrücken: nur A ist weg',
    (abstand) => {
      starte('A B C', 2)
      x(0)
      ankommen()
      s.warten(30)
      zeigen() // jetzt steht B unter dem Finger
      s.warten(abstand)
      x(0)
      ankommen()
      expect(liste()).toBe('B C')
      expect(laeuft()).toBe('C') // ein gesperrtes ✕ ist auch kein Tipp auf die Zeile (Sprung)
    }
  )

  it('der laufende Titel: Danach läuft B, der zweite Tipp springt nicht noch einmal weiter', () => {
    for (const nachgerueckt of [false, true]) {
      starte('A B C', 0)
      x(0)
      if (nachgerueckt) {
        ankommen()
        zeigen()
      }
      s.warten(120)
      x(0)
      ankommen()
      expect(liste()).toBe('B C')
      expect(laeuft()).toBe('B')
    }
  })

  it('dasselbe Medium zweimal hintereinander: ein Doppeltipp nimmt nur eines weg', () => {
    for (const nachgerueckt of [false, true]) {
      starte('A A B', 2)
      x(0)
      if (nachgerueckt) {
        ankommen()
        zeigen()
      }
      s.warten(120)
      x(0)
      ankommen()
      expect(liste()).toBe('A B')
    }
  })

  it('am Rechner derweil umsortiert: Steht an dem Platz ein anderer Titel, bleibt er', () => {
    starte('A B C', 2)
    player.applyCommand({ type: 'move', from: 0, to: 2 })
    x(0) // das Handy zeigt dort noch A
    ankommen()
    expect(liste()).toBe('B C A')
  })

  it('nach 0,3 s geht es weiter: mehrere Titel nacheinander', () => {
    starte('A B C', 2)
    for (const rest of ['B C', 'C']) {
      x(0)
      ankommen()
      zeigen()
      expect(liste()).toBe(rest)
      s.warten(300)
    }
  })

  it('ein neuer Stand mit derselben Liste (Lautstärke, Zufall …) sperrt ✕ nicht', () => {
    starte('A B C', 2)
    player.applyCommand({ type: 'setVolume', volume: 0.4 })
    zeigen()
    x(0)
    ankommen()
    expect(liste()).toBe('B C')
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
