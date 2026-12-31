// Player-Zustand im main: Wo steht der laufende Eintrag, nachdem die Playlist sich geändert hat?
// Dasselbe Medium darf mehrfach in der Liste stehen – der laufende Platz muss deshalb aus dem
// Befehl folgen, nicht aus der Kennung des Mediums (Paket P6 in docs/PLAN.md). Ebenso der bei
// Zufall vorab gewürfelte Platz für „Danach“ (P7) – und fällt der laufende weg, startet er (P8).
// Ohne Zufall geht es am Ende der Liste weiter wie bei ⏭ (P9).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextIndex } from '@shared/player'
import type { MediaItem, PlayerCommand, PlayerState } from '@shared/types'

// Bibliothek und Einstellungen ersetzen: Der Zustand läuft ohne Datenbank und Electron
const bibliothek = new Map<string, MediaItem>()
vi.mock('./mediaLibrary', () => ({ getMedia: (id: string) => bibliothek.get(id) ?? null }))
vi.mock('../store', () => ({
  getSettings: () => ({
    player: {
      imageDurationSec: 10,
      transition: 'cut',
      transitionMs: 500,
      idlePattern: 'off',
      idleMediaUrl: null,
      idleMediaKind: null,
      wallWidth: 1920,
      wallHeight: 1080
    }
  }),
  setSettings: () => {}
}))

function medium(id: string, title = id): MediaItem {
  return {
    id,
    kind: 'video',
    title,
    originalName: `${id}.mp4`,
    url: `media://library/${id}.mp4`,
    thumbUrl: null,
    width: 1920,
    height: 1080,
    durationSec: 10,
    fitMode: 'blur',
    hasAudio: false,
    sizeBytes: 1,
    sourcePath: null,
    addedAt: 0
  }
}

let player: typeof import('./playerState')

// Jeder Fall mit frischem Zustand (der Zustand lebt im Modul)
beforeEach(async () => {
  bibliothek.clear()
  for (const id of ['A', 'B', 'C', 'D', 'X']) bibliothek.set(id, medium(id))
  vi.resetModules()
  player = await import('./playerState')
})

const befehl = (cmd: PlayerCommand): void => player.applyCommand(cmd)
const zustand = (): PlayerState => player.getPlayerState()

/** Kennungen der Playlist in ihrer Reihenfolge, etwa „B A A“ */
function liste(): string {
  const { playlist } = zustand()
  return playlist.map((m) => m.id).join(' ')
}

/** Playlist laden und Platz `laufend` abspielen */
function starte(ids: string, laufend: number): void {
  befehl({ type: 'replace', mediaIds: ids.split(' ') })
  befehl({ type: 'goto', index: laufend })
  expect(zustand().index).toBe(laufend)
}

describe('gespeicherte Playlist laden, aus der Medien gelöscht sind (B48)', () => {
  it('keines gibt es mehr: Was läuft, läuft weiter', () => {
    starte('A B C', 1)
    const vorher = structuredClone(zustand())
    befehl({ type: 'replace', mediaIds: ['weg', 'auch weg'] })
    expect(zustand()).toEqual(vorher)
  })

  it('ein Teil fehlt: geladen wird, was noch da ist', () => {
    starte('A B C', 1)
    befehl({ type: 'replace', mediaIds: ['weg', 'D', 'X'] })
    expect(liste()).toBe('D X')
    expect(zustand()).toMatchObject({ index: 0, playing: true })
  })

  it('eine leere Playlist leert wie bisher', () => {
    starte('A B C', 1)
    befehl({ type: 'replace', mediaIds: [] })
    expect(zustand()).toMatchObject({ playlist: [], index: -1, playing: false })
  })
})

