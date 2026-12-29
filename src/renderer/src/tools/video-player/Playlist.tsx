// Playlist des Video-Players – ein Feld der Arbeitsfläche (components/WorkArea.tsx). Im Kopf
// Anzahl und Gesamtdauer, rechts „Speichern“ und das Menü „⋯“ mit „Playlist leeren …“: Es fragt
// nach, denn ein Klick daneben nähme in der Show das Bild weg. Darunter die gespeicherten
// Playlists als Reiter, die Zeile „Auf der Wand“ (beides Reiter.tsx) und eine Liste – nur sie
// scrollt. Sie zeigt, was läuft, oder die Playlist, die nur angesehen wird (B64): Dort startet ein
// Klick auf einen Titel sie ab diesem Titel, und umgebaut ist sie sofort gespeichert. Der Zustand
// bleibt im main (api.player.command, api.player.playlistAendern), das Fenster spiegelt ihn.
//
// Eine Zeile: Griff, Nummer bzw. ▶, Miniatur, Titel, „Danach“ am nächsten Eintrag, Dauer, ✕ (ein
// Doppelklick entfernt nur einen Titel). Umsortiert wird am Griff (components/ui/sortable.tsx) oder
// mit den Pfeil-Knöpfen, die mit dem Tastaturfokus in der Zeile erscheinen. Medien aus der
// Bibliothek (text/x-media-id) nimmt die ganze Liste an: auf einer Zeile davor, sonst am Ende.
//
// Der laufende Eintrag bleibt im sichtbaren Teil der Liste: Wechselt er, rückt die Liste nach –
// nur die Liste, und nicht, solange die Hand an ihr ist (lib/useNachruecken.ts, derselbe Baustein
// wie bei den Abschnitten des Stage-Timers).

import { useLayoutEffect, useRef, useState, type DragEvent } from 'react'
import { ArrowDown, ArrowUp, Ellipsis, Film, Image as ImageIcon, Play, Save, X } from 'lucide-react'
import { KOPF_KNOPF, Pane } from '@renderer/components/WorkArea'
import { Badge } from '@renderer/components/ui/badge'
import { Button } from '@renderer/components/ui/button'
import { Menu, MenuItem } from '@renderer/components/ui/menu'
import { Griff, useSortable } from '@renderer/components/ui/sortable'
import { api } from '@renderer/lib/api'
import { useLoeschSperre } from '@renderer/lib/doppelklick'
import { useNachruecken } from '@renderer/lib/useNachruecken'
import { cn } from '@renderer/lib/utils'
import type {
  MediaItem,
  PlayerState,
  PlaylistAuftrag,
  PlaylistErgebnis,
  SavedPlaylist
} from '@shared/types'
import { fmtTime } from './format'
import {
  danachIndex,
  gesamtdauer,
  laufendePlaylist,
  vorhandeneMedien,
  zeilenSchluessel,
  zielPlatz
} from './layout'
import { NameFeld } from './NameFeld'
import { PlaylistTabs, WandZeile } from './Reiter'

