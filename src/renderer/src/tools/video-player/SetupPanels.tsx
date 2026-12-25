// Schublade des Video-Players: Wand-Auflösung (gemeinsamer Baustein AufloesungFeld), Bild einpassen (Fit, Blur), Import (Encoder
// nur angezeigt – er gilt seit B35 für die ganze App –, Parallelität, Lautheit), Wiedergabe
// (Übergang, Bild-Standzeit) und Idle-Bild. Die Werte hält
// VideoPlayer (aus settings.json, auch von anderen Fenstern und dem Handy geändert) bzw. der
// Wiedergabezustand im main; hier nur Anzeige und Änderungen.

import { Blend, Clock, Gauge, Image as ImageIcon, Ratio } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { Checkbox } from '@renderer/components/ui/checkbox'
import { Field } from '@renderer/components/ui/field'
import { NumberField } from '@renderer/components/ui/number-field'
import { Select } from '@renderer/components/ui/select'
import { AufloesungFeld } from '@renderer/components/AufloesungFeld'
import { EinstellungenVerweis } from '@renderer/components/app/EinstellungenVerweis'
import { PanelSection } from '@renderer/components/ToolShell'
import { api } from '@renderer/lib/api'
import { updateSettings, useSettings } from '@renderer/lib/settings'
import { LOUDNESS_CHOICES } from '@shared/loudness'
import type {
  DisplayInfo,
  FitMode,
  MediaItem,
  PatternId,
  PlayerEncoderStatus,
  PlayerState,
  SettingsPatch,
  TransitionMode
} from '@shared/types'
import { PATTERN_OPTIONS } from '../test-patterns/patterns'
import { fmtSekunden } from './format'

/** Nur die geänderten Felder – main führt sie feldweise zusammen. */
export type PersistPlayer = (patch: NonNullable<SettingsPatch['player']>) => Promise<void>

const FIT_OPTIONS: { value: FitMode; label: string; short: string }[] = [
  { value: 'blur', label: 'Blur-Fill (unscharfer Hintergrund)', short: 'Blur-Fill' },
  { value: 'bars', label: 'Schwarze Ränder (Letter-/Pillarbox)', short: 'Schwarze Ränder' },
  { value: 'stretch', label: 'Strecken (auf Wand-Auflösung ziehen)', short: 'Strecken' },
  {
    value: 'original',
    label: 'Unverändert (nicht umrechnen)',
    short: 'Unverändert'
  }
]

/** Zweiter Satz hinter dem ⓘ bei allem, was erst beim Einbacken wirkt */
const NEUE_IMPORTE =
  'Gilt für neue Importe, „Vorhandene neu einbacken“ wendet es auf die Bibliothek an.'

/** Kurzname der Einpass-Art für Anzeigen (Bühne, Zusammenfassung) – nie die interne Kennung */
export function fitKurz(mode: FitMode): string {
  return FIT_OPTIONS.find((o) => o.value === mode)?.short ?? mode
}

export function WallSection({
  wallW,
  wallH,
  onWall,
  monitor
}: {
  wallW: number
  wallH: number
  onWall: (w: number, h: number) => void
  /** gewählter Ausgabe-Monitor für „Vom Monitor“ */
  monitor: DisplayInfo | null
}): JSX.Element {
  return (
    <PanelSection
      id="wall"
      title="Wand"
      icon={Ratio}
      info="Wie groß die Wand in Pixeln ist – danach richten sich Import und Vorschau."
      summary={`${wallW} × ${wallH}`}
    >
      <AufloesungFeld
        label="Wand-Auflösung"
        hint="Auf diese Größe werden neue Medien beim Import gebacken. „Vom Monitor“ übernimmt die Auflösung des Ausgabe-Monitors, „Aus LED-Wall“ die der im Konfigurator gewählten Wand."
        breite={wallW}
        hoehe={wallH}
        min={2}
        onChange={onWall}
        monitor={monitor}
        ledWand
      />
    </PanelSection>
  )
}

