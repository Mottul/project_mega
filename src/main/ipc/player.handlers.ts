import { readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { ausgabeZiel } from '@shared/ausgabe'
import { Channels, MEDIA_PROTOCOL } from '@shared/ipc-contracts'
import { MEDIA_EXTENSIONS } from '@shared/mediaExtensions'
import { vorschauGebraucht } from '@shared/player'
import {
  FIT_MODES,
  type FitMode,
  type PlayerCommand,
  type PlayerImportRequest
} from '@shared/types'
import { broadcast } from '../services/broadcast'
import { showOpenDialog } from '../services/fileDialogs'
import { liveAbgleich } from '../services/live/jetztLive'
import { convertManager } from '../services/player/convertManager'
import { detectEncoders } from '../services/player/encoder'
import {
  clearLibrary,
  deleteMedia,
  getMedia,
  listMedia,
  mediaDir,
  raeumeVerwaisteOriginale
} from '../services/player/mediaLibrary'
import {
  applyCommand,
  dropMediaFromPlaylist,
  getPlayerState,
  playerStateJetzt,
  refreshPlaylist,
  reportPlayback,
  setStateSink,
  setTickSink,
  setWerkzeugOffen,
  werkzeugGewechselt
} from '../services/player/playerState'
import { aenderePlaylists } from '../services/player/playlists'
import { closePlayerOutput, openPlayerOutput } from '../services/player/playerWindow'
import { getPlayerNdiStatus, startPlayerNdi, stopPlayerNdi } from '../services/player/playerNdi'
import {
  getPlayerStreamStatus,
  startPlayerStream,
  stopPlayerStream
} from '../services/player/playerStream'
import {
  getRemoteStatus,
  pushRemoteImport,
  pushRemoteLibrary,
  pushRemoteState,
  pushRemoteTick,
  startRemote,
  stopRemote
} from '../services/player/remoteServer'
import { raeumeHalbeUploads } from '../services/player/uploads'
import { beiSeitenwechsel, haltWach, zeigtRoute } from '../services/windows/appWindows'
import { registerRemoteControl } from './remoteControls'
import { getSettings, setSettings } from '../services/store'
import { handle } from './kanal'

let wired = false

const WERKZEUG = '/tool/video-player'
/** Solange die Vorschau treibt oder zu hören ist, läuft ihr Fenster auch minimiert weiter */
const vorschauWachhalten = (): void => haltWach(WERKZEUG, vorschauGebraucht(getPlayerState()))

/** Ein Medium kam dazu, wurde anders oder ist weg: allen Fenstern und dem Handy sagen */
function bibliothekGeaendert(): void {
  broadcast(Channels.player.onLibraryChanged)
  pushRemoteLibrary()
}

// Live-Updates (Konvertierung, Bibliothek, Zustand) an alle Fenster UND – falls
// aktiv – an die Tablet-Clients (SSE) spiegeln.
function wireSinks(): void {
  if (wired) return
  wired = true
  convertManager.setSink((job) => {
    broadcast(Channels.player.onConvertUpdate, job)
    pushRemoteImport(job)
  })
  convertManager.setLibrarySink(() => {
    refreshPlaylist() // Playlist-Snapshots nach Reconvert/Änderung auffrischen
    bibliothekGeaendert()
  })
  setStateSink((state) => {
    broadcast(Channels.player.onState, state)
    pushRemoteState(state)
    liveAbgleich()
    vorschauWachhalten()
  })
  setTickSink((tick) => {
    broadcast(Channels.player.onTick, tick)
    pushRemoteTick(tick)
  })
  setWerkzeugOffen(() => zeigtRoute(WERKZEUG))
  beiSeitenwechsel(() => {
    werkzeugGewechselt()
    vorschauWachhalten()
  })
}

export function registerPlayerHandlers(): void {
  wireSinks()

  // Bibliothek & Konvertierung
  handle(Channels.player.encoders, () => detectEncoders())
  handle(Channels.player.import, (_e, req: PlayerImportRequest) => {
    // Einpass-Art nur aus der festen Liste (sonst die sichere Vorgabe)
    const fitMode = FIT_MODES.includes(req?.fitMode) ? req.fitMode : 'blur'
    return convertManager.enqueue({ ...req, fitMode })
  })
  handle(Channels.player.convertList, () => convertManager.list())
  handle(Channels.player.convertCancel, (_e, id: string) => convertManager.cancel(id))
  handle(Channels.player.convertStartNow, (_e, id: unknown) => {
    if (typeof id === 'string') convertManager.startNow(id)
  })
  handle(Channels.player.convertClearFinished, () => convertManager.clearFinished())
  handle(Channels.player.libraryList, () => listMedia())
  handle(Channels.player.libraryDelete, (_e, id: string) => {
    convertManager.cancelReconvert(id)
    deleteMedia(id)
    dropMediaFromPlaylist(id)
    bibliothekGeaendert()
  })
  handle(Channels.player.libraryClear, () => {
    convertManager.cancelReconvert()
    clearLibrary()
    applyCommand({ type: 'clear' })
    bibliothekGeaendert()
  })
  handle(Channels.player.pickIdleMedia, async () => {
    const res = await showOpenDialog(null, {
      title: 'Bild oder Video für „Wenn nichts läuft“ wählen',
      properties: ['openFile'],
      // Dieselbe Menge, die der Konverter tatsächlich verarbeitet (vorher fehlten
      // hier u.a. mxf/mpg/wmv/mts/tif – Drift zwischen Dialog und Import).
      filters: [{ name: 'Bilder & Videos', extensions: [...MEDIA_EXTENSIONS] }]
    })
    if (res.canceled || res.filePaths.length === 0) return null
    const src = res.filePaths[0]
    // Auf die Wand-Auflösung backen (Fit) und nach H.264/MP4 bzw. JPG konvertieren –
    // sonst spielt z.B. ein inkompatibler Codec auf der Ausgabe gar nicht. Der
    // eindeutige Dateiname verhindert EPERM auf eine evtl. noch gehaltene Idle-Datei.
    const { storedName, kind } = await convertManager.convertIdle(src)
    // Alte Idle-Dateien best effort aufräumen (die gerade aktive ist evtl. noch
    // gesperrt -> wird beim nächsten Wechsel mitgenommen).
    for (const f of readdirSync(mediaDir())) {
      if (f.startsWith('__idle') && f !== storedName) {
        try {
          rmSync(join(mediaDir(), f))
        } catch {
          // gesperrt/in Benutzung -> ignorieren
        }
      }
    }
    return { url: `${MEDIA_PROTOCOL}://library/${storedName}?v=${Date.now()}`, kind }
  })

  handle(Channels.player.mediaDir, () => mediaDir())
  handle(
    Channels.player.reconvert,
    (_e, mediaIds: string[], wall: { width: number; height: number }, fitIn?: FitMode) => {
      const fit = fitIn && FIT_MODES.includes(fitIn) ? fitIn : undefined
      const items: {
        sourcePath: string
        title: string
        fit: FitMode
        width: number
        height: number
        reconvertId: string
      }[] = []
      let skipped = 0
      for (const id of mediaIds) {
        const m = getMedia(id)
        // Unverändert übernommen: hängt nicht an der Wandgröße und nicht an Blur oder Lautheit –
        // nur neu, wenn ausdrücklich eine andere Einpass-Art gewählt wird
        if (m?.fitMode === 'original' && (!fit || fit === 'original')) continue
        if (!m || !m.sourcePath) {
          skipped++
          continue
        }
        items.push({
          sourcePath: m.sourcePath, // immer aus dem Original neu aufbereiten
          title: m.title,
          fit: fit ?? m.fitMode, // optionaler Override -> andere Aufbereitung anwenden
          width: wall.width,
          height: wall.height,
          reconvertId: id
        })
      }
      const { jobIds } = items.length ? convertManager.enqueueReconvert(items) : { jobIds: [] }
      return { jobIds, skipped }
    }
  )

  // Wiedergabe & Ausgabe
  handle(Channels.player.getState, () => playerStateJetzt())
  handle(Channels.player.command, (_e, cmd: PlayerCommand) => applyCommand(cmd))
  handle(Channels.player.playlistAendern, (e, a) => aenderePlaylists(a, e.sender.id))
  handle(Channels.player.report, (_e, positionSec, durationSec, seekSeq) =>
    reportPlayback(positionSec, durationSec, seekSeq)
  )
  handle(Channels.player.openOutput, (_e, z: unknown) => {
    const ziel = ausgabeZiel(z)
    if (ziel == null) return
    setSettings({ player: { outputDisplayId: ziel } })
    openPlayerOutput(ziel)
  })
  handle(Channels.player.closeOutput, () => closePlayerOutput())

  // Fernsteuerung (Tablet) – gemerkt unter player.remoteEnabled/remotePort. War sie an, startet sie
  // hier gleich wieder: Aufräumen vorher, danach lädt vielleicht schon ein Handy.
  raeumeHalbeUploads()
  void raeumeVerwaisteOriginale()
  registerRemoteControl({
    id: 'player',
    channels: Channels.player,
    start: startRemote,
    stop: stopRemote,
    status: getRemoteStatus,
    persisted: () => {
      const p = getSettings().player
      return { enabled: p.remoteEnabled, port: p.remotePort }
    },
    persist: ({ enabled, port }) =>
      setSettings({ player: { remoteEnabled: enabled, remotePort: port } })
  })

  // NDI-Ausgabe (experimentell; ohne optionales Binding meldet Status "nicht verfügbar").
  // Der Ton-Kanal des Spiegels (ndiAudio) wird in playerErfassung.ts verdrahtet.
  handle(Channels.player.ndiStart, (_e, cfg) => startPlayerNdi(cfg))
  handle(Channels.player.ndiStop, () => stopPlayerNdi())
  handle(Channels.player.ndiStatus, () => getPlayerNdiStatus())

  // Stream fürs Heimnetz mit Ton (H.264 + AAC über HTTP); Werte prüft clampStreamConfig.
  handle(Channels.player.streamStart, (_e, cfg) => startPlayerStream(cfg))
  handle(Channels.player.streamStop, () => stopPlayerStream())
  handle(Channels.player.streamStatus, () => getPlayerStreamStatus())
}
