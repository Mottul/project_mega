// Dialog „Einstellungen der ganzen App“ (B7): früher ein 340 px schmales Klappfeld mit acht
// Bereichen untereinander, das bei 768 px Fensterhöhe unten aus dem Bild lief. Jetzt drei Reiter
// – Darstellung, Ordner und Profil, Programme –, darüber fest der Abschnitt „Mottulbox“ (Version,
// neue Version, „Was ist neu“; zieht mit B9 in einen eigenen Reiter „Über“). Die Inhalte sind die
// vorhandenen Komponenten; Design, Akzent und Dichte wirken weiter sofort, ohne „Speichern“.
//
// Fokus bleibt im Dialog (Tab läuft im Kreis) und kehrt beim Schließen zum Knopf zurück, der ihn
// geöffnet hat – sonst stünde er nach Esc irgendwo auf der Seite. Esc und Klick daneben schließen.

import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import {
  Building2,
  FolderCog,
  Monitor,
  Moon,
  Palette,
  Rows2,
  Rows4,
  Sun,
  Wrench,
  X
} from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { Card } from '@renderer/components/ui/card'
import { Reiter } from '@renderer/components/ui/reiter'
import { Segmented } from '@renderer/components/ui/segmented'
import { ACCENTS, accentSwatch } from '@renderer/lib/accent'
import { useSettings } from '@renderer/lib/settings'
import { usePersistentState, type Codec } from '@renderer/lib/usePersistentState'
import { cn } from '@renderer/lib/utils'
import type { ThemeMode, UiDensity } from '@shared/types'
import { AppUpdateSettings } from './AppUpdateSettings'
import { FfmpegSettings } from './FfmpegSettings'
import { OnlineSettings } from './OnlineSettings'
import { ProjectsSettings } from './ProjectsSettings'
import { YtdlpSettings } from './YtdlpSettings'
import { useAppearance } from './useAppearance'
import type { AppUpdate } from './useAppUpdate'

const THEMES: { value: ThemeMode; label: string; Icon: typeof Moon }[] = [
  { value: 'dark', label: 'Dunkel', Icon: Moon },
  { value: 'light', label: 'Hell', Icon: Sun },
  { value: 'system', label: 'System', Icon: Monitor }
]
const DENSITIES: { value: UiDensity; label: string; Icon: typeof Rows2 }[] = [
  { value: 'normal', label: 'Normal', Icon: Rows2 },
  { value: 'compact', label: 'Kompakt', Icon: Rows4 }
]

export type EinstellungenReiter = 'darstellung' | 'ordner' | 'programme'

const REITER = [
  { id: 'darstellung', label: 'Darstellung', icon: Palette },
  { id: 'ordner', label: 'Ordner und Profil', icon: FolderCog },
  { id: 'programme', label: 'Programme', icon: Wrench }
] as const satisfies readonly { id: EinstellungenReiter; label: string; icon: typeof Palette }[]

// Der zuletzt offene Reiter gilt beim nächsten Öffnen wieder (Bedien-Kleinigkeit)
const reiterCodec: Codec<EinstellungenReiter> = {
  parse: (raw) => (REITER.some((r) => r.id === raw) ? (raw as EinstellungenReiter) : null),
  format: (v) => v
}

function Heading({ children }: { children: string }): JSX.Element {
  return (
    <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
      {children}
    </h3>
  )
}

const FOKUSSIERBAR =
  'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'