describe('woher die laufende Playlist kommt, und ab welchem Titel sie startet (B64)', () => {
  const GALA = {
    type: 'replace' as const,
    mediaIds: ['A', 'weg', 'B', 'A', 'C'],
    name: 'Gala'
  }
  const name = (): string | null => zustand().playlistName

  it('ohne Platz vom ersten Titel, auch aus der Pause', () => {
    starte('X D', 1)
    befehl({ type: 'pause' })
    befehl(GALA)
    expect(liste()).toBe('A B A C')
    expect(zustand()).toMatchObject({ playlistName: 'Gala', index: 0, playing: true })
  })

  it.each([
    ['das zweite A, hinter einem gelöschten', 3, 2],
    ['der gelöschte selbst: der nächste danach', 1, 1],
    ['hinter dem Ende: der letzte', 99, 3]
  ])('mit Platz: %s', (_was, index, platz) => {
    befehl({ ...GALA, index })
    expect(zustand()).toMatchObject({ index: platz, playing: true })
  })

  it('der letzte gewählt und gelöscht: der davor statt nichts', () => {
    befehl({ type: 'replace', mediaIds: ['A', 'B', 'weg'], index: 2 })
    expect(zustand()).toMatchObject({ index: 1, playing: true })
  })

  it('umbauen und weiterschalten behält den Namen, eine andere Liste nicht', () => {
    befehl(GALA)
    befehl({ type: 'add', mediaIds: ['D'] })
    befehl({ type: 'move', from: 0, to: 2 })
    befehl({ type: 'remove', index: 0 })
    befehl({ type: 'next' })
    expect(name()).toBe('Gala')
    befehl({ type: 'replace', mediaIds: ['D'] })
    expect(name()).toBeNull()
  })

  it('alles gelöscht: Es läuft weiter, was läuft, auch dem Namen nach', () => {
    befehl(GALA)
    befehl({ type: 'replace', mediaIds: ['weg'], name: 'Pause' })
    expect(name()).toBe('Gala')
  })

  it('gespeichert, umbenannt oder gelöscht: nur der Name ändert sich', () => {
    befehl(GALA)
    const vorher = structuredClone(zustand())
    player.benenneLaufende('Gala 2')
    expect(zustand()).toEqual({ ...vorher, playlistName: 'Gala 2' })
    player.benenneLaufende(null)
    expect(zustand()).toEqual({ ...vorher, playlistName: null })
  })

  it('leer hat keinen Namen: geleert, letzter Titel entfernt, alle Medien gelöscht', () => {
    const leeren: (() => void)[] = [
      () => befehl({ type: 'clear' }),
      () => befehl({ type: 'remove', index: 0 }),
      () => player.dropMediaFromPlaylist('A')
    ]
    for (const leere of leeren) {
      befehl({ type: 'replace', mediaIds: ['A'], name: 'Logo' })
      expect(name()).toBe('Logo')
      leere()
      expect(name()).toBeNull()
    }
  })
})

describe('laufender Eintrag bei doppelten Medien', () => {
  it('verschieben davor: A B A, das zweite A läuft, B nach vorn – Platz 2', () => {
    starte('A B A', 2)
    befehl({ type: 'move', from: 1, to: 0 })
    expect(liste()).toBe('B A A')
    expect(zustand().index).toBe(2)
    // „Danach“ ist wieder der Anfang der Liste, nicht dasselbe A ein zweites Mal
    expect(nextIndex(zustand())).toBe(0)
  })

  it('den laufenden Eintrag selbst verschieben', () => {
    starte('A A B', 1)
    befehl({ type: 'move', from: 1, to: 2 })
    expect(liste()).toBe('A B A')
    expect(zustand().index).toBe(2)
  })

  it('einfügen davor: plus Anzahl', () => {
    starte('A B A', 2)
    befehl({ type: 'add', mediaIds: ['C'], at: 0 })
    expect(liste()).toBe('C A B A')
    expect(zustand().index).toBe(3)
    befehl({ type: 'add', mediaIds: ['C', 'D'], at: 1 })
    expect(liste()).toBe('C C D A B A')
    expect(zustand().index).toBe(5)
  })

  it('einfügen am Platz des laufenden schiebt ihn nach hinten', () => {
    starte('A B A', 2)
    befehl({ type: 'add', mediaIds: ['C'], at: 2 })
    expect(liste()).toBe('A B C A')
    expect(zustand().index).toBe(3)
  })

  it('entfernen davor: minus eins', () => {
    starte('A B A', 2)
    befehl({ type: 'remove', index: 1 })
    expect(liste()).toBe('A A')
    expect(zustand().index).toBe(1)
  })

  it('refreshPlaylist: Eintrag davor fehlt in der Bibliothek', () => {
    starte('A B A', 2)
    bibliothek.delete('B')
    player.refreshPlaylist()
    expect(liste()).toBe('A A')
    expect(zustand().index).toBe(1)
  })

  it('refreshPlaylist: nur ein Eintrag hat sich geändert – der Platz bleibt', () => {
    starte('A B A', 2)
    bibliothek.set('B', medium('B', 'B neu gerechnet'))
    player.refreshPlaylist()
    expect(zustand().playlist[1].title).toBe('B neu gerechnet')
    expect(zustand().index).toBe(2)
  })

  it('dropMediaFromPlaylist: Medium davor aus der Bibliothek gelöscht', () => {
    starte('A B A', 2)
    player.dropMediaFromPlaylist('B')
    expect(liste()).toBe('A A')
    expect(zustand().index).toBe(1)
  })

  it('dropMediaFromPlaylist: das laufende Medium steht auch davor – der folgende rückt nach', () => {
    starte('A X A B C', 2)
    player.dropMediaFromPlaylist('A')
    expect(liste()).toBe('X B C')
    expect(zustand().index).toBe(1)
  })

  it('refreshPlaylist: das laufende Medium fehlt und stand auch davor – der folgende rückt nach', () => {
    starte('A X A B C', 2)
    bibliothek.delete('A')
    player.refreshPlaylist()
    expect(liste()).toBe('X B C')
    expect(zustand().index).toBe(1)
  })
})

