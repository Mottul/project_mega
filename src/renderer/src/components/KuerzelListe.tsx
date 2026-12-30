// Tastenkürzel als zwei Spalten, Taste und Wirkung – im Einstellungs-Dialog und in der Schublade
// der ATEM-Steuerung. Die Einträge kommen aus lib/kuerzel.ts.

import { tastenText, type Kuerzel } from '@renderer/lib/kuerzel'
import { cn } from '@renderer/lib/utils'

export function KuerzelListe({
  eintraege,
  className
}: {
  eintraege: readonly Kuerzel[]
  className?: string
}): JSX.Element {
  return (
    <dl className={cn('grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm', className)}>
      {eintraege.map((k) => (
        <div key={k.tasten.join()} className="contents">
          <dt className="font-mono text-xs leading-5 text-muted-foreground">
            {k.tasten.map((t) => tastenText(t)).join(' / ')}
          </dt>
          <dd className="leading-5">{k.wirkung}</dd>
        </div>
      ))}
    </dl>
  )
}
