// Kasten im Einstellungs-Dialog (B7/B9): Rahmen, Überschrift in der Akzentfarbe, optional ⓘ und
// rechts ein kurzer Wert. Im zweispaltigen Raster des Dialogs nimmt `breit` beide Spalten.

import type { ReactNode } from 'react'
import { InfoTip } from '@renderer/components/ui/info-tip'
import { cn } from '@renderer/lib/utils'

/** Ein Kasten mit Überschrift in der Akzentfarbe; `breit` nimmt beide Spalten */
export function Kasten({
  titel,
  hint,
  rechts,
  breit = false,
  className,
  children
}: {
  titel: string
  hint?: string
  rechts?: ReactNode
  breit?: boolean
  className?: string
  children: ReactNode
}): JSX.Element {
  return (
    <section
      className={cn(
        'min-w-0 space-y-2 rounded-lg border border-border bg-muted/20 p-3',
        breit && 'md:col-span-2',
        className
      )}
    >
      <div className="flex items-center gap-1.5">
        <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">{titel}</h3>
        {hint && <InfoTip text={hint} label={`Erklärung zu ${titel}`} />}
        {rechts && <div className="ml-auto text-xs text-muted-foreground">{rechts}</div>}
      </div>
      {children}
    </section>
  )
}