describe('laufender Eintrag ohne doppelte Medien', () => {
  it('verschieben von davor nach dahinter und umgekehrt', () => {
    starte('A B C', 1)
    befehl({ type: 'move', from: 0, to: 2 })
    expect(liste()).toBe('B C A')
    expect(zustand().index).toBe(0)
    befehl({ type: 'move', from: 2, to: 0 })
    expect(liste()).toBe('A B C')
    expect(zustand().index).toBe(1)
  })

  it('Änderungen dahinter lassen den Platz stehen', () => {
    starte('A B C D', 1)
    befehl({ type: 'move', from: 3, to: 2 })
    befehl({ type: 'add', mediaIds: ['X'], at: 4 })
    befehl({ type: 'remove', index: 3 })
    expect(liste()).toBe('A B D X')
    expect(zustand().index).toBe(1)
  })

  it('den laufenden entfernen: der folgende rückt nach und startet von vorn', () => {
    starte('A B C', 1)
    const seek = zustand().seekSeq
    befehl({ type: 'remove', index: 1 })
    expect(liste()).toBe('A C')
    expect(zustand().index).toBe(1)
    expect(zustand().seekSeq).toBe(seek + 1)
  })

  it('mit Loop „Eines“ das laufende Medium als letztes gelöscht: der davor wird gewählt', () => {
    starte('A B C', 2)
    befehl({ type: 'setLoop', loop: 'one' }) // sonst „Danach“ wie bei ⏭, siehe unten (P9)
    player.dropMediaFromPlaylist('C')
    expect(liste()).toBe('A B')
    expect(zustand().index).toBe(1)
  })

  it('alles gelöscht: der Player steht', () => {
    starte('A A', 1)
    player.dropMediaFromPlaylist('A')
    expect(liste()).toBe('')
    expect(zustand().index).toBe(-1)
    expect(zustand().playing).toBe(false)
  })

  it('ohne laufenden Eintrag bleibt nichts gewählt', () => {
    starte('A B C', 2)
    befehl({ type: 'setLoop', loop: 'none' })
    befehl({ type: 'next' }) // hinter dem letzten: nichts mehr gewählt
    expect(zustand().index).toBe(-1)
    befehl({ type: 'move', from: 0, to: 2 })
    befehl({ type: 'remove', index: 0 })
    player.dropMediaFromPlaylist('C')
    expect(liste()).toBe('A')
    expect(zustand().index).toBe(-1)
  })
})

// Fällt ohne Zufall der letzte, laufende Eintrag weg, gibt es keinen, der nachrückt. Dann startete
// der Eintrag davor, obwohl Bühne und Playlist etwas anderes als „Danach“ zeigten: mit Loop „Alle“
// den ersten (die Ausgabe hatte ihn schon vorgeladen), mit Loop „Aus“ „Ende“. Jetzt geht es weiter
// wie bei ⏭ (P9, Entscheidung vom 15.11.2026).
describe('✕ vom Handy nennt das Medium (B40)', () => {
  it('steht es an dem Platz, geht genau dieser Eintrag – auch wenn es davor noch einmal steht', () => {
    starte('A B A', 1)
    befehl({ type: 'remove', index: 2, mediaId: 'A' })
    expect(liste()).toBe('A B')
    expect(zustand().index).toBe(1)
  })

  it('steht dort ein anderes, bleibt alles, wie es ist – auch der laufende startet nicht neu', () => {
    starte('A B C', 0)
    const vorher = structuredClone(zustand())
    befehl({ type: 'remove', index: 0, mediaId: 'B' })
    befehl({ type: 'remove', index: 3, mediaId: 'A' })
    expect(zustand()).toEqual(vorher)
  })
})

