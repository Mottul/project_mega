// Steuer-UI des Stage-Timers: Abschnitte verwalten (laufen nacheinander),
// Transport (Start/Pause/±1 min/Weiter), Farbschwellen + Ablauf-Verhalten,
// Nachrichten an die Bühne und das Vollbild-Ausgabefenster. Der main-Prozess
// tickt autoritativ -> Vorschau hier und Ausgabefenster sind immer synchron.

import { useEffect, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  Hourglass,
  MessageSquare,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Square,
  Timer as TimerIcon,
  Trash2,
  X
} from 'lucide-react'
import { QrCode } from '@renderer/components/QrCode'
import { Button } from '@renderer/components/ui/button'
import { Card } from '@renderer/components/ui/card'
import { Input } from '@renderer/components/ui/input'
import {
  BarDivider,
  BarToggle,
  PanelGroup,
  PanelSection,
  ToolBar,
  ToolShell
} from '@renderer/components/ToolShell'
import { OutputControls, useOutputTarget } from '@renderer/components/OutputControl'
import { RemoteSection, RemoteToggle, useRemoteControl } from '@renderer/components/RemoteControl'
import { NdiSection, useNdi, type NdiAufloesung } from '@renderer/components/NdiAusgabe'
import { StreamSection, useStream } from '@renderer/components/StreamAusgabe'
import { Checkbox } from '@renderer/components/ui/checkbox'
import { Field } from '@renderer/components/ui/field'
import { InfoTip } from '@renderer/components/ui/info-tip'
import { Segmented } from '@renderer/components/ui/segmented'
import { Select } from '@renderer/components/ui/select'
import { api } from '@renderer/lib/api'
import { migrateLocalStorage, updateSettings, useSettings } from '@renderer/lib/settings'
import { useDraft } from '@renderer/lib/useDraft'
import { useElementWidth } from '@renderer/lib/useElementWidth'
import {
  DEFAULT_TIMER_SETTINGS,
  type RemoteStatus,
  type StageTimerState,
  type TimerCommand,
  type TimerNdiConfig,
  type TimerNdiStatus,
  type TimerSegment
} from '@shared/types'
import { displayUrls, fmtTimer, parseDuration } from './format'
import { TimerDisplay } from './TimerDisplay'

const QUICK_MESSAGES = ['Bitte zum Ende kommen', 'Letzte Minute!', 'Zeit ist um']

/** Abschnitte aus einem alten localStorage-Stand (ältere kannten nur `label`). */
function legacySegments(raw: unknown): TimerSegment[] {
  if (!Array.isArray(raw)) return []
  const out: TimerSegment[] = []
  for (const x of raw) {
    if (!x || typeof x !== 'object') continue
    const seg = x as Record<string, unknown>
    if (typeof seg.id !== 'string' || typeof seg.durationSec !== 'number') continue
    if (!(seg.durationSec > 0)) continue
    out.push({
      id: seg.id,
      speaker: typeof seg.speaker === 'string' ? seg.speaker : '',
      title:
        typeof seg.title === 'string' ? seg.title : typeof seg.label === 'string' ? seg.label : '',
      durationSec: seg.durationSec
    })
  }
  return out
}

function cmd(c: TimerCommand): void {
  void api.timer.command(c)
}

function SectionTitle({ children }: { children: string }): JSX.Element {
  return (
    <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">{children}</h2>
  )
}

