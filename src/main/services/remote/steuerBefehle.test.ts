import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PlayerState, StageTimerState } from '@shared/types'
import { JINGLE_MOBILE_PAGE } from '../jingle/jingleRemotePage'
import { MOBILE_PAGE } from '../player/remotePage'
import { parsePlayerRemoteCommand } from '../player/remoteCommand'
import { TIMER_MOBILE_PAGE } from '../timer/timerRemotePage'
import { MEDIUM, oeffnen, type Element, type Seite } from './testSeite'

// Welchen Befehl schickt eine Steuerseite, wenn man einen Knopf antippt? (Paket B17: den
// Zielzustand, den der Knopf zeigt, nie „umschalten“ – sonst dreht ein zweiter Tipp bei trägem
// WLAN den ersten wieder um. Paket B68: Ist das WLAN schnell, zeigt er beim zweiten Tipp schon das
// Gegenteil – der zählt deshalb kurz nicht. Paket B40: Ein doppelter Tipp auf ✕ entfernt nur einen
// Titel.) Das Skript der Seite läuft hier in einer kleinen Nachbildung des Browsers (testSeite.ts).

vi.mock('electron', () => ({ app: { getPath: () => '/tmp', isPackaged: false } }))
// Player ohne Datenbank und Einstellungsdatei (wie playerState.test.ts)
vi.mock('../player/mediaLibrary', () => ({
  getMedia: (id: string) => ({ ...MEDIUM, id, title: id })
}))
vi.mock('../store', () => ({
  getSettings: () => ({ player: { imageDurationSec: 10, transition: 'cut', transitionMs: 500 } }),
  setSettings: () => {}
}))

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

/** Jingle-Bank; `arten` sagt je Pad (p1, p2 …), ob es im Modus „Toggle“ steht */
const bank = (arten: boolean[], playing: string[] = []): Record<string, unknown> => ({
  connected: true,
  bankName: 'Bank',
  columns: 2,
  pads: arten.map((toggle, i) => ({
    ...{ id: `p${i + 1}`, label: 'Tusch', color: '#fff', loaded: true },
    toggle
  })),
  playing
})

