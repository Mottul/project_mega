// Autoritativer Player-Zustand im main-Prozess. Desktop-UI und Handy schicken Befehle
// hierher; die Engine, die treibt (treiber in shared/player.ts), meldet Position/Ende zurück.
// Jede Änderung wird an ALLE Fenster gebroadcastet -> ein einziger, geteilter Zustand.

import {
  EMPTY_PLAYER_STATE,
  inSchleife,
  nextIndex,
  prevIndex,
  rollShuffleNext
} from '@shared/player'
import type { MediaItem, PlayerCommand, PlayerState, PlayerTick } from '@shared/types'
import { getMedia } from './mediaLibrary'
import { getSettings, setSettings } from '../store'

type StateSink = (state: PlayerState) => void
type TickSink = (tick: PlayerTick) => void

let state: PlayerState = { ...EMPTY_PLAYER_STATE }
let stateSink: StateSink = () => {}
let tickSink: TickSink = () => {}
let initialized = false

function ensureInit(): void {
  if (initialized) return
  initialized = true
  const p = getSettings().player
  state = {
    ...EMPTY_PLAYER_STATE,
    imageDurationSec: p.imageDurationSec,
    transition: p.transition,
    transitionMs: p.transitionMs,
    idlePattern: p.idlePattern,
    idleMediaUrl: p.idleMediaUrl,
    idleMediaKind: p.idleMediaKind,
    wall: { width: p.wallWidth, height: p.wallHeight }
  }
}

export function setStateSink(sink: StateSink): void {
  stateSink = sink
}
export function setTickSink(sink: TickSink): void {
  tickSink = sink
}

/** Ist das Werkzeug in einem Fenster offen? Seine Vorschau spielt auch ohne Ausgabe weiter. */
let werkzeugOffen = (): boolean => false
export function setWerkzeugOffen(fn: () => boolean): void {
  werkzeugOffen = fn
}
/** War es beim letzten Seitenwechsel offen? (werkzeugGewechselt) */
let werkzeugWarOffen = false

export function getPlayerState(): PlayerState {
  ensureInit()
  return state
}

/** Wann die Engine, die treibt, die Stelle gemeldet hat (performance.now()); null = seit Start, Sprung
 *  oder „Play“ noch nicht. Dann weiß niemand, ob der Titel irgendwo läuft */
let gemeldetUm: number | null = null
/** Länger (ms) lädt kein Fenster. Meldet so lange niemand etwas, steht der Titel */
const UEBERGABE_MS = 10_000

/**
 * Der Zustand für ein Fenster, das gerade aufgeht: mit der Stelle, an der der laufende Titel jetzt ist.
 * Solange es lädt, meldet niemand mehr. Vorher begann die Ausgabe um die Ladezeit zu früh und blieb so
 * weit hinter Stream und NDI, bis der nächste Titel kam (B67).
 */
export function playerStateJetzt(): PlayerState {
  ensureInit()
  const { playing, positionSec, durationSec } = state
  const seitMs = gemeldetUm === null ? Infinity : performance.now() - gemeldetUm
  if (!playing || seitMs > UEBERGABE_MS || durationSec <= 0) return state
  const stelle = positionSec + seitMs / 1000
  if (inSchleife(state)) return { ...state, positionSec: stelle % durationSec }
  // nicht bis ans Ende: Ein <video>, das dort steht, begänne beim Abspielen von vorn
  return { ...state, positionSec: Math.max(positionSec, Math.min(stelle, durationSec - 0.5)) }
}

// Hält den vorab gewürfelten Shuffle-Index gültig: nach Konsum (ended, ⏭, ✕ am laufenden) oder
// Shuffle-Umschalten wird neu gewürfelt. Playlist-Änderungen führen ihn mit wie den laufenden
// Platz (siehe unten); ist der gewürfelte Eintrag dabei weggefallen, steht er auf −1 und wird hier
// neu gewürfelt. Ein noch gültiger Wert (in Range, != aktueller) bleibt bewusst stehen, damit das
// bereits vorgeladene Medium nicht umsonst geladen wurde.
function normalizeShuffleNext(): void {
  if (!state.shuffle || state.loop === 'one') {
    state.shuffleNext = -1
    return
  }
  const n = state.playlist.length
  if (
    n <= 1 ||
    state.shuffleNext < 0 ||
    state.shuffleNext >= n ||
    state.shuffleNext === state.index
  ) {
    state.shuffleNext = rollShuffleNext(state)
  }
}

