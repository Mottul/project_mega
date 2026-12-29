// Reiter der gespeicherten Playlists und die Zeile darunter, die sagt, was auf der Wand ist (B64). Ein
// Klick auf einen Reiter zeigt die Playlist nur, die Wand läuft weiter; ▶ trägt der, der läuft. Erst
// „Starten“ (oder ein Klick auf einen Titel) bringt die angesehene auf die Wand. Hinter den Reitern
// legt „+ Neu“ eine leere an und zeigt sie.
//
// Welche läuft, weiß der main (`playlistName`), welche offen ist, nur dieses Fenster (VideoPlayer).

import { useLayoutEffect, useRef, useState } from 'react'
import { Play, Plus, X } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { api } from '@renderer/lib/api'
import { ohneDoppelklick } from '@renderer/lib/doppelklick'
import { cn } from '@renderer/lib/utils'
import type {
  MediaItem,
  PlayerState,
  PlaylistAuftrag,
  PlaylistErgebnis,
  SavedPlaylist
} from '@shared/types'
import { freierName, istGeaendert, laufendePlaylist, playlistReiter } from './layout'
import { NameFeld } from './NameFeld'

/** So heißt die laufende Playlist, die von Hand zusammengestellt ist */
const OHNE_NAMEN = 'Ohne Namen'

/**
 * In EINER Zeile, bei vielen waagrecht scrollbar: Brächen sie um, nähmen sie der Liste darunter
 * Zeilen weg. „+ Neu“ scrollt nicht mit – hinter vielen Playlists fände es sonst niemand.
 */
export function PlaylistTabs({
  pstate,
  saved,
  library,
  angesehen,
  onOffen,
  onAendern
}: {
  pstate: PlayerState
  saved: SavedPlaylist[]
  /** `null`, bis sie geladen ist */
  library: MediaItem[] | null
  /** die Playlist, die nur angesehen wird; fehlt = das Feld zeigt die laufende */
  angesehen: SavedPlaylist | undefined
  /** Reiter wählen – `null` = die laufende, auch wenn sie später wechselt */
  onOffen: (name: string | null) => void
  onAendern: (auftrag: PlaylistAuftrag) => Promise<PlaylistErgebnis>
}): JSX.Element {
  const laeuft = laufendePlaylist(pstate, saved)
  const [neu, setNeu] = useState(false)
  // Der offene Reiter bleibt ganz zu sehen: Eine neue Playlist steht nach dem Alphabet, bei vielen also
  // oft außerhalb. Nur die Zeile rückt nach – scrollIntoView verschöbe auch die Seite
  const zeileRef = useRef<HTMLDivElement>(null)
  const offener = angesehen?.name ?? laeuft?.name ?? null
  useLayoutEffect(() => {
    const zeile = zeileRef.current
    const r = zeile?.querySelector('[aria-pressed="true"]')?.parentElement
    if (!zeile || !r) return
    const [z, k] = [zeile.getBoundingClientRect(), r.getBoundingClientRect()]
    if (k.left < z.left) zeile.scrollLeft -= z.left - k.left
    else if (k.right > z.right) zeile.scrollLeft += k.right - z.right
  }, [offener, saved.length])
  return (
    <div className="flex shrink-0 items-start gap-2 pb-1">
      {saved.length > 0 && (
        <div
          ref={zeileRef}
          data-testid="playlist-reiter"
          className="flex min-w-0 items-center gap-2 overflow-x-auto"
        >
          {/* Von Hand zusammengestellt: Ohne eigenen Reiter käme man von einer angesehenen nicht zurück */}
          {!laeuft && (
            <Reiter
              name={OHNE_NAMEN}
              zahl={String(pstate.playlist.length)}
              titel="Zeigt die Playlist, die nicht gespeichert ist – ein Medium aus der Bibliothek landet hier"
              offen={!angesehen}
              laeuft={pstate.playlist.length > 0}
              onClick={() => onOffen(null)}
            />
          )}
          {saved.map((p) => {
            const aufDerWand = p === laeuft
            const { zahl, leer, titel } = playlistReiter(p, library, aufDerWand)
            return (
              <Reiter
                key={p.name}
                name={p.name}
                zahl={zahl}
                titel={titel}
                leer={leer && !aufDerWand}
                offen={angesehen ? p === angesehen : aufDerWand}
                laeuft={aufDerWand}
                onClick={() => onOffen(aufDerWand ? null : p.name)}
              >
                <button
                  onClick={() =>
                    void api
                      .confirm({
                        message: `Playlist „${p.name}“ löschen?`,
                        detail: aufDerWand
                          ? 'Auf der Wand läuft sie weiter. Die Medien bleiben in der Bibliothek.'
                          : 'Die Medien bleiben in der Bibliothek.',
                        confirmLabel: 'Löschen',
                        danger: true
                      })
                      .then((ok) =>
                        ok ? onAendern({ type: 'loeschen', name: p.name }) : undefined
                      )
                  }
                  className="text-muted-foreground hover:text-danger"
                  title="Playlist löschen"
                  aria-label={`Playlist „${p.name}“ löschen`}
                  data-info="Löscht die gespeicherte Playlist nach einer Rückfrage – die Medien bleiben."
                >
                  <X className="size-3.5" />
                </button>
              </Reiter>
            )
          })}
        </div>
      )}
      {neu ? (
        <NameFeld
          start={freierName(saved.map((p) => p.name))}
          info="Enter legt die Playlist leer an und zeigt sie, Esc bricht ab."
          vergeben={saved.map((p) => p.name)}
          onFertig={(name) => {
            setNeu(false)
            void onAendern({ type: 'neu', name })
          }}
          onAbbruch={() => setNeu(false)}
        />
      ) : (
        <Button
          variant="ghost"
          size="sm"
          className="h-6 shrink-0 gap-1 px-2 text-muted-foreground hover:text-foreground"
          aria-label="Neue Playlist"
          title="Neue Playlist anlegen"
          data-info="Legt eine leere Playlist an und zeigt sie – was läuft, läuft weiter."
          onClick={() => setNeu(true)}
        >
          <Plus className="size-3.5" /> Neu
        </Button>
      )}
    </div>
  )
}

