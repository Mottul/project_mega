// Dialog „Einstellungen der ganzen App“ (B7, B9). Am 10. Dezember 2026 nach der ersten Fassung
// mit Reitern oben umgebaut („Platz besser nutzen, kein Scrollen, mehr Breite, Elemente
// nebeneinander“): links die Bereiche als Liste, rechts Kästen in zwei Spalten. So passt jeder
// Bereich auch bei 1024 × 600 ohne Scrollen (e2e/layout.mjs prüft es). Überschriften und der
// gewählte Bereich tragen die Akzentfarbe – sie gliedert, statt nur einen Knopf zu färben.
// „Über“ (B9) übernimmt Version und „Was ist neu“, die vorher fest über den Reitern standen.
//
// Fokus bleibt im Dialog (Tab läuft im Kreis) und kehrt beim Schließen zum Knopf zurück, der ihn
// geöffnet hat – sonst stünde er nach Esc irgendwo auf der Seite. Esc und Klick daneben schließen.

import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import {
  Building2,
  FolderCog,
  Heading,
  Info,
  Keyboard,
  Monitor,
  Moon,
  Palette,
  Rows2,
  Rows4,
  SeparatorHorizontal,
  Sun,
  Wrench,
  X
} from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { Card } from '@renderer/components/ui/card'
import { Reiter } from '@renderer/components/ui/reiter'
import { Segmented } from '@renderer/components/ui/segmented'
import { ACCENTS, accentSwatch } from '@renderer/lib/accent'
import { updateSettings, useSettings } from '@renderer/lib/settings'
import { usePersistentState } from '@renderer/lib/usePersistentState'
import { cn } from '@renderer/lib/utils'
import type { SchubladeGruppen, ThemeMode, UiDensity } from '@shared/types'
import { REITER_KEY, reiterCodec, type EinstellungenReiter } from './einstellungenOeffnen'
import { EncoderSettings } from './EncoderSettings'
import { FfmpegSettings } from './FfmpegSettings'
import { Kasten } from './Kasten'
import { KuerzelSettings } from './KuerzelSettings'
import { OnlineSettings } from './OnlineSettings'
import { ProjectsSettings } from './ProjectsSettings'
import { UeberSettings } from './UeberSettings'
import { YtdlpAnmeldung, YtdlpSettings } from './YtdlpSettings'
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
const GRUPPEN: { value: SchubladeGruppen; label: string; Icon: typeof Rows2 }[] = [
  { value: 'ueberschriften', label: 'Überschriften', Icon: Heading },
  { value: 'linien', label: 'Linien', Icon: SeparatorHorizontal }
]

const REITER = [
  { id: 'darstellung', label: 'Darstellung', icon: Palette },
  { id: 'ordner', label: 'Ordner und Profil', icon: FolderCog },
  { id: 'programme', label: 'Programme', icon: Wrench },
  { id: 'kuerzel', label: 'Tastenkürzel', icon: Keyboard },
  { id: 'ueber', label: 'Über', icon: Info }
] as const satisfies readonly { id: EinstellungenReiter; label: string; icon: typeof Palette }[]

