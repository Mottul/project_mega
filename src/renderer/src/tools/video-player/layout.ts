// Anordnung des Video-Players – rein und getestet (layout.test.ts): die Raster je Stufe der
// Arbeitsfläche (components/workAreaRaster.ts), die Gesamtdauer der Playlist, stabile
// Schlüssel für ihre Zeilen, der Platz beim Umsortieren, „Danach“ in Bühne und Playlist, die
// Reiter gespeicherter Playlists und die Suche in der Bibliothek. Muster und Messungen:
// docs/PLAN.md („Muster 1: Arbeitsfläche“).

import { BUEHNE_BREITE, type Raster, type Stufe } from '@renderer/components/workAreaRaster'
import { nextIndex } from '@shared/player'
import type { MediaItem, PlayerState, SavedPlaylist } from '@shared/types'

/** Namen der drei Felder (CSS grid-template-areas) */
export type PlayerFeld = 'bibliothek' | 'playlist' | 'buehne'

/**
 * Drei Felder – Bibliothek (Material), Playlist (Abfolge), Bühne (was läuft). Die Bühne ist in
 * breit und mittel fest 450 px breit wie im Stage-Timer (B24): Auf großen Bildschirmen nahm die
 * mitwachsende Vorschau Playlist und Bibliothek den Platz, die beiden teilen sich jetzt den Rest.
 * - breit: nebeneinander, Bibliothek und Playlist je mindestens 280 px (an der Grenze 1180 px:
 *   je 341 px)
 * - mittel: links Playlist über Bibliothek (5 : 3 – die Playlist braucht in der Show mehr
 *   Zeilen als die Bibliothek: bei 1024 × 600 gerade fünf), rechts die Bühne über die ganze Höhe;
 *   ohne Mindestbreite links, an der Grenze 760 px bleiben dort 274 px (450 + 310 mit Rändern)
 * - schmal: untereinander, Bühne zuerst und so breit wie die Spalte; die Arbeitsfläche scrollt
 * Die Reihenfolge im DOM bleibt immer gleich, nur die Bereiche wandern: Sonst baute React beim
 * Wechsel der Stufe (Schublade auf, Fenster schmaler) die Wiedergabe-Engine neu auf, und das
 * laufende Video lüde neu.
 */
export const PLAYER_RASTER: Record<Stufe, Raster<PlayerFeld>> = {
  breit: {
    columns: `minmax(280px, 1fr) minmax(280px, 1fr) ${BUEHNE_BREITE}px`,
    rows: 'minmax(0, 1fr)',
    areas: [['bibliothek', 'playlist', 'buehne']]
  },
  mittel: {
    columns: `minmax(0, 1fr) ${BUEHNE_BREITE}px`,
    rows: 'minmax(0, 5fr) minmax(0, 3fr)',
    areas: [
      ['playlist', 'buehne'],
      ['bibliothek', 'buehne']
    ]
  },
  schmal: {
    columns: 'minmax(0, 1fr)',
    rows: 'auto auto auto',
    areas: [['buehne'], ['playlist'], ['bibliothek']]
  }
}

const OHNE_VORSCHAU: Raster<PlayerFeld> = {
  columns: `minmax(0, 1fr) minmax(${BUEHNE_BREITE}px, 1fr)`,
  rows: 'auto minmax(0, 1fr)',
  areas: [
    ['playlist', 'buehne'],
    ['playlist', 'bibliothek']
  ]
}

/**
 * Vorschau ausgeblendet (B25): Die Bühne ist nur noch so hoch wie ihre Knöpfe, unter sie rückt die
 * Bibliothek. Die Playlist hat links die volle Höhe und verliert so in keinem Fenster eine Zeile –
 * unter einer Bühne über die ganze Breite wären es bei 1366 × 768 noch 13 statt 16. Beide Seiten
 * gleich breit, die Bühne aber nie schmaler als mit der Vorschau. In breit und mittel gleich, damit
 * die Listen nicht die Seiten tauschen, sobald die Schublade aufgeht.
 */
export const PLAYER_RASTER_OHNE_VORSCHAU: Record<Stufe, Raster<PlayerFeld>> = {
  breit: OHNE_VORSCHAU,
  mittel: OHNE_VORSCHAU,
  schmal: PLAYER_RASTER.schmal
}