function Reiter({
  name,
  zahl,
  titel,
  leer = false,
  offen,
  laeuft,
  onClick,
  children
}: {
  name: string
  zahl: string
  titel: string
  /** alle Medien darin sind gelöscht */
  leer?: boolean
  offen: boolean
  laeuft: boolean
  onClick: () => void
  /** ✕ hinter dem Namen */
  children?: JSX.Element
}): JSX.Element {
  return (
    <span
      className={cn(
        'flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border py-0.5 pl-3 text-sm font-medium transition-colors',
        children ? 'pr-1.5' : 'pr-3',
        offen
          ? 'border-primary bg-primary/20 text-foreground'
          : 'border-border bg-muted/40 text-muted-foreground hover:border-primary/50 hover:text-foreground'
      )}
    >
      <button
        aria-pressed={offen}
        onClick={onClick}
        title={titel}
        data-info-name={name}
        className="flex items-center gap-1.5"
      >
        {laeuft && (
          <Play aria-label="Auf der Wand" className="size-3 shrink-0 fill-current text-primary" />
        )}
        {name}
        <span
          className={cn(
            'rounded-full px-1.5 text-xs tabular-nums',
            offen && !leer ? 'bg-primary/25 text-primary' : 'bg-muted'
          )}
        >
          {zahl}
        </span>
      </button>
      {children}
    </span>
  )
}

/**
 * Was auf der Wand ist – und „Starten“, wenn das Feld etwas anderes zeigt. Die Zeile steht immer da
 * und ist immer gleich hoch: Käme sie erst mit einer angesehenen Playlist, rückte die Liste darunter,
 * und der zweite Klick eines Doppelklicks auf „Starten“ träfe einen Titel. Mit den Reitern nimmt sie
 * nur so viel Höhe, dass bei 1024 × 600 noch fünf Titel zu sehen sind (e2e/player-layout.mjs).
 */
export function WandZeile({
  pstate,
  saved,
  library,
  angesehen,
  onStarten
}: {
  pstate: PlayerState
  saved: SavedPlaylist[]
  library: MediaItem[] | null
  angesehen: SavedPlaylist | undefined
  /** `null`: in der angesehenen gibt es nichts zu starten */
  onStarten: (() => void) | null
}): JSX.Element {
  const name = laufendePlaylist(pstate, saved)?.name ?? OHNE_NAMEN
  const leer = pstate.playlist.length === 0
  const geaendert = istGeaendert(pstate, saved, library)
  const laeuft = leer ? 'Es läuft nichts' : `${pstate.playing ? 'Es läuft' : 'Angehalten'}: ${name}`
  const text = angesehen
    ? `Nicht auf der Wand. ${laeuft}`
    : leer
      ? 'Nichts auf der Wand'
      : `Auf der Wand: ${name}${geaendert ? ' · geändert' : ''}`
  return (
    <div className="mb-0.5 flex h-6 shrink-0 items-center gap-2 text-xs text-muted-foreground">
      <span
        data-testid="wand-zeile"
        className="min-w-0 flex-1 truncate"
        title={text}
        data-info-name="Auf der Wand"
        data-info={
          angesehen
            ? 'Umbauen und Medien aus der Bibliothek gelten dieser Playlist, sofort gespeichert – nicht der Wand.'
            : geaendert
              ? 'Die laufende Playlist weicht von der gespeicherten ab – „Speichern“ übernimmt sie.'
              : 'Diese Playlist läuft gerade. Ein Klick auf einen anderen Reiter zeigt ihn nur an.'
        }
      >
        {text}
      </span>
      {angesehen && (
        <Button
          size="sm"
          className="h-6 shrink-0 gap-1 px-2"
          disabled={!onStarten}
          title={
            onStarten
              ? `„${angesehen.name}“ mit dem ersten Titel starten`
              : 'Hier gibt es nichts zu starten'
          }
          data-info="Bringt diese Playlist sofort auf die Wand, mit dem ersten Titel."
          onClick={() => onStarten && ohneDoppelklick(onStarten)}
        >
          <Play className="size-3 fill-current" /> Starten
        </Button>
      )}
    </div>
  )
}