/** mm:ss-Eingabe, geparst beim Verlassen/Enter (erlaubt auch "5" = 5 Minuten). */
function DurationInput({
  seconds,
  onCommit,
  className
}: {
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
function SegText({
  value,
  onCommit,
  className,
  placeholder
}: {
  value: string
  onCommit: (v: string) => void
  className?: string
  placeholder?: string
}): JSX.Element {
  const { ref, text, setText } = useDraft(value)
  return (
    <Input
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

/** Timer oder Uhr: die Grundwahl der Show, als Knopfgruppe über der Vorschau (B35) */
const MODI: { value: StageTimerState['displayMode']; label: string; Icon: typeof Clock }[] = [
  { value: 'timer', label: 'Timer', Icon: TimerIcon },
  { value: 'clock', label: 'Uhr', Icon: Clock }
]

/**
 * Bühnen-Anzeige im Browser, im Abschnitt „Handy & Browser“: läuft über denselben Server wie die
 * Fernsteuerung (nur Anzeige). Ein und Aus nur mit dem Schalter in der Leiste – hier kein Knopf
 * (B35: keine Aktionen in der Schublade).
 */
function BrowserAnzeige({ remote }: { remote: RemoteStatus | null }): JSX.Element {
  const urls = remote?.running ? displayUrls(remote) : []
  return (
    <>
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        {urls.length > 0
          ? 'Bühnenanzeige im Browser – für Fernseher, Tablets und Rechner ohne NDI.'
          : 'Dazu die Bühnenanzeige im Browser für Fernseher, Tablets und Rechner ohne NDI: Die Adressen stehen hier, sobald „Handy & Browser“ in der Leiste an ist.'}
        <InfoTip
          label="Erklärung zur Bühnenanzeige im Browser"
          text="Dieselbe Bühnenanzeige im Browser – nur Anzeige, keine Bedienung. Antippen schaltet auf Vollbild. Läuft über den Server der Fernsteuerung (im selben Netz, ohne Passwort)."
        />
      </p>
      {urls.length > 0 && (
        <div className="flex items-start gap-3 rounded-md border border-border bg-muted/30 p-2">
          <QrCode text={urls[0]} size={96} />
          <div className="min-w-0 space-y-1 text-xs">
            <p className="text-muted-foreground">Im Browser öffnen (QR scannen oder eintippen):</p>
            {urls.map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => void navigator.clipboard?.writeText(u)}
                title="Adresse kopieren"
                className="block max-w-full break-all text-left font-mono text-[11px] text-primary hover:underline"
              >
                {u}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  )
}

/** Auflösungen des Timer-NDI (Kennung „B×H“) */
const NDI_AUFLOESUNGEN: NdiAufloesung<string>[] = [
  [1920, 1080],
  [1280, 720]
].map(([w, h]) => ({ value: `${w}x${h}`, label: `${w} × ${h}`, kurz: `${w} × ${h}` }))

/** NDI-Zustand des Timers: der gemeinsame aus components/NdiAusgabe.tsx, dazu der Umzug alter Werte */
function useTimerNdi(cfg: TimerNdiConfig): {
  status: TimerNdiStatus | null
  toggle: () => Promise<void>
} {
  useEffect(() => {
    // frühere Versionen: nur im localStorage
    migrateLocalStorage('stage-timer-ndi', (old) => {
      const ndi: Partial<TimerNdiConfig> = {}
      if (typeof old.name === 'string' && old.name.trim()) ndi.name = old.name.trim()
      if (old.width === 1920 || old.width === 1280) ndi.width = old.width
      if (old.height === 1080 || old.height === 720) ndi.height = old.height
      if (old.fps === 25 || old.fps === 30 || old.fps === 50) ndi.fps = old.fps
      return { timer: { ndi } }
    })
  }, [])
  return useNdi(api.timer, () => cfg)
}

/** Datenraten für den Stream (kbit/s): Die Timer-Anzeige ist meist ruhig – 4 Mbit/s reichen für
 *  1080p, das WLAN einer TV-Box schafft das sicher. */
const STREAM_RATES: [number, string][] = [
  [2000, 'Sparsam (2 Mbit/s)'],
  [4000, 'Normal (4 Mbit/s)'],
  [8000, 'Hoch (8 Mbit/s)']
]

const END_LABEL: Record<StageTimerState['endBehavior'], string> = {
  overtime: 'Überziehung zählen',
  stop: 'bei 0:00 stehen',
  next: 'automatisch weiter'
}

export function StageTimer(): JSX.Element {
  const [state, setState] = useState<StageTimerState | null>(null)
  const [remaining, setRemaining] = useState(0)
  const out = useOutputTarget()
  const [msgText, setMsgText] = useState('')
  const [msgFlash, setMsgFlash] = useState(false)
  // Der Timer läuft im main-Prozess: Die Steuerseite funktioniert auch, wenn dieses Werkzeug
  // danach geschlossen wird. Handy-Steuerung UND Bühnen-Anzeige im Browser laufen über diesen Server.
  const rc = useRemoteControl(api.timer, 8092)
  const ndiCfg = useSettings((s) => s.timer.ndi) ?? DEFAULT_TIMER_SETTINGS.ndi
  const ndi = useTimerNdi(ndiCfg)
  const streamCfg = useSettings((s) => s.timer.stream) ?? DEFAULT_TIMER_SETTINGS.stream
  const stream = useStream(api.timer, streamCfg)

  useEffect(() => {
    void api.timer.getState().then((s) => {
      // Den Ablauf merkt sich der main-Prozess selbst (settings.json). Frühere Versionen
      // hielten ihn nur im localStorage dieses Fensters -> einmalig übergeben.
      const legacy = migrateLocalStorage('stage-timer-setup', () => null)
      const segments = legacySegments(legacy?.segments)
      if (legacy && s.segments.length === 0 && segments.length > 0) {
        cmd({ type: 'setSegments', segments })
        if (typeof legacy.warnSec === 'number' && typeof legacy.alertSec === 'number') {
          cmd({ type: 'setThresholds', warnSec: legacy.warnSec, alertSec: legacy.alertSec })
        }
        if (
          legacy.endBehavior === 'stop' ||
          legacy.endBehavior === 'overtime' ||
          legacy.endBehavior === 'next'
        ) {
          cmd({ type: 'setEndBehavior', behavior: legacy.endBehavior })
        }
        cmd({ type: 'resetAll' })
        return
      }
      setState(s)
      setRemaining(s.remainingSec)
    })
    const offState = api.timer.onState((s) => {
      setState(s)
      setRemaining(s.remainingSec)
    })
    const offTick = api.timer.onTick((t) => setRemaining(t.remainingSec))
    return () => {
      offState()
      offTick()
    }
  }, [])

  // Container-basiertes Layout: Abschnitte neben die Vorschau, sobald genug Breite
  // da ist (auch nach dem Einklappen der Einstellungen) -> Vorschau wird dann kleiner.
  // Vor dem Early-Return aufrufen (Hook-Reihenfolge muss konstant bleiben).
  const [mainRef, mainW] = useElementWidth<HTMLDivElement>()

  if (!state) return <div className="p-6 text-sm text-muted-foreground">Lade…</div>

  function patchSegments(next: TimerSegment[]): void {
    cmd({ type: 'setSegments', segments: next })
  }

  const segs = state.segments
  const isClock = state.displayMode === 'clock'
  const seg = state.current >= 0 ? segs[state.current] : undefined
  const twoCol = !isClock && mainW >= 820

  return (
    <ToolShell
      id="stage-timer"
      asideWidth={360}
      bar={
        <ToolBar
          label="Ausgabe"
          active={
            state.outputOpen || Boolean(ndi.status?.running) || Boolean(stream.status?.running)
          }
          status={
            isClock ? (
              <span className="text-muted-foreground">Uhr</span>
            ) : seg ? (
              <>
                {state.running ? (
                  <Play className="size-3.5 shrink-0 fill-current text-primary" />
                ) : (
                  <Pause className="size-3.5 shrink-0 text-muted-foreground" />
                )}
                <span className="max-w-[16rem] truncate font-medium">
                  {seg.title || seg.speaker || `Abschnitt ${state.current + 1}`}
                </span>
                <span className={remaining < 0 ? 'text-danger' : 'text-muted-foreground'}>
                  {remaining < 0
                    ? `${fmtTimer(-remaining)} überzogen`
                    : `noch ${fmtTimer(remaining)}`}
                </span>
              </>
            ) : (
              <span className="text-muted-foreground">Kein Abschnitt</span>
            )
          }
        >
          <OutputControls
            target={out}
            open={state.outputOpen}
            onStart={(ziel) => api.timer.openOutput(ziel)}
            onStop={() => api.timer.closeOutput()}
          />
          <BarDivider />
          <BarToggle
            on={Boolean(ndi.status?.running)}
            disabled={!ndi.status?.available}
            title={
              ndi.status?.available === false
                ? 'NDI-Modul nicht verfügbar (npm run ndi:setup, siehe docs/NDI.md)'
                : 'Timer-Anzeige als NDI-Quelle ins Netz senden'
            }
            onClick={() => void ndi.toggle()}
          >
            NDI
          </BarToggle>
          <BarToggle
            on={Boolean(stream.status?.running)}
            title="Timer-Anzeige als Stream ins Heimnetz senden (H.264, z. B. für Heimkino oder VLC)"
            onClick={() => void stream.toggle()}
          >
            Stream
          </BarToggle>
          <RemoteToggle
            rc={rc}
            label="Handy & Browser"
            title="Fernsteuerung fürs Handy und Bühnen-Anzeige im Browser (ein gemeinsamer Server)"
          />
        </ToolBar>
      }
      // Gruppen nach B35 (Skizze docs/bilder/schublade-player-timer.svg); Timer oder Uhr steht als
      // Knopfgruppe über der Vorschau, die Schublade stellt nur noch ein
      aside={
        <>
          <PanelGroup name="Inhalt">
            <PanelSection
              id="behavior"
              title="Anzeige"
              icon={isClock ? Clock : TimerIcon}
              summary={
                isClock
                  ? [state.clockShowSeconds && 'Sekunden', state.clockShowDate && 'Datum']
                      .filter(Boolean)
                      .join(' · ') || 'nur die Uhrzeit'
                  : state.showClockInTimer
                    ? 'Uhrzeit klein'
                    : 'nur die Restzeit'
              }
            >
              {isClock ? (
                <>
                  <Checkbox
                    checked={state.clockShowSeconds}
                    onChange={(v) => cmd({ type: 'setClockOptions', showSeconds: v })}
                    label="Sekunden anzeigen"
                  />
                  <Checkbox
                    checked={state.clockShowDate}
                    onChange={(v) => cmd({ type: 'setClockOptions', showDate: v })}
                    label="Datum anzeigen"
                  />
                </>
              ) : (
                <Checkbox
                  checked={state.showClockInTimer}
                  onChange={(v) => cmd({ type: 'setShowClock', show: v })}
                  label="Uhrzeit klein einblenden"
                />
              )}
            </PanelSection>
          </PanelGroup>

          <PanelGroup name="Ablauf">
            {!isClock && (
              <PanelSection
                id="flow"
                title="Ablauf und Farben"
                icon={Hourglass}
                summary={`${END_LABEL[state.endBehavior]} · Gelb ab ${fmtTimer(state.warnSec)} · Rot ab ${fmtTimer(state.alertSec)}`}
              >
                <Field label="Wenn die Zeit abgelaufen ist">
                  <Select
                    className="w-full"
                    value={state.endBehavior}
                    onChange={(e) =>
                      cmd({
                        type: 'setEndBehavior',
                        behavior: e.target.value as StageTimerState['endBehavior']
                      })
                    }
                  >
                    <option value="overtime">Überziehung zählen (rot)</option>
                    <option value="stop">Bei 0:00 stehen bleiben</option>
                    <option value="next">Automatisch nächster Abschnitt</option>
                  </Select>
                </Field>
                {state.endBehavior === 'overtime' && (
                  <Checkbox
                    checked={state.overtimeFlash}
                    onChange={(v) => cmd({ type: 'setOvertimeFlash', flash: v })}
                    label="Beim Überziehen rot blinken"
                    hint="Aus: Nur die Ziffern sind rot, das Bild blinkt nicht."
                  />
                )}
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Gelb ab Rest">
                    <DurationInput
                      seconds={state.warnSec}
                      onCommit={(sec) =>
                        cmd({ type: 'setThresholds', warnSec: sec, alertSec: state.alertSec })
                      }
                    />
                  </Field>
                  <Field label="Rot ab Rest">
                    <DurationInput
                      seconds={state.alertSec}
                      onCommit={(sec) =>
                        cmd({ type: 'setThresholds', warnSec: state.warnSec, alertSec: sec })
                      }
                    />
                  </Field>
                </div>
              </PanelSection>
            )}
          </PanelGroup>

          <PanelGroup name="Ausgaben">
            <NdiSection
              status={ndi.status}
              name={ndiCfg.name}
              fps={ndiCfg.fps}
              aufloesung={`${ndiCfg.width}x${ndiCfg.height}`}
              aufloesungen={NDI_AUFLOESUNGEN}
              onChange={(p) => {
                const patch: Partial<TimerNdiConfig> = {}
                if (p.name !== undefined) patch.name = p.name
                if (p.fps !== undefined) patch.fps = p.fps
                if (p.aufloesung !== undefined) {
                  const [w, h] = p.aufloesung.split('x').map(Number)
                  patch.width = w
                  patch.height = h
                }
                updateSettings({ timer: { ndi: patch } })
              }}
            />

            <StreamSection
              status={stream.status}
              cfg={streamCfg}
              patch={(p) => updateSettings({ timer: { stream: p } })}
              raten={STREAM_RATES}
              hinweis="Ein/Aus mit „Stream“ in der Ausgabe-Leiste. Für Geräte ohne NDI – läuft auch über WLAN."
            />

            {/* Steuerseite fürs Handy und Bühnenanzeige im Browser: ein Server, ein Abschnitt */}
            <RemoteSection
              rc={rc}
              title="Handy & Browser"
              hint="Das Handy startet und pausiert den Timer, wechselt Abschnitte und schickt Nachrichten an die Bühne; derselbe Server zeigt die Bühnenanzeige im Browser. Ein/Aus mit „Handy & Browser“ in der Ausgabe-Leiste."
            >
              <BrowserAnzeige remote={rc.remote} />
            </RemoteSection>
          </PanelGroup>
        </>
      }
      main={
        <div
          ref={mainRef}
          className={
            isClock
              ? 'flex max-w-2xl flex-col gap-4 p-6'
              : twoCol
                ? 'grid items-start gap-4 p-6'
                : 'flex flex-col gap-4 p-6'
          }
          // Vorschau-Spalte wächst mit, bleibt aber gedeckelt -> daneben bleibt
          // immer genug Platz für die Abschnitte.
          style={twoCol ? { gridTemplateColumns: 'minmax(0, min(38%, 34rem)) 1fr' } : undefined}
        >
          {/* Spalte 1: Timer oder Uhr, Vorschau, Steuerung, Nachricht an die Bühne (≈ Vorschaubreite) */}
          <div className="space-y-4">
            <Segmented
              label="Timer oder Uhr"
              value={state.displayMode}
              onChange={(mode) => cmd({ type: 'setDisplayMode', mode })}
              options={MODI}
              className="w-full"
            />
            <Card className="overflow-hidden p-0">
              <div className="relative aspect-video w-full">
                <TimerDisplay state={state} remainingSec={remaining} />
              </div>
            </Card>

            {!isClock && (
              <Card className="p-4">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => cmd({ type: 'prev' })}
                    disabled={state.current <= 0}
                  >
                    <ChevronsLeft className="size-4" /> Voriger
                  </Button>
                  <Button
                    size="default"
                    className="min-w-28"
                    onClick={() => cmd({ type: 'toggle' })}
                    disabled={segs.length === 0}
                  >
                    {state.running ? <Pause className="size-4" /> : <Play className="size-4" />}
                    {state.running ? 'Pause' : 'Start'}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => cmd({ type: 'next' })}
                    disabled={state.current >= segs.length - 1}
                  >
                    Nächster <ChevronsRight className="size-4" />
                  </Button>
                  <span className="mx-1 h-6 w-px bg-border" />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => cmd({ type: 'adjust', deltaSec: -60 })}
                    disabled={state.current < 0}
                  >
                    −1 min
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => cmd({ type: 'adjust', deltaSec: 60 })}
                    disabled={state.current < 0}
                  >
                    +1 min
                  </Button>
                  <span className="mx-1 h-6 w-px bg-border" />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => cmd({ type: 'reset' })}
                    disabled={state.current < 0}
                  >
                    <RotateCcw className="size-4" /> Abschnitt
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => cmd({ type: 'resetAll' })}
                    disabled={segs.length === 0}
                    title="Stoppen und zurück zum ersten Abschnitt"
                  >
                    <Square className="size-4" /> Stopp
                  </Button>
                </div>
              </Card>
            )}

            {/* Nachrichten */}
            <Card className="p-5">
              <SectionTitle>Nachricht an die Bühne</SectionTitle>
              <div className="mt-3 flex gap-2">
                <Input
                  value={msgText}
                  placeholder="z.B. Bitte lauter sprechen"
                  onChange={(e) => setMsgText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && msgText.trim()) {
                      cmd({ type: 'message', text: msgText.trim(), flash: msgFlash })
                    }
                  }}
                />
                <Button
                  onClick={() =>
                    msgText.trim() &&
                    cmd({ type: 'message', text: msgText.trim(), flash: msgFlash })
                  }
                  disabled={!msgText.trim()}
                >
                  <MessageSquare className="size-4" /> Senden
                </Button>
                {state.message && (
                  <Button variant="outline" onClick={() => cmd({ type: 'clearMessage' })}>
                    <X className="size-4" /> Ausblenden
                  </Button>
                )}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={msgFlash}
                    onChange={(e) => setMsgFlash(e.target.checked)}
                  />
                  blinkend
                </label>
                <span className="h-4 w-px bg-border" />
                {QUICK_MESSAGES.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => cmd({ type: 'message', text: q, flash: msgFlash })}
                    className="rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground hover:border-primary hover:text-primary"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </Card>
          </div>

          {/* Spalte 2: Abschnitte – bekommt so viel Platz wie möglich */}
          {!isClock && (
            <Card className="p-5">
              <SectionTitle>Abschnitte</SectionTitle>
              <div className="mt-3 space-y-1.5">
                {segs.map((seg, i) => (
                  <div
                    key={seg.id}
                    className={`flex items-center gap-2 rounded-md border p-2 ${
                      i === state.current ? 'border-primary/60 bg-primary/[0.07]' : 'border-border'
                    }`}
                  >
                    <button
                      type="button"
                      title="Zu diesem Abschnitt springen"
                      onClick={() => cmd({ type: 'goto', index: i })}
                      className={`size-6 shrink-0 rounded-full border text-[11px] font-bold ${
                        i === state.current
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border text-muted-foreground hover:border-primary'
                      }`}
                    >
                      {i + 1}
                    </button>
                    <SegText
                      value={seg.speaker}
                      placeholder="Redner"
                      className="h-8 w-48 shrink-0 text-xs"
                      onCommit={(v) =>
                        patchSegments(segs.map((x, j) => (j === i ? { ...x, speaker: v } : x)))
                      }
                    />
                    <SegText
                      value={seg.title}
                      placeholder="Titel / Beitrag"
                      className="h-8 flex-1 text-sm font-medium"
                      onCommit={(v) =>
                        patchSegments(segs.map((x, j) => (j === i ? { ...x, title: v } : x)))
                      }
                    />
                    <DurationInput
                      seconds={seg.durationSec}
                      className="h-8 w-20 shrink-0 text-center text-sm"
                      onCommit={(sec) =>
                        patchSegments(
                          segs.map((x, j) => (j === i ? { ...x, durationSec: sec } : x))
                        )
                      }
                    />
                    <div className="flex shrink-0 flex-col">
                      <button
                        type="button"
                        disabled={i === 0}
                        onClick={() => {
                          const next = [...segs]
                          ;[next[i - 1], next[i]] = [next[i], next[i - 1]]
                          patchSegments(next)
                        }}
                        className="text-muted-foreground hover:text-foreground disabled:opacity-30"
                      >
                        <ArrowUp className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={i === segs.length - 1}
                        onClick={() => {
                          const next = [...segs]
                          ;[next[i], next[i + 1]] = [next[i + 1], next[i]]
                          patchSegments(next)
                        }}
                        className="text-muted-foreground hover:text-foreground disabled:opacity-30"
                      >
                        <ArrowDown className="size-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => patchSegments(segs.filter((_, j) => j !== i))}
                      className="shrink-0 text-muted-foreground hover:text-danger"
                      title="Abschnitt löschen"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                ))}
              </div>
              <Button
                variant="outline"
                size="sm"
                className="mt-2"
                onClick={() =>
                  patchSegments([
                    ...segs,
                    {
                      id: crypto.randomUUID(),
                      speaker: `Redner ${segs.length + 1}`,
                      title: '',
                      durationSec: 600
                    }
                  ])
                }
              >
                <Plus className="size-4" /> Abschnitt hinzufügen
              </Button>
              {segs.length === 0 && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Abschnitte laufen nacheinander – z.B. „Begrüßung 5:00“, „Vortrag 20:00“, „Q&amp;A
                  10:00“.
                </p>
              )}
            </Card>
          )}
        </div>
      }
    />
  )
}
