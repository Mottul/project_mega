// Karten unter dem Spektrum: Feedback-Finder, Referenzkurven, Eingang mit Kalibrierung und
// Anzeige-Einstellungen. Werte im Store (store.ts), Aktionen über Rückrufe aus Rta.tsx.
// Wahl aus bis zu vier kurzen Möglichkeiten als Knopfgruppe in ganzer Breite (Gesamtplan, K6):
// ein Tipp, alles sichtbar. Nur „Eingang“ bleibt eine Liste – die Geräte sind beliebig viele und
// haben lange Namen.

import { useRef, useState } from 'react'
import { BookmarkPlus, Eye, EyeOff, FileUp, GitCompareArrows, Trash2, X } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { Checkbox } from '@renderer/components/ui/checkbox'
import { Segmented } from '@renderer/components/ui/segmented'
import { TextField } from '@renderer/components/ui/text-field'
import { ohneDoppelklick } from '@renderer/lib/doppelklick'
import { cn } from '@renderer/lib/utils'
import { FieldBlock, FoldCard, fmt, NumField, parseNum, SelectField, trimNum } from '../_calc/ui'
import type { Averaging, MeterSpeed, PeakMode } from './analysis'
import { freqText } from './bands'
import { parseCorrection } from './calibration'
import { REF_TOKENS } from './draw'
import {
  notchSuggestion,
  noteOf,
  type FeedbackLogEntry,
  type FeedbackTrack,
  type Sensitivity
} from './feedback'
import type { Channel } from './engine'
import { MAX_REFERENCES, useRta, type RtaFarbe, type ScaleMode, type SpectroMode } from './store'

/** Tailwind-Klassen je Referenzfarbe (gleiche Reihenfolge wie REF_TOKENS in draw.ts) */
const REF_DOT: Record<(typeof REF_TOKENS)[number], string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  fg: 'bg-foreground',
  muted: 'bg-muted-foreground',
  primary: 'bg-primary/50',
  border: 'bg-border',
  card: 'bg-card'
}

/** Mittelung, klein geschrieben für die Kurzfassung („Mittelung langsam“) */
const AVERAGING: Record<Averaging, string> = {
  off: 'aus',
  fast: 'schnell',
  slow: 'langsam',
  inf: 'unendlich'
}

const set = (patch: Parameters<ReturnType<typeof useRta.getState>['set']>[0]): void =>
  useRta.getState().set(patch)

/**
 * Mindestbreite eines Knopfs (rem) in Gruppen mit drei oder vier Möglichkeiten: bei 393 px eine
 * Reihe, bei 320 px brechen vier in zwei Reihen um („Unendlich“ bleibt lesbar). Zwei passen
 * immer nebeneinander und brechen nicht um.
 */
const WRAP = 4.75

/** Knopfgruppe in ganzer Breite mit der Beschriftung darüber (`FieldBlock`) */
function ChoiceBlock<T extends string>({
  label,
  hint,
  value,
  options,
  onChange
}: {
  label: string
  hint?: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}): JSX.Element {
  return (
    <FieldBlock label={label} hint={hint}>
      <Segmented
        label={label}
        value={value}
        options={options}
        onChange={onChange}
        wrap={options.length > 2 ? WRAP : false}
      />
    </FieldBlock>
  )
}

function noteText(f: number): string {
  const n = noteOf(f)
  return `${n.name} ${n.cents >= 0 ? '+' : '−'}${Math.abs(n.cents)} ct`
}

/* ------------------------------ Feedback ------------------------------- */