/**
 * Unter welchem Namen die laufende Liste gespeichert ist (playlists.ts); null = unter keinem. Meldet
 * den Stand auch, wenn der Name bleibt: Darin bekommt das Handy die gespeicherten Playlists.
 */
export function benenneLaufende(name: string | null): void {
  ensureInit()
  state.playlistName = name
  emitState()
}

function emitState(): void {
  normalizeShuffleNext()
  // Eine leere Liste ist keine laufende Playlist mehr: Ihr Reiter zeigte sonst ▶ über nichts
  if (state.playlist.length === 0) state.playlistName = null
  stateSink({ ...state, playlist: [...state.playlist] })
}

// Der laufende Platz folgt aus dem Befehl, nie aus der Kennung des Mediums: Dasselbe Medium darf
// mehrfach in der Playlist stehen, die Suche nach der Kennung landete auf dem ersten Vorkommen –
// Markierung und „Danach“ stimmten nicht mehr, das zweite A lief ein zweites Mal (P6). Nichts
// gewählt (−1) bleibt nichts gewählt.
// Mit derselben Rechnung der vorab gewürfelte Platz (`shuffleNext`): Blieb er stehen, stand dort
// nach dem Umsortieren ein anderer Eintrag – „Danach“ sprang, und die Ausgabe lud ein anderes
// Medium vor als das schon geladene (P7). Fällt der gewürfelte Eintrag weg, wird neu gewürfelt.

/** Platz eines Eintrags (laufend oder gewürfelt), nachdem der Eintrag `from` nach `to` gezogen
 *  wurde. */
function indexAfterMove(i: number, from: number, to: number): number {
  if (i < 0) return i
  if (i === from) return to // er selbst wurde gezogen
  if (from < i && to >= i) return i - 1 // von davor nach dahinter
  if (from > i && to <= i) return i + 1 // von dahinter nach davor
  return i
}

/** Platz, der läuft, wenn der laufende Eintrag wegfällt (✕ oder Medium gelöscht); −1 = der Player
 *  hält an. `following` ist der Platz, an den der nächste verbliebene Eintrag gerückt ist – die
 *  Länge der Liste, wenn hinter dem laufenden keiner mehr steht.
 *  Es geht mit „Danach“ weiter wie bei ⏭: Die Bühne hat es angekündigt, die Ausgabe hat es schon
 *  vorgeladen; startete ein anderer Eintrag, musste sie ihn neu laden.
 *  - Bei Zufall der gewürfelte Platz, schon durch die Rechnung oben mitgeführt (P8). Er ist danach
 *    der laufende, also würfelt `normalizeShuffleNext` neu, nie auf den laufenden Platz.
 *  - Ohne Zufall der Eintrag, der an den Platz rückt; am Ende der Liste mit Loop „Alle“ der erste,
 *    mit Loop „Aus“ keiner. Vorher startete dort der Eintrag davor, der schon gelaufen war (P9).
 *  - Gibt es kein „Danach“ mehr – mit Loop „Eines“ war es der weggefallene selbst, bei Zufall fiel
 *    der gewürfelte mit weg –, der nachrückende, am Ende der davor. */
function indexAfterCurrentGone(following: number): number {
  const n = state.playlist.length
  const zufall = state.shuffle && state.loop !== 'one'
  if (zufall && state.shuffleNext >= 0) return state.shuffleNext
  if (following < n) return following
  if (zufall || state.loop === 'one') return n - 1
  return state.loop === 'all' ? 0 : -1
}

