// App-Menü „Mottulbox ▾“: alles, was die GANZE App betrifft – Version und neue Versionen (S5),
// Design, Akzentfarbe, Dichte, der Projektordner (mehrere Werkzeuge speichern dort) und die
// mitgelieferten Programme (ffmpeg, yt-dlp). Steht links in der Kopfleiste jedes Werkzeugs
// und rechts auf dem Startbildschirm. Werkzeug-Einstellungen gehören nie hierher, sondern in
// die Schublade des Werkzeugs – so kann man beides nicht verwechseln. Gibt es eine neue Version,
// trägt der Knopf in der Kopfleiste eines Werkzeugs nur einen Punkt – kein Hinweis mitten in der
// Arbeit; den Hinweis mit Text zeigt der Startbildschirm.
import { useEffect, useRef, useState } from 'react'
import { Building2, ChevronDown, Monitor, Moon, Rows2, Rows4, Settings2, Sun } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { Segmented } from '@renderer/components/ui/segmented'
import { MottulboxLogo } from '@renderer/components/MottulboxLogo'
import { ACCENTS, accentSwatch } from '@renderer/lib/accent'
import { useSettings } from '@renderer/lib/settings'
import { cn } from '@renderer/lib/utils'
import { DEFAULT_FIRMENPROFIL, type ThemeMode, type UiDensity } from '@shared/types'
import { AppUpdateSettings } from './AppUpdateSettings'
import { FfmpegSettings } from './FfmpegSettings'
import { FirmenprofilDialog } from './FirmenprofilDialog'
import { OnlineSettings } from './OnlineSettings'
import { ProjectsSettings } from './ProjectsSettings'
import { YtdlpSettings } from './YtdlpSettings'
import { useAppearance } from './useAppearance'
import { useAppUpdate } from './useAppUpdate'
import { WasIstNeuDialog } from './WasIstNeu'

const THEMES: { value: ThemeMode; label: string; Icon: typeof Moon }[] = [
  { value: 'dark', label: 'Dunkel', Icon: Moon },
  { value: 'light', label: 'Hell', Icon: Sun },
  { value: 'system', label: 'System', Icon: Monitor }
]
const DENSITIES: { value: UiDensity; label: string; Icon: typeof Rows2 }[] = [
  { value: 'normal', label: 'Normal', Icon: Rows2 },
  { value: 'compact', label: 'Kompakt', Icon: Rows4 }
]

function Heading({ children }: { children: string }): JSX.Element {
  return (
    <h2 className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
      {children}
    </h2>
  )
}

export function AppMenu({
  variant = 'brand',
  align = 'left'
}: {
  /** brand: Logo + „Mottulbox“ (Kopfleiste der Werkzeuge); plain: „App-Einstellungen“ */
  variant?: 'brand' | 'plain'
  align?: 'left' | 'right'
}): JSX.Element {
  const look = useAppearance()
  const [open, setOpen] = useState(false)
  const [profilOffen, setProfilOffen] = useState(false)
  const [neuOffen, setNeuOffen] = useState(false)
  const profil = useSettings((s) => s.firmenprofil)
  const update = useAppUpdate()
  const ref = useRef<HTMLDivElement>(null)
  // Punkt nur in der Kopfleiste eines Werkzeugs – auf dem Startbildschirm steht der Hinweis als Text
  const punkt = variant === 'brand' && update.hinweis

  // Klick außerhalb / Escape schließt das Menü.
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent): void => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <Button
        variant="ghost"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((o) => !o)}
        title={
          punkt
            ? `Mottulbox ${update.status?.latest?.version} ist da – und die Einstellungen der ganzen App`
            : 'Einstellungen der ganzen App: Version, Design, Akzentfarbe, Projektordner, ffmpeg, yt-dlp'
        }
        className="relative gap-2 px-2.5"
      >
        {variant === 'brand' ? (
          <>
            <MottulboxLogo height={20} className="shrink-0 text-foreground" title="" />
            Mottulbox
          </>
        ) : (
          <>
            <Settings2 className="size-4" /> App-Einstellungen
          </>
        )}
        <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} />
        {punkt && (
          <>
            <span
              aria-hidden="true"
              className="absolute right-1 top-1 size-2 rounded-full bg-primary"
              data-testid="app-update-punkt"
            />
            <span className="sr-only">(neue Version)</span>
          </>
        )}
      </Button>
      {open && (
        <div
          role="dialog"
          aria-label="Einstellungen der ganzen App"
          className={cn(
            'absolute top-full z-50 mt-1 max-h-[80vh] w-[340px] max-w-[calc(100vw-2rem)] space-y-4 overflow-y-auto rounded-lg border border-border bg-card p-4 shadow-xl',
            align === 'right' ? 'right-0' : 'left-0'
          )}
        >
          <p className="text-xs text-muted-foreground">
            Gilt für die ganze App. Die Einstellungen eines Werkzeugs stehen in seiner Schublade
            („Einstellungen“ neben dem Werkzeugnamen).
          </p>

          <section className="space-y-2">
            <Heading>Mottulbox</Heading>
            <AppUpdateSettings
              update={update}
              onWasIstNeu={() => {
                setOpen(false)
                setNeuOffen(true)
              }}
            />
          </section>

          <div className="h-px bg-border" />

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
            <div className="grid grid-cols-7 gap-2" role="group" aria-label="Akzentfarbe">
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

          <div className="h-px bg-border" />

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
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setOpen(false)
                setProfilOffen(true)
              }}
            >
              <Building2 className="size-4" /> Bearbeiten …
            </Button>
          </section>

          <section className="space-y-2">
            <Heading>Online-Ablage</Heading>
            <OnlineSettings />
          </section>

          <div className="h-px bg-border" />

          <section className="space-y-2">
            <Heading>ffmpeg</Heading>
            <FfmpegSettings />
          </section>

          <section className="space-y-2">
            <Heading>yt-dlp</Heading>
            <YtdlpSettings />
          </section>
        </div>
      )}
      {profilOffen && (
        <FirmenprofilDialog
          profil={profil ?? DEFAULT_FIRMENPROFIL}
          onClose={() => setProfilOffen(false)}
        />
      )}
      {neuOffen && <WasIstNeuDialog update={update} onClose={() => setNeuOffen(false)} />}
    </div>
  )
}
