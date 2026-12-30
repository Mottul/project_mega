// Titel einer Kategorie auf dem Startbildschirm (B31): größer und in normaler Schreibung, mit
// Symbol und Farbstrich je Kategorie und der Zahl der Werkzeuge. Vorher waren die Titel klein,
// in Versalien und grau – zwischen den Kacheln gingen sie unter. Die Farbe je Kategorie steht in
// farben.ts (dieselbe Reihe wie für die Favoriten-Kategorien); die Kacheln selbst bleiben in der
// Akzentfarbe.

import {
  Cable,
  Calculator,
  Film,
  History,
  MonitorPlay,
  Projector,
  SlidersHorizontal,
  type LucideIcon
} from 'lucide-react'
import { cn } from '@renderer/lib/utils'
import { CATEGORY_LABELS } from '@renderer/tools/types'
import type { ToolCategoryId } from '@shared/types'
import { FARBE, KATEGORIE_FARBE } from './farben'

const SYMBOL: Record<ToolCategoryId, LucideIcon> = {
  playback: MonitorPlay,
  control: SlidersHorizontal,
  visual: Projector,
  media: Film,
  rigging: Cable,
  calc: Calculator
}

export function KategorieTitel({
  kategorie,
  anzahl
}: {
  kategorie: ToolCategoryId
  /** Zahl der gezeigten Werkzeuge (mit Suche: der Treffer) */
  anzahl: number
}): JSX.Element {
  const Icon = SYMBOL[kategorie]
  const f = FARBE[KATEGORIE_FARBE[kategorie]]
  return (
    <h2
      data-kategorie={kategorie}
      className={cn(
        'mb-3 flex items-center gap-2 border-l-[3px] pl-2.5 text-base font-semibold',
        f.strich
      )}
    >
      <Icon className={cn('size-[18px] shrink-0', f.text)} aria-hidden />
      <span>{CATEGORY_LABELS[kategorie]}</span>
      <span className="text-sm font-normal text-muted-foreground">
        {anzahl}
        <span className="sr-only"> {anzahl === 1 ? 'Werkzeug' : 'Werkzeuge'}</span>
      </span>
    </h2>
  )
}

/** Titel der Reihe „Zuletzt benutzt“ (B18): dieselbe Form, aber ohne eigene Farbe – sie ist keine
 *  Kategorie, und dieselben Werkzeuge stehen darunter noch einmal. */
export function ZuletztTitel(): JSX.Element {
  return (
    <h2 className="mb-3 flex items-center gap-2 border-l-[3px] border-muted-foreground/40 pl-2.5 text-base font-semibold">
      <History className="size-[18px] shrink-0 text-muted-foreground" aria-hidden />
      Zuletzt benutzt
    </h2>
  )
}
