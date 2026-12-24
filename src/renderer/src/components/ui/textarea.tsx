// Gepufferte Textfelder für Inhalte (Anleitungen, Notizen), die beim Tippen live übernommen werden:
// Getippt wird in einen Puffer (useDraft – ein Hintergrund-Update oder ein anderes Fenster
// überschreibt die laufende Eingabe nicht), übernommen nach kurzer Pause und beim Verlassen.
// Anders als TextField ist ein leeres Feld erlaubt (Inhalte dürfen leer sein).

import { useEffect, useRef, type TextareaHTMLAttributes } from 'react'
import { useDraft } from '@renderer/lib/useDraft'
import { cn } from '@renderer/lib/utils'
import { Input } from './input'

const PAUSE_MS = 250

/** Übernahme nach einer Tipp-Pause und beim Verlassen */
function useLiveCommit(text: string, value: string, onCommit: (v: string) => void): () => void {
  const flushRef = useRef(() => {})
  flushRef.current = () => {
    if (text !== value) onCommit(text)
  }
  useEffect(() => {
    if (text === value) return
    const t = setTimeout(() => flushRef.current(), PAUSE_MS)
    return () => clearTimeout(t)
  }, [text, value])
  // beim Abbauen nichts verlieren
  useEffect(() => () => flushRef.current(), [])
  return () => flushRef.current()
}

interface LiveProps {
  value: string
  onCommit: (value: string) => void
  placeholder?: string
  maxLength?: number
  disabled?: boolean
  className?: string
  'aria-label'?: string
}

export function TextArea({
  value,
  onCommit,
  rows = 3,
  ...rest
}: LiveProps & Pick<TextareaHTMLAttributes<HTMLTextAreaElement>, 'rows'>): JSX.Element {
  const { ref, text, setText } = useDraft<HTMLTextAreaElement>(value)
  const flush = useLiveCommit(text, value, onCommit)
  return (
    <textarea
      ref={ref}
      rows={rows}
      value={text}
      placeholder={rest.placeholder}
      maxLength={rest.maxLength}
      disabled={rest.disabled}
      aria-label={rest['aria-label']}
      onChange={(e) => setText(e.target.value)}
      onBlur={flush}
      className={cn(
        'flex w-full resize-y rounded-md border border-border bg-input/40 px-3 py-2 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:cursor-not-allowed disabled:opacity-50',
        rest.className
      )}
    />
  )
}

/** Umbrüche samt Leerraum darum als ein Leerzeichen (eingefügt aus Word, Mail oder einer Liste) */
const ohneUmbruch = (t: string): string => t.replace(/\s*[\r\n]\s*/g, ' ')

/**
 * Ein Satz, der ganz zu sehen ist: wie LiveInput eine Zeile hoch, bricht aber um und wächst mit,
 * statt am Rand abgeschnitten zu werden (B10: Schritte und Fragen im Mini-Manual). Der Text bleibt
 * einzeilig – Enter übernimmt, eingefügte Umbrüche werden zu Leerzeichen.
 */
export function LiveSatz({ value, onCommit, ...rest }: LiveProps): JSX.Element {
  // auch ein alter Stand mit Umbruch: so angezeigt, gespeichert erst mit der nächsten Eingabe
  const satz = ohneUmbruch(value)
  const { ref, text, setText } = useDraft<HTMLTextAreaElement>(satz)
  const flush = useLiveCommit(text, satz, onCommit)
  return (
    <textarea
      ref={ref}
      rows={1}
      value={text}
      placeholder={rest.placeholder}
      maxLength={rest.maxLength}
      disabled={rest.disabled}
      aria-label={rest['aria-label']}
      onChange={(e) => {
        const feld = e.target
        if (/[\r\n]/.test(feld.value)) {
          // die Schreibmarke bleibt hinter dem Eingefügten – React setzte sie sonst ans Ende
          const marke = ohneUmbruch(feld.value.slice(0, feld.selectionStart)).length
          feld.value = ohneUmbruch(feld.value)
          feld.setSelectionRange(marke, marke)
        }
        setText(feld.value)
      }}
      onBlur={flush}
      onKeyDown={(e) => {
        if (e.key !== 'Enter') return
        e.preventDefault()
        flush()
      }}
      className={cn(
        // Innenabstand 1 px kleiner als `py-2`: Mit Rahmen und einer Zeile Text genau so hoch wie
        // ein Input (`h-9`), auch im Kompaktmodus
        'flex w-full min-w-0 resize-none overflow-hidden rounded-md border border-border bg-input/40 px-3 py-[calc(0.5rem-1px)] text-sm shadow-sm transition-colors [field-sizing:content] placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:cursor-not-allowed disabled:opacity-50',
        rest.className
      )}
    />
  )
}

/** Einzeiliges Gegenstück zu TextArea (Enter übernimmt sofort) */
export function LiveInput({ value, onCommit, ...rest }: LiveProps): JSX.Element {
  const { ref, text, setText } = useDraft<HTMLInputElement>(value)
  const flush = useLiveCommit(text, value, onCommit)
  return (
    <Input
      ref={ref}
      value={text}
      placeholder={rest.placeholder}
      maxLength={rest.maxLength}
      disabled={rest.disabled}
      aria-label={rest['aria-label']}
      className={rest.className}
      onChange={(e) => setText(e.target.value)}
      onBlur={flush}
      onKeyDown={(e) => {
        if (e.key === 'Enter') flush()
      }}
    />
  )
}
