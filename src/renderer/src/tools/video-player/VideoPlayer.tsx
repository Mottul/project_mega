// Video-Player: Bibliothek (Import auf Wand-Auflösung), Playlist und Bühne, Ausgabe auf einem
// Monitor, als NDI-Quelle und per Handy. Hier stehen Zustand, Einstellungen und das
// Zusammensetzen; die Teile liegen daneben (Library, Playlist, Stage, SetupPanels, NdiPanel,
// usePlayback). Der Wiedergabezustand tickt im main, das Fenster spiegelt ihn.
//
// Die drei Felder stehen in einer Arbeitsfläche (components/WorkArea.tsx, Raster in layout.ts):
// je nach Platz nebeneinander oder übereinander, die Listen scrollen in sich, die Seite nicht. Die
// Vorschau lässt sich ausblenden (B25): Das Raster ändert sich, die Felder bleiben dieselben.

import { useEffect, useState } from 'react'
import { useKiosk } from '@renderer/launcher/kiosk'
import { AlertTriangle, Pause, Play } from 'lucide-react'
import { OutputControls, useOutputTarget } from '@renderer/components/OutputControl'
import {
  BarDivider,
  BarToggle,
  PanelGroup,
  ToolBar,
  ToolShell
} from '@renderer/components/ToolShell'
import { RemoteSection, RemoteToggle, useRemoteControl } from '@renderer/components/RemoteControl'
import { StreamSection, useStream } from '@renderer/components/StreamAusgabe'
import { WorkArea } from '@renderer/components/WorkArea'
import { Alert } from '@renderer/components/ui/alert'
import { api } from '@renderer/lib/api'
import { useSchild } from '@renderer/lib/doppelklick'
import { updateSettings, useSettings } from '@renderer/lib/settings'
import { flag, usePersistentState } from '@renderer/lib/usePersistentState'
import { EMPTY_PLAYER_STATE } from '@shared/player'
import {
  DEFAULT_PLAYER_SETTINGS,
  type AppSettings,
  type FitMode,
  type MediaItem,
  type PlayerEncoderStatus,
  type PlayerState,
  type PlaylistAuftrag,
  type PlaylistErgebnis,
  type SavedPlaylist,
  type SettingsPatch
} from '@shared/types'
import { fmtTime } from './format'
import {
  angesehenePlaylist,
  PLAYER_RASTER,
  PLAYER_RASTER_OHNE_VORSCHAU,
  vorhandeneMedien
} from './layout'
import { Library } from './Library'
import { NdiSection, usePlayerNdi } from './NdiPanel'
import { PlaylistFeld } from './Playlist'
import {
  FitSection,
  IdleSection,
  ImportSection,
  WallSection,
  WiedergabeSection
} from './SetupPanels'
import { Stage } from './Stage'
import { usePlayback } from './usePlayback'

/** Datenraten für den Stream (kbit/s): bewegtes Bild braucht mehr als die Timer-Anzeige –
 *  1080p30 um 6 Mbit/s, das schafft das WLAN einer TV-Box (keine LAN-Buchse) noch sicher. */
const STREAM_RATEN: [number, string][] = [
  [3000, 'Sparsam (3 Mbit/s)'],
  [6000, 'Normal (6 Mbit/s)'],
  [10000, 'Hoch (10 Mbit/s)']
]

const KEINE_MEDIEN: MediaItem[] = []

