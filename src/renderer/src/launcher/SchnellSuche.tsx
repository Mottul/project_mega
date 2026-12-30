// Strg+K (Cmd+K am Mac): Werkzeug wechseln, ohne über den Startbildschirm zu gehen (B2). Ein
// Suchfeld über der Seite – tippen, Pfeiltasten, Enter öffnet, Esc schließt. Gibt es nur, wo auch
// die Kopfleiste mit „Start“ ist: nicht in der Kundenansicht, nicht in den Fenstern der kleinen
// Werkzeuge und nicht in Ausgaben.

import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKey } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { AppWindow, Search } from 'lucide-react'
import { Card } from '@renderer/components/ui/card'
import { istMac } from '@renderer/lib/istMac'
import { useSettings } from '@renderer/lib/settings'
import { cn } from '@renderer/lib/utils'
import { tools } from '@renderer/tools/registry'
import type { ToolModule } from '@renderer/tools/types'
import { isSmallTool, OWN_WINDOW_PARAM } from '@shared/toolWindows'
import { flatten, normalizeGroups } from './favoriteGroups'
import { inAnzeigeFolge } from './reihenfolge'
import { matches } from './suche'
import { useWerkzeugOeffnen } from './useWerkzeugOeffnen'

/** Eine Zeile der Suche – bewusst kein ToolModule: Mit B33 kommen Befehle dazu */
interface Eintrag extends Pick<ToolModule, 'id' | 'name' | 'description' | 'keywords' | 'icon'> {
  eigenesFenster: boolean
  ausfuehren: () => void
}

/** Zeigt diese Route die Kopfleiste mit dem Weg zum Startbildschirm? */
export function sucheErlaubt(pathname: string, search: string): boolean {
  if (pathname === '/') return true
  const id = /^\/tool\/([^/]+)$/.exec(pathname)?.[1]
  if (!id) return false
  const params = new URLSearchParams(search)
  if (params.get('kiosk') === '1') return false
  return !(isSmallTool(id) && params.get(OWN_WINDOW_PARAM) === '1')
}

export function SchnellSuche(): JSX.Element | null {
  const { pathname, search } = useLocation()
  const erlaubt = sucheErlaubt(pathname, search)
  const [offen, setOffen] = useState(false)
  // Wer vorher den Fokus hatte, bekommt ihn nach Esc zurück
  const vorher = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!erlaubt) return
    const onKey = (e: KeyboardEvent): void => {
      // Am Mac löscht Ctrl+K in Textfeldern bis zum Zeilenende – dort nur Cmd
      const taste = istMac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey
      if (!taste || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'k') return
      // Vor allen anderen (capture): Im Jingle-Player startete die Taste sonst das Pad auf „K“
      e.preventDefault()
      e.stopImmediatePropagation()
      if (e.repeat) return
      setOffen((o) => {
        if (o) return false
        // Über einem offenen Dialog nicht: Er bliebe darunter liegen oder ginge ungefragt verloren
        if (document.querySelector('[aria-modal="true"]')) return false
        vorher.current = document.activeElement as HTMLElement | null
        return true
      })
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [erlaubt])

  if (!erlaubt || !offen) return null
  return (
    <SuchDialog
      onClose={(zurueck) => {
        setOffen(false)
        if (zurueck) vorher.current?.focus?.()
      }}
    />
  )
}

function SuchDialog({ onClose }: { onClose: (fokusZurueck: boolean) => void }): JSX.Element {
  const [q, setQ] = useState('')
  const [wahl, setWahl] = useState(0)
  const oeffne = useWerkzeugOeffnen()
  const gruppen = useSettings((s) => s.favoriteGroups)
  const flach = useSettings((s) => s.favoriteToolIds)
  const liste = useRef<HTMLUListElement>(null)

  const eintraege = useMemo<Eintrag[]>(
    () =>
      inAnzeigeFolge(tools, flatten(normalizeGroups(gruppen ?? [], flach ?? []))).map((t) => ({
        id: t.id,
        name: t.name,
        description: t.description,
        keywords: t.keywords,
        icon: t.icon,
        eigenesFenster: isSmallTool(t.id),
        ausfuehren: () => oeffne(t.id)
      })),
    [gruppen, flach, oeffne]
  )
  const treffer = useMemo(() => eintraege.filter((e) => matches(e, q.trim())), [eintraege, q])

  useEffect(() => {
    liste.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [wahl, treffer])

  const nimm = (e: Eintrag | undefined): void => {
    if (!e) return
    onClose(false)
    e.ausfuehren()
  }

  const taste = (e: ReactKey): void => {
    // Nichts davon ans Werkzeug darunter: Leertaste, Pfeile und Esc bedienen dort die Show
    e.stopPropagation()
    if (e.nativeEvent.isComposing) return
    const n = treffer.length
    if (e.key === 'Escape') onClose(true)
    else if (e.key === 'Enter') nimm(treffer[wahl])
    else if (e.key === 'ArrowDown' && n) setWahl((wahl + 1) % n)
    else if (e.key === 'ArrowUp' && n) setWahl((wahl - 1 + n) % n)
    // Tab bliebe sonst nicht im Dialog; außer dem Feld ist darin nichts zu erreichen
    else if (e.key !== 'Tab') return
    e.preventDefault()
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-4 pt-[12vh]"
      onMouseDown={() => onClose(true)}
      onKeyDown={taste}
    >
      <Card
        role="dialog"
        aria-modal="true"
        aria-label="Werkzeug wechseln"
        className="flex max-h-[70vh] w-full max-w-lg flex-col overflow-hidden"
        onMouseDown={(e) => {
          e.stopPropagation()
          // der Fokus bleibt im Feld, auch nach einem Klick daneben
          if (!(e.target instanceof HTMLInputElement)) e.preventDefault()
        }}
      >
        <div className="flex shrink-0 items-center gap-3 border-b border-border px-4">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <input
            autoFocus
            role="combobox"
            aria-label="Werkzeug suchen"
            aria-expanded
            aria-controls="schnellsuche"
            aria-activedescendant={treffer[wahl] ? `schnellsuche-${treffer[wahl].id}` : undefined}
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setWahl(0)
            }}
            placeholder="Werkzeug suchen…"
            className="h-12 min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
          />
        </div>
        {treffer.length === 0 ? (
          <p className="px-4 py-3 text-sm text-muted-foreground">Kein Werkzeug gefunden.</p>
        ) : (
          <ul
            ref={liste}
            id="schnellsuche"
            role="listbox"
            aria-label="Treffer"
            className="min-h-0 overflow-y-auto p-1.5"
          >
            {treffer.map((e, i) => (
              <li
                key={e.id}
                id={`schnellsuche-${e.id}`}
                role="option"
                aria-selected={i === wahl}
                // nicht beim Hineinrollen unter die ruhende Maus, nur wenn sie sich bewegt
                onMouseMove={() => i !== wahl && setWahl(i)}
                onClick={() => nimm(e)}
                className={cn(
                  'flex cursor-pointer items-center gap-3 rounded-md px-3 py-2',
                  i === wahl && 'bg-muted'
                )}
              >
                <e.icon className="size-5 shrink-0 text-primary" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{e.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {e.description}
                  </span>
                </span>
                {e.eigenesFenster && (
                  <AppWindow
                    className="size-3.5 shrink-0 text-muted-foreground"
                    aria-label="Öffnet ein eigenes kleines Fenster"
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>,
    document.body
  )
}
