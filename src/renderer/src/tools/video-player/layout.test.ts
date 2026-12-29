import { describe, expect, it } from 'vitest'
import { BUEHNE_BREITE, GRENZEN, stufe } from '@renderer/components/workAreaRaster'
import type { MediaItem, PlayerState } from '@shared/types'
import {
  angesehenePlaylist,
  danach,
  danachIndex,
  freierName,
  gesamtdauer,
  istGeaendert,
  laufendePlaylist,
  playlistReiter,
  sucheMedien,
  PLAYER_RASTER,
  PLAYER_RASTER_OHNE_VORSCHAU,
  vorhandeneMedien,
  zeilenSchluessel,
  zielPlatz
} from './layout'

const medium = (id: string, durationSec: number | null): MediaItem => ({
  id,
  kind: durationSec === null ? 'image' : 'video',
  title: id,
  originalName: `${id}.mp4`,
  url: `media://library/${id}.mp4`,
  thumbUrl: null,
  width: 1920,
  height: 1080,
  durationSec,
  fitMode: 'bars',
  hasAudio: false,
  sizeBytes: 1,
  sourcePath: null,
  addedAt: 0
})

describe('gesamtdauer', () => {
  it('Videos mit ihrer Länge, Bilder mit der Standzeit', () => {
    expect(gesamtdauer([medium('a', 12.5), medium('b', null), medium('c', 30)], 10)).toBe(52.5)
  })

  it('leere Playlist dauert nichts', () => {
    expect(gesamtdauer([], 10)).toBe(0)
  })

  it('dasselbe Medium zweimal zählt zweimal', () => {
    const a = medium('a', 5)
    expect(gesamtdauer([a, a], 10)).toBe(10)
  })
})

describe('zeilenSchluessel', () => {
  it('zählt je Medium, nicht je Platz', () => {
    expect(
      zeilenSchluessel([{ id: 'a' }, { id: 'b' }, { id: 'a' }, { id: 'c' }, { id: 'a' }])
    ).toEqual(['a#1', 'b#1', 'a#2', 'c#1', 'a#3'])
  })

  it('bleibt beim Umsortieren an seiner Zeile', () => {
    // b wandert nach vorn: b behält seinen Schlüssel, die beiden a ihre Reihenfolge
    expect(zeilenSchluessel([{ id: 'b' }, { id: 'a' }, { id: 'a' }])).toEqual(['b#1', 'a#1', 'a#2'])
  })

  it('jeder Schlüssel nur einmal', () => {
    const k = zeilenSchluessel(['x', 'y', 'x', 'x', 'y'].map((id) => ({ id })))
    expect(new Set(k).size).toBe(k.length)
  })
})

describe('zielPlatz', () => {
  /** So setzt der main `move` um (playerState.ts): herausnehmen, an `to` einsetzen */
  const zieh = (liste: string, von: number, ziel: number, hinter: boolean): string => {
    const to = zielPlatz(von, ziel, hinter)
    if (to < 0 || to === von) return liste
    const l = [...liste]
    const [x] = l.splice(von, 1)
    l.splice(to, 0, x)
    return l.join('')
  }

  it('vor bzw. hinter eine spätere Zeile', () => {
    expect(zieh('abcd', 0, 2, false)).toBe('bacd')
    expect(zieh('abcd', 0, 2, true)).toBe('bcad')
    expect(zieh('abcd', 2, 3, true)).toBe('abdc')
  })

  it('vor bzw. hinter eine frühere Zeile', () => {
    expect(zieh('abcd', 3, 0, false)).toBe('dabc')
    expect(zieh('abcd', 3, 0, true)).toBe('adbc')
  })

  it('an den Platz, an dem sie schon steht: kein Befehl', () => {
    expect(zielPlatz(1, 2, false)).toBe(1) // b vor c – steht schon da
    expect(zielPlatz(1, 0, true)).toBe(1) // b hinter a
    expect(zielPlatz(1, 1, false)).toBe(1) // auf sich selbst
  })

  it('unbekannte Zeile: −1', () => {
    expect(zielPlatz(-1, 2, false)).toBe(-1)
    expect(zielPlatz(0, -1, true)).toBe(-1)
  })
})

