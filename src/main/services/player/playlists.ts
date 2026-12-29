// Gespeicherte Playlists anlegen, umbenennen und umbauen (B64). Der main führt jede Änderung aus und
// nicht das Fenster: Es müsste sonst die ganze Liste zurückschreiben und nähme dabei mit, was ein
// anderes Fenster gerade gespeichert hat.
//
// An dem, was läuft, ändert sich hier nie etwas – höchstens der Name, unter dem es läuft.

import type { PlaylistAuftrag, PlaylistErgebnis, SavedPlaylist } from '@shared/types'
import { getSettings, setSettings } from '../store'
import { getMedia } from './mediaLibrary'
import { benenneLaufende, getPlayerState } from './playerState'

/** Länger nimmt auch das Handy keinen Namen an (remoteCommand.ts) */
const MAX_NAME = 200

const nameAus = (v: unknown): string => (typeof v === 'string' ? v.trim().slice(0, MAX_NAME) : '')
const platzAus = (v: unknown): number => (Number.isInteger(v) ? (v as number) : -1)
const idsAus = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((id): id is string => typeof id === 'string') : []

/**
 * Einen Auftrag ausführen. `ok: false` heißt: Es hat sich nichts geändert, weil der Name vergeben ist,
 * es die Playlist nicht mehr gibt oder an dem Platz inzwischen ein anderes Medium steht.
 * `fenster` bekommt die neue Liste als Antwort, alle anderen über die Einstellungen.
 */
export function aenderePlaylists(
  a: PlaylistAuftrag,
  fenster: number | null = null
): PlaylistErgebnis {
  const alt = getSettings().player.savedPlaylists
  const laeuft = getPlayerState().playlistName
  const neu = wendeAn(alt, a)
  if (!neu) return { ok: false, playlists: alt }
  setSettings({ player: { savedPlaylists: neu } }, fenster)

  // Auch wenn der Name bleibt: Damit bekommt das Handy die geänderten Playlists
  if (a.type === 'speichern') benenneLaufende(nameAus(a.name))
  else if (a.type === 'umbenennen' && a.name === laeuft) benenneLaufende(nameAus(a.neu))
  // Eine neue, die später zufällig so heißt, trüge sonst das ▶
  else if (a.type === 'loeschen' && a.name === laeuft) benenneLaufende(null)
  else benenneLaufende(laeuft)
  return { ok: true, playlists: neu }
}

function wendeAn(alt: SavedPlaylist[], a: PlaylistAuftrag): SavedPlaylist[] | null {
  const sortiert = (liste: SavedPlaylist[]): SavedPlaylist[] =>
    [...liste].sort((x, y) => x.name.localeCompare(y.name, 'de'))
  const gibtEs = (name: string): boolean => alt.some((p) => p.name === name)

  if (a.type === 'speichern' || a.type === 'neu') {
    const name = nameAus(a.name)
    if (!name || (a.type === 'neu' && gibtEs(name))) return null
    const mediaIds = a.type === 'neu' ? [] : getPlayerState().playlist.map((m) => m.id)
    return sortiert([...alt.filter((p) => p.name !== name), { name, mediaIds }])
  }

  const p = alt.find((x) => x.name === a.name)
  if (!p) return null
  const mit = (mediaIds: string[]): SavedPlaylist[] =>
    alt.map((x) => (x === p ? { ...x, mediaIds } : x))

  switch (a.type) {
    case 'loeschen':
      return alt.filter((x) => x !== p)
    case 'umbenennen': {
      const name = nameAus(a.neu)
      if (!name || (name !== p.name && gibtEs(name))) return null
      return sortiert(alt.map((x) => (x === p ? { ...x, name } : x)))
    }
    case 'leeren':
      // Gefragt wurde nach genau diesen Einträgen
      return idsAus(a.mediaIds).join('\n') === p.mediaIds.join('\n') ? mit([]) : null
    case 'einfuegen': {
      const neue = idsAus(a.mediaIds).filter((id) => getMedia(id))
      if (neue.length === 0) return null
      const platz = platzAus(a.platz)
      const at = platz < 0 ? p.mediaIds.length : Math.min(platz, p.mediaIds.length)
      return mit([...p.mediaIds.slice(0, at), ...neue, ...p.mediaIds.slice(at)])
    }
    case 'entfernen': {
      const platz = platzAus(a.platz)
      if (platz < 0 || p.mediaIds[platz] !== a.mediaId) return null
      return mit(p.mediaIds.filter((_, i) => i !== platz))
    }
    case 'verschieben': {
      const von = platzAus(a.von)
      const nach = platzAus(a.nach)
      if (von < 0 || p.mediaIds[von] !== a.mediaId) return null
      if (nach < 0 || nach >= p.mediaIds.length) return null
      const rest = p.mediaIds.filter((_, i) => i !== von)
      return mit([...rest.slice(0, nach), a.mediaId, ...rest.slice(nach)])
    }
    default:
      return null
  }
}