/** Playlist auf die Einträge kürzen, die es noch gibt (`null` = Medium weg). Jeder entfernte
 *  Eintrag vor dem laufenden rückt ihn eins nach vorn; fällt der laufende selbst weg, geht es mit
 *  „Danach“ weiter (`indexAfterCurrentGone`). Ist nichts mehr übrig oder am Ende mit Loop „Aus“
 *  keiner mehr dran, steht der Player. Der gewürfelte rückt ebenso vor; fällt er selbst weg, wird
 *  neu gewürfelt. */
function keepEntries(entries: (MediaItem | null)[]): void {
  const removedBefore = (i: number): number =>
    entries.slice(0, Math.max(0, i)).filter((m) => !m).length
  const sn = state.shuffleNext
  state.shuffleNext = sn >= 0 && entries[sn] ? sn - removedBefore(sn) : -1
  const currentGone = state.index >= 0 && !entries[state.index]
  const indexShift = removedBefore(state.index)
  state.playlist = entries.filter((m): m is MediaItem => m !== null)
  if (state.playlist.length === 0) goToIndex(-1, false)
  else if (currentGone) {
    // von vorn: Vorher blieb die Stelle des weggefallenen stehen, der nächste begann mittendrin
    goToIndex(indexAfterCurrentGone(state.index - indexShift), state.playing)
  } else if (state.index >= 0) state.index -= indexShift
}

function goToIndex(i: number, play: boolean): void {
  state.index = i
  state.positionSec = 0
  state.durationSec = i >= 0 ? (state.playlist[i]?.durationSec ?? 0) : 0
  state.playing = i >= 0 ? play : false
  state.seekSeq++ // die Engines beginnen den Titel von vorn
  gemeldetUm = null
}

