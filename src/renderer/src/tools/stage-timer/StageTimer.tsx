// Steuer-UI des Stage-Timers: Leiste (Ausgabe, NDI, Stream, Handy & Browser), Schublade
// (Anzeige, Ablauf und Farben, Ausgaben) und die Arbeitsfläche aus zwei Feldern – Bühne
// (Buehne.tsx: Vorschau, Transport, Nachricht) und Abschnitte (Abschnitte.tsx). Der main-Prozess
// tickt autoritativ -> Vorschau hier und Ausgabefenster sind immer synchron.

import { useEffect, useState } from 'react'
import { Clock, Hourglass, Pause, Play, Timer as TimerIcon } from 'lucide-react'
import { QrCode } from '@renderer/components/QrCode'
import { WorkArea } from '@renderer/components/WorkArea'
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
import { Select } from '@renderer/components/ui/select'
import { api } from '@renderer/lib/api'
import { migrateLocalStorage, updateSettings, useSettings } from '@renderer/lib/settings'
import { cn } from '@renderer/lib/utils'
import {
  DEFAULT_TIMER_SETTINGS,
  type RemoteStatus,
  type StageTimerState,
  type TimerCommand,
  type TimerNdiConfig,
  type TimerNdiStatus,
  type TimerSegment
} from '@shared/types'
import { AbschnitteFeld } from './Abschnitte'
import { Buehne } from './Buehne'
import { DurationInput } from './Felder'
import { displayUrls, fmtTimer } from './format'
import { TIMER_GRENZEN, TIMER_RASTER, UHR_RASTER } from './layout'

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
          <span
            className="flex shrink-0"
            data-info-name="QR-Code"
            data-info="Mit der Kamera gescannt, öffnet er die Bühnenanzeige im Browser."
          >
            <QrCode text={urls[0]} size={96} />
          </span>
          <div className="min-w-0 space-y-1 text-xs">
            <p className="text-muted-foreground">Im Browser öffnen (QR scannen oder eintippen):</p>
            {urls.map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => void navigator.clipboard?.writeText(u)}
                title="Adresse kopieren"
                data-info="Kopiert die Adresse in die Zwischenablage."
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
/** was die gewählte Möglichkeit bewirkt */
const END_HINT: Record<StageTimerState['endBehavior'], string> = {
  overtime: 'Zählt nach 0:00 weiter und zeigt in Rot, wie lange schon überzogen wird.',
  stop: 'Bleibt bei 0:00 stehen, bis jemand weiterschaltet.',
  next: 'Startet bei 0:00 von selbst den nächsten Abschnitt. Nach dem letzten bleibt der Timer stehen.'
}

export function StageTimer(): JSX.Element {
  const [state, setState] = useState<StageTimerState | null>(null)
  const [remaining, setRemaining] = useState(0)
  const out = useOutputTarget()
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

  if (!state) return <div className="p-6 text-sm text-muted-foreground">Lade…</div>

  const isClock = state.displayMode === 'clock'
  const seg = state.current >= 0 ? state.segments[state.current] : undefined
  const abschnittName = seg?.title || seg?.speaker || `Abschnitt ${state.current + 1}`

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
          statusName={
            isClock
              ? 'Uhr'
              : !seg
                ? 'Kein Abschnitt'
                : state.running
                  ? 'Läuft gerade'
                  : 'Angehalten'
          }
          statusInfo={
            isClock
              ? 'Auf der Bühne steht gerade die Uhrzeit statt des Timers.'
              : seg
                ? 'Der Abschnitt, der gerade dran ist, und seine Restzeit.'
                : '„Hinzufügen“ im Feld „Abschnitte“ legt den ersten an.'
          }
          statusKuerzt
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
                <span className="max-w-[16rem] truncate font-medium" title={abschnittName}>
                  {abschnittName}
                </span>
                <span
                  className={cn(
                    'shrink-0 whitespace-nowrap',
                    remaining < 0 ? 'text-danger' : 'text-muted-foreground'
                  )}
                >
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
              info={`Was neben der ${isClock ? 'Uhrzeit' : 'Restzeit'} auf der Bühne steht.`}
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
                    hint="Zeigt die Uhrzeit mit Sekunden, sonst nur Stunden und Minuten."
                  />
                  <Checkbox
                    checked={state.clockShowDate}
                    onChange={(v) => cmd({ type: 'setClockOptions', showDate: v })}
                    label="Datum anzeigen"
                    hint="Zeigt Wochentag und Datum klein unter der Uhrzeit."
                  />
                </>
              ) : (
                <Checkbox
                  checked={state.showClockInTimer}
                  onChange={(v) => cmd({ type: 'setShowClock', show: v })}
                  label="Uhrzeit klein einblenden"
                  hint="Zeigt die Uhrzeit oben rechts neben Redner und Titel."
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
                info="Was bei 0:00 passiert und ab wann die Zeit gelb und rot wird."
                summary={`${END_LABEL[state.endBehavior]} · Gelb ab ${fmtTimer(state.warnSec)} · Rot ab ${fmtTimer(state.alertSec)}`}
              >
                <Field label="Wenn die Zeit abgelaufen ist" hint={END_HINT[state.endBehavior]}>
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
                    hint="Das ganze Bild blinkt, sonst sind nur die Ziffern rot."
                  />
                )}
                <div className="grid grid-cols-2 gap-2">
                  <Field
                    label="Gelb ab Rest"
                    hint="Ab dieser Restzeit sind Ziffern und Balken gelb. Eine Zahl allein zählt als Minuten."
                  >
                    <DurationInput
                      seconds={state.warnSec}
                      onCommit={(sec) =>
                        cmd({ type: 'setThresholds', warnSec: sec, alertSec: state.alertSec })
                      }
                    />
                  </Field>
                  <Field
                    label="Rot ab Rest"
                    hint="Ab dieser Restzeit sind Ziffern und Balken rot – höchstens so viel wie „Gelb ab Rest“."
                  >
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
              hint="Das Handy startet und pausiert den Timer, wechselt Abschnitte und schickt Nachrichten. Derselbe Server zeigt die Bühnenanzeige im Browser. Ein/Aus mit „Handy & Browser“ in der Ausgabe-Leiste."
            >
              <BrowserAnzeige remote={rc.remote} />
            </RemoteSection>
          </PanelGroup>
        </>
      }
      main={
        // Zwei Felder nach Muster 1 im Leitbild (W2): Die Bühne steht fest 450 px breit links wie
        // beim Video-Player, die Abschnitte nehmen den Rest – vorher scrollte die Seite bei
        // 1024 × 600 um 168 px. Raster je Stufe in layout.ts; die Felder stehen immer in dieser
        // Reihenfolge, die Uhr zeigt nur die Bühne am selben Platz.
        <WorkArea raster={isClock ? UHR_RASTER : TIMER_RASTER} grenzen={TIMER_GRENZEN}>
          <Buehne state={state} remaining={remaining} />
          {!isClock && <AbschnitteFeld state={state} />}
        </WorkArea>
      }
    />
  )
}
