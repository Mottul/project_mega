// Name einer Playlist eingeben: beim Speichern und Umbenennen im Kopf des Felds, bei „+ Neu“ hinter den
// Reitern. Enter übernimmt, Esc bricht ab. Ein vergebener Name geht nur beim Speichern (dort ersetzt er
// die gleichnamige) – sonst steht daneben, warum nichts passiert.

import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { cn } from '@renderer/lib/utils'

export function NameFeld({
  start,
  info,
  vergeben = [],
  onFertig,
  onAbbruch
}: {
  /** steht schon da und ist markiert */
  start: string
  /** Satz für die Info-Zeile */
  info: string
  /** Namen, die nicht gehen */
  vergeben?: string[]
  onFertig: (name: string) => void
  onAbbruch: () => void
}): JSX.Element {
  const [text, setText] = useState(start)
  const name = text.trim()
  const doppelt = vergeben.includes(name)

  function fertig(): void {
    if (doppelt) return
    if (name) onFertig(name)
    else onAbbruch()
  }

  return (
    <span className="flex shrink-0 items-center gap-1">
      {doppelt && (
        <span role="alert" className="whitespace-nowrap text-xs text-danger">
          Gibt es schon
        </span>
      )}
      <input
        autoFocus
        aria-label="Name der Playlist"
        aria-invalid={doppelt}
        data-info={info}
        value={text}
        maxLength={200}
        onFocus={(e) => e.target.select()}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') fertig()
          else if (e.key === 'Escape') onAbbruch()
        }}
        placeholder="Name…"
        className={cn(
          'h-6 w-32 rounded border bg-background px-2 text-xs',
          doppelt ? 'border-danger' : 'border-border'
        )}
      />
      <Button
        variant="ghost"
        size="icon"
        className="size-6"
        aria-label="Namen übernehmen"
        title="Namen übernehmen (Enter)"
        disabled={doppelt}
        onClick={fertig}
      >
        <Check className="size-3.5" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="size-6"
        aria-label="Abbrechen"
        title="Abbrechen (Esc)"
        onClick={onAbbruch}
      >
        <X className="size-3.5" />
      </Button>
    </span>
  )
}