describe.each([
  ['PLAYER_RASTER', PLAYER_RASTER],
  ['PLAYER_RASTER_OHNE_VORSCHAU', PLAYER_RASTER_OHNE_VORSCHAU]
])('%s', (_name, raster) => {
  it('jede Stufe kennt alle drei Felder, jedes Feld genau einmal je Zeile', () => {
    for (const [stufe, r] of Object.entries(raster)) {
      const namen = new Set(r.areas.flat())
      expect([...namen].sort(), stufe).toEqual(['bibliothek', 'buehne', 'playlist'])
    }
  })

  it('schmal: Bühne vor Playlist vor Bibliothek', () => {
    expect(raster.schmal.areas.flat()).toEqual(['buehne', 'playlist', 'bibliothek'])
  })

  it('so viele Spalten und Zeilen, wie das Raster angibt', () => {
    for (const r of Object.values(raster)) {
      const spalten = r.areas[0].length
      expect(r.areas.every((z) => z.length === spalten)).toBe(true)
      expect(teile(r.columns).length).toBe(spalten)
      expect(teile(r.rows).length).toBe(r.areas.length)
    }
  })
})

describe('PLAYER_RASTER_OHNE_VORSCHAU (B25)', () => {
  const { breit, mittel } = PLAYER_RASTER_OHNE_VORSCHAU

  it('breit und mittel gleich: Playlist links über die ganze Höhe, rechts die Bühne über der Bibliothek', () => {
    expect(mittel).toEqual(breit)
    expect(breit.areas).toEqual([
      ['playlist', 'buehne'],
      ['playlist', 'bibliothek']
    ])
  })

  it('die Bühne so hoch wie ihr Inhalt und nie schmaler als mit der Vorschau', () => {
    expect(teile(breit.rows)[0]).toBe('auto')
    expect(teile(breit.columns)[1]).toBe(`minmax(${BUEHNE_BREITE}px, 1fr)`)
  })
})

/** Spalten bzw. Zeilen eines Rasters – Leerzeichen in Klammern trennen nicht */
const teile = (s: string): string[] => s.trim().split(/\s+(?![^(]*\))/)

/** Rand der Arbeitsfläche (2 × 12 px) und Abstand zwischen zwei Feldern (12 px) */
const RAND = 24
const ABSTAND = 12

describe('PLAYER_RASTER – Bühne fest 450 px (B24)', () => {
  it('breit und mittel: die Bühne rechts, fest so breit wie im Stage-Timer', () => {
    expect(BUEHNE_BREITE).toBe(450)
    for (const s of ['breit', 'mittel'] as const) {
      const r = PLAYER_RASTER[s]
      expect(
        r.areas.every((z) => z[z.length - 1] === 'buehne'),
        s
      ).toBe(true)
      expect(teile(r.columns).at(-1), s).toBe(`${BUEHNE_BREITE}px`)
    }
  })

  it('mittel: Playlist und Bibliothek teilen sich den Rest, ohne Mindestbreite', () => {
    // An der Grenze zu mittel (760 px) bleiben neben der Bühne 274 px – eine Mindestbreite
    // darüber ließe das Raster dort über den Rand laufen
    expect(teile(PLAYER_RASTER.mittel.columns)).toEqual(['minmax(0, 1fr)', `${BUEHNE_BREITE}px`])
    expect(GRENZEN.mittel - RAND - ABSTAND - BUEHNE_BREITE).toBe(274)
  })

  it('breit: an der Grenze (1180 px) bleiben Bibliothek und Playlist je mindestens 280 px', () => {
    expect(teile(PLAYER_RASTER.breit.columns).slice(0, 2)).toEqual([
      'minmax(280px, 1fr)',
      'minmax(280px, 1fr)'
    ])
    expect((GRENZEN.breit - RAND - 2 * ABSTAND - BUEHNE_BREITE) / 2).toBeGreaterThanOrEqual(280)
  })

  it('schmal: so breit wie die Spalte', () => {
    expect(PLAYER_RASTER.schmal.columns).toBe('minmax(0, 1fr)')
  })

  // Fenster aus e2e/player-layout.mjs: Arbeitsfläche = Fenster (Schublade zu oder schwebend)
  // bzw. Fenster − 360 px (angeheftet). Dort misst der E2E-Schritt die Bühne mit 450 px.
  it.each([
    [1280, 698, 'breit'],
    [1920, 978, 'breit'],
    [1560, 978, 'breit'],
    [1006, 666, 'mittel'],
    [1024, 498, 'mittel']
  ] as const)('Arbeitsfläche %i × %i: %s – mit fester Bühne', (b, h, erwartet) => {
    expect(stufe(b, h)).toBe(erwartet)
    expect(teile(PLAYER_RASTER[erwartet].columns).at(-1)).toBe('450px')
  })
})