/** Gesamtdauer der Playlist in Sekunden: Videos mit ihrer Länge, Bilder mit der Standzeit. */
export function gesamtdauer(playlist: MediaItem[], bildSek: number): number {
  return playlist.reduce((sum, m) => sum + (m.durationSec ?? bildSek), 0)
}

/**
 * Schlüssel der Playlist-Zeilen: Kennung des Mediums und laufende Nummer JE MEDIUM – das dritte
 * Vorkommen von X heißt `X#3`. Dasselbe Medium darf mehrfach in der Liste stehen; ein Schlüssel
 * aus dem Platz in der Liste ließe React beim Umsortieren jede Zeile neu aufbauen (Skill
 * review-checkliste: „key von Listen mit Medien nicht aus der Position bilden“).
 */
export function zeilenSchluessel(playlist: Pick<MediaItem, 'id'>[]): string[] {
  const gesehen = new Map<string, number>()
  return playlist.map((m) => {
    const n = (gesehen.get(m.id) ?? 0) + 1
    gesehen.set(m.id, n)
    return `${m.id}#${n}`
  })
}

/**
 * Platz für den Befehl `move` (der main nimmt den Eintrag heraus und setzt ihn an `to`), wenn
 * Zeile `von` vor bzw. hinter Zeile `ziel` gezogen wird. −1: eine der Zeilen gibt es nicht.
 * Ergibt sich `von`, ändert sich nichts.
 */
export function zielPlatz(von: number, ziel: number, hinter: boolean): number {
  if (von < 0 || ziel < 0) return -1
  // Platz in der Liste, solange der gezogene Eintrag noch darin steht
  const vor = hinter ? ziel + 1 : ziel
  return vor > von ? vor - 1 : vor
}

type DanachStand = Pick<PlayerState, 'playlist' | 'index' | 'loop' | 'shuffle' | 'shuffleNext'>

/**
 * Platz des Eintrags nach dem laufenden – die Marke „Danach“ in der Playlist: aus `nextIndex`
 * wie im main, also auch bei Zufall (vorab gewürfelt); mit Loop „Eines“ der laufende selbst.
 * −1, wenn danach nichts mehr kommt oder nichts läuft.
 */
export function danachIndex(state: DanachStand): number {
  if (state.playlist.length === 0 || state.index < 0) return -1
  return nextIndex(state)
}

/**
 * Titel dessen, was nach dem laufenden Eintrag kommt („Danach: …“ in der Bühne): derselbe
 * Eintrag wie die Marke in der Playlist; „Ende“, wenn danach nichts mehr kommt. `null`, solange
 * nichts läuft.
 */
export function danach(state: DanachStand): string | null {
  if (state.playlist.length === 0 || state.index < 0) return null
  const i = danachIndex(state)
  return i < 0 ? 'Ende' : state.playlist[i].title
}

export interface PlaylistReiter {
  zahl: string
  /** Alle Medien darin sind gelöscht: ansehen geht, starten nicht */
  leer: boolean
  titel: string
}

/**
 * Reiter einer gespeicherten Playlist: Ein Klick zeigt sie nur, gestartet wird extra (B64). Er zählt,
 * was beim Starten in der Liste steht – „2 von 3“, sobald Medien daraus gelöscht sind (B48).
 * `bibliothek` ist `null`, bis sie geladen ist: Solange zählt er voll, sonst stünde beim Öffnen kurz
 * „0 von 3“ da. Dieselbe Regel hat die Handy-Seite (main/services/player/remotePage.ts).
 */