export function FeedbackCard({
  tracks,
  log,
  running,
  offset,
  unit,
  onClearLog
}: {
  tracks: FeedbackTrack[]
  log: FeedbackLogEntry[]
  running: boolean
  offset: number
  unit: string
  onClearLog: () => void
}): JSX.Element {
  const sensitivity = useRta((s) => s.sensitivity)
  const on = useRta((s) => s.feedback)
  // Kurzfassung: auch zugeklappt sieht man, ob sich etwas aufschaukelt
  const summary = !on ? (
    'Aus'
  ) : running && tracks.length > 0 ? (
    <span className="font-semibold tabular-nums text-danger">
      {freqText(tracks[0].f)}
      {tracks.length > 1 && ` +${tracks.length - 1}`}
    </span>
  ) : running ? (
    'Keine Spitze'
  ) : (
    'An'
  )
  return (
    <FoldCard
      id="rta:feedback"
      title="Feedback-Finder"
      summary={summary}
      desc="Schmale, stehende Spitzen – so beginnt eine Rückkopplung. Im Spektrum rot markiert."
      hint="Gemeldet wird, was deutlich über seiner Umgebung (±1/6 Oktave) liegt und an derselben Frequenz stehen bleibt. Zum Einpegeln: Mikrofone offen, Pegel langsam hochziehen, jede gemeldete Frequenz mit einem schmalen Filter absenken. Der Vorschlag nennt eine Glocke mit 1/10 Oktave Breite; die Absenkung richtet sich danach, wie weit die Spitze heraussticht."
    >
      <Checkbox checked={on} onChange={(feedback) => set({ feedback })} label="Spitzen suchen" />
      {on && (
        <FeedbackResults
          sensitivity={sensitivity}
          tracks={tracks}
          log={log}
          running={running}
          offset={offset}
          unit={unit}
          onClearLog={onClearLog}
        />
      )}
    </FoldCard>
  )
}

function FeedbackResults({
  sensitivity,
  tracks,
  log,
  running,
  offset,
  unit,
  onClearLog
}: {
  sensitivity: Sensitivity
  tracks: FeedbackTrack[]
  log: FeedbackLogEntry[]
  running: boolean
  offset: number
  unit: string
  onClearLog: () => void
}): JSX.Element {
  return (
    <>
      <ChoiceBlock<Sensitivity>
        label="Empfindlichkeit"
        hint="Hoch meldet früher (ab 7 dB über der Umgebung, 0,3 s), niedrig erst Deutliches (14 dB, 0,8 s)."
        value={sensitivity}
        options={[
          { value: 'low', label: 'Niedrig' },
          { value: 'mid', label: 'Mittel' },
          { value: 'high', label: 'Hoch' }
        ]}
        onChange={(v) => set({ sensitivity: v })}
      />
      <div className="space-y-2" data-testid="rta-feedback">
        {tracks.length === 0 ? (
          <p className="rounded-md border border-dashed border-border px-3 py-3 text-center text-sm text-muted-foreground">
            {running ? 'Keine stehende Spitze.' : 'Läuft mit der Messung.'}
          </p>
        ) : (
          tracks.slice(0, 5).map((t) => {
            const s = notchSuggestion(t.prominence)
            return (
              <div
                key={t.id}
                className="flex flex-wrap items-baseline justify-between gap-x-3 rounded-md border border-danger/40 bg-danger/10 px-3 py-2"
              >
                <span className="text-lg font-bold tabular-nums text-danger">{freqText(t.f)}</span>
                <span className="text-sm tabular-nums text-muted-foreground">{noteText(t.f)}</span>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {fmt(t.db + offset, 1)} {unit} · +{fmt(t.prominence, 0)} dB über Umgebung
                </span>
                <span className="w-full text-xs text-foreground">
                  Vorschlag: Glocke {fmt(t.f, 0)} Hz, {s.gainDb} dB, Q {fmt(s.q, 1)}
                </span>
              </div>
            )
          })
        )}
      </div>
      {log.length > 0 && (
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Gefunden</span>
            <button
              type="button"
              className="text-xs text-muted-foreground hover:text-foreground"
              onClick={onClearLog}
            >
              Liste leeren
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {log.map((e) => (
              <span
                key={`${e.at}-${e.f}`}
                className="rounded-full border border-border bg-muted/30 px-2 py-0.5 text-xs tabular-nums"
                title={noteText(e.f)}
              >
                {freqText(e.f)}
              </span>
            ))}
          </div>
        </div>
      )}
    </>
  )
}

