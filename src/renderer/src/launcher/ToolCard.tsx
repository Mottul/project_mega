// Werkzeug-Kachel des Startbildschirms in drei Größen und zwei Anordnungen (Symbol über dem
// Namen oder links daneben). Symbol im Rahmen der Akzentfarbe, was läuft, als Abzeichen am
// Symbol (Punkt oben rechts, Funk-Zeichen unten rechts), Stern und „In neuem Fenster öffnen“ in
// der Ecke oben rechts. Die Kachel ist so hoch wie ihr Inhalt – keine
// freigehaltenen Zeilen mehr (bei 1920 × 1080 war ein Drittel der mittleren Kachel leer).
// Optional ziehbar (in/zwischen Favoriten-Kategorien), Ablage-Ziel mit Einfügemarke und
// Pfeil-Knöpfe zum Sortieren ohne Maus.

import type { CSSProperties, DragEvent } from 'react'
import { AppWindow, ChevronLeft, ChevronRight, ExternalLink, Star, Wifi } from 'lucide-react'
import { Card } from '@renderer/components/ui/card'
import { api } from '@renderer/lib/api'
import { cn } from '@renderer/lib/utils'
import type { ToolModule } from '@renderer/tools/types'
import { isSmallTool } from '@shared/toolWindows'
import type { LauncherTileLayout, LauncherTileSize } from '@shared/types'
import { softHyphenate } from './text'
import type { ToolActivity } from './useToolActivity'

// Mindestbreite je Größe: das Raster füllt die Breite mit so vielen Spalten wie passen
// (auch in schmalen Kategorien – min(…, 100 %) verhindert Überlauf).
const TILE_MIN: Record<LauncherTileLayout, Record<LauncherTileSize, number>> = {
  oben: { small: 128, medium: 180, large: 240 },
  links: { small: 210, medium: 270, large: 320 }
}

export function tileGridStyle(size: LauncherTileSize, layout: LauncherTileLayout): CSSProperties {
  return {
    gridTemplateColumns: `repeat(auto-fill, minmax(min(${TILE_MIN[layout][size]}px, 100%), 1fr))`,
    // Kacheln eines Rasters gleich hoch (so hoch wie die höchste)
    gridAutoRows: '1fr'
  }
}

interface Masse {
  pad: string
  box: string
  icon: string
  /** Abstand Symbol – Text */
  abstand: string
  title: string
  desc: string | null
}

// Name höchstens zwei Zeilen (darüber „…“), Beschreibung zwei bzw. drei. Beschreibungen sind
// höchstens 50 Zeichen lang (tools/registry.test.ts); was nicht hineinpasst, steht in den
// Stichworten der Suche.
const SIZE: Record<LauncherTileLayout, Record<LauncherTileSize, Masse>> = {
  oben: {
    small: {
      pad: 'p-2.5',
      box: 'size-9',
      icon: 'size-5',
      abstand: 'mt-1.5',
      title: 'text-[13px] leading-tight',
      desc: null
    },
    medium: {
      pad: 'p-3',
      box: 'size-11',
      icon: 'size-6',
      abstand: 'mt-2',
      title: 'text-sm leading-snug',
      desc: 'mt-1 line-clamp-2 text-xs'
    },
    large: {
      pad: 'p-4',
      box: 'size-14',
      icon: 'size-7',
      abstand: 'mt-2.5',
      title: 'text-base leading-snug',
      desc: 'mt-1 line-clamp-3 text-sm'
    }
  },
  links: {
    small: {
      pad: 'p-2.5',
      box: 'size-9',
      icon: 'size-5',
      abstand: 'gap-2.5',
      title: 'text-[13px] leading-tight',
      desc: null
    },
    medium: {
      pad: 'p-3',
      box: 'size-11',
      icon: 'size-6',
      abstand: 'gap-3',
      title: 'text-sm leading-snug',
      desc: 'mt-0.5 line-clamp-2 text-xs'
    },
    large: {
      pad: 'p-4',
      box: 'size-14',
      icon: 'size-7',
      abstand: 'gap-3.5',
      title: 'text-base leading-snug',
      desc: 'mt-1 line-clamp-2 text-sm'
    }
  }
}

export interface TileDrag {
  dragging: boolean
  onDragStart: (e: DragEvent) => void
  onDragEnd: () => void
}

export interface TileDrop {
  /** Einfügemarke beim Ziehen über dieser Kachel */
  side: 'before' | 'after' | null
  onDragOver: (e: DragEvent) => void
  onDrop: (e: DragEvent) => void
}

export interface TileMove {
  canPrev: boolean
  canNext: boolean
  onMove: (delta: -1 | 1) => void
}