export function VideoPlayer(): JSX.Element {
  // Kundenansicht: technische Setup-Optionen ausblenden (Wand/Auflösung, Encoder,
  // Idle-Bild). Bibliothek, Import, Fit-Modus, Fernsteuerung, Ausgabe und Playlist
  // bleiben voll bedienbar.
  const locked = useKiosk()
  const [enc, setEnc] = useState<PlayerEncoderStatus | null>(null)
  // null, bis die Bibliothek geladen ist – die Reiter gespeicherter Playlists zählen sonst null Medien
  const [geladen, setLibrary] = useState<MediaItem[] | null>(null)
  const library = geladen ?? KEINE_MEDIEN
  const [pstate, setPstate] = useState<PlayerState>(EMPTY_PLAYER_STATE)

  const [wallW, setWallW] = useState(1920)
  const [wallH, setWallH] = useState(1080)
  const ndi = usePlayerNdi(wallW, wallH)
  const streamCfg = useSettings((s) => s.player.stream) ?? DEFAULT_PLAYER_SETTINGS.stream
  const stream = useStream(api.player, streamCfg)
  const [fit, setFit] = useState<FitMode>('blur')
  const [blurStrength, setBlurStrength] = useState(50)
  const [blurDarken, setBlurDarken] = useState(0)
  const [loudnorm, setLoudnorm] = useState(false)
  const [loudnormI, setLoudnormI] = useState(-16)
  const out = useOutputTarget()
  const setZiel = out.setZiel
  const [vorschau, setVorschau] = usePersistentState('player:vorschau', true, flag)
  const [schild, schildAuf] = useSchild()

  const rc = useRemoteControl(api.player, 8088)
  const [saved, setSaved] = useState<SavedPlaylist[]>([])
  // Der offene Reiter – nur dieses Fensters: Ansehen ändert auf der Wand nichts (B64). null = immer
  // die laufende, auch wenn sie wechselt
  const [offen, setOffen] = useState<string | null>(null)
  const angesehen = angesehenePlaylist(offen, pstate, saved)
  useEffect(() => {
    // Sie läuft jetzt oder ist gelöscht: Von hier an folgt das Feld wieder der Wand
    if (offen !== null && !angesehen) setOffen(null)
  }, [offen, angesehen])

  /** Die angesehene Playlist auf die Wand bringen, ab einem Platz in ihren `mediaIds` */
  function starteAngesehene(platz: number): void {
    if (!angesehen) return
    const { name, mediaIds } = angesehen
    void api.player.command({ type: 'replace', mediaIds, name, index: platz })
  }
  // Läuft nichts, startet Play die Playlist, die man gerade ansieht. Sonst gilt es immer der Wand
  const playStartet =
    pstate.index < 0 && angesehen && vorhandeneMedien(angesehen, geladen).length > 0
      ? () => starteAngesehene(0)
      : null
  const playback = usePlayback(pstate, playStartet)

  /**
   * Gespeicherte Playlists ändert der main; dieses Fenster bekommt den neuen Stand als Antwort. Liste
   * und offener Reiter wechseln zusammen – kurz eine ohne die andere, und das Feld spränge zur Wand.
   */
  async function aenderePlaylist(auftrag: PlaylistAuftrag): Promise<PlaylistErgebnis> {
    const ergebnis = await api.player.playlistAendern(auftrag)
    setSaved(ergebnis.playlists)
    if (ergebnis.ok && auftrag.type === 'neu') setOffen(auftrag.name)
    if (ergebnis.ok && auftrag.type === 'umbenennen')
      setOffen((o) => (o === auftrag.name ? auftrag.neu : o))
    return ergebnis
  }

  /** Medien aus der Bibliothek kommen in die Playlist, die im Feld offen ist – nicht immer auf die Wand */
  function zurPlaylist(mediaIds: string[]): void {
    if (angesehen) void aenderePlaylist({ type: 'einfuegen', name: angesehen.name, mediaIds })
    else void api.player.command({ type: 'add', mediaIds })
  }

  function loadLibrary(): void {
    void api.player.libraryList().then(setLibrary)
  }

  useEffect(() => {
    void api.player.encoders().then(setEnc)
    loadLibrary()
    void api.player.getState().then(setPstate)
    // Einstellungen übernehmen – beim Start und wenn ein anderes Fenster oder das Handy sie
    // ändert (z. B. gespeicherte Playlists, Fit-Modus): sonst schriebe dieses Fenster später
    // seinen veralteten Stand zurück.
    const applySettings = (s: AppSettings): void => {
      setWallW(s.player.wallWidth)
      setWallH(s.player.wallHeight)
      setFit(s.player.defaultFit)
      setBlurStrength(s.player.blurStrength ?? 50)
      setBlurDarken(s.player.blurDarken ?? 0)
      setLoudnorm(s.player.loudnormEnabled ?? false)
      setLoudnormI(s.player.loudnormI ?? -16)
      setSaved(s.player.savedPlaylists ?? [])
      // gemerktes Ziel (Monitor oder „Als Fenster“) gewinnt über die Vorwahl
      if (s.player.outputDisplayId != null) setZiel(s.player.outputDisplayId)
    }
    void api.getSettings().then(applySettings)
    const offSettings = api.onSettingsChanged(applySettings)

    const offLib = api.player.onLibraryChanged(() => loadLibrary())
    const offState = api.player.onState(setPstate)
    return () => {
      offSettings()
      offLib()
      offState()
    }
    // setZiel ist stabil (useState) – die Abhängigkeit löst keinen zweiten Lauf aus
  }, [setZiel])

  const { current, position, duration } = playback

  // Nur die geänderten Felder schicken – main führt sie feldweise zusammen.
  async function persistPlayer(patch: NonNullable<SettingsPatch['player']>): Promise<void> {
    await api.setSettings({ player: patch })
  }

  function setWall(w: number, h: number): void {
    const ww = Math.max(2, w)
    const hh = Math.max(2, h)
    setWallW(ww)
    setWallH(hh)
    void persistPlayer({ wallWidth: ww, wallHeight: hh })
  }

  const ffmpegMissing = enc && !enc.ffmpegFound

  return (
    <ToolShell
      id="video-player"
      bar={
        <ToolBar
          label="Ausgabe"
          active={
            pstate.outputOpen || Boolean(ndi.status?.running) || Boolean(stream.status?.running)
          }
          statusName={!current ? 'Playlist leer' : pstate.playing ? 'Läuft gerade' : 'Angehalten'}
          statusInfo={
            current
              ? 'Das Medium, das gerade dran ist, mit Zeit und Dauer.'
              : 'Ein Doppelklick in der Bibliothek legt ein Medium in die Playlist.'
          }
          statusKuerzt
          status={
            current ? (
              <>
                {pstate.playing ? (
                  <Play className="size-3.5 shrink-0 fill-current text-primary" />
                ) : (
                  <Pause className="size-3.5 shrink-0 text-muted-foreground" />
                )}
                <span className="max-w-[18rem] truncate font-medium" title={current.title}>
                  {current.title}
                </span>
                {current.kind !== 'image' && (
                  <span className="shrink-0 whitespace-nowrap text-muted-foreground">
                    {fmtTime(position)} / {fmtTime(duration)}
                  </span>
                )}
              </>
            ) : (
              <span className="text-muted-foreground">Playlist leer</span>
            )
          }
        >
          <OutputControls
            target={out}
            open={pstate.outputOpen}
            onStart={(ziel) => api.player.openOutput(ziel)}
            onStop={() => api.player.closeOutput()}
          />
          <BarDivider />
          <BarToggle
            on={Boolean(ndi.status?.running)}
            disabled={!ndi.status?.available}
            title={
              ndi.status?.available === false
                ? 'NDI-Modul nicht verfügbar (npm run ndi:setup, siehe docs/NDI.md)'
                : 'Wandbild als NDI-Quelle ins Netz senden'
            }
            onClick={() => void ndi.toggle()}
          >
            NDI
          </BarToggle>
          <BarToggle
            on={Boolean(stream.status?.running)}
            title="Wiedergabe mit Ton als Stream ins Heimnetz senden (H.264, z. B. für Heimkino oder VLC)"
            onClick={() => void stream.toggle()}
          >
            Stream
          </BarToggle>
          <RemoteToggle rc={rc} />
        </ToolBar>
      }
      // Gruppen nach B35 (Skizze docs/bilder/schublade-player-timer.svg): Import stellt man einmal
      // ein – zugeklappt unter „Erweitert“
      aside={
        <>
          <PanelGroup name="Inhalt">
            {!locked && (
              <WallSection wallW={wallW} wallH={wallH} onWall={setWall} monitor={out.display} />
            )}
            <FitSection
              fit={fit}
              setFit={setFit}
              blurStrength={blurStrength}
              setBlurStrength={setBlurStrength}
              blurDarken={blurDarken}
              setBlurDarken={setBlurDarken}
              persist={persistPlayer}
              library={library}
              wallW={wallW}
              wallH={wallH}
            />
          </PanelGroup>
          <PanelGroup name="Ablauf">
            <WiedergabeSection pstate={pstate} />
            {!locked && <IdleSection pstate={pstate} />}
          </PanelGroup>
          <PanelGroup name="Ausgaben">
            <NdiSection wallW={wallW} wallH={wallH} status={ndi.status} />
            <StreamSection
              status={stream.status}
              cfg={streamCfg}
              patch={(p) => updateSettings({ player: { stream: p } })}
              raten={STREAM_RATEN}
              hinweis="Ein/Aus mit „Stream“ in der Ausgabe-Leiste. Bild und Ton für Geräte ohne NDI – läuft auch über WLAN."
            />
            <RemoteSection
              rc={rc}
              hint="Das Handy steuert die Wiedergabe und lädt Medien hoch. Ein/Aus mit „Handy“ in der Ausgabe-Leiste."
            />
          </PanelGroup>
          <PanelGroup name="Erweitert">
            {!locked && (
              <ImportSection
                enc={enc}
                loudnorm={loudnorm}
                setLoudnorm={setLoudnorm}
                loudnormI={loudnormI}
                setLoudnormI={setLoudnormI}
                persist={persistPlayer}
                library={library}
                wallW={wallW}
                wallH={wallH}
              />
            )}
          </PanelGroup>
        </>
      }
      main={
        <div className="flex h-full min-h-0 flex-col">
          {ffmpegMissing && (
            <div className="shrink-0 px-3 pt-3">
              <Alert tone="warning" icon={AlertTriangle} title="ffmpeg nicht gefunden">
                Zum Konvertieren der Medien wird das gebündelte ffmpeg benötigt. Im Dev-Modus über
                <code className="mx-1 rounded bg-muted px-1">npm run ff:fetch</code> bereitstellen;
                im fertigen Paket ist es enthalten.
                {enc?.error ? ` (${enc.error})` : ''}
              </Alert>
            </div>
          )}
          <div className="relative min-h-0 flex-1">
            {/* Reihenfolge der Felder immer gleich – wo sie stehen, sagt das Raster */}
            <WorkArea raster={vorschau ? PLAYER_RASTER : PLAYER_RASTER_OHNE_VORSCHAU}>
              <Library
                library={library}
                fit={fit}
                wallW={wallW}
                wallH={wallH}
                onReload={loadLibrary}
                onZurPlaylist={zurPlaylist}
                ziel={angesehen?.name ?? null}
              />
              <PlaylistFeld
                pstate={pstate}
                library={geladen}
                saved={saved}
                angesehen={angesehen}
                onOffen={setOffen}
                onStarten={starteAngesehene}
                onAendern={aenderePlaylist}
              />
              <Stage
                pstate={pstate}
                playback={playback}
                playStartet={playStartet}
                wand={{ width: wallW, height: wallH }}
                vorschau={vorschau}
                onVorschau={() => {
                  schildAuf()
                  setVorschau((v) => !v)
                }}
              />
            </WorkArea>
            {/* Wo der Knopf der Vorschau war, liegt nach dem Klick die Bibliothek oder das Bild */}
            {schild && <div data-testid="schild" className="absolute inset-0 z-20" />}
          </div>
        </div>
      }
    />
  )
}
