// Reihenfolge der Werkzeuge am Startbildschirm: erst die Favoriten, wie sie angeordnet sind, dann
// die Kategorien von oben nach unten. Die Suche mit Strg+K zeigt ihre Treffer ebenso (B2) – was am
// Startbildschirm weiter oben steht, steht auch dort weiter oben.

import type { ToolModule } from '@renderer/tools/types'
import type { ToolCategoryId } from '@shared/types'

export const CATEGORY_ORDER: ToolCategoryId[] = [
  'playback',
  'control',
  'visual',
  'media',
  'rigging',
  'calc'
]

/** Jedes Werkzeug einmal; unbekannte Favoriten (ältere oder neuere Fassung) fallen weg */
export function inAnzeigeFolge<T extends Pick<ToolModule, 'id' | 'category'>>(
  werkzeuge: readonly T[],
  favoriten: readonly string[]
): T[] {
  const nachId = new Map(werkzeuge.map((t) => [t.id, t]))
  const vorn = favoriten.flatMap((id) => nachId.get(id) ?? [])
  const kategorien = CATEGORY_ORDER.flatMap((k) => werkzeuge.filter((t) => t.category === k))
  return [...new Set([...vorn, ...kategorien])]
}