export function applyCommand(cmd: PlayerCommand): void {
  ensureInit()
  switch (cmd.type) {
    case 'play':
      if (state.index >= 0) state.playing = true
      gemeldetUm = null // die letzte Meldung ist von vor der Pause
      break
    case 'pause':
      state.playing = false
      break
    case 'toggle':
      if (state.index >= 0) state.playing = !state.playing
      gemeldetUm = null
      break
    case 'next':
      goToIndex(nextIndex(state), state.playing)
      break
    case 'prev':
      goToIndex(prevIndex(state), state.playing)
      break
    case 'ended': {
      // Von einem Titel, der nicht mehr dran ist: Das Werkzeug ist in einem zweiten Fenster offen,
      // oder jemand ist gerade gesprungen. Sonst fiele der nächste Titel aus (B60)
      if (cmd.seekSeq !== state.seekSeq) return
      const ni = nextIndex(state)
      if (ni < 0) {
        state.playing = false // Ende ohne Loop -> stehen bleiben
      } else {
        goToIndex(ni, state.playing)
      }
      break
    }
    case 'goto':
      if (cmd.index >= 0 && cmd.index < state.playlist.length) goToIndex(cmd.index, true)
      break
    case 'seek':
      state.positionSec = Math.max(0, cmd.positionSec)
      state.seekSeq++
      gemeldetUm = null
      break
    case 'add': {
      const items = cmd.mediaIds.map(getMedia).filter((m): m is MediaItem => m !== null)
      if (items.length === 0) break
      const at =
        cmd.at == null
          ? state.playlist.length
          : Math.max(0, Math.min(cmd.at, state.playlist.length))
      state.playlist.splice(at, 0, ...items)
      if (at <= state.shuffleNext) state.shuffleNext += items.length // davor eingefügt
      // Erstes Medium in eine leere Playlist -> sofort abspielen (kein manuelles Play nötig).
      if (state.index < 0) goToIndex(0, true)
      else if (at <= state.index) state.index += items.length // davor eingefügt
      break
    }
    case 'replace': {
      // Playlist in EINEM Zustandswechsel austauschen (nahtloser Playlist-Wechsel,
      // kein Zwischenschritt über eine leere Liste -> keine Idle-Blende, kein Pause).
      const items = cmd.mediaIds.map(getMedia).filter((m): m is MediaItem => m !== null)
      // Gespeicherte Playlist, deren Medien alle gelöscht sind: Was läuft, läuft weiter. Eine leer
      // gespeicherte leert die Liste
      if (items.length === 0 && cmd.mediaIds.length > 0) break
      state.playlist = items
      state.playlistName = cmd.name ?? null
      state.shuffleNext = -1 // der gewürfelte Eintrag stand in der alten Liste: neu würfeln
      // Der Platz zählt in der Liste des Befehls, Gelöschtes davor fällt weg. Ist der gewählte Titel
      // selbst weg, beginnt der nächste danach, am Ende der letzte
      const davor = cmd.mediaIds.slice(0, Math.max(0, cmd.index ?? 0)).filter((id) => getMedia(id))
      goToIndex(Math.min(davor.length, items.length - 1), items.length > 0)
      break
    }
    case 'remove': {
      if (cmd.index < 0 || cmd.index >= state.playlist.length) break
      // Handy und Playlist nennen den Titel, den sie zeigen. Steht an dem Platz inzwischen ein
      // anderer (doppelter Tipp, woanders umsortiert), war der nicht gemeint
      if (cmd.mediaId !== undefined && cmd.mediaId !== state.playlist[cmd.index].id) break
      const removingCurrent = cmd.index === state.index
      state.playlist.splice(cmd.index, 1)
      // der gewürfelte selbst entfernt: neu würfeln; davor entfernt: minus eins
      if (cmd.index === state.shuffleNext) state.shuffleNext = -1
      else if (cmd.index < state.shuffleNext) state.shuffleNext--
      if (state.playlist.length === 0) {
        goToIndex(-1, false)
      } else if (removingCurrent) {
        // weiter mit „Danach“: dem Eintrag, der jetzt an dieser Stelle steht, bei Zufall dem
        // gewürfelten, am Ende der Liste wie bei ⏭ (−1 hält an)
        goToIndex(indexAfterCurrentGone(cmd.index), state.playing)
      } else if (cmd.index < state.index) {
        state.index-- // davor entfernt
      }
      break
    }
    case 'move': {
      const { from, to } = cmd
      if (from < 0 || from >= state.playlist.length || to < 0 || to >= state.playlist.length) break
      const [m] = state.playlist.splice(from, 1)
      state.playlist.splice(to, 0, m)
      state.index = indexAfterMove(state.index, from, to)
      state.shuffleNext = indexAfterMove(state.shuffleNext, from, to)
      break
    }
    case 'clear':
      state.playlist = []
      goToIndex(-1, false)
      break
    case 'setLoop':
      state.loop = cmd.loop
      break
    case 'setShuffle':
      state.shuffle = cmd.shuffle
      break
    case 'setMuted':
      state.muted = cmd.muted
      break
    case 'setVolume':
      state.volume = Math.max(0, Math.min(1, cmd.volume))
      break
    case 'setImageDuration':
      state.imageDurationSec = Math.max(1, Math.min(3600, Math.round(cmd.seconds)))
      setSettings({ player: { imageDurationSec: state.imageDurationSec } })
      break
    case 'setTransition':
      state.transition = cmd.transition
      if (cmd.transitionMs != null)
        state.transitionMs = Math.max(100, Math.min(5000, Math.round(cmd.transitionMs)))
      setSettings({ player: { transition: state.transition, transitionMs: state.transitionMs } })
      break
    case 'setDefaultFit':
      // Reine Einstellung (kein Wiedergabe-Zustand) – wirkt auf neue Importe/Uploads.
      setSettings({ player: { defaultFit: cmd.fit } })
      break
    case 'setIdlePattern':
      state.idlePattern = cmd.pattern
      setSettings({ player: { idlePattern: state.idlePattern } })
      break
    case 'setIdleMedia':
      if (cmd.url) {
        state.idlePattern = 'custom'
        state.idleMediaUrl = cmd.url
        state.idleMediaKind = cmd.kind
      } else {
        state.idlePattern = 'off'
        state.idleMediaUrl = null
        state.idleMediaKind = null
      }
      setSettings({
        player: {
          idlePattern: state.idlePattern,
          idleMediaUrl: state.idleMediaUrl,
          idleMediaKind: state.idleMediaKind
        }
      })
      break
  }
  emitState()
}