export function ToolCard({
  tool,
  size,
  layout,
  activity,
  remote,
  favorite,
  inFavorites,
  drag,
  drop,
  move,
  onOpen,
  onToggleFavorite
}: {
  tool: ToolModule
  size: LauncherTileSize
  /** Symbol über dem Namen („oben“) oder links daneben – wählbar am Startbildschirm */
  layout: LauncherTileLayout
  activity?: ToolActivity
  /** Handy-Fernsteuerung dieses Werkzeugs läuft. */
  remote?: boolean
  favorite: boolean
  /** Kachel in einer Favoriten-Kategorie: Dort ist jede Kachel Favorit, der Stern erscheint
   *  nur beim Darüberfahren (zum Entfernen) statt an jeder Kachel dasselbe zu sagen. */
  inFavorites?: boolean
  drag?: TileDrag
  drop?: TileDrop
  move?: TileMove
  onOpen: () => void
  onToggleFavorite: () => void
}): JSX.Element {
  const links = layout === 'links'
  const Icon = tool.icon
  const s = SIZE[layout][size]
  const small = isSmallTool(tool.id)
  const descId = `tool-desc-${tool.id}`
  const aktId = `tool-akt-${tool.id}`
  const sternImmer = favorite && !inFavorites
  const ecke = 'rounded-md p-1 hover:bg-muted focus-visible:opacity-100'

  const symbol = (
    // Rahmen in der Akzentfarbe, keine Fläche (Variante B, entschieden am 6. Dezember 2026)
    <div
      data-kachel-symbol
      className={cn(
        'relative flex shrink-0 items-center justify-center rounded-md border-[1.5px] border-primary text-primary',
        s.box
      )}
    >
      <Icon className={s.icon} />
      {activity && (
        // Rot nur bei einer Ausgabe (Rot-Regel), sonst grün; der Text als Tooltip
        <span
          title={activity.label}
          data-aktivitaet={activity.output ? 'ausgabe' : 'laeuft'}
          className={cn(
            'absolute -right-1 -top-1 size-2.5 animate-pulse rounded-full ring-2 ring-card',
            activity.output ? 'bg-danger' : 'bg-success'
          )}
        >
          <span id={aktId} className="sr-only">
            {activity.label}
          </span>
        </span>
      )}
      {remote && (
        <span
          title="Handy-Fernsteuerung ist aktiv"
          className="absolute -bottom-1.5 -right-1.5 rounded-full bg-card p-0.5 text-primary"
        >
          <Wifi className="size-3" aria-hidden />
        </span>
      )}
    </div>
  )

  // Stern und „In neuem Fenster öffnen“ in der Ecke oben rechts. Symbol oben: als schmale Spalte
  // (nebeneinander stießen sie in der kleinen Kachel ans Symbol). Symbol links: nebeneinander, der
  // Stern außen – als Spalte reichten sie in der flachen Kachel bis unten, wo die Pfeile zum
  // Verschieben erscheinen (8. Dezember 2026). Der Name hält dem Stern Platz frei (pr-6), der
  // Fenster-Knopf liegt beim Darüberfahren mit Fläche über dem Ende des Namens. Mit dem Finger
  // bedient (`finger:`), sind sie halb sichtbar – sonst wüsste man nicht, wohin man tippen kann.
  const aktionen = (
    <div
      className={cn(
        'absolute right-1 top-1 flex items-center',
        links ? 'flex-row-reverse gap-0.5' : 'flex-col'
      )}
    >
      <button
        type="button"
        title={favorite ? 'Aus Favoriten entfernen' : 'Zu Favoriten hinzufügen'}
        aria-pressed={favorite}
        onClick={(e) => {
          e.stopPropagation()
          onToggleFavorite()
        }}
        className={cn(
          ecke,
          'transition-opacity',
          favorite ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
          !sternImmer && 'opacity-0 group-hover:opacity-100 finger:opacity-50'
        )}
      >
        <Star className={cn('size-4', favorite && 'fill-current')} />
      </button>
      {/* Kleine Werkzeuge öffnen sich ohnehin im eigenen Fenster -> kein Extra-Knopf */}
      {!small && (
        <button
          type="button"
          title="In neuem Fenster öffnen"
          onClick={(e) => {
            e.stopPropagation()
            void api.openToolWindow(tool.id)
          }}
          className={cn(
            ecke,
            'text-muted-foreground opacity-0 transition-opacity hover:text-foreground group-hover:opacity-100 finger:opacity-50',
            links && 'bg-card/90'
          )}
        >
          <ExternalLink className="size-4" />
        </button>
      )}
    </div>
  )

  // „Öffnet ein eigenes kleines Fenster“ – nur fürs Auge, der Name der Kachel kommt aus aria-label.
  // Symbol links: hinter dem Namen; Symbol oben: in der freien Ecke oben links, gegenüber dem
  // Stern – hinter dem Namen brauchte „Betrachtungsabstand & Schrift“ in der kleinen Kachel drei
  // Zeilen.
  const fensterZeichen = (klassen: string): JSX.Element => (
    <span title="Öffnet ein eigenes kleines Fenster" className={klassen}>
      <AppWindow className="inline size-3.5 align-[-2px] text-muted-foreground" aria-hidden />
    </span>
  )

  // Name mit weichen Trennstellen; der letzte Wortteil (nach Leerzeichen, Bindestrich oder
  // Trennstelle) trägt bei kleinen Werkzeugen das Fenster-Zeichen
  const name = softHyphenate(tool.name)
  const teil = Math.max(name.lastIndexOf(' '), name.lastIndexOf('-'), name.lastIndexOf('­')) + 1
  const kopf = name.slice(0, teil)
  const schluss = name.slice(teil)

  const text = (
    <div className={cn('min-w-0', links ? 'flex-1 pr-6 text-left' : cn('w-full', s.abstand))}>
      {/* zwei Zeilen statt „LED-Wall-Konfigura…“; weiche Trennstellen in langen Wörtern, weil
          Chromium unter Windows und Linux nicht selbst trennt (text.ts) */}
      <h3 className={cn('line-clamp-2 hyphens-auto break-words font-medium', s.title)}>
        {small && links ? (
          // Das Zeichen hängt am letzten Wortteil, sonst rutscht es allein in die nächste Zeile
          <>
            {kopf}
            <span className="whitespace-nowrap">
              {schluss}
              {fensterZeichen('ml-1')}
            </span>
          </>
        ) : (
          name
        )}
      </h3>
      {s.desc ? (
        <p id={descId} className={cn(s.desc, 'text-muted-foreground')}>
          {tool.description}
        </p>
      ) : (
        <span id={descId} className="sr-only">
          {tool.description}
        </span>
      )}
    </div>
  )

  return (
    <Card
      role="button"
      tabIndex={0}
      // eigener Name: sonst flössen die Beschriftungen der inneren Knöpfe mit ein. Was läuft,
      // steht nur als Punkt am Symbol – vorgelesen wird es mit der Beschreibung.
      aria-label={tool.name}
      aria-describedby={activity ? `${descId} ${aktId}` : descId}
      // kleine Kacheln zeigen keine Beschreibung -> als Tooltip
      title={s.desc ? undefined : tool.description}
      // die Info-Zeile (B34) zeigt die Beschreibung bei jeder Größe
      data-info={tool.description}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return
        if (e.key === 'Enter' || e.key === ' ') onOpen()
      }}
      draggable={Boolean(drag)}
      onDragStart={drag?.onDragStart}
      onDragEnd={drag?.onDragEnd}
      onDragOver={drop?.onDragOver}
      onDrop={drop?.onDrop}
      className={cn(
        'group relative flex h-full cursor-pointer transition-colors hover:border-primary/50 hover:bg-muted/40',
        links ? cn('flex-row items-center', s.abstand) : 'flex-col items-center text-center',
        // Tastatur/Switch: sichtbarer Fokus-Ring wie bei Button/Input (Fokus war hier unsichtbar)
        'focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:outline-none',
        s.pad,
        drag?.dragging && 'opacity-40'
      )}
    >
      {/* Einfügemarke beim Sortieren: Balken an der Seite, an der abgelegt wird */}
      {drop?.side && (
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute inset-y-2 w-1 rounded-full bg-primary',
            drop.side === 'before' ? '-left-2' : '-right-2'
          )}
        />
      )}
      {symbol}
      {text}
      {aktionen}
      {small && !links && fensterZeichen('absolute left-1.5 top-1.5 p-0.5')}
      {/* Sortieren ohne Ziehen (Tastatur, Touch): erscheint bei Hover/Fokus, mit dem Finger halb
          sichtbar, mit Fläche lesbar über dem Ende von Name (klein) bzw. Beschreibung – für sie ist
          kein Platz reserviert */}
      {move && (
        <div className="absolute bottom-1 right-1.5 flex items-center gap-0.5 rounded-md bg-card/90 opacity-0 shadow-sm transition-opacity focus-within:opacity-100 group-hover:opacity-100 finger:opacity-50">
          {(
            [
              [-1, move.canPrev, ChevronLeft, 'Nach vorne'],
              [1, move.canNext, ChevronRight, 'Nach hinten']
            ] as const
          ).map(([delta, enabled, Arrow, label]) => (
            <button
              key={delta}
              type="button"
              disabled={!enabled}
              title={`${label} verschieben`}
              aria-label={`${tool.name} ${label.toLowerCase()} verschieben`}
              onClick={(e) => {
                e.stopPropagation()
                move.onMove(delta)
              }}
              className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
            >
              <Arrow className="size-3.5" />
            </button>
          ))}
        </div>
      )}
    </Card>
  )
}
