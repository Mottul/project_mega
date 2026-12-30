// Einheitliches Werkzeug-Layout (für alle Werkzeuge gleich):
//
//   Kopfleiste (ToolHost)   App-Menü · Start · Werkzeug · [Einstellungen] · Fenster
//   Leiste (bar)            Ausgabe: Monitor, Vollbild, NDI, Handy – rot umrandet, solange live
//                           (Werkzeuge ohne Live-Ausgabe: ihr Auftrag, bernstein, solange er läuft)
//   Schublade | Arbeitsfläche
//
// Die Einstellungen liegen in einer Schublade LINKS. Angeheftet schiebt sie die Arbeitsfläche
// zur Seite (zum Einrichten), gelöst schwebt sie darüber und ist in der Show schnell wieder zu:
// Ein Klick in die Arbeitsfläche schließt sie. In schmalen Fenstern schwebt sie immer –
// angeheftet ließe sie der Arbeitsfläche bei 1024 px nur 664 px, und große Werkzeuge scrollten.
// Wo „schmal“ beginnt, sagt `schwebtUnter` (workAreaRaster.ts): Mit einer Arbeitsfläche aus
// Feldern (WorkArea meldet ihre Grenze über MittelMelden), sobald diese neben der Schublade unter
// die Stufe mittel fiele – beim Player unter 360 + 760 = 1120 px (B23); sonst unter 1100 px.
// „Angeheftet“ bleibt dabei gemerkt und gilt wieder, sobald das Fenster breiter ist.
// Offen/angeheftet merkt sich jedes Werkzeug selbst. Der Knopf „Einstellungen“ sitzt in der
// Kopfleiste neben dem Werkzeugnamen – ToolHost stellt dafür einen Platz bereit
// (ToolChromeContext), ToolShell hängt den Knopf per Portal dort ein.
//
// Inhalt der Schublade (B35): Abschnitte (PanelSection) in Gruppen (PanelGroup) in fester
// Reihenfolge – Inhalt, Ablauf, Ausgaben, Erweitert –, in jedem Werkzeug gleich.
import {
  Children,
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode
} from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, Pin, PinOff, SlidersHorizontal, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { useSettings } from '@renderer/lib/settings'
import { cn } from '@renderer/lib/utils'
import { flag, readStored, usePersistentState } from '@renderer/lib/usePersistentState'
import { MittelMelden } from './WorkArea'
import { schwebtUnter } from './workAreaRaster'

/** Was die Kopfleiste (ToolHost) dem Werkzeug bereitstellt. */
export interface ToolChrome {
  /** Platz in der Kopfleiste für den Knopf „Einstellungen“ */
  settingsSlot: HTMLElement | null
  toolName: string
}
export const ToolChromeContext = createContext<ToolChrome>({ settingsSlot: null, toolName: '' })

const ShellCtx = createContext<string>('tool')

/** Ist das Fenster schmaler als `px`? Folgt jeder Größenänderung und jeder neuen Grenze. */
function useFensterSchmalerAls(px: number): boolean {
  const abfrage = `(width < ${px}px)`
  const beobachten = useCallback(
    (melden: () => void) => {
      const mq = window.matchMedia(abfrage)
      mq.addEventListener('change', melden)
      return () => mq.removeEventListener('change', melden)
    },
    [abfrage]
  )
  return useSyncExternalStore(beobachten, () => window.matchMedia(abfrage).matches)
}

