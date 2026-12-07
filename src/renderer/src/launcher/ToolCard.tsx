// Werkzeug-Kachel des Startbildschirms in drei Größen (B26): Symbol mittig in einem Rahmen der
// Akzentfarbe, links daneben, was läuft (Punkt, Fernsteuerung), rechts Stern und das Zeichen
// „eigenes kleines Fenster“, darunter Name und Beschreibung zentriert. Optional ziehbar
// (in/zwischen Favoriten-Kategorien), Ablage-Ziel mit Einfügemarke und Pfeil-Knöpfe zum
// Sortieren ohne Maus.

import type { CSSProperties, DragEvent } from 'react'
import { AppWindow, ChevronLeft, ChevronRight, ExternalLink, Star, Wifi } from 'lucide-react'
import { Card } from '@renderer/components/ui/card'
import { api } from '@renderer/lib/api'
import { cn } from '@renderer/lib/utils'
import type { ToolModule } from '@renderer/tools/types'
import { isSmallTool } from '@shared/toolWindows'
import type { LauncherTileSize } from '@shared/types'
import { softHyphenate } from './text'
import type { ToolActivity } from './useToolActivity'

// Mindestbreite je Größe: das Raster füllt die Breite mit so vielen Spalten wie passen
// (auch in schmalen Kategorien – min(…, 100 %) verhindert Überlauf). Klein seit B26 140 statt
// 160 px: Der Name steht unter dem Symbol und hat die ganze Breite – bei 1366 × 768 acht Kacheln
// je Zeile statt sieben (entschieden am 8. Dezember 2026).
const TILE_MIN: Record<LauncherTileSize, number> = { small: 140, medium: 240, large: 300 }

export function tileGridStyle(size: LauncherTileSize): CSSProperties {
  return {
    gridTemplateColumns: `repeat(auto-fill, minmax(min(${TILE_MIN[size]}px, 100%), 1fr))`,
    // alle Zeilen so hoch wie die höchste -> Kacheln gleich hoch, auch mit weniger Text
    gridAutoRows: '1fr'
  }
}

// Name höchstens zwei Zeilen (darüber „…“), Beschreibung zwei bzw. drei. Der Textblock unter
// dem Symbol hält die volle Höhe frei (`text`: zwei Zeilen Name, Abstand, alle Zeilen der
// Beschreibung, in rem – folgt dem Kompaktmodus): Kürzere Texte machen eine Kachel nicht
// niedriger, auch nicht über Kategorien hinweg. Reservierte der Name selbst zwei Zeilen, stand
// unter einem einzeiligen Namen eine leere Zeile vor der Beschreibung. Beschreibungen sind
// höchstens 50 Zeichen lang (tools/registry.test.ts); was nicht hineinpasst, steht in den
// Stichworten der Suche.
const SIZE: Record<
  LauncherTileSize,
  { pad: string; box: string; icon: string; text: string; title: string; desc: string | null }