const ONLINE_HINT =
  'Ein Ordner, den ein Cloud-Dienst im Netz veröffentlicht – für die Handy-Fassung des ' +
  'Mini-Manuals. pCloud: den „Public Folder“ in pCloud Drive wählen und als Adresse den Anfang ' +
  'eines Links daraus bis zum Ordner, z. B. https://filedn.eu/…/ – je Anleitung kommt ein ' +
  'Unterordner dazu.'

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
  const gruppen = useSettings((s) => s.schubladeGruppen) ?? 'ueberschriften'
  const [reiter, setReiter] = usePersistentState<EinstellungenReiter>(
    REITER_KEY,
    'darstellung',
    reiterCodec
  )
  const ref = useRef<HTMLDivElement>(null)
  const neueVersion = Boolean(update.status?.latest)
  const akzent = ACCENTS.find((a) => a.id === look.accent)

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
        // feste Höhe: Beim Wechsel des Bereichs springt der Dialog sonst auf und ab
        className="flex h-full max-h-[34rem] w-full max-w-4xl flex-col"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-2.5">
          <h2 className="font-semibold">Einstellungen der ganzen App</h2>
          <Button variant="ghost" size="icon" aria-label="Schließen" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </div>

        <div className="flex min-h-0 flex-1">
          <nav className="flex w-44 shrink-0 flex-col justify-between border-r border-border p-2">
            <Reiter
              senkrecht
              label="Bereich der Einstellungen"
              value={reiter}
              options={REITER.map((r) => ({ ...r, punkt: r.id === 'ueber' && neueVersion }))}
              onChange={setReiter}
            />
            <p className="px-2 pb-1 text-[11px] leading-snug text-muted-foreground">
              Die Einstellungen eines Werkzeugs stehen in seiner Schublade („Einstellungen“ neben
              dem Werkzeugnamen).
            </p>
          </nav>

          <div
            role="tabpanel"
            aria-label={REITER.find((r) => r.id === reiter)?.label}
            className="grid min-h-0 flex-1 auto-rows-min grid-cols-1 gap-3 overflow-y-auto p-4 md:grid-cols-2"
            data-testid={`einstellungen-${reiter}`}
          >
            {reiter === 'darstellung' && (
              <>
                <Kasten titel="Design">
                  <Segmented
                    label="Design"
                    value={look.theme}
                    onChange={look.setTheme}
                    options={THEMES}
                  />
                </Kasten>
                <Kasten titel="Anzeige">
                  <Segmented
                    label="Anzeige"
                    value={look.density}
                    onChange={look.setDensity}
                    options={DENSITIES}
                  />
                </Kasten>
                <Kasten
                  titel="Gruppen in der Schublade"
                  hint="Die Schublade eines Werkzeugs ordnet seine Einstellungen in Inhalt, Ablauf, Ausgaben und Erweitert. Linien statt Überschriften sparen Platz – der Stage-Timer passt dann ohne Scrollen."
                >
                  <Segmented
                    label="Gruppen in der Schublade"
                    value={gruppen}
                    onChange={(v) => updateSettings({ schubladeGruppen: v })}
                    options={GRUPPEN}
                  />
                </Kasten>
                <Kasten titel="Akzentfarbe" breit rechts={akzent?.label}>
                  <div className="flex flex-wrap gap-2.5" role="group" aria-label="Akzentfarbe">
                    {ACCENTS.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => look.setAccent(a.id)}
                        title={a.label}
                        aria-label={a.label}
                        aria-pressed={look.accent === a.id}
                        className={cn(
                          'size-8 rounded-full ring-offset-2 ring-offset-card transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          look.accent === a.id ? 'ring-2 ring-foreground' : 'hover:scale-110'
                        )}
                        style={{ background: accentSwatch(a) }}
                      />
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Färbt Knöpfe, Auswahl und Überschriften – auch hier im Dialog. Rot bleibt für
                    „Live“ reserviert.
                  </p>
                </Kasten>
              </>
            )}

            {reiter === 'ordner' && (
              <>
                <Kasten
                  titel="Projektordner"
                  hint="Hier beginnen neue Projektdateien (.mottul) – Mini-Manual, LED-Wall und weitere Werkzeuge speichern dort. Auch ein Netzlaufwerk geht."
                >
                  <ProjectsSettings />
                </Kasten>
                <Kasten titel="Online-Ablage" hint={ONLINE_HINT}>
                  <OnlineSettings />
                </Kasten>
                <Kasten
                  titel="Firmenprofil"
                  breit
                  hint="Firmenname, Logo, Akzentfarbe und Kontakte für die Anleitungen des Mini-Manuals. Bleibt auf diesem Rechner."
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="min-w-0 truncate text-sm">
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
                  </div>
                </Kasten>
              </>
            )}

            {reiter === 'programme' && (
              <>
                <Kasten
                  titel="ffmpeg"
                  hint="Rechnet für Player-Import, Video-Konverter, Video-Generator, Testbild-Export und Stream."
                >
                  <FfmpegSettings />
                </Kasten>
                <Kasten titel="yt-dlp" hint="Lädt für den YouTube-Downloader.">
                  <YtdlpSettings />
                </Kasten>
                <Kasten
                  titel="Encoder"
                  hint="Gilt für Player-Import, Video-Konverter und Video-Generator. Automatisch nimmt den schnellsten Encoder, der hier im Probelauf funktioniert hat – meist die Grafikkarte; scheitert er mitten im Auftrag, wiederholt die App ihn einmal auf der CPU. Nur CPU ist langsamer, komprimiert aber am besten. Bei ProRes heißt Automatisch „schnell“ (prores_aw, am Mac die Hardware) und Nur CPU „normgerecht“ (prores_ks hält Apples Datenraten ein)."
                >
                  <EncoderSettings />
                </Kasten>
                <Kasten
                  titel="Anmeldung"
                  hint="Für altersbeschränkte oder nur angemeldet sichtbare Videos im YouTube-Downloader: yt-dlp nimmt die Anmeldung des Browsers (dort bei YouTube angemeldet sein). Die Cookies liest yt-dlp bei jedem Abruf selbst – die Mottulbox speichert sie nicht. Unter Windows sperren Chrome und Edge ihre Cookies für andere Programme: dort Firefox wählen oder eine cookies.txt nutzen. Den Browser beim Laden am besten schließen."
                >
                  <YtdlpAnmeldung />
                </Kasten>
              </>
            )}

            {reiter === 'kuerzel' && <KuerzelSettings />}

            {reiter === 'ueber' && <UeberSettings update={update} onWasIstNeu={onWasIstNeu} />}
          </div>
        </div>
      </Card>
    </div>,
    document.body
  )
}