describe('Doppelter Tipp im schnellen WLAN: Der zweite nimmt den ersten nicht zurück (B68)', () => {
  interface Knopf {
    seite: string
    stand: (an: boolean) => unknown
    knopf: (s: Seite) => string | Element
    befehl: (an: boolean) => unknown
  }
  const TIMER = {
    ...{ current: 0, remainingSec: 300, warnSec: 60, alertSec: 30, message: null },
    ...{ pausiert: false, displayMode: 'timer' },
    segments: [{ id: 'a', speaker: 'Anna', title: 'Keynote', durationSec: 300 }]
  }
  const KNOEPFE: [string, Knopf][] = [
    [
      'Player, Play/Pause',
      {
        seite: MOBILE_PAGE,
        stand: (playing) => ({ ...PLAYER, playing }),
        knopf: () => 'play',
        befehl: (an) => ({ type: an ? 'play' : 'pause' })
      }
    ],
    [
      'Stage-Timer, Start/Pause',
      {
        seite: TIMER_MOBILE_PAGE,
        stand: (running) => ({ ...TIMER, running }),
        knopf: () => 'toggle',
        befehl: (an) => ({ type: an ? 'start' : 'pause' })
      }
    ],
    [
      'Jingle-Pad im Modus „Toggle“',
      {
        seite: JINGLE_MOBILE_PAGE,
        stand: (an) => bank([true], an ? ['p1'] : []),
        knopf: (s) => s.element('grid').kinder[0],
        befehl: (playing) => ({ type: 'setPlaying', padId: 'p1', playing })
      }
    ]
  ]

  describe.each(KNOEPFE)('%s', (_name, k) => {
    /** Ein Tipp, und nach 30 ms ist der neue Stand da: Der Knopf zeigt sein Gegenteil */
    const getippt = (lief: boolean): Seite => {
      const s = oeffnen(k.seite)
      s.zustand(k.stand(lief))
      s.tippen(k.knopf(s))
      s.warten(30)
      s.zustand(k.stand(!lief))
      return s
    }

    it.each([50, 150, 299])('zweiter Tipp nach %i ms zählt nicht', (abstand) => {
      for (const lief of [false, true]) {
        const s = getippt(lief)
        s.warten(abstand - 30)
        s.tippen(k.knopf(s))
        expect(s.befehle()).toEqual([k.befehl(!lief)])
      }
    })

    it('nach 0,3 s gilt er dem, was der Knopf jetzt zeigt', () => {
      for (const lief of [false, true]) {
        const s = getippt(lief)
        s.warten(270)
        s.tippen(k.knopf(s))
        expect(s.befehle()).toEqual([k.befehl(!lief), k.befehl(lief)])
      }
    })

    it('hängt die Seite, zählt die Zeit des Tipps und nicht die der Verarbeitung (B52)', () => {
      const s = getippt(false)
      s.warten(500)
      s.tippen(k.knopf(s), 400)
      expect(s.befehle()).toEqual([k.befehl(true)])
    })

    it('ein Tipp vor dem ersten Stand bewirkt nichts und sperrt nichts', () => {
      const s = oeffnen(k.seite)
      const knopf = k.knopf(s)
      if (knopf) s.tippen(knopf)
      s.zustand(k.stand(false))
      s.tippen(k.knopf(s))
      expect(s.befehle()).toEqual([k.befehl(true)])
    })
  })

  it('gesperrt ist nur der angetippte Knopf', () => {
    const player = oeffnen(MOBILE_PAGE)
    player.zustand(PLAYER)
    for (const knopf of ['play', 'next', 'next']) player.tippen(knopf)
    expect(player.befehle()).toEqual([{ type: 'play' }, { type: 'next' }, { type: 'next' }])

    const timer = oeffnen(TIMER_MOBILE_PAGE)
    timer.zustand({ ...TIMER, running: false })
    for (const knopf of ['toggle', 'plus', 'plus']) timer.tippen(knopf)
    const minute = { type: 'adjust', deltaSec: 60 }
    expect(timer.befehle()).toEqual([{ type: 'start' }, minute, minute])

    const jingles = oeffnen(JINGLE_MOBILE_PAGE)
    jingles.zustand(bank([true, true]))
    for (const pad of jingles.element('grid').kinder) jingles.tippen(pad)
    expect(jingles.befehle()).toEqual(
      ['p1', 'p2'].map((padId) => ({ type: 'setPlaying', padId, playing: true }))
    )
  })

  it('Play startet die angesehene Playlist: Der zweite Tipp hält sie nicht gleich an', () => {
    const s = oeffnen(MOBILE_PAGE)
    const leer = { ...PLAYER, index: -1, playlist: [], playlistName: null }
    const savedPlaylists = [{ name: 'Gala', mediaIds: ['A'] }]
    s.zustand({ ...leer, savedPlaylists })
    return s.bibliothek('A').then(() => {
      s.tippen(s.element('playlists').kinder[1])
      s.tippen('play')
      s.warten(30)
      s.zustand({ ...PLAYER, playing: true, playlistName: 'Gala', savedPlaylists })
      s.warten(120)
      s.tippen('play')
      expect(s.befehle()).toEqual([{ type: 'replace', mediaIds: ['A'], name: 'Gala', index: 0 }])
    })
  })
})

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
    s.warten(300) // der neue Stand ist noch nicht da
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
    s.warten(1000)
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

  it('träges WLAN, zweimal tippen: Der Player spielt', async () => {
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

    // Beide Befehle gehen hinaus, bevor der neue Stand da ist
    const s = oeffnen(MOBILE_PAGE)
    for (const spielt of [true, false]) {
      s.zustand(structuredClone(stand()))
      s.warten(1000)
      s.tippen('play')
      s.warten(400)
      s.tippen('play')
      expect(s.gesendet).toHaveLength(2)
      s.gesendet.splice(0).forEach(befehl)
      expect(stand().playing).toBe(spielt)
    }
  })
})

