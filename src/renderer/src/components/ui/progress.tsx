import { cn } from '@renderer/lib/utils'

interface ProgressProps {
  /** 0..1 */
  value: number
  className?: string
  /**
   * Es wird gearbeitet, aber noch ohne Zahl: Ein Stück läuft durch (assets/balken.css). Bis B55 stand
   * es fest auf einem Drittel und blinkte nur – das las sich wie „33 %, und es geht nicht weiter“.
   */
  indeterminate?: boolean
}

export function Progress({ value, className, indeterminate }: ProgressProps): JSX.Element {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100)
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full bg-muted', className)}>
      {/* zwei Elemente (key): Die erste Zahl beginnt bei sich, statt vom Drittel her zu schrumpfen */}
      {indeterminate ? (
        <div key="ohne" className="balken-laeuft h-full w-1/3 rounded-full bg-primary" />
      ) : (
        <div
          key="mit"
          className="h-full rounded-full bg-primary transition-[width] duration-200"
          style={{ width: `${pct}%` }}
        />
      )}
    </div>
  )
}