export function EinstellungenDialog({
  update,
  onClose,
  onWasIstNeu,
  onFirmenprofil
}: {
  update: AppUpdate
  onClose: () => void
  onWasIstNeu: () => void
  onFirmenprofil: () => void
}): JSX.Element {
  const look = useAppearance()
  const profil = useSettings((s) => s.firmenprofil)
  const [reiter, setReiter] = usePersistentState<EinstellungenReiter>(
    'app:einstellungen-reiter',
    'darstellung',
    reiterCodec
  )
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const vorher = document.activeElement instanceof HTMLElement ? document.activeElement : null
    ref.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus()
    return () => vorher?.focus()
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
        return
      }
      if (e.key !== 'Tab' || !ref.current) return
      const el = [...ref.current.querySelectorAll<HTMLElement>(FOKUSSIERBAR)].filter(
        (x) => x.offsetParent !== null
      )
      if (el.length === 0) return
      const erstes = el[0]
      const letztes = el[el.length - 1]
      const aktiv = document.activeElement
      if (!ref.current.contains(aktiv)) {
        e.preventDefault()
        erstes.focus()
      } else if (e.shiftKey && aktiv === erstes) {
        e.preventDefault()
        letztes.focus()
      } else if (!e.shiftKey && aktiv === letztes) {
        e.preventDefault()
        erstes.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      // preventDefault: Sonst setzt der Browser den Fokus nach dem Schließen auf die Seite, und er
      // kehrt nicht zum Knopf zurück
      onMouseDown={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <Card
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label="Einstellungen der ganzen App"
        // feste Höhe: Beim Wechsel des Reiters springt der Dialog sonst auf und ab
        className="flex h-full max-h-[38rem] w-full max-w-xl flex-col"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-3">
          <div className="min-w-0">
            <h2 className="font-semibold">Einstellungen der ganzen App</h2>
            <p className="text-xs text-muted-foreground">
              Die Einstellungen eines Werkzeugs stehen in seiner Schublade („Einstellungen“ neben
              dem Werkzeugnamen).
            </p>
          </div>
          <Button variant="ghost" size="icon" aria-label="Schließen" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </div>

        <section className="space-y-2 border-b border-border px-5 py-3">
          <Heading>Mottulbox</Heading>
          <AppUpdateSettings update={update} onWasIstNeu={onWasIstNeu} />
        </section>

        <div className="px-5 pt-3">
          <Reiter
            label="Bereich der Einstellungen"
            value={reiter}
            options={REITER}
            onChange={setReiter}
            className="w-fit max-w-full flex-wrap"
          />
        </div>

        <div
          role="tabpanel"
          aria-label={REITER.find((r) => r.id === reiter)?.label}
          className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4"
          data-testid={`einstellungen-${reiter}`}
        >
          {reiter === 'darstellung' && (
            <>
              <section className="space-y-2">
                <Heading>Design</Heading>
                <Segmented
                  label="Design"
                  value={look.theme}
                  onChange={look.setTheme}
                  options={THEMES}
                />
              </section>
              <section className="space-y-2">
                <Heading>Akzentfarbe</Heading>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Akzentfarbe">
                  {ACCENTS.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => look.setAccent(a.id)}
                      title={a.label}
                      aria-label={a.label}
                      aria-pressed={look.accent === a.id}
                      className={cn(
                        'size-7 rounded-full ring-offset-2 ring-offset-card transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        look.accent === a.id ? 'ring-2 ring-foreground' : 'hover:scale-110'
                      )}
                      style={{ background: accentSwatch(a) }}
                    />
                  ))}
                </div>
              </section>
              <section className="space-y-2">
                <Heading>Anzeige</Heading>
                <Segmented
                  label="Anzeige"
                  value={look.density}
                  onChange={look.setDensity}
                  options={DENSITIES}
                />
              </section>
            </>
          )}

          {reiter === 'ordner' && (
            <>
              <section className="space-y-2">
                <Heading>Projektordner</Heading>
                <ProjectsSettings />
              </section>
              <section className="space-y-2">
                <Heading>Firmenprofil</Heading>
                <p className="truncate text-sm">
                  {profil?.name || <span className="text-muted-foreground">noch leer</span>}
                  {profil && profil.kontakte.length > 0 && (
                    <span className="text-muted-foreground">
                      {' '}
                      · {profil.kontakte.length} Kontakt(e)
                    </span>
                  )}
                </p>
                <Button variant="outline" size="sm" onClick={onFirmenprofil}>
                  <Building2 className="size-4" /> Bearbeiten …
                </Button>
              </section>
              <section className="space-y-2">
                <Heading>Online-Ablage</Heading>
                <OnlineSettings />
              </section>
            </>
          )}

          {reiter === 'programme' && (
            <>
              <section className="space-y-2">
                <Heading>ffmpeg</Heading>
                <FfmpegSettings />
              </section>
              <section className="space-y-2">
                <Heading>yt-dlp</Heading>
                <YtdlpSettings />
              </section>
            </>
          )}
        </div>
      </Card>
    </div>,
    document.body
  )
}
