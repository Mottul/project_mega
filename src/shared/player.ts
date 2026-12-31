// Reine Wiedergabe-Logik ohne Seiteneffekte. Bewusst hier in shared, damit der
// main-Prozess (autoritativer Zustand) UND das Ausgabefenster (Vor-Pufferung des
// nächsten Mediums für nahtlose Übergänge) EXAKT dieselbe Reihenfolge berechnen.

import type { MediaItem, PlayerState } from './types'

export const EMPTY_PLAYER_STATE: PlayerState = {
  playlist: [],
  playlistName: null,
  index: -1,
  playing: false,
  loop: 'all',
  shuffle: false,
  muted: true,
  volume: 1,
  positionSec: 0,
  durationSec: 0,
  imageDurationSec: 10,
  transition: 'cut',
  transitionMs: 500,
  idlePattern: 'off',
  idleMediaUrl: null,
  idleMediaKind: null,
  outputOpen: false,
  ndiActive: false,
  streamActive: false,
  wall: { width: 1920, height: 1080 },
  seekSeq: 0,
  shuffleNext: -1
}

/**
 * Kennung des Originals, wenn das Medium vom Handy kam (`player-uploads/<Kennung>/<Name>`), sonst
 * `null`. Am Ordner erkannt, nicht am ganzen Pfad: Als die App umbenannt wurde, zog der
 * Benutzerordner um – Medien von davor nennen noch den alten.
 */
export function uploadKennung(sourcePath: string | null): string | null {
  const teile = /[\\/]player-uploads[\\/]([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})[\\/]/
  return teile.exec(sourcePath ?? '')?.[1] ?? null
}

/** Wo die Wiedergabe-Engine läuft: im Ausgabefenster, im Spiegel für NDI und Stream oder in der
 *  Vorschau des Werkzeugs */
export type PlayerRolle = 'ausgabe' | 'spiegel' | 'vorschau'

/**
 * Wer die Playlist treibt: Genau einer zählt die Zeit und meldet das Ende eines Titels, die anderen
 * zeigen nur mit (B60). Der Spiegel geht der Vorschau vor, auch wenn das Werkzeug offen ist:
 * Minimiert oder verdeckt hält Chromium ihr Fenster an, und mit ihr stand der Stream. Der Spiegel
 * läuft unsichtbar und nie gedrosselt.
 */
export function treiber(
  state: Pick<PlayerState, 'outputOpen' | 'ndiActive' | 'streamActive'>
): PlayerRolle {
  if (state.outputOpen) return 'ausgabe'
  return state.ndiActive || state.streamActive ? 'spiegel' : 'vorschau'
}

/**
 * Muss die Vorschau weiterlaufen, auch wenn niemand ihr Fenster sieht (minimiert, verdeckt)? Ja,
 * solange sie die Playlist treibt oder zu hören ist. Zeigt sie nur stumm mit, darf Chromium sie
 * anhalten – das spart in der Show Rechenzeit, und zurück im Bild zieht sie nach (gleichlauf.ts).
 */
export function vorschauGebraucht(
  state: Pick<PlayerState, 'playing' | 'muted' | 'outputOpen' | 'ndiActive' | 'streamActive'>
): boolean {
  if (!state.playing || state.outputOpen) return false
  return treiber(state) === 'vorschau' || !state.muted
}

/** Läuft der Titel in der Schleife? Dann meldet niemand sein Ende, das <video> beginnt selbst von vorn */
export function inSchleife(state: Pick<PlayerState, 'playlist' | 'loop'>): boolean {
  return state.loop === 'one' || (state.playlist.length === 1 && state.loop === 'all')
}

/** Index des nächsten Mediums (−1 = nichts mehr / gestoppt).
 *  Bewusst DETERMINISTISCH (auch bei Shuffle): main würfelt `shuffleNext` vorab,
 *  hier wird nur gelesen -> Engine-Preload und main wählen garantiert dasselbe
 *  Medium (gapless). */
export function nextIndex(
  state: Pick<PlayerState, 'playlist' | 'index' | 'loop' | 'shuffle' | 'shuffleNext'>
): number {
  const n = state.playlist.length
  if (n === 0) return -1
  if (state.loop === 'one') return state.index < 0 ? 0 : state.index
  if (state.shuffle) {
    if (n === 1) return state.loop === 'all' ? 0 : -1
    const sn = state.shuffleNext
    if (sn >= 0 && sn < n && sn !== state.index) return sn
    // Fallback ohne Zufall (falls main noch nicht gewürfelt hat) -> beide Seiten
    // kommen auch dann zum selben Ergebnis.
    return (state.index + 1) % n
  }
  const next = state.index + 1
  if (next < n) return next
  return state.loop === 'all' ? 0 : -1
}

/** Würfelt den nächsten Shuffle-Index (≠ aktueller). Nur der main-Prozess ruft
 *  das auf; das Ergebnis wandert als `shuffleNext` in den Zustand. */
export function rollShuffleNext(state: Pick<PlayerState, 'playlist' | 'index' | 'loop'>): number {
  const n = state.playlist.length
  if (n === 0) return -1
  if (n === 1) return state.loop === 'all' ? 0 : -1
  let r = state.index
  while (r === state.index) r = Math.floor(Math.random() * n)
  return r
}

/** Index des vorherigen Mediums (für die Zurück-Taste). */
export function prevIndex(state: Pick<PlayerState, 'playlist' | 'index' | 'loop'>): number {
  const n = state.playlist.length
  if (n === 0) return -1
  const prev = state.index - 1
  if (prev >= 0) return prev
  return state.loop === 'all' ? n - 1 : 0
}

/** Aktuell gewähltes Medium oder null. */
export function currentItem(state: Pick<PlayerState, 'playlist' | 'index'>): MediaItem | null {
  if (state.index < 0 || state.index >= state.playlist.length) return null
  return state.playlist[state.index]
}
