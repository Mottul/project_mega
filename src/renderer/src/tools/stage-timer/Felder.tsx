// Eingabefelder des Stage-Timers mit Puffer (useDraft): Dauer als mm:ss und Text der Abschnitte.
// Genutzt in der Liste der Abschnitte und in der Schublade (Farbschwellen). In der Liste stehen
// sie ohne Beschriftung: Name und Erklärung kommen dort als `aria-label` und `data-info` mit.

import { Input } from '@renderer/components/ui/input'
import { useDraft } from '@renderer/lib/useDraft'
import { fmtTimer, parseDuration } from './format'

interface Beschriftung {
  /** Name für Vorlesewerkzeuge und die Info-Zeile, wo kein `Field` darum steht */
  'aria-label'?: string
  /** ein Satz für die Info-Zeile */
  'data-info'?: string
}

/** mm:ss-Eingabe, geparst beim Verlassen/Enter (erlaubt auch "5" = 5 Minuten). */
export function DurationInput({
  seconds,
  onCommit,
  className,
  ...beschriftung
}: Beschriftung & {
  seconds: number
  onCommit: (sec: number) => void
  className?: string
}): JSX.Element {
  const { ref, text, setText } = useDraft(fmtTimer(seconds))
  const commit = (): void => {
    const sec = parseDuration(text)
    if (sec != null) onCommit(sec)
    else setText(fmtTimer(seconds))
  }
  return (
    <Input
      {...beschriftung}
      ref={ref}
      value={text}
      inputMode="numeric"
      className={className}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          commit()
          ;(e.target as HTMLInputElement).blur()
        }
      }}
    />
  )
}

/** Textfeld mit lokalem Puffer: tippt man mitten im Text, springt der Cursor
 *  NICHT ans Ende, obwohl der Wert über main (setSegments) zurückgespiegelt wird.
 *  Externe Änderungen (z. B. Reorder) werden nur übernommen, wenn nicht fokussiert. */
export function SegText({
  value,
  onCommit,
  className,
  placeholder,
  ...beschriftung
}: Beschriftung & {
  value: string
  onCommit: (v: string) => void
  className?: string
  placeholder?: string
}): JSX.Element {
  const { ref, text, setText } = useDraft(value)
  return (
    <Input
      {...beschriftung}
      ref={ref}
      value={text}
      placeholder={placeholder}
      className={className}
      onChange={(e) => {
        setText(e.target.value)
        onCommit(e.target.value)
      }}
    />
  )
}
