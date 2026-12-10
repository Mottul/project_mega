// Akku-Warnung in der Kopfzeile (Show-Check, G3): Läuft während der Show etwas und der Rechner
// auf Akku, tönt sich die Kopfzeile jedes Bedienfensters gelb (unter 20 % rot) und zeigt im
// freien Platz Stand und was läuft. Die Kopfzeile selbst statt einer Leiste darüber – so rückt
// nichts nach unten. Ausgaben haben keine Kopfzeile, dort erscheint nie etwas.

import { BatteryLow, BatteryWarning } from 'lucide-react'
import type { akkuKopfzeile } from '@shared/showCheck'
import { cn } from '@renderer/lib/utils'

export type AkkuKopf = ReturnType<typeof akkuKopfzeile>

/** Tönung der ganzen Kopfzeile */
export function akkuTon(k: AkkuKopf): string {
  return k ? (k.stufe === 'problem' ? 'bg-danger/15' : 'bg-warning/15') : ''
}

/** Der Text im freien Platz; wird es eng, bleiben Symbol und Stand */
export function AkkuHinweis({
  kopf,
  className
}: {
  kopf: AkkuKopf
  className?: string
}): JSX.Element | null {
  if (!kopf) return null
  const rot = kopf.stufe === 'problem'
  const Icon = rot ? BatteryLow : BatteryWarning
  return (
    <div
      role="status"
      data-testid="akku-hinweis"
      data-stufe={kopf.stufe}
      title={`${kopf.kurz} · ${kopf.text}`}
      className={cn(
        'flex min-w-0 items-center gap-2 text-sm',
        rot ? 'text-danger' : 'text-warning',
        className
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      <span className="shrink-0 font-semibold tabular-nums">{kopf.kurz}</span>
      <span className="min-w-0 truncate">{kopf.text}</span>
    </div>
  )
}