describe('Video-Player am Handy: Playlist ansehen, ohne sie zu starten (B64)', () => {
  const GALA = { name: 'Gala', mediaIds: ['A', 'B', 'A'] }
  const PAUSE = { name: 'Pause', mediaIds: ['C', 'D'] }
  const titel = (ids: string): unknown[] =>
    ids.split(' ').flatMap((id) => (id ? [{ ...MEDIUM, id, title: id }] : []))
  /** „Gala“ läuft */
  const STAND = {
    ...PLAYER,
    playing: true,
    playlist: titel('A B A'),
    playlistName: 'Gala' as string | null,
    savedPlaylists: [GALA, PAUSE]
  }
  let s: ReturnType<typeof oeffnen>
  /** Name und Zahl je Reiter: ▶ läuft, [ ] ist offen, – hat nichts mehr zum Starten */
  const reiter = (): string[] =>
    s.element('playlists').kinder.map((k) => {
      const klassen = k.className.split(' ')
      const zahl = k.kinder.find((x) => x.className === 'n')?.textContent ?? ''
      const text = `${k.kinder.some((x) => x.tag === 'svg') ? '▶ ' : ''}${k.textContent} ${zahl}`
      return `${klassen.includes('offen') ? `[${text}]` : text}${klassen.includes('weg') ? ' –' : ''}`
    })
  const tippeReiter = (i: number): void => s.tippen(s.element('playlists').kinder[i])
  const zeilen = (): string[] =>
    s.element('playlist').kinder.map((z) => z.kinder.find((k) => k.className === 't')!.textContent)
  const wand = (): string => s.element('wandtext').textContent
  /** Knopf „Starten“: fehlt, gesperrt oder frei */
  const starten = (): string =>
    s.element('starten').style.display === 'none'
      ? 'fehlt'
      : s.element('starten').disabled
        ? 'gesperrt'
        : 'frei'

  beforeEach(async () => {
    s = oeffnen(MOBILE_PAGE)
    s.zustand(STAND)
    await s.bibliothek('A B C D')
  })

  it('ein Tipp auf einen Reiter zeigt die Playlist und schickt nichts', () => {
    expect(reiter()).toEqual(['[▶ Gala 3]', 'Pause 2'])
    expect([wand(), starten()]).toEqual(['Auf der Wand: Gala', 'fehlt'])
    tippeReiter(1)
    expect(reiter()).toEqual(['▶ Gala 3', '[Pause 2]'])
    expect(zeilen()).toEqual(['1. C', '2. D'])
    expect([wand(), starten()]).toEqual(['Nicht auf der Wand. Es läuft: Gala', 'frei'])
    // der Kopf zeigt weiter, was läuft
    expect(s.element('title').textContent).toBe('A')
    tippeReiter(0)
    expect(zeilen()).toEqual(['1. A', '2. B', '3. A'])
    expect(s.befehle()).toEqual([])
  })

  it('„Starten“ beginnt vorn, ein Tipp auf einen Titel ab dort; danach folgt die Liste der Wand', () => {
    tippeReiter(1)
    s.tippen('starten')
    s.tippen(s.element('playlist').kinder[1])
    const start = { type: 'replace', mediaIds: ['C', 'D'], name: 'Pause' }
    expect(s.befehle()).toEqual([
      { ...start, index: 0 },
      { ...start, index: 1 }
    ])
    expect(s.gesendet.map(parsePlayerRemoteCommand)).toEqual(s.befehle())
    s.zustand({ ...STAND, playlist: titel('C D'), playlistName: 'Pause' })
    expect(reiter()).toEqual(['Gala 3', '[▶ Pause 2]'])
    expect(starten()).toBe('fehlt')
    // Wechselt der Rechner, wechselt sie mit
    s.zustand(STAND)
    expect(reiter()).toEqual(['[▶ Gala 3]', 'Pause 2'])
  })

  it('aus der Pause startet ein Tipp auf einen Reiter nichts, und Play gilt der Wand', () => {
    s.zustand({ ...STAND, playing: false })
    tippeReiter(1)
    expect(wand()).toBe('Nicht auf der Wand. Angehalten: Gala')
    s.tippen('play')
    expect(s.befehle()).toEqual([{ type: 'play' }])
  })

  it('läuft nichts, startet Play die angesehene', () => {
    s.zustand({ ...STAND, playing: false, index: -1, playlist: [], playlistName: null })
    expect(reiter()).toEqual(['[Ohne Namen 0]', 'Gala 3', 'Pause 2'])
    expect(wand()).toBe('Nichts auf der Wand')
    tippeReiter(2)
    expect(wand()).toBe('Nicht auf der Wand. Es läuft nichts')
    s.tippen('play')
    expect(s.befehle()).toEqual([
      { type: 'replace', mediaIds: ['C', 'D'], name: 'Pause', index: 0 }
    ])
  })

  it('ohne Namen zusammengestellt: eigener Reiter, über den man zurückkommt', () => {
    s.zustand({ ...STAND, playlist: titel('D'), playlistName: null })
    expect(reiter()).toEqual(['[▶ Ohne Namen 1]', 'Gala 3', 'Pause 2'])
    tippeReiter(1)
    expect(wand()).toBe('Nicht auf der Wand. Es läuft: Ohne Namen')
    tippeReiter(0)
    expect(zeilen()).toEqual(['1. D'])
  })

  it('ein Medium antippen: Es kommt in die laufende, und die Liste zeigt sie wieder', () => {
    tippeReiter(1)
    s.tippen(s.element('library').kinder[3])
    expect(s.befehle()).toEqual([{ type: 'add', mediaIds: ['D'] }])
    expect(reiter()).toEqual(['[▶ Gala 3]', 'Pause 2'])
  })

  it('die angesehene wird am Rechner gelöscht: Die Liste zeigt wieder die laufende', () => {
    tippeReiter(1)
    s.zustand({ ...STAND, savedPlaylists: [GALA] })
    expect(reiter()).toEqual(['[▶ Gala 3]'])
    expect(zeilen()).toHaveLength(3)
  })

  it('ohne gespeicherte Playlists keine Reiter und keine Zeile', () => {
    s.zustand({ ...STAND, savedPlaylists: [] })
    expect(s.element('plwrap').style.display).toBe('none')
    expect(s.element('wand').style.display).toBe('none')
  })

  // Gelöschte Medien (B48)
  it('Bibliothek noch nicht geladen: Alle zählen voll, gestartet wird erst danach', () => {
    s = oeffnen(MOBILE_PAGE)
    s.zustand(STAND)
    tippeReiter(1)
    expect(reiter()).toEqual(['▶ Gala 3', '[Pause 2]'])
    expect(zeilen()).toEqual([])
    expect(starten()).toBe('gesperrt')
  })

  it('am Rechner gelöscht: Der Reiter zählt weniger, der Titel fehlt, der Platz stimmt', async () => {
    tippeReiter(1)
    await s.bibliothek('A B D')
    expect(reiter()).toEqual(['▶ Gala 3', '[Pause 1 von 2]'])
    expect(zeilen()).toEqual(['1. D'])
    s.tippen(s.element('playlist').kinder[0])
    expect(s.befehle()).toEqual([
      { type: 'replace', mediaIds: ['C', 'D'], name: 'Pause', index: 1 }
    ])
  })

  it('keines mehr da: ansehen geht, starten nicht', async () => {
    await s.bibliothek('A B')
    expect(reiter()).toEqual(['[▶ Gala 3]', 'Pause 0 von 2 –'])
    tippeReiter(1)
    expect(starten()).toBe('gesperrt')
    expect(s.element('playlist').kinder[0].textContent).toMatch(/gelöscht/)
    s.zustand({ ...STAND, playing: false, index: -1, playlist: [], playlistName: null })
    s.tippen('play')
    expect(s.befehle()).toEqual([])
    // wieder importiert: wieder frei
    await s.bibliothek('A B C')
    expect(starten()).toBe('frei')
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
    s.warten(400) // der neue Stand ist noch nicht da
    s.tippen('toggle')
    expect(s.befehle()).toEqual([{ type: 'start' }, { type: 'start' }])
    s.gesendet.splice(0).forEach(befehl)
    expect(timer.getTimerState().running).toBe(true)

    s.zustand(stand())
    expect(s.element('toggle').textContent).toBe('Pause')
    s.warten(1000)
    s.tippen('toggle')
    s.warten(400)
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
  it('Pad im Modus „Toggle“, träges WLAN: zweimal tippen startet, statt gleich wieder zu stoppen', () => {
    const s = oeffnen(JINGLE_MOBILE_PAGE)
    s.zustand(bank([true]))
    s.tippen(s.element('grid').kinder[0])
    s.warten(400)
    s.tippen(s.element('grid').kinder[0])
    const an = { type: 'setPlaying', padId: 'p1', playing: true }
    expect(s.befehle()).toEqual([an, an])
  })

  it('Pad im Modus „Toggle“, das läuft: Tippen stoppt', () => {
    const s = oeffnen(JINGLE_MOBILE_PAGE)
    s.zustand(bank([true], ['p1']))
    s.tippen(s.element('grid').kinder[0])
    expect(s.befehle()).toEqual([{ type: 'setPlaying', padId: 'p1', playing: false }])
  })

  it('Pad im Modus „One-Shot“ spielt bei jedem Tipp von vorn, auch wenn es läuft und gleich danach', () => {
    const s = oeffnen(JINGLE_MOBILE_PAGE)
    s.zustand(bank([false], ['p1']))
    for (let i = 0; i < 3; i++) {
      s.tippen(s.element('grid').kinder[0])
      s.warten(80)
    }
    expect(s.befehle()).toEqual(Array(3).fill({ type: 'trigger', padId: 'p1' }))
  })
})
