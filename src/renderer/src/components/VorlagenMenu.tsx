// Menü „Vorlagen ▾“ für die Leiste eines Werkzeugs (B35, Schritt 3): gespeicherte Stände laden,
// den aktuellen als Vorlage speichern, Vorlagen löschen. Vorher stand das je Werkzeug als
// Abschnitt mit Knöpfen in der Schublade, mal „Presets“, mal „Vorlagen“, mal „Gespeicherte Jobs“
// – Aktionen gehören in die Leiste (CLAUDE.md), und dasselbe heißt jetzt überall gleich.
//
// Laden fragt das Werkzeug selbst (es weiß, ob etwas verloren geht), Löschen fragt hier. Der Name
// kommt aus einem kleinen Dialog mit Vorschlag (Projektname, Label …); ein vorhandener Name
// überschreibt die Vorlage – das sagt der Dialog, bevor man speichert.

import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Bookmark, ChevronDown, Trash2 } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { Card } from '@renderer/components/ui/card'
import { Input } from '@renderer/components/ui/input'
import { Menu, MenuItem, MenuLabel, MenuSeparator } from '@renderer/components/ui/menu'
import { api } from '@renderer/lib/api'

export interface Vorlage {
  id: string
  name: string
  /** kurz rechts im Eintrag, z. B. „12 Positionen“ */
  info?: string
  /** Tooltip, z. B. wann gespeichert */
  title?: string
}

export interface VorlageSpeichern {
  /** Eintrag im Menü, z. B. „Aktuelle Planung speichern“ */
  label: string
  /** Name im Dialog, bevor man tippt */
  vorschlag: string
  disabled?: boolean
  onSpeichern: (name: string) => void
}

export function VorlagenMenu({
  vorlagen,
  onLaden,
  onLoeschen,
  speichern,
  ladenTitle
}: {
  vorlagen: Vorlage[]
  onLaden: (id: string) => void
  onLoeschen: (id: string) => void
  speichern: VorlageSpeichern
  /** Tooltip der Einträge, z. B. „ersetzt die gewählte Wand“ */
  ladenTitle?: string
}): JSX.Element {
  const [dialog, setDialog] = useState(false)

  async function loeschen(v: Vorlage): Promise<void> {
    const ok = await api.confirm({
      message: `Vorlage „${v.name}“ löschen?`,
      confirmLabel: 'Löschen',
      danger: true
    })
    if (ok) onLoeschen(v.id)
  }

  return (
    <>
      <Menu
        label="Vorlagen"
        variant="outline"
        breite="w-72"
        title="Gespeicherte Vorlagen laden, die aktuelle Einstellung als Vorlage speichern oder löschen"
        knopf={
          <>
            <Bookmark className="size-4" /> Vorlagen
            <ChevronDown className="size-3.5" />
          </>
        }
      >
        {vorlagen.length === 0 ? (
          <p className="px-2.5 py-1.5 text-sm text-muted-foreground">Noch keine gespeichert.</p>
        ) : (
          <>
            <MenuLabel>Laden</MenuLabel>
            {vorlagen.map((v) => (
              <MenuItem
                key={v.id}
                onSelect={() => onLaden(v.id)}
                shortcut={v.info}
                title={[v.title, ladenTitle].filter(Boolean).join(' – ') || undefined}
                aktion={{
                  label: `Vorlage „${v.name}“ löschen`,
                  icon: <Trash2 className="size-3.5" />,
                  onSelect: () => void loeschen(v)
                }}
              >
                {v.name}
              </MenuItem>
            ))}
          </>
        )}
        <MenuSeparator />
        <MenuItem disabled={speichern.disabled} onSelect={() => setDialog(true)}>
          {speichern.label} …
        </MenuItem>
      </Menu>
      {dialog && (
        <NamenDialog
          vorschlag={speichern.vorschlag}
          vorhanden={vorlagen.map((v) => v.name)}
          onClose={() => setDialog(false)}
          onSpeichern={(name) => {
            setDialog(false)
            speichern.onSpeichern(name)
          }}
        />
      )}
    </>
  )
}

/** Name der Vorlage: Vorschlag markiert, Enter speichert, Esc oder Klick daneben bricht ab */
function NamenDialog({
  vorschlag,
  vorhanden,
  onClose,
  onSpeichern
}: {
  vorschlag: string
  vorhanden: string[]
  onClose: () => void
  onSpeichern: (name: string) => void
}): JSX.Element {
  const [name, setName] = useState(vorschlag)
  const ref = useRef<HTMLInputElement>(null)
  const id = useId()
  const n = name.trim()
  const ueberschreibt = vorhanden.includes(n)

  useEffect(() => {
    // Fokus zurück an den Knopf des Menüs, der ihn vorher hatte
    const vorher = document.activeElement instanceof HTMLElement ? document.activeElement : null
    ref.current?.select()
    return () => vorher?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      onClose()
    }
    // im Capture: Esc schließt nur den Dialog, nicht zugleich etwas im Werkzeug dahinter
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onMouseDown={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <Card
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-titel`}
        className="w-full max-w-sm space-y-3 p-4"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h2 id={`${id}-titel`} className="font-semibold">
          Vorlage speichern
        </h2>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (n) onSpeichern(n)
          }}
        >
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Name</span>
            <Input
              ref={ref}
              value={name}
              maxLength={80}
              onChange={(e) => setName(e.target.value)}
              aria-describedby={ueberschreibt ? `${id}-hinweis` : undefined}
            />
          </label>
          {ueberschreibt && (
            <p id={`${id}-hinweis`} className="text-xs text-warning">
              Überschreibt die vorhandene Vorlage „{n}“.
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              Abbrechen
            </Button>
            <Button type="submit" size="sm" disabled={!n}>
              {ueberschreibt ? 'Überschreiben' : 'Speichern'}
            </Button>
          </div>
        </form>
      </Card>
    </div>,
    document.body
  )
}