describe('ohne Zufall: der letzte, laufende Eintrag fällt weg – weiter wie bei ⏭', () => {
  /** „Danach“, wie Bühne und Playlist es zeigen: Platz und Kennung, „Ende“ ohne */
  function danach(): string {
    const i = nextIndex(zustand())
    return i < 0 ? 'Ende' : `${i} ${zustand().playlist[i].id}`
  }

  it('Loop „Alle“: ✕ an D startet A, den „Danach“ angekündigt hat', () => {
    starte('A B C D', 3)
    expect(zustand().loop).toBe('all') // ab Werk
    expect(danach()).toBe('0 A')
    const seek = zustand().seekSeq
    befehl({ type: 'remove', index: 3 })
    expect(liste()).toBe('A B C')
    expect(zustand().index).toBe(0)
    expect(zustand().playing).toBe(true)
    expect(zustand().seekSeq).toBe(seek + 1) // die Ausgabe startet A von vorn
    expect(danach()).toBe('1 B')
  })

  it('Loop „Aus“: ✕ an D hält den Player an – „Danach“ war „Ende“', () => {
    starte('A B C D', 3)
    befehl({ type: 'setLoop', loop: 'none' })
    expect(danach()).toBe('Ende')
    befehl({ type: 'remove', index: 3 })
    expect(liste()).toBe('A B C')
    expect(zustand().index).toBe(-1) // nichts gewählt: die Ausgabe zeigt das Idle-Bild
    expect(zustand().playing).toBe(false)
  })

  it('Loop „Alle“, das Medium von D aus der Bibliothek gelöscht: A startet', () => {
    starte('A B C D', 3)
    player.dropMediaFromPlaylist('D')
    expect(liste()).toBe('A B C')
    expect(zustand().index).toBe(0)
    expect(zustand().playing).toBe(true)
  })

  it('Loop „Aus“, das Medium von D aus der Bibliothek gelöscht: der Player hält an', () => {
    starte('A B C D', 3)
    befehl({ type: 'setLoop', loop: 'none' })
    player.dropMediaFromPlaylist('D')
    expect(liste()).toBe('A B C')
    expect(zustand().index).toBe(-1)
    expect(zustand().playing).toBe(false)
  })

  it('refreshPlaylist: der laufende C und alles dahinter fehlen – Loop „Alle“ startet A', () => {
    starte('A B C D', 2)
    bibliothek.delete('C')
    bibliothek.delete('D')
    player.refreshPlaylist()
    expect(liste()).toBe('A B')
    expect(zustand().index).toBe(0)
  })

  it('Loop „Eines“: „Danach“ war D selbst – ✕ an D startet C davor, wie bisher', () => {
    starte('A B C D', 3)
    befehl({ type: 'setLoop', loop: 'one' })
    expect(danach()).toBe('3 D')
    befehl({ type: 'remove', index: 3 })
    expect(liste()).toBe('A B C')
    expect(zustand().index).toBe(2)
    expect(zustand().playing).toBe(true)
  })
})