/** Position und Dauer von der Engine, die treibt. Nur leichter Tick (kein State). Gehört die
 *  Meldung zu einem Titel von eben, verstellte sie die Stelle des neuen: verworfen. */
export function reportPlayback(positionSec: number, durationSec: number, seekSeq: number): void {
  ensureInit()
  if (seekSeq !== state.seekSeq) return
  state.positionSec = positionSec
  gemeldetUm = performance.now()
  if (durationSec > 0) state.durationSec = durationSec
  tickSink({ positionSec, durationSec: state.durationSec })
}

/** An wie vielen Stellen der Player zu sehen ist: Monitor, NDI, Stream, offenes Werkzeug */
const zuSehen = (): number =>
  [state.outputOpen, state.ndiActive, state.streamActive, werkzeugOffen()].filter(Boolean).length

/**
 * Eine Ausgabe ist zu Ende. Ist der Player danach nirgends mehr zu sehen, hält er an derselben
 * Stelle an (F25): Sonst stünde er weiter auf „spielt“ und hielte den Rechner wach, und beim
 * nächsten Öffnen des Werkzeugs liefe er von selbst weiter, mit Ton.
 */
function ausgabeZuEnde(): void {
  if (zuSehen() === 0) state.playing = false
}

/**
 * Ein Fenster der App hat die Seite gewechselt oder ist zu. Ging damit das Werkzeug zu, gilt
 * dasselbe: Zeigt den Player nichts mehr, hält er an derselben Stelle an (B60). Nur in diesem
 * Moment – sonst hielte jeder andere Seitenwechsel an, was jemand vom Handy gestartet hat.
 */
export function werkzeugGewechselt(): void {
  const offen = werkzeugOffen()
  const zugegangen = werkzeugWarOffen && !offen
  werkzeugWarOffen = offen
  if (!zugegangen || !state.playing || zuSehen() > 0) return
  state.playing = false
  emitState()
}

/** Spielt er, und hielte er an, wenn eine Ausgabe jetzt endet? (Rückfrage in live/jetztLive.ts) */
export function haeltDannAn(): boolean {
  ensureInit()
  return state.playing && zuSehen() === 1
}

export function setOutputOpen(open: boolean): void {
  ensureInit()
  state.outputOpen = open
  if (open) {
    const p = getSettings().player
    state.wall = { width: p.wallWidth, height: p.wallHeight }
  } else ausgabeZuEnde()
  emitState()
}

/** NDI-Ausgabe an/aus (playerNdi.ts) – nur für die Anzeige am Startbildschirm. */
export function setPlayerNdiActive(active: boolean): void {
  ensureInit()
  if (state.ndiActive === active) return
  state.ndiActive = active
  if (!active) ausgabeZuEnde()
  emitState()
}

/** Stream fürs Heimnetz an/aus (playerStream.ts) – nur für die Anzeige am Startbildschirm. */
export function setPlayerStreamActive(active: boolean): void {
  ensureInit()
  if (state.streamActive === active) return
  state.streamActive = active
  if (!active) ausgabeZuEnde()
  emitState()
}

/** Playlist-Snapshots aus der Bibliothek auffrischen (nach Reconvert/Änderungen);
 *  entfernt zwischenzeitlich gelöschte Medien, behält Reihenfolge + aktuelles. */
export function refreshPlaylist(): void {
  ensureInit()
  if (state.playlist.length === 0) return
  const fresh = state.playlist.map((m) => getMedia(m.id))
  // nur wirklich neu broadcasten, wenn sich etwas geändert hat
  const changed = fresh.some(
    (m, i) =>
      !m || (m !== state.playlist[i] && JSON.stringify(m) !== JSON.stringify(state.playlist[i]))
  )
  if (!changed) return
  keepEntries(fresh)
  emitState()
}

/** Aus der Bibliothek gelöschtes Medium aus der Playlist entfernen. */
export function dropMediaFromPlaylist(mediaId: string): void {
  ensureInit()
  if (!state.playlist.some((m) => m.id === mediaId)) return
  keepEntries(state.playlist.map((m) => (m.id === mediaId ? null : m)))
  emitState()
}