/* ------------------------------ Referenzen ------------------------------- */

export function ReferenceCard({
  canAdd,
  onAdd
}: {
  canAdd: boolean
  onAdd: () => void
}): JSX.Element {
  const refs = useRta((s) => s.references)
  const diffRef = useRta((s) => s.diffRef)
  const { updateReference, removeReference } = useRta.getState()
  return (
    <FoldCard
      id="rta:referenzen"
      title="Referenzen"
      summary={
        refs.length === 0 ? 'Keine' : `${refs.length} gemerkt${diffRef ? ' · Differenz' : ''}`
      }
      desc="Kurve merken und vergleichen – vorher/nachher, Raum A gegen B."
      hint="Gemerkt wird die gemittelte Kurve in 1/24 Oktave, unbewertet und ohne Kalibrier-Offset – sie passt so zu jeder Auflösung und Bewertung. „Differenz“ zeigt die laufende Messung minus der Referenz (0 dB = gleich)."
    >
      <Button
        size="sm"
        variant="outline"
        onClick={onAdd}
        disabled={!canAdd || refs.length >= MAX_REFERENCES}
        title={refs.length >= MAX_REFERENCES ? `Höchstens ${MAX_REFERENCES} Referenzen` : undefined}
      >
        <BookmarkPlus className="size-4" /> Aktuelle Kurve merken
      </Button>
      {refs.length === 0 ? (
        <p className="text-sm text-muted-foreground">Noch keine Referenz.</p>
      ) : (
        <div className="space-y-1.5">
          {refs.map((r) => (
            <div key={r.id} className="flex items-center gap-2">
              <span
                className={cn(
                  'size-3 shrink-0 rounded-full',
                  REF_DOT[REF_TOKENS[r.color % REF_TOKENS.length]]
                )}
              />
              <TextField
                value={r.name}
                maxLength={40}
                aria-label="Name der Referenz"
                className="h-8 min-w-0 flex-1"
                onCommit={(name) => updateReference(r.id, { name })}
              />
              <Button
                size="icon"
                variant="ghost"
                className="size-8"
                title={r.visible ? 'Ausblenden' : 'Einblenden'}
                aria-label={r.visible ? `${r.name} ausblenden` : `${r.name} einblenden`}
                onClick={() => updateReference(r.id, { visible: !r.visible })}
              >
                {r.visible ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
              </Button>
              <Button
                size="icon"
                variant={diffRef === r.id ? 'secondary' : 'ghost'}
                className="size-8"
                title="Differenz: laufende Messung minus diese Referenz"
                aria-label={`Differenz zu ${r.name}`}
                aria-pressed={diffRef === r.id}
                onClick={() => set({ diffRef: diffRef === r.id ? null : r.id })}
              >
                <GitCompareArrows className="size-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="size-8 text-muted-foreground hover:text-danger"
                title="Löschen"
                aria-label={`${r.name} löschen`}
                onClick={() => ohneDoppelklick(() => removeReference(r.id))}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </FoldCard>
  )
}

/* -------------------------- Eingang & Kalibrierung ------------------------ */

export function InputCard({
  inputs,
  running,
  levelZ,
  onCalibrate
}: {
  inputs: { id: string; label: string }[]
  running: boolean
  levelZ: number
  onCalibrate: () => void
}): JSX.Element {
  const p = useRta()
  const file = useRef<HTMLInputElement>(null)
  const [fileError, setFileError] = useState<string | null>(null)

  async function loadFile(f: File | undefined): Promise<void> {
    if (!f) return
    const res = parseCorrection(await f.text(), f.name)
    if (typeof res === 'string') setFileError(res)
    else {
      setFileError(null)
      set({ correction: res })
    }
  }

  const input = inputs.find((d) => d.id === p.deviceId)?.label ?? 'Standard'
  return (
    <FoldCard
      id="rta:eingang"
      title="Eingang & Kalibrierung"
      summary={`${input} · ${p.offset != null ? 'kalibriert' : 'dBFS'}${p.correction ? ' · Korrektur' : ''}`}
      desc="Mikrofon wählen, Pegel auf dB SPL bringen, Messmikrofon korrigieren."
      hint="Ohne Kalibrierung zeigt der RTA dBFS (relativ zur Vollaussteuerung). Mit einem Kalibrator (94 oder 114 dB bei 1 kHz) auf dem Mikrofon setzt „Kalibrieren“ den Offset so, dass der Pegel stimmt. Handymikrofone messen unter ~100 Hz und ganz oben zu wenig – für Vergleiche und Feedback reicht das, für Messungen ein Messmikrofon (z. B. per USB) mit seiner Korrekturdatei nehmen."
    >
      <SelectField
        label="Eingang"
        value={p.deviceId ?? ''}
        onChange={(v) => set({ deviceId: v || null })}
      >
        <option value="">Standard</option>
        {inputs.map((d) => (
          <option key={d.id || d.label} value={d.id}>
            {d.label}
          </option>
        ))}
      </SelectField>
      <ChoiceBlock<Channel>
        label="Kanal"
        hint="Bei Interfaces mit zwei Eingängen: welcher gemessen wird. Summe = Mittel aus beiden."
        value={p.channel}
        options={[
          { value: 'mix', label: 'Summe L+R' },
          { value: 'left', label: 'Links' },
          { value: 'right', label: 'Rechts' }
        ]}
        onChange={(v) => set({ channel: v })}
      />
      <NumField
        label="Offset"
        unit="dB"
        hint="dBFS + Offset = dB SPL. Leer = nicht kalibriert."
        value={p.offset == null ? '' : trimNum(p.offset, 1)}
        placeholder="dBFS"
        onChange={(v) => {
          const n = parseNum(v)
          set({
            offset: v.trim() === '' ? null : n == null ? p.offset : Math.max(-50, Math.min(200, n))
          })
        }}
      />
      <ChoiceBlock
        label="Kalibrator"
        hint="94 dB entsprechen 1 Pa, 114 dB 10 Pa."
        value={String(p.calibratorDb)}
        options={[
          { value: '94', label: '94 dB' },
          { value: '114', label: '114 dB' }
        ]}
        onChange={(v) => set({ calibratorDb: Number(v) })}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={onCalibrate}
          disabled={!running}
          title={
            running && levelZ > -90
              ? `Jetzt gemessen ${fmt(levelZ, 1)} dBFS -> ${p.calibratorDb} dB`
              : 'Erst messen, Kalibrator aufs Mikrofon'
          }
        >
          Kalibrieren
        </Button>
        {p.offset != null && (
          <Button size="sm" variant="ghost" onClick={() => set({ offset: null })}>
            Zurück auf dBFS
          </Button>
        )}
      </div>

      <div className="space-y-1.5 border-t border-border pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => file.current?.click()}>
            <FileUp className="size-4" /> Korrekturdatei…
          </Button>
          {p.correction && (
            <span className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
              <span className="truncate" title={p.correction.name}>
                {p.correction.serial ? `Seriennr. ${p.correction.serial}` : p.correction.name}
              </span>
              · {p.correction.points.length} Punkte
              <button
                type="button"
                className="hover:text-danger"
                aria-label="Korrektur entfernen"
                onClick={() => set({ correction: null })}
              >
                <X className="size-3.5" />
              </button>
            </span>
          )}
        </div>
        <input
          ref={file}
          type="file"
          accept=".txt,.cal,.frd,.csv,text/plain"
          className="hidden"
          onChange={(e) => {
            void loadFile(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        {fileError && <p className="text-xs text-danger">{fileError}</p>}
      </div>
    </FoldCard>
  )
}

/* ------------------------------- Anzeige -------------------------------- */

export function DisplayCard(): JSX.Element {
  const p = useRta()
  const spectro = { off: '', waterfall: ' · Wasserfall', timeline: ' · Zeitachse' }[p.spectrogram]
  return (
    <FoldCard
      id="rta:anzeige"
      title="Anzeige"
      summary={`Mittelung ${AVERAGING[p.averaging]}${spectro}`}
      desc="Wie schnell und wie die Messung gezeigt wird, Spektrogramm."
    >
      <ChoiceBlock<Averaging>
        label="Mittelung"
        hint="Schnell = 125 ms, Langsam = 1 s (exponentiell), Unendlich = Mittel seit Start/Zurücksetzen – für rosa Rauschen am ruhigsten."
        value={p.averaging}
        options={(Object.keys(AVERAGING) as Averaging[]).map((v) => ({
          value: v,
          label: AVERAGING[v][0].toUpperCase() + AVERAGING[v].slice(1)
        }))}
        onChange={(v) => set({ averaging: v })}
      />
      <ChoiceBlock<PeakMode>
        label="Spitzen"
        hint="Markiert je Band den höchsten Pegel – gehalten oder langsam fallend (15 dB/s)."
        value={p.peak}
        options={[
          { value: 'off', label: 'Aus' },
          { value: 'hold', label: 'Halten' },
          { value: 'fall', label: 'Fallend' }
        ]}
        onChange={(v) => set({ peak: v })}
      />
      <ChoiceBlock<MeterSpeed>
        label="Pegelmesser"
        hint="Zeitbewertung nach IEC 61672: Fast 125 ms, Slow 1 s."
        value={p.meter}
        options={[
          { value: 'F', label: 'Fast' },
          { value: 'S', label: 'Slow' }
        ]}
        onChange={(v) => set({ meter: v })}
      />
      <ChoiceBlock<ScaleMode>
        label="Skala"
        hint="Automatisch folgt dem Signal; fest zeigt −80 … 0 dBFS bzw. 40 … 120 dB SPL."
        value={p.scale}
        options={[
          { value: 'auto', label: 'Automatisch' },
          { value: 'fixed', label: 'Fest' }
        ]}
        onChange={(v) => set({ scale: v })}
      />
      <ChoiceBlock<RtaFarbe>
        label="Farbe"
        hint="Akzent: wie die App. Neutral: Pegel, Spektrum und Wasserfall in Weiß (im hellen Design Schwarz) – ein ruhiges Bild am Messplatz oder auf einem zweiten Bildschirm."
        value={p.farbe}
        options={[
          { value: 'akzent', label: 'Akzent' },
          { value: 'neutral', label: 'Neutral' }
        ]}
        onChange={(v) => set({ farbe: v })}
      />
      {/* „waagrecht“ stand in der Liste dabei – das ⓘ sagt es */}
      <ChoiceBlock<SpectroMode>
        label="Spektrogramm"
        hint="Unter dem Spektrum, Farbe = Pegel, eine Zeile je 0,1 s. Wasserfall: Frequenz waagrecht wie im Spektrum darüber (eine Linie steht genau unter ihrer Spitze), Zeit läuft nach unten. Zeitachse: Zeit waagrecht, Frequenz senkrecht. Zeiger bzw. Finger zeigt Frequenz, Note, Pegel und wie lange es her ist."
        value={p.spectrogram}
        options={[
          { value: 'off', label: 'Aus' },
          { value: 'waterfall', label: 'Wasserfall' },
          { value: 'timeline', label: 'Zeitachse' }
        ]}
        onChange={(v) => set({ spectrogram: v })}
      />
    </FoldCard>
  )
}