export function ToolShell({
  id,
  bar,
  main,
  aside,
  asideWidth = 360,
  asideOpen = true
}: {
  /** eindeutige Tool-Kennung – Namensraum für gemerkte Panel-Zustände */
  id: string
  /** Leiste unter der Kopfleiste: `ToolBar` mit Ausgabe bzw. Auftrag */
  bar?: ReactNode
  main: ReactNode
  /** Einstellungen (Schublade links); weggelassen -> kein Einstellungs-Knopf */
  aside?: ReactNode
  /** Breite der Schublade in px */
  asideWidth?: number
  /** Schublade offen, solange der Nutzer nichts anderes gewählt hat (Bedienfelder: zu) */
  asideOpen?: boolean
}): JSX.Element {
  const { settingsSlot, toolName } = useContext(ToolChromeContext)
  // Früher hieß der Zustand „Panel eingeklappt“ – wer es zu hatte, findet es wieder zu.
  const [wasOpen] = useState(() => !readStored(`shell:${id}:aside`, !asideOpen, flag))
  const [open, setOpen] = usePersistentState(`shell:${id}:drawer`, wasOpen, flag)
  const [pinned, setPinned] = usePersistentState(`shell:${id}:pin`, true, flag)
  const hasAside = aside != null
  // Grenze zur Stufe mittel der Arbeitsfläche darin (WorkArea meldet sie), sonst keine
  const [mittel, setMittel] = useState<number | null>(null)
  const grenze = schwebtUnter(asideWidth, mittel)
  const schmal = useFensterSchmalerAls(grenze)
  // Was gilt: Im schmalen Fenster schwebt sie, der gemerkte Wert (pinned) bleibt unangetastet
  const angeheftet = pinned && !schmal
  const schwebt = hasAside && open && !angeheftet
  const schubladeRef = useRef<HTMLElement>(null)
  const nadelHinweis = schmal
    ? `Im schmalen Fenster schwebt die Schublade, damit die Arbeitsfläche Platz hat – ${
        pinned ? 'angeheftet ist sie wieder' : 'anheften geht'
      }, sobald das Fenster breiter ist (ab ${grenze} px).`
    : angeheftet
      ? 'Lösen: schwebt über der Arbeitsfläche (für die Show)'
      : 'Anheften: schiebt die Arbeitsfläche zur Seite (zum Einrichten)'

  /** Klick in die Arbeitsfläche, während die Schublade schwebt: Sie geht zu, der Klick wirkt. */
  function schliessenDaneben(): void {
    // Erst das Feld verlassen, in dem gerade getippt wird: TextField und NumberField übernehmen
    // beim Verlassen, ein abgebautes Feld meldet das nicht mehr
    const aktiv = document.activeElement
    if (aktiv instanceof HTMLElement && schubladeRef.current?.contains(aktiv)) aktiv.blur()
    setOpen(false)
  }

  return (
    <ShellCtx.Provider value={id}>
      <div className="flex h-full min-h-0 flex-col">
        {bar}
        <div className="relative flex min-h-0 flex-1">
          {hasAside && open && (
            <aside
              ref={schubladeRef}
              data-testid="settings-drawer"
              data-pinned={angeheftet}
              aria-label={toolName ? `Einstellungen ${toolName}` : 'Einstellungen'}
              className={cn(
                'flex max-w-full shrink-0 flex-col border-r border-border bg-card',
                angeheftet
                  ? 'relative'
                  : 'absolute inset-y-0 left-0 z-30 shadow-2xl shadow-black/50'
              )}
              style={{ width: asideWidth }}
            >
              <div className="flex items-center gap-1 border-b border-border py-2 pl-4 pr-2">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold">Einstellungen</div>
                  {toolName && (
                    <div className="truncate text-xs text-muted-foreground">{toolName}</div>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-pressed={angeheftet}
                  aria-label={angeheftet ? 'Schublade lösen' : 'Schublade anheften'}
                  // aria-disabled statt disabled: Ein gesperrter Knopf nimmt keine Maus an
                  // (pointer-events-none) – dann erschiene auch der Hinweis nicht, warum
                  aria-disabled={schmal || undefined}
                  title={nadelHinweis}
                  className={cn(
                    angeheftet ? 'text-primary' : 'text-muted-foreground',
                    schmal && 'cursor-not-allowed opacity-50 hover:bg-transparent'
                  )}
                  onClick={() => {
                    if (!schmal) setPinned((p) => !p)
                  }}
                >
                  {angeheftet ? <Pin className="size-4" /> : <PinOff className="size-4" />}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Einstellungen schließen"
                  title="Einstellungen schließen"
                  data-info="Blendet die Schublade aus – „Einstellungen“ oben holt sie zurück."
                  onClick={() => setOpen(false)}
                >
                  <X className="size-4" />
                </Button>
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto p-3">{aside}</div>
            </aside>
          )}
          {/* capture: auch wenn ein Element darin den Klick selbst abfängt (Griffe, Hebel) */}
          <section
            data-testid="tool-main"
            className="min-w-0 flex-1 overflow-auto"
            onPointerDownCapture={schwebt ? schliessenDaneben : undefined}
          >
            <MittelMelden.Provider value={setMittel}>{main}</MittelMelden.Provider>
          </section>
        </div>
      </div>
      {hasAside &&
        settingsSlot &&
        createPortal(
          <Button
            variant="outline"
            size="sm"
            aria-expanded={open}
            data-info={
              open
                ? 'Blendet die Schublade links aus – mehr Platz für die Arbeitsfläche.'
                : 'Öffnet links die Schublade mit den Einstellungen dieses Werkzeugs.'
            }
            onClick={() => setOpen((o) => !o)}
            className={cn(
              open && 'border-primary/50 bg-primary/10 text-primary hover:bg-primary/15'
            )}
          >
            <SlidersHorizontal className="size-4" /> Einstellungen
          </Button>,
          settingsSlot
        )}
    </ShellCtx.Provider>
  )
}

/**
 * Die Gruppen der Schublade (B35), in jedem Werkzeug in dieser Reihenfolge; was ein Werkzeug nicht
 * hat, fällt weg:
 * - Auswahl: Eigenschaften des gewählten Elements (Pad, Kachel, Clips) – nur solange etwas gewählt
 *   ist, ganz oben, weil man gerade daran arbeitet. Offen.
 * - Inhalt: was das Werkzeug zeigt oder bearbeitet (Wand, Anzeige). Offen.
 * - Ablauf: wie es läuft (Wiedergabe, Ablauf und Farben). Offen.
 * - Ausgaben: NDI, Stream fürs Heimnetz, Handy – Namen wie die Schalter der Leiste, zugeklappt; Ein
 *   und Aus nur in der Leiste, die Schublade stellt nur ein.
 * - Erweitert: was man einmal einstellt (Import, Verbindung). Zugeklappt.
 */
export const SCHUBLADEN_GRUPPEN = ['Auswahl', 'Inhalt', 'Ablauf', 'Ausgaben', 'Erweitert'] as const
export type SchubladenGruppe = (typeof SCHUBLADEN_GRUPPEN)[number]

/**
 * Eine Gruppe von Abschnitten. Wie sie sich abhebt, wählt man im Einstellungs-Dialog unter
 * „Darstellung“: mit Überschrift in der Akzentfarbe (wie die Kästen dort; kostet 25 px je Gruppe)
 * oder als feine Linie im Abstand davor (kostet nichts, über der ersten Gruppe keine). Eine Gruppe
 * ohne Abschnitte (z. B. Ablauf des Stage-Timers als Uhr) fällt ganz weg.
 */
export function PanelGroup({
  name,
  children
}: {
  name: SchubladenGruppe
  children: ReactNode
}): JSX.Element | null {
  const art = useSettings((s) => s.schubladeGruppen) ?? 'ueberschriften'
  if (Children.toArray(children).length === 0) return null
  return (
    <div
      role="group"
      aria-label={name}
      data-gruppe={name}
      className={cn(
        'relative space-y-3',
        // Linie als ::before im Abstand zur Gruppe davor: kein Kind, sonst bekäme der erste
        // Abschnitt den Abstand von space-y; über der ersten Gruppe keine
        art === 'linien' &&
          'before:absolute before:inset-x-2 before:-top-[7px] before:h-px before:bg-border first:before:hidden'
      )}
    >
      {art === 'ueberschriften' && (
        // weniger Abstand darunter: Sie gehört zu dem, was folgt
        <div
          aria-hidden="true"
          className="-mb-1 px-1 text-[11px] font-bold uppercase tracking-[0.12em] text-primary"
        >
          {name}
        </div>
      )}
      {children}
    </div>
  )
}

/**
 * Ein Bereich der Einstellungen: Symbol, Titel und eine Zusammenfassung der wichtigsten Werte
 * (bleibt auch zugeklappt sichtbar). Auf-/Zu-Zustand wird je Werkzeug gemerkt.
 */
export function PanelSection({
  id,
  title,
  icon: Icon,
  info,
  summary,
  right,
  defaultOpen = true,
  children
}: {
  id: string
  title: string
  icon?: LucideIcon
  /** ein Satz für die Info-Zeile: worum es in dem Bereich geht */
  info?: string
  /** Kurzfassung der Werte, z. B. „Blur-Fill · Blur 50 % · Abdunkeln 0 %“ */
  summary?: ReactNode
  /** kleine, nicht-interaktive Anzeige rechts im Kopf (z. B. Status-Badge) */
  right?: ReactNode
  defaultOpen?: boolean
  children: ReactNode
}): JSX.Element {
  const toolId = useContext(ShellCtx)
  const [open, setOpen] = usePersistentState(`panel:${toolId}:${id}`, defaultOpen, flag)

  return (
    <section className="overflow-hidden rounded-lg border border-border bg-background/40">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        data-info-name={title}
        data-info={info}
        className="flex w-full items-center gap-3 rounded-lg bg-muted/40 px-3 py-2.5 text-left transition-colors hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:outline-none"
      >
        {Icon && (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Icon className="size-4" />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{title}</span>
          {summary != null && summary !== '' && (
            <span className="block truncate text-xs text-muted-foreground">{summary}</span>
          )}
        </span>
        {right}
        <ChevronDown
          className={cn(
            'size-4 shrink-0 text-muted-foreground transition-transform',
            !open && '-rotate-90'
          )}
        />
      </button>
      {open && <div className="space-y-3 border-t border-border p-3">{children}</div>}
    </section>
  )
}

/**
 * Leiste unter der Kopfleiste, in jedem Werkzeug am selben Platz.
 * - `output`: Ausgabe (Monitor, Vollbild, NDI, Handy). Rot umrandet mit „Live“, solange
 *   etwas auf einem Ausgang läuft – Rot ist dafür reserviert (auch keine rote Akzentfarbe).
 * - `job`: Werkzeuge ohne Live-Ausgabe nutzen den Platz für ihren Auftrag (Ziel, Start);
 *   bernsteinfarben mit „Läuft“, solange er läuft.
 *
 * „Live“ und „Läuft“ stehen anstelle der Beschriftung, beide auf demselben, immer gleich breiten
 * Platz: Käme das Schild erst beim Start dazu, rückten alle Knöpfe dahinter weiter, und ein zweiter
 * Klick träfe den Nachbarn (B46: „Ausgabeordner zurücksetzen“ statt „Konvertieren“, „Handy“ statt
 * „Stopp“ im Jingle-Player).
 */
export function ToolBar({
  label,
  kind = 'output',
  active = false,
  status,
  statusName,
  statusInfo,
  statusKuerzt = false,
  children
}: {
  label: string
  kind?: 'output' | 'job'
  active?: boolean
  /** rechts: was gerade läuft (Titel, Restzeit, Fortschritt) */
  status?: ReactNode
  /** Name und ein Satz zu dieser Anzeige für die Info-Zeile */
  statusName?: string
  statusInfo?: string
  /**
   * Die Anzeige nimmt, was in der Zeile frei ist, und ihr Text endet mit „…“, statt in eine zweite Zeile
   * zu rücken: Die schöbe bei jedem längeren Titel die ganze Arbeitsfläche 28 px nach unten (B62).
   * Überall setzen, wo ein Name darin steht; gekürzt wird nur er (`truncate` mit `title`), Zeit und
   * Zähler bekommen `shrink-0 whitespace-nowrap`
   */
  statusKuerzt?: boolean
  children: ReactNode
}): JSX.Element {
  const live = kind === 'output'
  return (
    <div
      role="region"
      aria-label={label}
      data-testid="tool-bar"
      data-kind={kind}
      data-active={active}
      className={cn(
        'flex shrink-0 flex-wrap items-center gap-2 border-b border-border px-4 py-2 transition-colors',
        !active && 'bg-card/60',
        active && live && 'bg-danger/10 ring-2 ring-inset ring-danger',
        active && !live && 'bg-warning/10 ring-2 ring-inset ring-warning'
      )}
    >
      <span className="grid shrink-0 items-center">
        <span
          className={cn(
            'col-start-1 row-start-1 text-[11px] font-bold uppercase tracking-[0.14em] text-primary',
            active && 'invisible'
          )}
        >
          {label}
        </span>
        <span
          className={cn(
            'col-start-1 row-start-1 rounded px-1.5 py-0.5 text-center text-[10px] font-bold uppercase tracking-wider',
            live
              ? 'bg-destructive text-destructive-foreground'
              : 'bg-warning text-warning-foreground',
            !active && 'invisible'
          )}
        >
          {live ? 'Live' : 'Läuft'}
        </span>
      </span>
      {children}
      {status != null && (
        <div
          data-testid="tool-bar-status"
          className={cn(
            'ml-auto flex min-w-0 items-center gap-2 text-sm tabular-nums',
            statusKuerzt && 'flex-1 basis-32 justify-end'
          )}
          data-info-name={statusName}
          data-info={statusInfo}
        >
          {status}
        </div>
      )}
    </div>
  )
}

/** Schalter in der Leiste (NDI, Handy …): Punkt grün, solange an. */
export function BarToggle({
  on,
  onClick,
  disabled,
  title,
  children
}: {
  on: boolean
  onClick: () => void
  disabled?: boolean
  title?: string
  children: ReactNode
}): JSX.Element {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      title={title}
      onClick={onClick}
      className={cn(
        'inline-flex h-8 items-center gap-2 rounded-full border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-50',
        on
          ? 'border-success/50 bg-success/10 text-foreground'
          : 'border-border bg-background/40 text-muted-foreground hover:bg-muted/60 hover:text-foreground'
      )}
    >
      <span className={cn('size-2 rounded-full', on ? 'bg-success' : 'bg-muted-foreground/50')} />
      {children}
    </button>
  )
}

/** Trennstrich zwischen Gruppen in der Leiste */
export function BarDivider(): JSX.Element {
  return <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
}
