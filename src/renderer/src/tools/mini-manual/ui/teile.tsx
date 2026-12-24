// Kleine Bauteile der Mini-Manual-Oberfläche: Stufe wählen und anzeigen, Zeilen verschieben,
// Foto einfügen, Seltenes unter „Mehr“. Fotos laufen nur über api.fotos (main verkleinert, dreht, entfernt Metadaten);
// hier steht nur der Hash.

import { useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, ChevronRight, ImagePlus, Trash2, X } from 'lucide-react'
import { Badge } from '@renderer/components/ui/badge'
import { fotoUrl } from '@shared/fotos'
import { Button } from '@renderer/components/ui/button'
import { Select } from '@renderer/components/ui/select'
import { api } from '@renderer/lib/api'
import { ohneDoppelklick } from '@renderer/lib/doppelklick'
import { toast } from '@renderer/lib/toast'
import { cn } from '@renderer/lib/utils'
import { STUFEN, stufeLabel, type Stufe } from '../model'

// Zeile mit einem Satz, der ganz zu lesen ist (LiveSatz): Griff, Nummer, Feld, Knöpfe. Ab 240 px
// (`basis-60`) steht das Feld daneben, bei weniger Platz rücken die Knöpfe darunter – neben ihnen
// blieben ihm im Fehlerfall bei offener Schublade 120 px, der Satz war zehn Zeilen hoch.
export const SATZ_ZEILE = 'flex flex-wrap items-center gap-2'
export const SATZ_FELD = 'grow basis-60'
export const SATZ_KNOEPFE = 'ml-auto flex shrink-0 items-center gap-2'

export function StufeSelect({
  value,
  onChange,
  label = 'Stufe'
}: {
  value: Stufe
  onChange: (s: Stufe) => void
  label?: string
}): JSX.Element {
  return (
    <Select
      size="xs"
      aria-label={label}
      title={`ab ${stufeLabel(value)}: ${STUFEN[value - 1].fuer}`}
      value={value}
      onChange={(e) => onChange(Number(e.target.value) as Stufe)}
    >
      {STUFEN.map((s) => (
        <option key={s.value} value={s.value}>
          ab {s.label}
        </option>
      ))}
    </Select>
  )
}

/**
 * Stufe als kleiner Knopf mit den drei Balken: ein Klick schaltet weiter (Bedienung → Betreuung →
 * Technik → Bedienung). Für Listen, in denen je Zeile eine Auswahl „ab Bedienung“ zu laut wäre.
 */
export function StufeKnopf({
  value,
  onChange,
  was
}: {
  value: Stufe
  onChange: (s: Stufe) => void
  /** für die Beschriftung: „Schritt 3“, „Block“ … */
  was: string
}): JSX.Element {
  const naechste = ((value % 3) + 1) as Stufe
  return (
    <button
      type="button"
      onClick={() => onChange(naechste)}
      aria-label={`${was}: ab ${stufeLabel(value)}`}
      title={`erscheint ab ${stufeLabel(value)} (${STUFEN[value - 1].fuer}) – Klick: ab ${stufeLabel(naechste)}`}
      className="flex h-7 shrink-0 items-center rounded border border-border px-1.5 hover:bg-muted/60"
    >
      <StufeBalken stufe={value} />
    </button>
  )
}

/**
 * Seltenes eingeklappt („Wichtiges zuerst“): Ein Klick auf „Mehr“ öffnet den Rest; was darin
 * gesetzt ist, steht zugeklappt als kleine Marke daneben – so verschwindet nichts.
 */
export function Mehr({
  marken,
  was,
  children
}: {
  marken: string[]
  /** für die Beschriftung des Knopfs: „Schritt 3“, „Laptop“ … */
  was: string
  children: ReactNode
}): JSX.Element {
  const [offen, setOffen] = useState(false)
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          aria-expanded={offen}
          aria-label={`Mehr zu ${was}`}
          onClick={() => setOffen((v) => !v)}
          className="flex items-center gap-1 rounded px-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ChevronRight className={cn('size-3.5 transition-transform', offen && 'rotate-90')} />
          Mehr
        </button>
        {!offen &&
          marken.map((m) => (
            <Badge key={m} tone="neutral">
              {m}
            </Badge>
          ))}
      </div>
      {offen && children}
    </div>
  )
}