describe('danach', () => {
  const liste = ['a', 'b', 'c'].map((id) => medium(id, 5))
  const stand = (
    index: number,
    weiter: Partial<{ loop: 'all' | 'one' | 'none'; shuffle: boolean; shuffleNext: number }> = {}
  ) => ({
    playlist: liste,
    index,
    loop: 'all' as const,
    shuffle: false,
    shuffleNext: -1,
    ...weiter
  })

  it('nennt den nächsten Eintrag', () => {
    expect(danach(stand(0))).toBe('b')
  })

  it('Loop „Eines“: derselbe Titel', () => {
    expect(danach(stand(1, { loop: 'one' }))).toBe('b')
  })

  it('am Ende: mit Loop „Alle“ wieder der erste, ohne Loop „Ende“', () => {
    expect(danach(stand(2))).toBe('a')
    expect(danach(stand(2, { loop: 'none' }))).toBe('Ende')
  })

  it('Zufall: der vorab gewürfelte Eintrag', () => {
    expect(danach(stand(0, { shuffle: true, shuffleNext: 2 }))).toBe('c')
  })

  it('nichts, solange nichts läuft', () => {
    expect(danach(stand(-1))).toBeNull()
    expect(danach({ ...stand(0), playlist: [] })).toBeNull()
  })

  it('die Marke in der Playlist steht am selben Eintrag, den die Bühne nennt', () => {
    expect(danachIndex(stand(0))).toBe(1)
    expect(danachIndex(stand(1, { loop: 'one' }))).toBe(1)
    expect(danachIndex(stand(2))).toBe(0)
    expect(danachIndex(stand(0, { shuffle: true, shuffleNext: 2 }))).toBe(2)
  })

  it('keine Marke am Ende ohne Loop und solange nichts läuft', () => {
    expect(danachIndex(stand(2, { loop: 'none' }))).toBe(-1)
    expect(danachIndex(stand(-1, { loop: 'none' }))).toBe(-1)
    expect(danachIndex({ ...stand(0), playlist: [] })).toBe(-1)
  })
})

describe('playlistReiter – gelöschte Medien zählen nicht mehr mit (B48)', () => {
  const lib = (ids: string): { id: string }[] => [...ids].map((id) => ({ id }))
  const gala = { name: 'Gala', mediaIds: ['A', 'B', 'A'] }

  it('alles da: nur die Zahl; dasselbe Medium zweimal zählt zweimal', () => {
    expect(playlistReiter(gala, lib('ABC'))).toEqual({
      zahl: '3',
      leer: false,
      titel: '„Gala“ ansehen (3 Medien) – auf der Wand ändert sich nichts'
    })
    expect(playlistReiter({ name: 'Logo', mediaIds: ['C'] }, lib('C')).titel).toBe(
      '„Logo“ ansehen (ein Medium) – auf der Wand ändert sich nichts'
    )
  })

  it('ein Teil fehlt: „2 von 3“', () => {
    expect(playlistReiter(gala, lib('AC'))).toEqual({
      zahl: '2 von 3',
      leer: false,
      titel: '„Gala“ ansehen (2 Medien, eines ist gelöscht) – auf der Wand ändert sich nichts'
    })
    expect(playlistReiter(gala, lib('BC'))).toEqual({
      zahl: '1 von 3',
      leer: false,
      titel: '„Gala“ ansehen (ein Medium, 2 sind gelöscht) – auf der Wand ändert sich nichts'
    })
  })

  it('nichts mehr da: sagt, warum sie nicht startet', () => {
    expect(playlistReiter(gala, [])).toEqual({
      zahl: '0 von 3',
      leer: true,
      titel: '„Gala“ lässt sich nicht starten: Alle Medien darin sind aus der Bibliothek gelöscht'
    })
  })

  it('Bibliothek noch nicht geladen: Jede andere Zahl wäre geraten', () => {
    expect(playlistReiter(gala, null)).toMatchObject({ zahl: '3', leer: false })
  })

  it('auf der Wand: sagt das statt „ansehen“', () => {
    expect(playlistReiter(gala, lib('ABC'), true).titel).toBe(
      '„Gala“ ist auf der Wand – ein Klick zeigt, was läuft'
    )
  })
})