export function FitSection({
  fit,
  setFit,
  blurStrength,
  setBlurStrength,
  blurDarken,
  setBlurDarken,
  persist,
  library,
  wallW,
  wallH
}: {
  fit: FitMode
  setFit: (v: FitMode) => void
  blurStrength: number
  setBlurStrength: (v: number) => void
  blurDarken: number
  setBlurDarken: (v: number) => void
  persist: PersistPlayer
  library: MediaItem[]
  wallW: number
  wallH: number
}): JSX.Element {
  return (
    <PanelSection
      id="prep"
      title="Bild einpassen"
      icon={ImageIcon}
      info="Was mit Medien passiert, die ein anderes Format haben als die Wand."
      summary={
        fit === 'blur'
          ? `Blur-Fill · Blur ${blurStrength} % · Abdunkeln ${blurDarken} %`
          : FIT_OPTIONS.find((o) => o.value === fit)?.short
      }
    >
      <Field
        label="Fit-Modus"
        hint="Was mit Medien in einem anderen Seitenverhältnis passiert. Gilt für neue Importe. Unverändert: keine Umrechnung – die Datei wird 1:1 übernommen und beim Abspielen mit Rändern eingepasst; nur Formate, die der Player direkt kann (H.264/H.265 in MP4/MOV, VP9/AV1, Bilder), ohne Deinterlace, HDR-Anpassung und Lautheit. Kann er nur den Ton nicht (z. B. Dolby), wird der umgerechnet, das Bild bleibt."
      >
        <Select
          value={fit}
          onChange={(e) => {
            const v = e.target.value as FitMode
            setFit(v)
            void persist({ defaultFit: v })
          }}
        >
          {FIT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </Field>
      {fit === 'blur' && (
        <>
          <Field
            label="Blur-Stärke"
            hint={`Wie unscharf der Hintergrund um das Bild herum wird. ${NEUE_IMPORTE}`}
            aside={`${blurStrength} %`}
          >
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={blurStrength}
              onChange={(e) => setBlurStrength(Number(e.target.value))}
              onPointerUp={(e) =>
                void persist({
                  blurStrength: Number((e.target as HTMLInputElement).value)
                })
              }
              className="w-full accent-primary"
            />
          </Field>
          <Field
            label="Abdunkelung"
            hint={`Wie dunkel der unscharfe Hintergrund wird – 0 % lässt ihn hell. ${NEUE_IMPORTE}`}
            aside={`${blurDarken} %`}
          >
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={blurDarken}
              onChange={(e) => setBlurDarken(Number(e.target.value))}
              onPointerUp={(e) =>
                void persist({
                  blurDarken: Number((e.target as HTMLInputElement).value)
                })
              }
              className="w-full accent-primary"
            />
          </Field>
          {library.some((m) => m.fitMode === 'blur') && (
            <Button
              variant="outline"
              size="sm"
              className="self-start"
              onClick={() =>
                void api.player.reconvert(
                  library.filter((m) => m.fitMode === 'blur').map((m) => m.id),
                  { width: wallW, height: wallH }
                )
              }
              title="Aktuelle Blur-Einstellungen auf bereits importierte Blur-Medien anwenden (kann dauern)"
            >
              Vorhandene neu einbacken
            </Button>
          )}
        </>
      )}
    </PanelSection>
  )
}

export function ImportSection({
  enc,
  loudnorm,
  setLoudnorm,
  loudnormI,
  setLoudnormI,
  persist,
  library,
  wallW,
  wallH
}: {
  enc: PlayerEncoderStatus | null
  loudnorm: boolean
  setLoudnorm: (v: boolean) => void
  loudnormI: number
  setLoudnormI: (v: number) => void
  persist: PersistPlayer
  library: MediaItem[]
  wallW: number
  wallH: number
}): JSX.Element {
  const importConcurrency = useSettings((s) => s.player.importConcurrency) ?? 2
  const cpu = useSettings((s) => s.encoder) === 'cpu'
  const encoderSummary = cpu ? 'Encoder CPU' : 'Encoder automatisch'
  const encoderWert = cpu
    ? 'libx264 (CPU)'
    : enc
      ? (enc.available.find((a) => a.id === enc.recommended)?.label ?? enc.recommended)
      : 'wird geprüft …'
  return (
    <PanelSection
      id="import"
      title="Import"
      icon={Gauge}
      info="Wie neue Medien umgerechnet werden: Encoder, wie viele zugleich, Lautheit."
      defaultOpen={false}
      summary={`${encoderSummary} · ${importConcurrency === 1 ? 'nacheinander' : `${importConcurrency} parallel`} · Lautheit ${loudnorm ? 'an' : 'aus'}`}
    >
      <EinstellungenVerweis
        label="Encoder"
        hint={`Konvertierung nach H.264/MP4 – ${cpu ? 'auf der CPU' : 'mit der Grafikkarte, falls verfügbar'}. Gewählt wird in den Einstellungen der ganzen App (Programme) – gilt auch für Video-Konverter und Video-Generator.`}
        wert={encoderWert}
      />
      <Field
        label="Gleichzeitige Importe"
        hint="Mehr parallel lohnt bei vielen kurzen Clips, Bildern und mit GPU – ein langer Clip nutzt auf der CPU ohnehin alle Kerne. Während der Show lieber 1, dann bleiben Reserven für die Wiedergabe."
      >
        <Select
          value={importConcurrency}
          onChange={(e) =>
            updateSettings({ player: { importConcurrency: Number(e.target.value) } })
          }
        >
          {[1, 2, 3, 4].map((n) => (
            <option key={n} value={n}>
              {n === 1 ? '1 (nacheinander)' : `${n} parallel`}
            </option>
          ))}
        </Select>
      </Field>
      <Checkbox
        checked={loudnorm}
        onChange={(v) => {
          setLoudnorm(v)
          void persist({ loudnormEnabled: v })
        }}
        label="Lautheit angleichen (EBU R128)"
        hint="Bringt unterschiedlich laute Clips beim Einbacken auf dieselbe Lautheit. Erst messen, dann gleichmäßig verstärken – die Dynamik bleibt erhalten, nur übersteuernde Spitzen werden begrenzt. Wirkt auf neue Importe."
      />
      {loudnorm && (
        <Field
          label="Ziel-Lautheit"
          hint="Auf diesen Wert kommen alle Clips – je näher an 0, desto lauter."
        >
          <Select
            value={loudnormI}
            onChange={(e) => {
              const v = Number(e.target.value)
              setLoudnormI(v)
              void persist({ loudnormI: v })
            }}
          >
            {LOUDNESS_CHOICES.map((c) => (
              <option key={c.i} value={c.i}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>
      )}
      {library.some((m) => m.hasAudio) && (
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() =>
            void api.player.reconvert(
              library.filter((m) => m.hasAudio).map((m) => m.id),
              { width: wallW, height: wallH }
            )
          }
          title="Aktuelle Lautheits-Einstellung auf bereits importierte Medien mit Ton anwenden (bereits passende werden übersprungen)"
        >
          Vorhandene neu einbacken
        </Button>
      )}
    </PanelSection>
  )
}

/**
 * Übergang zwischen den Medien und Standzeit der Bilder. Gilt sofort für die laufende Wiedergabe
 * (Befehl an den main, der sie in settings.json merkt); am Handy stehen beide weiter auf der
 * Steuerseite. Auch in der Kundenansicht da – es ist Bedienung, keine Technik.
 */
export function WiedergabeSection({ pstate }: { pstate: PlayerState }): JSX.Element {
  const cmd = api.player.command
  const ueberblenden = pstate.transition === 'crossfade'
  return (
    <PanelSection
      id="wiedergabe"
      title="Wiedergabe"
      icon={Blend}
      info="Wie ein Medium ins nächste wechselt und wie lange Bilder stehen."
      summary={`${ueberblenden ? `Überblenden ${fmtSekunden(pstate.transitionMs)} s` : 'Schnitt'} · Bilder ${pstate.imageDurationSec} s`}
    >
      <Field
        label="Übergang"
        hint="Wie ein Medium ins nächste wechselt. Schnitt: sofort. Überblenden: das nächste blendet über das laufende – beide sind so lange übereinander zu sehen, wie die Überblendung dauert."
      >
        <Select
          value={pstate.transition}
          onChange={(e) =>
            void cmd({ type: 'setTransition', transition: e.target.value as TransitionMode })
          }
        >
          <option value="cut">Schnitt (Cut)</option>
          <option value="crossfade">Überblenden (Overlap)</option>
        </Select>
      </Field>
      {ueberblenden && (
        <Field
          label="Dauer der Überblendung"
          hint="So lange sind beide Medien übereinander zu sehen. 1000 ms sind eine Sekunde."
        >
          <span className="flex items-center gap-2">
            <NumberField
              value={pstate.transitionMs}
              min={100}
              max={5000}
              className="w-24"
              onCommit={(v) =>
                void cmd({ type: 'setTransition', transition: 'crossfade', transitionMs: v })
              }
            />
            <span className="text-sm text-muted-foreground">ms</span>
          </span>
        </Field>
      )}
      <Field
        label="Bild-Standzeit"
        hint="So lange steht ein Bild, bevor das nächste Medium kommt. Zählt auch für die Gesamtdauer im Kopf der Playlist."
      >
        <span className="flex items-center gap-2">
          <NumberField
            value={pstate.imageDurationSec}
            min={1}
            max={3600}
            className="w-24"
            onCommit={(v) => void cmd({ type: 'setImageDuration', seconds: v })}
          />
          <span className="text-sm text-muted-foreground">s</span>
        </span>
      </Field>
    </PanelSection>
  )
}

export function IdleSection({ pstate }: { pstate: PlayerState }): JSX.Element {
  const cmd = api.player.command

  async function pickIdleMedia(): Promise<void> {
    // Das Medium wird auf Wand-Auflösung gebacken (ffmpeg) -> kann je nach Quelle
    // einen Moment dauern und auch fehlschlagen (z.B. exotischer Codec).
    try {
      const r = await api.player.pickIdleMedia()
      if (r) await cmd({ type: 'setIdleMedia', url: r.url, kind: r.kind })
    } catch (e) {
      void api.notify({
        message: 'Eigenes Bild oder Video konnte nicht aufbereitet werden.',
        detail: e instanceof Error ? e.message : undefined,
        kind: 'error'
      })
    }
  }

  return (
    <PanelSection
      id="idle"
      title="Wenn nichts läuft"
      icon={Clock}
      info="Was auf der Ausgabe steht, solange kein Titel gewählt ist, z. B. bei leerer Playlist."
      defaultOpen={false}
      summary={
        pstate.idlePattern === 'off'
          ? 'Aus (schwarz)'
          : pstate.idlePattern === 'custom'
            ? `Eigenes ${pstate.idleMediaKind === 'video' ? 'Video' : 'Bild'}`
            : PATTERN_OPTIONS.find((o) => o.value === pstate.idlePattern)?.label
      }
    >
      <Field
        label="Bild"
        hint="Was die Ausgabe zeigt, solange nichts läuft: schwarz, ein Testbild oder ein eigenes Bild oder Video."
      >
        <Select
          value={pstate.idlePattern}
          onChange={(e) => {
            const v = e.target.value
            if (v === 'custom') void pickIdleMedia()
            else void cmd({ type: 'setIdlePattern', pattern: v as PatternId | 'off' })
          }}
        >
          <option value="off">Aus (schwarz)</option>
          <option value="custom">Eigenes Bild/Video…</option>
          {/* AV-Sync blitzt jede Sekunde – als Ruhebild auf der Wand ungeeignet */}
          {PATTERN_OPTIONS.filter((o) => o.value !== 'avsync').map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </Field>
      {pstate.idlePattern === 'custom' && (
        <span className="text-xs text-muted-foreground">
          Eigenes {pstate.idleMediaKind === 'video' ? 'Video' : 'Bild'} aktiv ·{' '}
          <button
            className="underline"
            data-info="Wählt ein anderes Bild oder Video aus."
            onClick={() => void pickIdleMedia()}
          >
            ändern
          </button>{' '}
          ·{' '}
          <button
            className="underline"
            data-info="Nimmt es weg – die Ausgabe ist dann schwarz, solange nichts läuft."
            onClick={() => void cmd({ type: 'setIdlePattern', pattern: 'off' })}
          >
            entfernen
          </button>
        </span>
      )}
    </PanelSection>
  )
}