/** Drei Balken wie in der Skizze: wie viele gefüllt sind, ab welcher Stufe etwas erscheint */
export function StufeBalken({
  stufe,
  className
}: {
  stufe: Stufe
  className?: string
}): JSX.Element {
  return (
    <span
      className={cn('inline-flex h-3.5 items-end gap-0.5', className)}
      title={`ab ${stufeLabel(stufe)}`}
      aria-label={`ab ${stufeLabel(stufe)}`}
    >
      {[1, 2, 3].map((i) => (
        <i
          key={i}
          className={cn('block w-1 rounded-sm', i <= stufe ? 'bg-foreground' : 'bg-border')}
          style={{ height: 4 + i * 3 }}
        />
      ))}
    </span>
  )
}

export function ZeilenKnoepfe({
  onUp,
  onDown,
  onDelete,
  was
}: {
  onUp?: () => void
  onDown?: () => void
  /** fehlt = kein Entfernen-Knopf */
  onDelete?: () => void
  /** für die Beschriftung: „Schritt“, „Block“ … */
  was: string
}): JSX.Element {
  return (
    <span className="flex shrink-0 items-center">
      <Button
        variant="ghost"
        size="icon"
        className="size-7"
        disabled={!onUp}
        onClick={onUp}
        aria-label={`${was} nach oben`}
        title="nach oben"
      >
        <ArrowUp className="size-3.5" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="size-7"
        disabled={!onDown}
        onClick={onDown}
        aria-label={`${was} nach unten`}
        title="nach unten"
      >
        <ArrowDown className="size-3.5" />
      </Button>
      {onDelete && (
        <Button
          variant="ghost"
          size="icon"
          className="size-7 text-muted-foreground hover:text-danger"
          onClick={() => ohneDoppelklick(onDelete)}
          aria-label={`${was} entfernen`}
          title="entfernen"
        >
          <Trash2 className="size-3.5" />
        </Button>
      )}
    </span>
  )
}

const GRUND: Record<string, string> = {
  format: 'kein JPG oder PNG',
  kaputt: 'Bild lässt sich nicht lesen',
  'zu-gross': 'Datei größer als 40 MB',
  fehler: 'Fehler beim Einlesen (Debug-Log)'
}

/** Ein Foto über den Dialog holen; null = abgebrochen oder fehlgeschlagen (mit Hinweis) */
export async function fotoWaehlen(): Promise<string | null> {
  const res = await api.fotos.pick()
  if (!res?.length) return null
  const ok = res.find((r) => r.ok)
  for (const r of res) if (!r.ok) toast.warning(`${r.name}: ${GRUND[r.reason] ?? r.reason}`)
  return ok && ok.ok ? ok.hash : null
}

export function FotoFeld({
  hash,
  onChange,
  klein = false
}: {
  hash: string | null
  onChange: (h: string | null) => void
  klein?: boolean
}): JSX.Element {
  if (hash) {
    return (
      <span className="relative inline-flex shrink-0">
        <img
          src={fotoUrl(hash)}
          alt="Foto"
          className={cn(
            'rounded border border-border object-cover',
            klein ? 'h-9 w-12' : 'h-24 max-w-[220px]'
          )}
        />
        <button
          type="button"
          onClick={() => onChange(null)}
          className="absolute -right-1.5 -top-1.5 rounded-full border border-border bg-card p-0.5 text-muted-foreground hover:text-danger"
          aria-label="Foto entfernen"
          title="Foto entfernen"
        >
          <X className="size-3" />
        </button>
      </span>
    )
  }
  return (
    <Button
      variant="ghost"
      size={klein ? 'icon' : 'sm'}
      className={klein ? 'size-7 text-muted-foreground' : ''}
      onClick={() => void fotoWaehlen().then((h) => h && onChange(h))}
      aria-label="Foto einfügen"
      title="Foto einfügen (JPG, PNG)"
    >
      <ImagePlus className="size-4" />
      {!klein && 'Foto …'}
    </Button>
  )
}
