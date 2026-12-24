// NDI-Ausgabe (Stage-Timer, Video-Player), für alle gleich wie der Stream fürs Heimnetz
// (StreamAusgabe.tsx): Zustand für Ausgabe-Leiste und Schublade und der Schubladen-Bereich
// „NDI“ mit Quellenname, Auflösung, Bildrate und – wo es Ton gibt – Ton. Gesendet wird im main
// über den gemeinsamen Offscreen-Sender (services/ndi/ndiSender.ts). Was je Werkzeug verschieden
// ist (welche Auflösungen, ob Ton), gibt das Werkzeug als Werte hinein (B35, Schritt 2).

import { useEffect, useState } from 'react'
import { Radio } from 'lucide-react'
import { PanelSection } from '@renderer/components/ToolShell'
import { Badge } from '@renderer/components/ui/badge'
import { Checkbox } from '@renderer/components/ui/checkbox'
import { Field } from '@renderer/components/ui/field'
import { Select } from '@renderer/components/ui/select'
import { TextField } from '@renderer/components/ui/text-field'

/** Was jede NDI-Meldung des main trägt (PlayerNdiStatus, TimerNdiStatus) */
export interface NdiStatusBasis {
  available: boolean
  running: boolean
  config: { name: string; width: number; height: number; fps: number; audio?: boolean }
  framesSent: number
  /** nur mit Ton: angekommene PCM-Blöcke und Spitzenpegel (0..1) */
  audioChunks?: number
  audioLevel?: number
  error: string | null
}

/** Was ein Werkzeug für sein NDI anbietet (api.player, api.timer) */
export interface NdiApi<S extends NdiStatusBasis, C> {
  ndiStart(config: C): Promise<S>
  ndiStop(): Promise<S>
  ndiStatus(): Promise<S>
  onNdiChanged(cb: (status: S) => void): () => void
}

/**
 * NDI-Zustand: von der Ausgabe-Leiste (Ein/Aus) und dem Schubladen-Bereich geteilt. `config`
 * wird erst beim Einschalten gelesen – so gilt, was die Schublade gerade zeigt.
 */
export function useNdi<S extends NdiStatusBasis, C>(
  ndiApi: NdiApi<S, C>,
  config: () => C
): { status: S | null; toggle: () => Promise<void> } {
  const [status, setStatus] = useState<S | null>(null)
  useEffect(() => {
    void ndiApi.ndiStatus().then(setStatus)
    return ndiApi.onNdiChanged(setStatus)
  }, [ndiApi])
  // Bildzähler und Pegel leben im main -> während des Sendens nachfragen
  useEffect(() => {
    if (!status?.running) return
    const t = setInterval(() => void ndiApi.ndiStatus().then(setStatus), 2000)
    return () => clearInterval(t)
  }, [status?.running, ndiApi])

  async function toggle(): Promise<void> {
    setStatus(await (status?.running ? ndiApi.ndiStop() : ndiApi.ndiStart(config())))
  }
  return { status, toggle }
}

/** Eine Auflösung zur Wahl: Kennung, Name in der Liste, kurz für den Kopf des Bereichs */
export interface NdiAufloesung<A extends string> {
  value: A
  label: string
  kurz: string
}

const BILDRATEN = [25, 30, 50]

/** Schublade „NDI“ (Gruppe „Ausgaben“): Kopf mit Quellenname, Auflösung und Bildrate. */
export function NdiSection<A extends string>({
  status,
  name,
  fps,
  aufloesung,
  aufloesungen,
  aufloesungHint,
  ton,
  onChange
}: {
  status: NdiStatusBasis | null
  name: string
  fps: number
  aufloesung: A
  aufloesungen: NdiAufloesung<A>[]
  /** was die Möglichkeiten bedeuten (hinter dem ⓘ) */
  aufloesungHint?: string
  /** nur wo es Ton gibt (Player): Ton mitsenden */
  ton?: boolean
  onChange: (p: { name?: string; fps?: number; aufloesung?: A; ton?: boolean }) => void
}): JSX.Element {
  const kurz = aufloesungen.find((a) => a.value === aufloesung)?.kurz
  return (
    <PanelSection
      id="ndi"
      title="NDI"
      icon={Radio}
      info="Name, Größe und Bildrate der NDI-Quelle – ein und aus mit „NDI“ oben."
      defaultOpen={false}
      summary={[`„${name}“`, kurz, `${fps} fps`].filter(Boolean).join(' · ')}
      right={status?.running ? <Badge tone="success">sendet</Badge> : undefined}
    >
      {!status ? (
        <p className="text-xs text-muted-foreground">Lade…</p>
      ) : !status.available ? (
        // Ohne installiertes NDI-Modul nur ein Hinweis – die App läuft normal weiter
        <div className="space-y-2 text-xs text-muted-foreground">
          <p>
            NDI-Modul nicht verfügbar – die App läuft normal weiter. Zum Aktivieren einmalig
            <span className="font-mono"> npm run ndi:setup</span> ausführen (siehe docs/NDI.md).
          </p>
          {status.error && <p className="break-words font-mono text-[10px]">{status.error}</p>}
        </div>
      ) : (
        <>
          <Field
            label="Quellenname im Netz"
            hint="Unter diesem Namen finden NDI-Empfänger das Bild."
          >
            <TextField
              value={name}
              disabled={status.running}
              maxLength={60}
              onCommit={(v) => onChange({ name: v })}
            />
          </Field>
          {/* Bildrate schmal: die Auflösung des Players nennt die Maße der Wand mit */}
          <div className="grid grid-cols-[1fr_5.5rem] gap-2">
            <Field
              label="Auflösung"
              hint={aufloesungHint ?? 'So groß wird das Bild ins Netz gesendet.'}
            >
              <Select
                className="w-full"
                disabled={status.running}
                value={aufloesung}
                onChange={(e) => onChange({ aufloesung: e.target.value as A })}
              >
                {aufloesungen.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Bildrate" hint="So viele Bilder je Sekunde werden gesendet.">
              <Select
                className="w-full"
                disabled={status.running}
                value={fps}
                onChange={(e) => onChange({ fps: Number(e.target.value) })}
              >
                {BILDRATEN.map((f) => (
                  <option key={f} value={f}>
                    {f} fps
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          {ton !== undefined && (
            <Checkbox
              checked={ton}
              disabled={status.running}
              onChange={(v) => onChange({ ton: v })}
              label="Ton mitsenden"
              hint="Der Ton kommt vor dem Regler: unabhängig von Lautstärke und Stumm am Rechner. Volle Auflösung braucht Gigabit-LAN (etwa 100–150 Mbit/s bei 1080p30)."
            />
          )}
          {status.running ? (
            <p className="text-xs text-muted-foreground">
              Sendet als <span className="font-medium text-foreground">„{status.config.name}“</span>{' '}
              · {status.config.width} × {status.config.height} · {status.config.fps} fps
              {status.config.audio
                ? ` · Ton: ${status.audioChunks ?? 0} Blöcke, Pegel ${Math.round((status.audioLevel ?? 0) * 100)} %`
                : ''}{' '}
              · <span className="tabular-nums">{status.framesSent}</span> Bilder. Zum Ändern erst
              ausschalten.
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Ein/Aus mit „NDI“ in der Ausgabe-Leiste.
            </p>
          )}
          {status.error && <p className="text-xs text-danger">{status.error}</p>}
        </>
      )}
    </PanelSection>
  )
}
