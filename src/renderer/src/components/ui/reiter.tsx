import type { LucideIcon } from 'lucide-react'
import { cn } from '@renderer/lib/utils'

/**
 * Reiter zum Umschalten zwischen Ansichten oder Seiten eines Werkzeugs. `senkrecht`: als Liste
 * links (Einstellungs-Dialog) – der gewählte Eintrag in der Akzentfarbe; `punkt` markiert einen
 * Eintrag, in dem etwas Neues wartet (neue Version unter „Über“).
 */
export function Reiter<T extends string>({
  label,
  value,
  options,
  onChange,
  senkrecht = false,
  className
}: {
  label: string
  value: T
  options: readonly { id: T; label: string; icon?: LucideIcon; punkt?: boolean }[]
  onChange: (id: T) => void
  senkrecht?: boolean
  className?: string
}): JSX.Element {
  return (
    <div
      role="tablist"
      aria-label={label}
      aria-orientation={senkrecht ? 'vertical' : 'horizontal'}
      className={cn(
        senkrecht
          ? 'flex flex-col gap-0.5'
          : 'flex rounded-md border border-border bg-muted/30 p-0.5',
        className
      )}
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            'flex items-center gap-1.5 rounded text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70',
            senkrecht ? 'gap-2 px-2.5 py-2 text-left' : 'px-3 py-1.5',
            value === o.id
              ? senkrecht
                ? 'bg-primary/15 font-medium text-primary'
                : 'bg-card font-medium text-foreground shadow-sm'
              : senkrecht
                ? 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                : 'text-muted-foreground hover:text-foreground'
          )}
        >
          {o.icon && <o.icon className="size-4 shrink-0" />}
          {senkrecht ? <span className="min-w-0 flex-1 truncate">{o.label}</span> : o.label}
          {o.punkt && (
            <>
              <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-primary" />
              <span className="sr-only">(neu)</span>
            </>
          )}
        </button>
      ))}
    </div>
  )
}