export function playlistReiter(
  { name, mediaIds }: SavedPlaylist,
  bibliothek: Pick<MediaItem, 'id'>[] | null,
  aufDerWand = false
): PlaylistReiter {
  const vorhanden = new Set(bibliothek?.map((m) => m.id))
  const alle = mediaIds.length
  const da = bibliothek ? mediaIds.filter((id) => vorhanden.has(id)).length : alle
  const weg = alle - da
  const leer = da === 0 && alle > 0
  const medien = da === 0 ? 'leer' : da === 1 ? 'ein Medium' : `${da} Medien`
  const fehlt = weg === 0 ? '' : weg === 1 ? ', eines ist gelöscht' : `, ${weg} sind gelöscht`
  return {
    zahl: weg === 0 ? String(alle) : `${da} von ${alle}`,
    leer,
    titel: aufDerWand
      ? `„${name}“ ist auf der Wand – ein Klick zeigt, was läuft`
      : leer
        ? `„${name}“ lässt sich nicht starten: Alle Medien darin sind aus der Bibliothek gelöscht`
        : `„${name}“ ansehen (${medien}${fehlt}) – auf der Wand ändert sich nichts`
  }
}

/** Name für eine neue Playlist: „Neue Playlist“, sonst „Neue Playlist 2“, „… 3“ */
export function freierName(vergeben: string[]): string {
  const name = 'Neue Playlist'
  let n = 1
  while (vergeben.includes(n === 1 ? name : `${name} ${n}`)) n++
  return n === 1 ? name : `${name} ${n}`
}

type LaufStand = Pick<PlayerState, 'playlist' | 'playlistName'>

/**
 * Die gespeicherte Playlist, die auf der Wand ist; `undefined`, wenn die laufende Liste ohne Namen
 * zusammengestellt wurde oder ihre gespeicherte inzwischen gelöscht ist.
 */
export function laufendePlaylist(
  state: LaufStand,
  gespeichert: SavedPlaylist[]
): SavedPlaylist | undefined {
  return gespeichert.find((p) => p.name === state.playlistName)
}

/**
 * Die gespeicherte Playlist, die nur angesehen wird – `undefined`, wenn das Feld die laufende zeigt.
 * `offen` ist der Reiter, der in diesem Fenster gewählt ist (`null` = immer die laufende). Ist er
 * gelöscht oder läuft er inzwischen, zeigt das Feld die laufende.
 */
export function angesehenePlaylist(
  offen: string | null,
  state: LaufStand,
  gespeichert: SavedPlaylist[]
): SavedPlaylist | undefined {
  if (offen === null || offen === state.playlistName) return undefined
  return gespeichert.find((p) => p.name === offen)
}

/**
 * Was von einer gespeicherten Playlist noch da ist, je mit dem Platz in `mediaIds`: Der Befehl zum
 * Starten zählt dort (`replace` in shared/types.ts), die Liste zeigt Gelöschtes nicht.
 */
export function vorhandeneMedien<T extends Pick<MediaItem, 'id'>>(
  { mediaIds }: Pick<SavedPlaylist, 'mediaIds'>,
  bibliothek: T[] | null
): { medium: T; platz: number }[] {
  const je = new Map(bibliothek?.map((m) => [m.id, m]))
  return mediaIds.flatMap((id, platz) => {
    const medium = je.get(id)
    return medium ? [{ medium, platz }] : []
  })
}

/**
 * Weicht die laufende Liste von ihrer gespeicherten ab? Umgebaut wird in der Show nur, was läuft;
 * gespeichert ist das erst mit „Speichern“. Ein gelöschtes Medium fehlt in beiden und zählt nicht.
 */
export function istGeaendert(
  state: LaufStand,
  gespeichert: SavedPlaylist[],
  bibliothek: Pick<MediaItem, 'id'>[] | null
): boolean {
  const p = laufendePlaylist(state, gespeichert)
  if (!p || !bibliothek) return false
  const soll = vorhandeneMedien(p, bibliothek).map((x) => x.medium.id)
  return soll.join() !== state.playlist.map((m) => m.id).join()
}

/**
 * Suche in der Bibliothek: Medien, in deren Titel jedes Wort der Suche vorkommt – Groß- und
 * Kleinschreibung egal, die Reihenfolge der Wörter auch („auto sponsor“ findet „Sponsor Auto“).
 * Ohne Suchwort alle.
 */
export function sucheMedien<T extends Pick<MediaItem, 'title'>>(medien: T[], suche: string): T[] {
  const woerter = suche.toLocaleLowerCase('de').split(/\s+/).filter(Boolean)
  if (woerter.length === 0) return medien
  return medien.filter((m) => {
    const titel = m.title.toLocaleLowerCase('de')
    return woerter.every((w) => titel.includes(w))
  })
}