/** Das Feld „Playlist“: Kopf mit Anzahl, Gesamtdauer, „Speichern“ und „⋯“; Reiter, Liste */
export function PlaylistFeld({
  pstate,
  library,
  saved,
  angesehen,
  onOffen,
  onStarten,
  onAendern
}: {
  pstate: PlayerState
  /** `null`, bis sie geladen ist */
  library: MediaItem[] | null
  saved: SavedPlaylist[]
  /** die Playlist, die nur angesehen wird; fehlt = die laufende */
  angesehen: SavedPlaylist | undefined
  onOffen: (name: string | null) => void
  /** die angesehene starten, ab einem Platz in ihren `mediaIds` */
  onStarten: (platz: number) => void
  /** eine gespeicherte ändern – der main führt es aus */
  onAendern: (auftrag: PlaylistAuftrag) => Promise<PlaylistErgebnis>
}): JSX.Element {
  const vorhanden = angesehen ? vorhandeneMedien(angesehen, library) : []
  const liste = angesehen ? vorhanden.map((x) => x.medium) : pstate.playlist
  const n = liste.length

  // Die gespeicherte, um die es im Feld geht; ihr Name lässt sich ändern
  const offene = angesehen ?? laufendePlaylist(pstate, saved)
  // Im Kopf steht gerade ein Namensfeld. Es gehört zu der Playlist, bei der es aufging: Wechselt das Feld
  // zu einer anderen, ist es weg – sonst bekäme die den Namen
  const [benennen, setBenennen] = useState<{
    was: 'speichern' | 'umbenennen'
    von?: string
  } | null>(null)
  const nameFeld = benennen && benennen.von === offene?.name ? benennen.was : null

  return (
    <Pane
      area="playlist"
      testId="feld-playlist"
      title="Playlist"
      count={
        n > 0 ? (
          <span
            data-info-name="Playlist"
            data-info="Wie viele Einträge es sind und wie lange sie zusammen dauern."
          >
            {n} · {fmtTime(gesamtdauer(liste, pstate.imageDurationSec))}
          </span>
        ) : undefined
      }
      actions={
        <>
          {nameFeld === 'umbenennen' && offene ? (
            <NameFeld
              start={offene.name}
              info="Enter benennt die Playlist um, Esc bricht ab."
              vergeben={saved.filter((p) => p !== offene).map((p) => p.name)}
              onFertig={(neu) => {
                setBenennen(null)
                void onAendern({ type: 'umbenennen', name: offene.name, neu })
              }}
              onAbbruch={() => setBenennen(null)}
            />
          ) : nameFeld === 'speichern' && !angesehen ? (
            // Kommt die laufende aus einer gespeicherten, steht deren Name schon da – Enter übernimmt,
            // was umgebaut wurde
            <NameFeld
              start={offene?.name ?? ''}
              info="Enter speichert, Esc bricht ab – eine Playlist mit diesem Namen wird ersetzt."
              onFertig={(name) => {
                setBenennen(null)
                void onAendern({ type: 'speichern', name })
              }}
              onAbbruch={() => setBenennen(null)}
            />
          ) : (
            <Button
              variant="ghost"
              size="sm"
              className={KOPF_KNOPF}
              disabled={pstate.playlist.length === 0 || !!angesehen}
              title={
                angesehen
                  ? 'Nichts zu speichern: Was du an dieser Playlist änderst, ist sofort gespeichert'
                  : 'Playlist unter einem Namen speichern'
              }
              onClick={() => setBenennen({ was: 'speichern', von: offene?.name })}
            >
              <Save className="size-3.5" /> Speichern
            </Button>
          )}
          <Menu
            label="Playlist"
            knopf={<Ellipsis className="size-4" />}
            knopfLabel="Mehr zur Playlist"
            title="Mehr"
            info="Weitere Aktionen für die ganze Playlist."
            align="end"
            className="size-6 p-0 text-muted-foreground hover:text-foreground"
          >
            <MenuItem
              disabled={!offene}
              info="Ändert nur den Namen – läuft sie gerade, läuft sie weiter."
              onSelect={() => setBenennen({ was: 'umbenennen', von: offene?.name })}
            >
              Umbenennen …
            </MenuItem>
            <MenuItem
              disabled={angesehen ? angesehen.mediaIds.length === 0 : n === 0}
              info="Nimmt nach einer Rückfrage alle Einträge heraus – die Medien bleiben."
              onSelect={() =>
                void (angesehen
                  ? leereGespeicherte(angesehen, onAendern)
                  : leeren(pstate.playlist.map((m) => m.id)))
              }
            >
              Playlist leeren …
            </MenuItem>
          </Menu>
        </>
      }
      scroll={false}
    >
      <PlaylistTabs
        pstate={pstate}
        saved={saved}
        library={library}
        angesehen={angesehen}
        onOffen={onOffen}
        onAendern={onAendern}
      />
      {saved.length > 0 && (
        <WandZeile
          pstate={pstate}
          saved={saved}
          library={library}
          angesehen={angesehen}
          onStarten={n > 0 ? () => onStarten(0) : null}
        />
      )}
      {/* key: Eine andere Playlist beginnt oben, die laufende bei ihrem Titel */}
      {angesehen ? (
        <Liste
          key={`angesehen:${angesehen.name}`}
          liste={liste}
          bildSek={pstate.imageDurationSec}
          klickInfo={`Ein Klick startet „${angesehen.name}“ ab diesem Titel auf der Wand.`}
          onKlick={(i) => onStarten(vorhanden[i].platz)}
          leer={
            library === null
              ? ''
              : angesehen.mediaIds.length > 0
                ? 'Alle Medien dieser Playlist sind aus der Bibliothek gelöscht.'
                : 'Diese Playlist ist leer. Medien aus der Bibliothek doppelklicken oder herziehen.'
          }
          // Die Zeilen zeigen nur, was noch da ist – der main zählt auch Gelöschtes mit
          umbau={{
            verschiebe: (von, nach) =>
              void onAendern({
                type: 'verschieben',
                name: angesehen.name,
                von: vorhanden[von].platz,
                nach: vorhanden[nach].platz,
                mediaId: liste[von].id
              }),
            entferne: (i, mediaId) =>
              void onAendern({
                type: 'entfernen',
                name: angesehen.name,
                platz: vorhanden[i].platz,
                mediaId
              }),
            einfuegen: (mediaId, i) =>
              void onAendern({
                type: 'einfuegen',
                name: angesehen.name,
                mediaIds: [mediaId],
                platz: i === undefined ? undefined : vorhanden[i].platz
              })
          }}
        />
      ) : (
        <LaufendeListe key="wand" pstate={pstate} />
      )}
    </Pane>
  )
}