// Bei Zufall würfelt der main den nächsten Platz vorab, damit die Ausgabe genau dieses Medium
// vorladen kann. Blieb der Platz beim Umsortieren stehen, stand dort ein anderer Eintrag: Die
// Marke „Danach“ sprang, und die Ausgabe lud ein anderes Medium vor als das schon geladene (P7).
describe('Zufall: „Danach“ bleibt derselbe Eintrag', () => {
  // Jeder Wurf nimmt den nächsten festgelegten Wert (Platz = Wert · Anzahl, abgerundet); ein Wurf
  // darüber hinaus scheitert – „Danach“ darf nicht durch neues Würfeln zufällig stimmen.
  beforeEach(() => {
    vi.spyOn(Math, 'random').mockImplementation(() => {
      throw new Error('unerwartet gewürfelt')
    })
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  function wuerfle(...werte: number[]): void {
    for (const wert of werte) vi.mocked(Math.random).mockReturnValueOnce(wert)
  }

  /** Zufall einschalten, der erste Wurf ergibt „Danach“ */
  function mitZufall(wert: number): void {
    wuerfle(wert)
    befehl({ type: 'setShuffle', shuffle: true })
  }

  /** „Danach“, wie Playlist und Ausgabe es nehmen: Platz und Kennung, etwa „2 D“ */
  function danach(): string {
    const i = nextIndex(zustand())
    return `${i} ${zustand().playlist[i]?.id}`
  }

  it('A läuft, „Danach“ D: D auf Platz 1 ziehen, dann B vorn einfügen – bleibt D', () => {
    starte('A B C D', 0)
    mitZufall(0.8) // 0,8 · 4 → Platz 3
    expect(danach()).toBe('3 D')
    befehl({ type: 'move', from: 3, to: 1 })
    expect(liste()).toBe('A D B C')
    expect(danach()).toBe('1 D')
    befehl({ type: 'add', mediaIds: ['B'], at: 0 })
    expect(liste()).toBe('B A D B C')
    expect(zustand().index).toBe(1)
    expect(danach()).toBe('2 D')
  })

  it('den laufenden hinter den gewürfelten ziehen – „Danach“ rückt eins vor', () => {
    starte('A B C D', 0)
    mitZufall(0.8)
    befehl({ type: 'move', from: 0, to: 3 })
    expect(liste()).toBe('B C D A')
    expect(zustand().index).toBe(3)
    expect(danach()).toBe('2 D')
  })

  it('davor entfernen: minus eins', () => {
    starte('A B C D X', 0)
    mitZufall(0.7) // 0,7 · 5 → Platz 3
    expect(danach()).toBe('3 D')
    befehl({ type: 'remove', index: 1 })
    expect(liste()).toBe('A C D X')
    expect(danach()).toBe('2 D')
  })

  it('den gewürfelten entfernen: neu gewürfelt, nie auf den laufenden Platz', () => {
    starte('A B C D', 2)
    mitZufall(0.1) // 0,1 · 4 → Platz 0
    expect(danach()).toBe('0 A')
    // Der laufende C rückt auf Platz 1: Der erste Wurf träfe ihn und wird verworfen
    wuerfle(0.5, 0.9) // 0,5 · 3 → Platz 1, 0,9 · 3 → Platz 2
    befehl({ type: 'remove', index: 0 })
    expect(liste()).toBe('B C D')
    expect(zustand().index).toBe(1)
    expect(danach()).toBe('2 D')
  })

  it('den laufenden entfernen, der gewürfelte rückt nach und läuft: neu gewürfelt', () => {
    starte('A B C D', 1)
    mitZufall(0.6) // 0,6 · 4 → Platz 2
    expect(danach()).toBe('2 C')
    wuerfle(0.4, 0) // 0,4 · 3 → Platz 1 (jetzt der laufende C, verworfen), dann Platz 0
    befehl({ type: 'remove', index: 1 })
    expect(liste()).toBe('A C D')
    expect(zustand().index).toBe(1)
    expect(danach()).toBe('0 A')
  })

  it('refreshPlaylist: Medium davor fehlt in der Bibliothek – minus die Entfernten davor', () => {
    starte('A B C D X', 0)
    mitZufall(0.7)
    bibliothek.delete('B')
    player.refreshPlaylist()
    expect(liste()).toBe('A C D X')
    expect(danach()).toBe('2 D')
  })

  it('dropMediaFromPlaylist: das gewürfelte Medium gelöscht – neu gewürfelt', () => {
    starte('A B C D X', 0)
    mitZufall(0.5) // 0,5 · 5 → Platz 2
    expect(danach()).toBe('2 C')
    wuerfle(0.1, 0.9) // 0,1 · 4 → Platz 0 (der laufende, verworfen), 0,9 · 4 → Platz 3
    player.dropMediaFromPlaylist('C')
    expect(liste()).toBe('A B D X')
    expect(danach()).toBe('3 X')
  })

  it('Playlist ausgetauscht: neu gewürfelt, nicht der alte Platz', () => {
    starte('A B', 0)
    mitZufall(0.6) // 0,6 · 2 → Platz 1 (bei zwei Einträgen immer)
    expect(danach()).toBe('1 B')
    wuerfle(0.8) // 0,8 · 4 → Platz 3
    befehl({ type: 'replace', mediaIds: ['C', 'D', 'X', 'A'] })
    expect(danach()).toBe('3 A')
  })

  // Fällt der laufende Eintrag weg, geht es mit „Danach“ weiter wie bei ⏭: Die Bühne hat es
  // angekündigt, die Ausgabe hat es schon vorgeladen. Vorher startete der Eintrag, der an den
  // Platz rückte, und die Ausgabe musste ihn neu laden (P8).
  describe('✕ am laufenden Eintrag startet „Danach“', () => {
    it('A läuft, „Danach“ D: ✕ an A startet D, dann wird neu gewürfelt', () => {
      starte('A B C D', 0)
      mitZufall(0.8) // 0,8 · 4 → Platz 3
      expect(danach()).toBe('3 D')
      const seek = zustand().seekSeq
      // D steht danach auf Platz 2 und läuft: Der erste Wurf träfe ihn und wird verworfen
      wuerfle(0.9, 0.1) // 0,9 · 3 → Platz 2, 0,1 · 3 → Platz 0
      befehl({ type: 'remove', index: 0 })
      expect(liste()).toBe('B C D')
      expect(zustand().index).toBe(2)
      expect(zustand().playing).toBe(true)
      expect(zustand().seekSeq).toBe(seek + 1) // die Ausgabe startet D von vorn
      expect(danach()).toBe('0 B')
    })

    it('auch am Ende der Liste: „Danach“ statt des Eintrags davor', () => {
      starte('A B C D', 3)
      mitZufall(0.3) // 0,3 · 4 → Platz 1
      expect(danach()).toBe('1 B')
      wuerfle(0.9) // 0,9 · 3 → Platz 2
      befehl({ type: 'remove', index: 3 })
      expect(liste()).toBe('A B C')
      expect(zustand().index).toBe(1)
      expect(danach()).toBe('2 C')
    })

    it('ohne Zufall startet B, der an den Platz rückt – er ist dort „Danach“', () => {
      starte('A B C D', 0)
      expect(danach()).toBe('1 B')
      befehl({ type: 'remove', index: 0 })
      expect(liste()).toBe('B C D')
      expect(zustand().index).toBe(0)
      expect(danach()).toBe('1 C')
    })

    it('mit Loop „Eines“ wie bisher: B rückt nach', () => {
      starte('A B C D', 0)
      befehl({ type: 'setLoop', loop: 'one' })
      befehl({ type: 'setShuffle', shuffle: true }) // mit Loop „Eines“ wird nicht gewürfelt
      expect(danach()).toBe('0 A')
      befehl({ type: 'remove', index: 0 })
      expect(liste()).toBe('B C D')
      expect(zustand().index).toBe(0)
      expect(danach()).toBe('0 B')
    })

    it('das laufende Medium aus der Bibliothek gelöscht: „Danach“ startet', () => {
      starte('A B C D', 0)
      mitZufall(0.8) // 0,8 · 4 → Platz 3
      expect(danach()).toBe('3 D')
      wuerfle(0.1) // 0,1 · 3 → Platz 0
      player.dropMediaFromPlaylist('A')
      expect(liste()).toBe('B C D')
      expect(zustand().index).toBe(2)
      expect(danach()).toBe('0 B')
    })

    it('refreshPlaylist: das laufende Medium fehlt und stand auch davor – „Danach“ startet', () => {
      starte('A X A B C', 2)
      mitZufall(0.9) // 0,9 · 5 → Platz 4
      expect(danach()).toBe('4 C')
      wuerfle(0) // Platz 0
      bibliothek.delete('A')
      player.refreshPlaylist()
      expect(liste()).toBe('X B C')
      expect(zustand().index).toBe(2)
      expect(danach()).toBe('0 X')
    })

    it('„Danach“ fällt mit weg (dasselbe Medium): der folgende rückt nach wie ohne Zufall', () => {
      starte('A X A B C', 2)
      mitZufall(0.1) // 0,1 · 5 → Platz 0, das erste A
      expect(danach()).toBe('0 A')
      wuerfle(0.9) // 0,9 · 3 → Platz 2
      player.dropMediaFromPlaylist('A')
      expect(liste()).toBe('X B C')
      expect(zustand().index).toBe(1)
      expect(danach()).toBe('2 C')
    })
  })
})

// „Beenden“ vom Startbildschirm (F25): Dort ist das Werkzeug zu, und niemand treibt die Wiedergabe
// weiter. Der Player stand trotzdem auf „spielt“ und lief beim nächsten Öffnen von selbst los.
describe('Eine Ausgabe endet: Der Player hält an, wenn ihn nichts mehr zeigt', () => {
  const stand = (): string => {
    const { index, playing, positionSec } = zustand()
    return `${index} ${playing ? 'spielt' : 'angehalten'} ${positionSec}`
  }
  beforeEach(() => {
    befehl({ type: 'replace', mediaIds: ['A', 'B'] })
    befehl({ type: 'goto', index: 1 })
    player.setOutputOpen(true)
    player.reportPlayback(4.2, 10, zustand().seekSeq)
    expect(stand()).toBe('1 spielt 4.2')
  })

  it('Monitor zu, sonst nichts offen: angehalten, an derselben Stelle – in einer Meldung', () => {
    const gemeldet: string[] = []
    player.setStateSink((s) => gemeldet.push(`offen ${s.outputOpen}, spielt ${s.playing}`))
    player.setOutputOpen(false)
    expect(stand()).toBe('1 angehalten 4.2')
    expect(gemeldet).toEqual(['offen false, spielt false'])
  })

  it('das Werkzeug ist offen: Seine Vorschau übernimmt, er spielt weiter', () => {
    player.setWerkzeugOffen(() => true)
    player.setOutputOpen(false)
    expect(stand()).toBe('1 spielt 4.2')
  })

  it('NDI und Stream zeigen ihn noch – erst mit dem letzten hält er an', () => {
    player.setPlayerNdiActive(true)
    player.setPlayerStreamActive(true)
    player.setOutputOpen(false)
    expect(stand()).toBe('1 spielt 4.2')
    player.setPlayerNdiActive(false)
    expect(stand()).toBe('1 spielt 4.2')
    player.setPlayerStreamActive(false)
    expect(stand()).toBe('1 angehalten 4.2')
  })

  it('ein Sender, der gar nicht lief, hält nichts an', () => {
    player.setPlayerStreamActive(false)
    player.setPlayerNdiActive(false)
    expect(stand()).toBe('1 spielt 4.2')
  })
})

// Das Ende eines Titels meldet die Engine, die gerade treibt (B60). Es gilt nur für den Titel, zu dem
// es gehört: Vorher schalteten zwei Fenster des Werkzeugs doppelt weiter, und jeder zweite fiel aus.
describe('Ende eines Titels', () => {
  const ende = (seekSeq: number): void => befehl({ type: 'ended', seekSeq })

  it('zweimal gemeldet: Die Playlist rückt nur einen Titel weiter', () => {
    starte('A B C', 0)
    const { seekSeq } = zustand()
    ende(seekSeq)
    ende(seekSeq)
    expect(zustand()).toMatchObject({ index: 1, playing: true, positionSec: 0 })
  })

  it('derselbe Titel zweimal hintereinander: Jedes Ende zählt für seinen Platz', () => {
    starte('A A B', 0)
    ende(zustand().seekSeq)
    expect(zustand().index).toBe(1)
    ende(zustand().seekSeq)
    expect(zustand().index).toBe(2)
  })

  it('kam das Ende zu spät, weil gerade jemand gesprungen ist, gilt der Sprung', () => {
    starte('A B C', 0)
    const { seekSeq } = zustand()
    befehl({ type: 'seek', positionSec: 2 })
    ende(seekSeq)
    expect(zustand()).toMatchObject({ index: 0, positionSec: 2 })
  })

  // „Pause“ blendet den Ton 100 ms lang aus – endet der Titel darin, kommt sein Ende nach der Pause
  it('gleich nach „Pause“: Der nächste Titel steht bereit, spielt aber nicht los', () => {
    starte('A B C', 0)
    befehl({ type: 'pause' })
    ende(zustand().seekSeq)
    expect(zustand()).toMatchObject({ index: 1, playing: false, positionSec: 0 })
  })

  it('eine verspätete Meldung des alten Titels verstellt die Position des neuen nicht', () => {
    starte('A B C', 0)
    const { seekSeq } = zustand()
    befehl({ type: 'next' })
    player.reportPlayback(9.9, 10, seekSeq)
    expect(zustand()).toMatchObject({ index: 1, positionSec: 0 })
    player.reportPlayback(0.3, 10, zustand().seekSeq)
    expect(zustand().positionSec).toBe(0.3)
  })
})

// Bis das Ausgabefenster geladen ist, meldet niemand die Stelle: Es begann dort, wo beim Klick die
// letzte Meldung war – 0,5 s zu früh in der gebauten App, 1,2 s mit `npm run dev` (B67)
describe('Zustand für ein Fenster, das gerade aufgeht', () => {
  const vergeht = (sek: number): void => void vi.advanceTimersByTime(sek * 1000)
  const melde = (stelle: number): void => player.reportPlayback(stelle, 10, zustand().seekSeq)
  const stelle = (): number => player.playerStateJetzt().positionSec
  beforeEach(() => {
    vi.useFakeTimers()
    starte('A B', 0)
    melde(4)
  })
  afterEach(() => void vi.useRealTimers())

  it('nennt die Stelle von jetzt, nicht die der letzten Meldung', () => {
    vergeht(1.2)
    expect(stelle()).toBeCloseTo(5.2)
    expect(zustand().positionSec).toBe(4) // gemeldet ist weiter nur, was eine Engine zeigt
    melde(4.3)
    expect(stelle()).toBeCloseTo(4.3)
  })

  it('angehalten bleibt die Stelle, auch nach „Play“ zählt die Pause nicht mit', () => {
    befehl({ type: 'pause' })
    vergeht(2)
    expect(stelle()).toBe(4)
    befehl({ type: 'play' })
    expect(stelle()).toBe(4)
    befehl({ type: 'toggle' })
    vergeht(2)
    befehl({ type: 'toggle' })
    expect(stelle()).toBe(4)
  })

  it('läuft der Titel nirgends, beginnt er, wo er steht: am Handy gestartet, erst später geöffnet', () => {
    befehl({ type: 'next' })
    vergeht(3)
    expect(stelle()).toBe(0)
    befehl({ type: 'seek', positionSec: 6 })
    vergeht(3)
    expect(stelle()).toBe(6)
  })

  it('meldet lange niemand etwas, steht der Titel – es gilt die letzte Meldung', () => {
    vergeht(10.1)
    expect(stelle()).toBe(4)
  })

  it('kurz vor dem Ende nie darüber hinaus, in der Schleife von vorn', () => {
    melde(9)
    vergeht(3)
    expect(stelle()).toBe(9.5)
    melde(9.8)
    vergeht(3)
    expect(stelle()).toBe(9.8)
    befehl({ type: 'setLoop', loop: 'one' })
    expect(stelle()).toBeCloseTo(2.8)
  })
})

// Der nächste Titel begann, wo der gelöschte stand: 1,3 s im Bild, in der App nachgestellt (B60)
describe('Der laufende Titel wird aus der Bibliothek gelöscht: Der nächste beginnt von vorn', () => {
  it.each([
    ['angehalten', false],
    ['spielt', true]
  ])('%s – und bleibt es', (_name, spielt) => {
    starte('A B', 0)
    if (!spielt) befehl({ type: 'pause' })
    player.reportPlayback(4.2, 10, zustand().seekSeq)
    const { seekSeq } = zustand()
    player.dropMediaFromPlaylist('A')
    expect(liste()).toBe('B')
    expect(zustand()).toMatchObject({ index: 0, positionSec: 0, playing: spielt })
    expect(zustand().seekSeq).toBe(seekSeq + 1) // die Engines springen an den Anfang
  })
})

// Vorher blieb der Player auf „spielt“ stehen, hielt den Rechner wach und lief beim nächsten Öffnen
// von selbst weiter (B60). „Hält an derselben Stelle an“ hat Matthias am 26. Dezember 2026 bestätigt.
describe('Das Werkzeug geht zu: Der Player hält an, wenn ihn nichts mehr zeigt', () => {
  let offen = true
  let gemeldet: string[] = []
  const wechsel = (jetztOffen: boolean): void => {
    offen = jetztOffen
    player.werkzeugGewechselt()
  }
  const stand = (): string => {
    const { index, playing, positionSec } = zustand()
    return `${index} ${playing ? 'spielt' : 'angehalten'} ${positionSec}`
  }
  beforeEach(() => {
    offen = false
    player.setWerkzeugOffen(() => offen)
    wechsel(true)
    starte('A B', 1)
    player.reportPlayback(4.2, 10, zustand().seekSeq)
    gemeldet = []
    player.setStateSink((s) => gemeldet.push(s.playing ? 'spielt' : 'angehalten'))
  })

  it('nichts sendet: angehalten an derselben Stelle, einmal gemeldet', () => {
    wechsel(false)
    expect(stand()).toBe('1 angehalten 4.2')
    expect(gemeldet).toEqual(['angehalten'])
  })

  it('wieder offen: Er läuft nicht von selbst weiter', () => {
    wechsel(false)
    wechsel(true)
    expect(stand()).toBe('1 angehalten 4.2')
  })

  it.each([
    ['Monitor', () => player.setOutputOpen(true)],
    ['NDI', () => player.setPlayerNdiActive(true)],
    ['Stream', () => player.setPlayerStreamActive(true)]
  ])('%s sendet: Er spielt weiter', (_name, an) => {
    an()
    wechsel(false)
    expect(stand()).toBe('1 spielt 4.2')
  })

  it('ein anderes Fenster zeigt das Werkzeug noch: Er spielt weiter, und niemand hört etwas', () => {
    wechsel(true)
    expect(stand()).toBe('1 spielt 4.2')
    expect(gemeldet).toEqual([])
  })

  it('das Werkzeug war gar nicht offen: Ein Seitenwechsel hält nichts an', () => {
    wechsel(false)
    befehl({ type: 'play' }) // etwa vom Handy
    wechsel(false)
    expect(stand()).toBe('1 spielt 4.2')
  })
})