describe('Playlist ansehen, ohne sie zu starten (B64)', () => {
  const lib = (ids: string): MediaItem[] => [...ids].map((id) => ({ id }) as MediaItem)
  const gala = { name: 'Gala', mediaIds: ['A', 'B', 'A', 'C'] }
  const pause = { name: 'Pause', mediaIds: ['C'] }
  const gespeichert = [gala, pause]
  const laeuft = (
    playlistName: string | null,
    ids = 'ABAC'
  ): Pick<PlayerState, 'playlist' | 'playlistName'> => ({
    playlistName,
    playlist: lib(ids)
  })

  it('ein anderer Reiter ist offen: Er wird angesehen, die Wand bleibt', () => {
    expect(angesehenePlaylist('Pause', laeuft('Gala'), gespeichert)).toBe(pause)
    expect(laufendePlaylist(laeuft('Gala'), gespeichert)).toBe(gala)
  })

  it('das Feld zeigt die laufende: nichts gewählt, der Reiter läuft selbst oder ist gelöscht', () => {
    expect(angesehenePlaylist(null, laeuft('Gala'), gespeichert)).toBeUndefined()
    expect(angesehenePlaylist('Gala', laeuft('Gala'), gespeichert)).toBeUndefined()
    expect(angesehenePlaylist('Weg', laeuft('Gala'), gespeichert)).toBeUndefined()
  })

  it('ohne Namen zusammengestellt oder die gespeicherte gelöscht: kein Reiter läuft', () => {
    expect(laufendePlaylist(laeuft(null), gespeichert)).toBeUndefined()
    expect(laufendePlaylist(laeuft('Weg'), gespeichert)).toBeUndefined()
  })

  it('Gelöschtes fehlt in der Liste, der Platz zählt in der gespeicherten', () => {
    const da = (ids: MediaItem[] | null): string[] =>
      vorhandeneMedien(gala, ids).map((x) => `${x.medium.id}${x.platz}`)
    expect(da(lib('ABC'))).toEqual(['A0', 'B1', 'A2', 'C3'])
    expect(da(lib('CA'))).toEqual(['A0', 'A2', 'C3'])
    expect(da([])).toEqual([])
    expect(da(null)).toEqual([])
  })

  it('geändert: umsortiert, dazu oder weg – nicht, wenn nur ein Medium gelöscht wurde', () => {
    const geaendert = (ids: string, bibliothek: MediaItem[] | null = lib('ABCD')): boolean =>
      istGeaendert(laeuft('Gala', ids), gespeichert, bibliothek)
    expect(geaendert('ABAC')).toBe(false)
    expect(['BAAC', 'ABACD', 'ABA'].map((ids) => geaendert(ids))).toEqual([true, true, true])
    expect(geaendert('AAC', lib('ACD'))).toBe(false)
    expect(geaendert('BAAC', null)).toBe(false) // noch nicht geladen
    expect(istGeaendert(laeuft(null, 'B'), gespeichert, lib('AB'))).toBe(false)
  })
})

describe('sucheMedien', () => {
  const titel = (...namen: string[]): { title: string }[] => namen.map((title) => ({ title }))
  const bib = titel('Sponsor Bank', 'Sponsor Auto', 'Keynote Vorspann', 'Übergang Blau')
  const gefunden = (suche: string): string[] => sucheMedien(bib, suche).map((m) => m.title)

  it('ohne Suchwort alle, auch nur mit Leerzeichen', () => {
    expect(sucheMedien(bib, '')).toBe(bib)
    expect(sucheMedien(bib, '   ')).toBe(bib)
  })

  it('ein Teil des Titels, Groß- und Kleinschreibung egal (auch Umlaute)', () => {
    expect(gefunden('sponsor')).toEqual(['Sponsor Bank', 'Sponsor Auto'])
    expect(gefunden('VORSP')).toEqual(['Keynote Vorspann'])
    expect(gefunden('übergang')).toEqual(['Übergang Blau'])
  })

  it('jedes Wort muss vorkommen, die Reihenfolge ist egal', () => {
    expect(gefunden('auto sponsor')).toEqual(['Sponsor Auto'])
    expect(gefunden(' Sponsor  Bank ')).toEqual(['Sponsor Bank'])
    expect(gefunden('sponsor keynote')).toEqual([])
  })

  it('ohne Treffer eine leere Liste', () => {
    expect(gefunden('Gibt es nicht')).toEqual([])
  })
})

describe('freierName', () => {
  it('zählt weiter, bis einer frei ist', () => {
    expect(freierName([])).toBe('Neue Playlist')
    expect(freierName(['Gala', 'Neue Playlist'])).toBe('Neue Playlist 2')
    expect(freierName(['Neue Playlist', 'Neue Playlist 2', 'Neue Playlist 4'])).toBe(
      'Neue Playlist 3'
    )
  })
})