/**
 * „Playlist leeren …“ – erst nach der Rückfrage. Hat ein anderes Fenster oder das Handy die Liste
 * währenddessen geändert, gilt die Antwort nicht für die neue: dann noch einmal fragen.
 */
async function leeren(ids: string[]): Promise<void> {
  const ok = await api.confirm({
    message: `Playlist leeren (${eintraege(ids.length)})?`,
    detail: 'Was gerade läuft, stoppt. Die Medien bleiben in der Bibliothek.',
    confirmLabel: 'Leeren',
    danger: true
  })
  if (!ok) return
  const jetzt = (await api.player.getState()).playlist.map((m) => m.id)
  if (jetzt.join('\n') !== ids.join('\n')) {
    if (jetzt.length > 0) await leeren(jetzt)
    return
  }
  await api.player.command({ type: 'clear' })
}

const eintraege = (n: number): string => (n === 1 ? 'ein Eintrag' : `${n} Einträge`)

/** Dasselbe für eine, die nicht läuft; gezählt wird auch, was aus der Bibliothek gelöscht ist */
async function leereGespeicherte(
  { name, mediaIds }: SavedPlaylist,
  onAendern: (auftrag: PlaylistAuftrag) => Promise<PlaylistErgebnis>
): Promise<void> {
  const ja = await api.confirm({
    message: `Playlist „${name}“ leeren (${eintraege(mediaIds.length)})?`,
    detail: 'Auf der Wand ändert sich nichts. Die Medien bleiben in der Bibliothek.',
    confirmLabel: 'Leeren',
    danger: true
  })
  if (!ja) return
  const { ok, playlists } = await onAendern({ type: 'leeren', name, mediaIds })
  const jetzt = playlists.find((p) => p.name === name)
  if (!ok && jetzt && jetzt.mediaIds.length > 0) await leereGespeicherte(jetzt, onAendern)
}

/** Die laufende Playlist: Ein Klick springt, umgebaut wird direkt auf der Wand */
function LaufendeListe({ pstate }: { pstate: PlayerState }): JSX.Element {
  const cmd = api.player.command
  return (
    <Liste
      liste={pstate.playlist}
      bildSek={pstate.imageDurationSec}
      index={pstate.index}
      spielt={pstate.playing}
      naechster={danachIndex(pstate)}
      klickInfo="Ein Klick springt zu diesem Titel und spielt ihn ab."
      onKlick={(index) => void cmd({ type: 'goto', index })}
      leer="Playlist leer. Medien aus der Bibliothek doppelklicken oder herziehen."
      umbau={{
        verschiebe: (from, to) => void cmd({ type: 'move', from, to }),
        entferne: (index, mediaId) => void cmd({ type: 'remove', index, mediaId }),
        einfuegen: (mediaId, at) => void cmd({ type: 'add', mediaIds: [mediaId], at })
      }}
    />
  )
}

/** Umbauen einer Liste – alle Plätze zählen, wie die Zeilen dastehen */
interface Umbau {
  verschiebe: (von: number, nach: number) => void
  entferne: (platz: number, mediaId: string) => void
  /** ohne `platz` ans Ende */
  einfuegen: (mediaId: string, platz?: number) => void
}

