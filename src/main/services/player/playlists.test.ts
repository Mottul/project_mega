// Gespeicherte Playlists ändern, während eine läuft (B64): Auf der Wand darf sich nie etwas tun.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PlaylistAuftrag, SavedPlaylist } from '@shared/types'

const da = new Set(['A', 'B', 'C', 'D'])
vi.mock('./mediaLibrary', () => ({
  getMedia: (id: string) => (da.has(id) ? { id, kind: 'image', durationSec: 0 } : null)
}))

let gespeichert: SavedPlaylist[] = []
const geschrieben = vi.fn()
vi.mock('../store', () => ({
  getSettings: () => ({ player: { savedPlaylists: gespeichert, imageDurationSec: 10 } }),
  setSettings: (p: { player: { savedPlaylists: SavedPlaylist[] } }, fenster: number | null) => {
    gespeichert = p.player.savedPlaylists
    geschrieben(fenster)
  }
}))

let player: typeof import('./playerState')
let playlists: typeof import('./playlists')
const gemeldet = vi.fn()

beforeEach(async () => {
  // „weg“ ist aus der Bibliothek gelöscht, steht aber noch in der gespeicherten
  gespeichert = [
    { name: 'Einlass', mediaIds: ['A', 'B'] },
    { name: 'Gala', mediaIds: ['C', 'weg', 'D', 'C'] }
  ]
  vi.resetModules()
  player = await import('./playerState')
  playlists = await import('./playlists')
  player.applyCommand({ type: 'replace', mediaIds: ['A', 'B'], name: 'Einlass', index: 1 })
  player.setStateSink(gemeldet)
  geschrieben.mockClear()
  gemeldet.mockClear()
})

/** Auftrag ausführen; die Wand muss danach stehen wie vorher, bis auf den Namen */
function aendere(a: PlaylistAuftrag): boolean {
  const vorher = structuredClone(player.getPlayerState())
  const { ok, playlists: liste } = playlists.aenderePlaylists(a, 7)
  expect(liste).toEqual(gespeichert)
  const { playlistName } = player.getPlayerState()
  expect(player.getPlayerState()).toEqual({ ...vorher, playlistName })
  // Geändert: speichern und melden (Handy). Abgelehnt: keines von beiden
  expect(geschrieben.mock.calls).toEqual(ok ? [[7]] : [])
  expect(gemeldet).toHaveBeenCalledTimes(ok ? 1 : 0)
  return ok
}
const namen = (): string => gespeichert.map((p) => p.name).join(' ')
const gala = (): string | undefined =>
  gespeichert.find((p) => p.name === 'Gala')?.mediaIds.join(' ')
const laufende = (): string | null => player.getPlayerState().playlistName

describe('Gespeicherte Playlists ändern (B64)', () => {
  it('neu: leer, einsortiert, ohne Leerzeichen am Rand', () => {
    expect(aendere({ type: 'neu', name: '  Früh ' })).toBe(true)
    expect(gespeichert[1]).toEqual({ name: 'Früh', mediaIds: [] })
    expect(namen()).toBe('Einlass Früh Gala')
    expect(laufende()).toBe('Einlass')
  })

  it.each<[string, PlaylistAuftrag]>([
    ['neu mit vergebenem Namen', { type: 'neu', name: 'Gala' }],
    ['neu ohne Namen', { type: 'neu', name: '  ' }],
    ['umbenennen auf einen vergebenen', { type: 'umbenennen', name: 'Gala', neu: 'Einlass' }],
    ['umbenennen auf nichts', { type: 'umbenennen', name: 'Gala', neu: '' }],
    ['eine, die es nicht mehr gibt', { type: 'einfuegen', name: 'Fort', mediaIds: ['A'] }],
    ['nur gelöschte Medien einfügen', { type: 'einfuegen', name: 'Gala', mediaIds: ['weg'] }],
    ['dort steht ein anderes', { type: 'entfernen', name: 'Gala', platz: 0, mediaId: 'D' }],
    ['hinter dem Ende', { type: 'verschieben', name: 'Gala', von: 0, nach: 4, mediaId: 'C' }],
    ['leeren mit einem alten Stand', { type: 'leeren', name: 'Gala', mediaIds: ['C'] }],
    ['unbekannter Auftrag', { type: 'quatsch', name: 'Gala' } as unknown as PlaylistAuftrag]
  ])('abgelehnt: %s', (_was, auftrag) => {
    const vorher = structuredClone(gespeichert)
    expect(aendere(auftrag)).toBe(false)
    expect(gespeichert).toEqual(vorher)
  })

  it('umbauen: einfügen, verschieben, entfernen, leeren – Gelöschtes behält seinen Platz', () => {
    const schritte: [PlaylistAuftrag, string][] = [
      [{ type: 'einfuegen', name: 'Gala', mediaIds: ['A', 'weg'] }, 'C weg D C A'],
      [{ type: 'einfuegen', name: 'Gala', mediaIds: ['B'], platz: 2 }, 'C weg B D C A'],
      [{ type: 'verschieben', name: 'Gala', von: 0, nach: 2, mediaId: 'C' }, 'weg B C D C A'],
      [{ type: 'verschieben', name: 'Gala', von: 5, nach: 1, mediaId: 'A' }, 'weg A B C D C'],
      [{ type: 'entfernen', name: 'Gala', platz: 5, mediaId: 'C' }, 'weg A B C D'],
      [{ type: 'leeren', name: 'Gala', mediaIds: ['weg', 'A', 'B', 'C', 'D'] }, '']
    ]
    for (const [auftrag, soll] of schritte) {
      expect(aendere(auftrag)).toBe(true)
      expect(gala()).toBe(soll)
      geschrieben.mockClear()
      gemeldet.mockClear()
    }
  })

  it('die laufende umbauen heißt: nur die gespeicherte', () => {
    expect(aendere({ type: 'einfuegen', name: 'Einlass', mediaIds: ['D'] })).toBe(true)
    expect(gespeichert[0].mediaIds).toEqual(['A', 'B', 'D'])
  })

  it('umbenennen: Läuft sie, zieht der Name mit, sonst nicht', () => {
    expect(aendere({ type: 'umbenennen', name: 'Gala', neu: 'Abend' })).toBe(true)
    expect([namen(), laufende()]).toEqual(['Abend Einlass', 'Einlass'])
    geschrieben.mockClear()
    gemeldet.mockClear()
    expect(aendere({ type: 'umbenennen', name: 'Einlass', neu: 'Foyer' })).toBe(true)
    expect([namen(), laufende()]).toEqual(['Abend Foyer', 'Foyer'])
  })

  it('löschen: Läuft sie, verliert die laufende ihren Namen', () => {
    expect(aendere({ type: 'loeschen', name: 'Gala' })).toBe(true)
    expect(laufende()).toBe('Einlass')
    geschrieben.mockClear()
    gemeldet.mockClear()
    expect(aendere({ type: 'loeschen', name: 'Einlass' })).toBe(true)
    expect([gespeichert, laufende()]).toEqual([[], null])
  })

  it('speichern nimmt, was läuft, und ersetzt eine gleichnamige', () => {
    expect(aendere({ type: 'speichern', name: 'Gala' })).toBe(true)
    expect([gala(), laufende(), namen()]).toEqual(['A B', 'Gala', 'Einlass Gala'])
  })
})