> = {
  small: {
    pad: 'p-2.5',
    box: 'size-8',
    icon: 'size-4',
    text: 'mt-2',
    title: 'min-h-[2lh] text-[13px] leading-tight',
    desc: null
  },
  medium: {
    pad: 'p-4',
    box: 'size-9',
    icon: 'size-5',
    // 2 × 1,25 (text-sm) + 0,375 (mt-1.5) + 2 × 1 (text-xs)
    text: 'mt-2.5 min-h-[4.875rem]',
    title: 'text-sm',
    desc: 'mt-1.5 line-clamp-2 text-xs'
  },
  large: {
    pad: 'p-5',
    box: 'size-11',
    icon: 'size-6',
    // 2 × 1,5 (text-base) + 0,375 (mt-1.5) + 3 × 1,25 (text-sm)
    text: 'mt-3 min-h-[7.125rem]',
    title: 'text-base',
    desc: 'mt-1.5 line-clamp-3 text-sm'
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
  activity,
  remote,
  favorite,
  drag,
  drop,
  move,
  onOpen,
  onToggleFavorite
}: {
  tool: ToolModule
  size: LauncherTileSize
  activity?: ToolActivity
  /** Handy-Fernsteuerung dieses Werkzeugs läuft. */
  remote?: boolean
  favorite: boolean
  drag?: TileDrag
  drop?: TileDrop
  move?: TileMove
  onOpen: () => void
  onToggleFavorite: () => void
}): JSX.Element {
  const Icon = tool.icon
  const s = SIZE[size]
  const small = isSmallTool(tool.id)
  const descId = `tool-desc-${tool.id}`
  const aktId = `tool-akt-${tool.id}`
  return (
    <Card
      role="button"
      tabIndex={0}
      // eigener Name: sonst flössen die Beschriftungen der inneren Knöpfe mit ein. Was läuft,
      // steht nur als Punkt an der Kachel – vorgelesen wird es mit der Beschreibung.
      aria-label={tool.name}
      aria-describedby={activity ? `${descId} ${aktId}` : descId}
      // kleine Kacheln zeigen keine Beschreibung -> als Tooltip
      title={s.desc ? undefined : tool.description}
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
        'group relative flex h-full cursor-pointer flex-col items-center text-center transition-colors hover:border-primary/50 hover:bg-muted/40',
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
      {/* Kleine Werkzeuge öffnen sich ohnehin im eigenen Fenster -> kein Extra-Knopf. Er schwebt
          oben rechts und belegt keinen Platz, solange er unsichtbar ist. */}
      {!small && (
        <button
          type="button"
          title="In neuem Fenster öffnen"
          onClick={(e) => {
            e.stopPropagation()
            void api.openToolWindow(tool.id)
          }}
          className="absolute right-1.5 top-1.5 rounded-md bg-card/90 p-1.5 text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
        >
          <ExternalLink className="size-4" />
        </button>
      )}
      {/* Kopf: links und rechts gleich breit, damit das Symbol in der Mitte der Kachel steht */}
      <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-1.5">
        <div className="flex items-center justify-end gap-1.5">
          {remote && (
            <span title="Handy-Fernsteuerung ist aktiv" className="text-primary">
              <Wifi className="size-3.5" aria-hidden />
            </span>
          )}
          {activity && (
            // Rot nur bei einer Ausgabe (Rot-Regel), sonst grün; der Text als Tooltip
            <span
              title={activity.label}
              data-aktivitaet={activity.output ? 'ausgabe' : 'laeuft'}
              className={cn(
                'size-2 shrink-0 animate-pulse rounded-full',
                activity.output ? 'bg-danger' : 'bg-success'
              )}
            >
              <span id={aktId} className="sr-only">
                {activity.label}
              </span>
            </span>
          )}
        </div>
        {/* Rahmen in der Akzentfarbe, keine Fläche (Variante B, entschieden am 6. Dezember 2026) */}
        <div
          data-kachel-symbol
          className={cn(
            'flex shrink-0 items-center justify-center rounded-md border-[1.5px] border-primary text-primary',
            s.box
          )}
        >
          <Icon className={s.icon} />
        </div>
        <div className="flex items-center justify-start gap-1.5">
          {/* Der Stern bleibt bei Favoriten sichtbar, sonst erscheint er beim Darüberfahren.
              -m-1: Tippfläche 24 px, im Kopf belegt er nur die 16 px des Sterns – in der
              kleinen Kachel (ab 140 px) ist neben dem Symbol kaum Platz. */}
          <button
            type="button"
            title={favorite ? 'Aus Favoriten entfernen' : 'Zu Favoriten hinzufügen'}
            aria-pressed={favorite}
            onClick={(e) => {
              e.stopPropagation()
              onToggleFavorite()
            }}
            className={cn(
              '-m-1 rounded-md p-1 transition-opacity hover:bg-muted focus-visible:opacity-100',
              favorite
                ? 'text-primary opacity-100'
                : 'text-muted-foreground opacity-0 hover:text-foreground group-hover:opacity-100'
            )}
          >
            <Star className={cn('size-4', favorite && 'fill-current')} />
          </button>
          {small && (
            // nur fürs Auge: der Name der Kachel kommt aus aria-label
            <span title="Öffnet ein eigenes kleines Fenster" className="shrink-0">
              <AppWindow className="size-3.5 text-muted-foreground" aria-hidden />
            </span>
          )}
        </div>
      </div>
      <div className={cn('w-full min-w-0', s.text)}>
        {/* zwei Zeilen statt „LED-Wall-Konfigura…“; weiche Trennstellen in langen Wörtern, weil
            Chromium unter Windows und Linux nicht selbst trennt (text.ts). Schriftgröße hier,
            damit „lh“ (reservierte Zeilen der kleinen Kachel) die Zeile des Namens misst. */}
        <h3 className={cn('line-clamp-2 hyphens-auto break-words font-medium', s.title)}>
          {softHyphenate(tool.name)}
        </h3>
        {s.desc ? (
          // ohne Platz für die Pfeile (Sortieren): Die schweben in den Favoriten darüber
          <p id={descId} className={cn(s.desc, 'text-muted-foreground')}>
            {tool.description}
          </p>
        ) : (
          <span id={descId} className="sr-only">
            {tool.description}
          </span>
        )}
      </div>
      {/* Sortieren ohne Ziehen (Tastatur, Touch): erscheint bei Hover/Fokus, mit Fläche lesbar
          über dem Ende von Name (klein) bzw. Beschreibung – für sie ist kein Platz reserviert */}
      {move && (
        <div className="absolute bottom-1 right-1.5 flex items-center gap-0.5 rounded-md bg-card/90 opacity-0 shadow-sm transition-opacity focus-within:opacity-100 group-hover:opacity-100">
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