/** Titel einer Playlist – füllt das Feld unter den Reitern und scrollt in sich */
function Liste({
  liste,
  bildSek,
  index = -1,
  spielt = false,
  naechster = -1,
  klickInfo,
  onKlick,
  leer,
  umbau
}: {
  liste: MediaItem[]
  /** Standzeit eines Bilds */
  bildSek: number
  /** laufender Eintrag; −1 = keiner, auch in jeder Playlist, die nicht auf der Wand ist */
  index?: number
  spielt?: boolean
  /** Eintrag mit der Marke „Danach“ */
  naechster?: number
  /** Satz für die Info-Zeile: was ein Klick auf einen Titel tut */
  klickInfo: string
  onKlick: (platz: number) => void
  /** steht da, wenn die Liste leer ist */
  leer: string
  umbau: Umbau
}): JSX.Element {
  const schluessel = zeilenSchluessel(liste)
  const listeRef = useRef<HTMLDivElement>(null)

  // Am Griff ziehen: Zeile `von` vor bzw. hinter `ziel` – der main rechnet mit Plätzen
  const sort = useSortable((von, ziel, hinter) => {
    const from = schluessel.indexOf(von)
    const to = zielPlatz(from, schluessel.indexOf(ziel), hinter)
    if (to >= 0 && to !== from) umbau.verschiebe(from, to)
  })

  // Neuer laufender Eintrag – auch derselbe Platz mit einem anderen Medium (Playlist geladen)
  const hand = useNachruecken(listeRef, `${index}:${schluessel[index] ?? ''}`)

  // Pfeil-Knöpfe: Die Zeile, die nach unten wandert, setzt React neu ins DOM, ihr Knopf verliert
  // dabei den Fokus. Ist der Platz im main umgesetzt, bekommt ihn derselbe Knopf zurück.
  // Nur kurz nach dem Klick: Lehnt der main den Befehl ab, griffe der Merker sonst Minuten später
  // bei einer ganz anderen Verschiebung derselben Zeile.
  const fokus = useRef<{
    key: string
    von: number
    richtung: 'hoch' | 'runter'
    zeit: number
  } | null>(null)
  useLayoutEffect(() => {
    const f = fokus.current
    if (!f) return
    if (Date.now() - f.zeit > 2000) {
      fokus.current = null
      return
    }
    const i = schluessel.indexOf(f.key)
    if (i === f.von) return
    fokus.current = null
    if (i < 0 || (document.activeElement && document.activeElement !== document.body)) return
    const zeile = listeRef.current?.children[i]
    const knopf =
      zeile?.querySelector<HTMLElement>(`[data-pfeil="${f.richtung}"]:not(:disabled)`) ??
      zeile?.querySelector<HTMLElement>('[data-pfeil]:not(:disabled)')
    knopf?.focus()
  })

  function verschiebe(i: number, richtung: 'hoch' | 'runter'): void {
    const to = richtung === 'hoch' ? i - 1 : i + 1
    if (to < 0 || to >= liste.length) return
    fokus.current = { key: schluessel[i], von: i, richtung, zeit: Date.now() }
    umbau.verschiebe(i, to)
  }

  // Ein Doppelklick auf ✕ entfernt nur einen Titel; die Reihenfolge ändert sich auch vom Handy.
  // Ein neuer Stand mit derselben Liste (Loop, Ton) sperrt nicht. `mediaId` schützt nur, solange
  // hier noch die alte Liste steht – danach nennt der zweite Klick ja schon den nächsten Titel.
  const loeschen = useLoeschSperre(schluessel.join())
  const entferne = (i: number): void => loeschen(() => umbau.entferne(i, liste[i].id))

  // Medien aus der Bibliothek: auf einer Zeile davor, sonst ans Ende. Zeilen, die gerade zum
  // Sortieren gezogen werden, halten das Ereignis selbst an (sortable.tsx) – es kommt nur einmal
  // hier an. Die alte Fassung nahm es an der Zeile UND an der Liste an: zwei Einträge je Ziehen.
  function onDrop(e: DragEvent): void {
    e.preventDefault()
    const mediaId = e.dataTransfer.getData('text/x-media-id')
    if (!mediaId) return
    const zeile = (e.target as Element).closest<HTMLElement>('[data-sort-id]')
    const at = zeile ? schluessel.indexOf(zeile.dataset.sortId ?? '') : -1
    umbau.einfuegen(mediaId, at >= 0 ? at : undefined)
  }

  return (
    <div
      ref={listeRef}
      data-testid="playlist-liste"
      className="min-h-0 flex-1 select-none space-y-1 overflow-auto"
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      {...hand}
    >
      {liste.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{leer}</p>
      ) : (
        liste.map((m, i) => {
          const key = schluessel[i]
          const ziel = sort.item(key)
          const laeuft = i === index
          return (
            <div
              key={key}
              {...ziel}
              aria-current={laeuft ? 'true' : undefined}
              // relative: Die versteckten Pfeile (sr-only = absolut) blieben sonst nicht in der
              // Liste – Zeilen unter ihrem Rand machten die ganze Seite höher (1024 × 600: +40 px)
              className={cn(
                'group relative flex items-center gap-2 rounded-md border px-2 py-0.5 text-sm',
                laeuft ? 'border-primary bg-primary/10' : 'border-transparent hover:bg-muted/40',
                ziel.className
              )}
            >
              <Griff sort={sort} id={key} was="Eintrag" />
              <button
                type="button"
                className="flex min-w-0 flex-1 items-center gap-2 text-left"
                data-info-name={m.title}
                data-info={
                  laeuft
                    ? 'Dieser Titel ist gerade dran – ein Klick spielt ihn von vorn.'
                    : klickInfo
                }
                onClick={() => onKlick(i)}
              >
                <span className="flex w-6 shrink-0 justify-end text-xs tabular-nums text-muted-foreground">
                  {laeuft && spielt ? <Play className="size-3.5 text-primary" /> : i + 1}
                </span>
                <Miniatur m={m} />
                <span className="truncate" title={m.title}>
                  {m.title}
                </span>
              </button>
              {i === naechster && (
                <Badge
                  tone="neutral"
                  data-testid="playlist-danach"
                  data-info-name="Danach"
                  data-info="Dieser Titel kommt als Nächstes."
                  className="shrink-0 px-1.5 py-0 text-[10px]"
                >
                  Danach
                </Badge>
              )}
              <span
                className="shrink-0 text-xs tabular-nums text-muted-foreground"
                data-info-name="Dauer"
                data-info={
                  m.durationSec
                    ? 'So lang ist das Video.'
                    : `Ein Bild steht ${bildSek} s – einstellbar unter „Wiedergabe“.`
                }
              >
                {m.durationSec ? fmtTime(m.durationSec) : 'Bild'}
              </span>
              {umbau && (
                <>
                  {/* Für die Tastatur: unsichtbar, bis ein Element der Zeile den Tastaturfokus hat –
              mit der Maus wird am Griff gezogen, und die Zeile springt beim Klicken nicht */}
                  <span className="sr-only flex shrink-0 items-center group-has-[:focus-visible]:not-sr-only">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-5 text-muted-foreground"
                      data-pfeil="hoch"
                      disabled={i === 0}
                      aria-label="Eintrag nach oben"
                      title="nach oben"
                      data-info="Schiebt den Eintrag einen Platz nach oben."
                      onClick={() => verschiebe(i, 'hoch')}
                    >
                      <ArrowUp className="size-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-5 text-muted-foreground"
                      data-pfeil="runter"
                      disabled={i === liste.length - 1}
                      aria-label="Eintrag nach unten"
                      title="nach unten"
                      data-info="Schiebt den Eintrag einen Platz nach unten."
                      onClick={() => verschiebe(i, 'runter')}
                    >
                      <ArrowDown className="size-3.5" />
                    </Button>
                  </span>
                  <button
                    type="button"
                    className="shrink-0 text-muted-foreground hover:text-foreground"
                    onClick={() => entferne(i)}
                    aria-label="Entfernen"
                    title="Aus der Playlist entfernen"
                    data-info="Nimmt den Titel aus der Playlist – in der Bibliothek bleibt er."
                  >
                    <X className="size-4" />
                  </button>
                </>
              )}
            </div>
          )
        })
      )}
    </div>
  )
}

/** Miniatur 40 × 22 px – ohne Vorschaubild das Symbol der Art */
function Miniatur({ m }: { m: MediaItem }): JSX.Element {
  return m.thumbUrl ? (
    <img
      src={m.thumbUrl}
      alt=""
      // sonst zöge ein Druck aufs Bild das Bild statt nichts (gezogen wird am Griff)
      draggable={false}
      loading="lazy"
      className="h-[22px] w-10 shrink-0 rounded-sm bg-black object-cover"
    />
  ) : (
    <span className="flex h-[22px] w-10 shrink-0 items-center justify-center rounded-sm bg-black text-muted-foreground">
      {m.kind === 'image' ? <ImageIcon className="size-3" /> : <Film className="size-3" />}
    </span>
  )
}
