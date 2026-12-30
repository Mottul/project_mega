import { useEffect, useState } from 'react'
import { Film, Image as ImageIcon, LayoutGrid, Ratio } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/input'
import { NumberField } from '@renderer/components/ui/number-field'
import { Progress } from '@renderer/components/ui/progress'
import { Select } from '@renderer/components/ui/select'
import { OutputControls, useOutputTarget } from '@renderer/components/OutputControl'
import { AufloesungFeld } from '@renderer/components/AufloesungFeld'
import { VorlagenMenu } from '@renderer/components/VorlagenMenu'
import { Pane, WorkArea } from '@renderer/components/WorkArea'
import {
  BarDivider,
  PanelGroup,
  PanelSection,
  ToolBar,
  ToolShell
} from '@renderer/components/ToolShell'
import { Checkbox } from '@renderer/components/ui/checkbox'
import { Field } from '@renderer/components/ui/field'
import { api } from '@renderer/lib/api'
import {
  DEFAULT_PATTERN_CONFIG,
  type AusgabeZiel,
  type PatternConfig,
  type PatternPreset,
  type PatternVideoFormat
} from '@shared/types'
import { PATTERN_OPTIONS } from '@shared/testbilder'
import { SOLID_OPTIONS, moduleCells, renderToCanvas } from './patterns'
import { PatternPreview } from './PatternPreview'
import { TESTBILD_RASTER } from './layout'
import { MappingSettings } from './MappingSettings'
import { ToneSection, ToneToggle, useTestTone } from './TestTone'
import { toneSummary } from '../_tone/plan'

const LOOP_COLOR_OPTIONS = [
  { hex: '#ffffff', label: 'Weiß' },
  { hex: '#ff0000', label: 'Rot' },
  { hex: '#00ff00', label: 'Grün' },
  { hex: '#0000ff', label: 'Blau' },
  { hex: '#000000', label: 'Schwarz' },
  { hex: '#808080', label: 'Grau' }
]

// Modulanzahl hübsch: ganze Zahl als solche, sonst mit deutschem Dezimalkomma
// (z. B. 4,5 bei ×0.5 von 16:9) – passend zu den Teilzellen am Rand.
function fmtCells(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toLocaleString('de-DE', { maximumFractionDigits: 2 })
}

async function renderPngBytes(cfg: PatternConfig): Promise<Uint8Array> {
  const canvas = renderToCanvas(cfg)
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'))
  if (!blob) throw new Error('PNG-Erzeugung fehlgeschlagen')
  return new Uint8Array(await blob.arrayBuffer())
}

export function TestPatterns(): JSX.Element {
  const [config, setConfig] = useState<PatternConfig>(DEFAULT_PATTERN_CONFIG)
  const out = useOutputTarget()
  const [outputOpen, setOutputOpen] = useState(false)
  // Nur das Fenster, das die Ausgabe geöffnet hat, spiegelt seine Änderungen hinein – sonst
  // schöbe ein zweites Testbild-Fenster beim „Ausgabe offen“-Broadcast seine eigene Einstellung
  // auf die Wand.
  const [ownsOutput, setOwnsOutput] = useState(false)

  const [vidFormat, setVidFormat] = useState<PatternVideoFormat>('mp4')
  const [vidSeconds, setVidSeconds] = useState(10)
  const [vidFps, setVidFps] = useState(30)
  const [busy, setBusy] = useState<null | string>(null)
  const [videoProgress, setVideoProgress] = useState<number | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [presets, setPresets] = useState<PatternPreset[]>([])
  const tone = useTestTone()

  // Presets laden (die Monitore lädt useOutputTarget)
  useEffect(() => {
    void api.getSettings().then((s) => setPresets(s.patternPresets ?? []))
    // Presets aus einem anderen Testbild-Fenster übernehmen (sonst überschriebe dieses sie)
    const offSettings = api.onSettingsChanged((s) => setPresets(s.patternPresets ?? []))
    // nur Fortschritt; Endzustand (Erfolg/Abbruch/Fehler) regelt der Export ueber
    // das Promise-Ergebnis (sonst bleibt der Button nach Dialog-Abbruch haengen).
    const offProgress = api.patterns.onVideoProgress((p) => {
      if (!p.done) setVideoProgress(p.progress)
    })
    return () => {
      offSettings()
      offProgress()
    }
  }, [])

  // Ausgabefenster offen/zu: der main meldet es (auch nach Esc im Ausgabefenster oder wenn ein
  // anderes Fenster es öffnet) -> die Ausgabe-Leiste zeigt „Live“ verlässlich.
  useEffect(() => {
    void api.patterns.isOpen().then(setOutputOpen)
    return api.patterns.onOutputChanged((open) => {
      setOutputOpen(open)
      if (!open) setOwnsOutput(false)
    })
  }, [])

  // Aenderungen live ins offene Ausgabefenster spiegeln
  useEffect(() => {
    if (outputOpen && ownsOutput) void api.patterns.update(config)
  }, [config, outputOpen, ownsOutput])

  function patch(p: Partial<PatternConfig>): void {
    setConfig((prev) => ({ ...prev, ...p }))
  }

  async function persistPresets(next: PatternPreset[]): Promise<void> {
    setPresets(next)
    await api.setSettings({ patternPresets: next })
  }

  // Vorlagen heißen in den Einstellungen weiter „patternPresets“ (kein Umzug nötig); der Name ist
  // ihre Kennung, ein gleicher Name überschreibt
  function savePreset(name: string): void {
    const next = [...presets.filter((p) => p.name !== name), { name, config }].sort((a, b) =>
      a.name.localeCompare(b.name)
    )
    void persistPresets(next)
  }

  function applyPreset(name: string): void {
    const p = presets.find((x) => x.name === name)
    // Mit Standardwerten auffüllen: ältere Vorlagen kennen neuere Felder noch nicht.
    if (p) setConfig({ ...DEFAULT_PATTERN_CONFIG, ...p.config })
  }

  function deletePreset(name: string): void {
    void persistPresets(presets.filter((p) => p.name !== name))
  }

  function setRes(w: number, h: number): void {
    patch({ width: Math.max(16, w), height: Math.max(16, h) })
  }

  async function showFullscreen(ziel: AusgabeZiel): Promise<void> {
    await api.patterns.open(config, ziel)
    setOutputOpen(true)
    setOwnsOutput(true)
    setNote(null)
  }

  async function closeFullscreen(): Promise<void> {
    await api.patterns.close()
    setOutputOpen(false)
    setOwnsOutput(false)
  }

  async function savePng(): Promise<void> {
    setBusy('png')
    setNote(null)
    try {
      const bytes = await renderPngBytes(config)
      const name = `testbild_${config.pattern}_${config.width}x${config.height}.png`
      const path = await api.patterns.savePng(bytes, name)
      setNote(path ? `PNG gespeichert: ${path}` : null)
    } catch (e) {
      setNote(`PNG-Export fehlgeschlagen: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setBusy(null)
    }
  }

  // Video exportieren: Farbzyklus -> Loop-Export, sonst Standbild-Loop. Endzustand
  // ueber das Promise-Ergebnis (Abbruch -> Button wird wieder frei).
  async function exportVideo(): Promise<void> {
    setBusy('video')
    setNote(null)
    setVideoProgress(0)
    try {
      let path: string | null
      if (config.pattern === 'colorcycle') {
        path = await api.patterns.exportColorLoop({
          width: config.width,
          height: config.height,
          colors: config.cycleColors,
          secondsPerColor: config.cycleSeconds,
          fps: vidFps,
          format: vidFormat
        })
      } else {
        const png = await renderPngBytes(config)
        path = await api.patterns.exportVideo({
          png,
          durationSec: vidSeconds,
          fps: vidFps,
          format: vidFormat
        })
      }
      setNote(path ? `Video gespeichert: ${path}` : 'Export abgebrochen')
    } catch (e) {
      setNote(`Video-Export fehlgeschlagen: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setBusy(null)
      setVideoProgress(null)
    }
  }

  function toggleCycleColor(hex: string): void {
    const has = config.cycleColors.includes(hex)
    const next = has
      ? config.cycleColors.filter((c) => c !== hex)
      : LOOP_COLOR_OPTIONS.filter((o) => o.hex === hex || config.cycleColors.includes(o.hex)).map(
          (o) => o.hex
        )
    patch({ cycleColors: next })
  }

  const musterName =
    PATTERN_OPTIONS.find((o) => o.value === config.pattern)?.label ?? config.pattern
  const isSolid = config.pattern === 'solid'
  const isCycle = config.pattern === 'colorcycle'
  const isScroll = config.pattern === 'scroll'
  const isMapping = config.pattern === 'mapping'
  // AV-Sync gibt es nur live (Blitz im Ausgabefenster, Piep hier) – ein Export wäre schwarz
  const isSync = config.pattern === 'avsync'
  const showScale = config.pattern === 'grid' || config.pattern === 'geometry'
  const mc = moduleCells(config.width, config.height)
  const gridCells = {
    x: mc.x * config.gridScale,
    y: mc.y * config.gridScale
  }

  return (
    <ToolShell
      id="test-patterns"
      bar={
        <ToolBar
          label="Ausgabe"
          active={outputOpen || tone.playing}
          statusKuerzt
          status={
            <>
              <span className="max-w-[16rem] truncate font-medium" title={musterName}>
                {musterName}
              </span>
              <span className="shrink-0 whitespace-nowrap text-muted-foreground">
                {config.width} × {config.height}
              </span>
              {tone.playing && (
                <span
                  className="truncate text-muted-foreground"
                  title={`Ton: ${toneSummary(tone.settings)}`}
                >
                  Ton: {toneSummary(tone.settings)}
                </span>
              )}
            </>
          }
        >
          <OutputControls
            target={out}
            open={outputOpen}
            onStart={showFullscreen}
            onStop={closeFullscreen}
            hint="Pixelgenau in der nativen Auflösung des Monitors."
          />
          <BarDivider />
          <ToneToggle tone={tone} />
          <BarDivider />
          <VorlagenMenu
            vorlagen={presets.map((p) => ({
              id: p.name,
              name: p.name,
              info: `${p.config.width} × ${p.config.height}`
            }))}
            onLaden={applyPreset}
            onLoeschen={deletePreset}
            ladenTitle="Testbild, Auflösung und Anzeige übernehmen"
            speichern={{
              label: 'Aktuelles Testbild speichern',
              vorschlag:
                config.label.trim() ||
                `${PATTERN_OPTIONS.find((o) => o.value === config.pattern)?.label ?? 'Testbild'} ${config.width} × ${config.height}`,
              onSpeichern: savePreset
            }}
          />
        </ToolBar>
      }
      aside={
        <>
          <PanelGroup name="Inhalt">
            <PanelSection
              id="pattern"
              title="Testbild"
              icon={LayoutGrid}
              summary={`${PATTERN_OPTIONS.find((o) => o.value === config.pattern)?.label ?? ''}${showScale ? ` · ${fmtCells(gridCells.x)} × ${fmtCells(gridCells.y)} Module` : ''}`}
            >
              <Field
                label="Testbild"
                hint="„Mapping“ zum Einrichten von Beamern, Mappings und LED-Wänden; bewegte Muster (Pixelcheck, Scroll, Timecode, AV-Sync) prüfen Ausgabe und Bildweg."
              >
                <Select
                  value={config.pattern}
                  onChange={(e) => {
                    const pattern = e.target.value as PatternConfig['pattern']
                    patch({ pattern })
                    // Blitz ohne Piep misst nichts: den passenden Testton gleich mitwählen
                    if (pattern === 'avsync') tone.patch({ signal: 'avsync' })
                  }}
                >
                  {PATTERN_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </Field>

              {isMapping && <MappingSettings config={config} patch={patch} />}

              {isSolid && (
                <Field label="Farbe">
                  <Select
                    value={config.solid}
                    onChange={(e) => patch({ solid: e.target.value as PatternConfig['solid'] })}
                  >
                    {SOLID_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}

              {config.pattern === 'checkerboard' && (
                <Field label="Zellgröße" aside="px">
                  <NumberField
                    value={config.gridSpacing}
                    min={2}
                    onCommit={(v) => patch({ gridSpacing: v })}
                  />
                </Field>
              )}
              {showScale && (
                <Field
                  group
                  label="Modul-Unterteilung"
                  hint={`Zellanzahl aus dem Seitenverhältnis (${mc.x}:${mc.y}); der ×-Faktor verdoppelt sie.`}
                >
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="icon"
                      className="size-8"
                      onClick={() => patch({ gridScale: Math.max(0.25, config.gridScale / 2) })}
                      disabled={config.gridScale <= 0.25}
                    >
                      −
                    </Button>
                    <span className="min-w-8 text-center text-sm tabular-nums">
                      ×{config.gridScale}
                    </span>
                    <Button
                      variant="outline"
                      size="icon"
                      className="size-8"
                      onClick={() => patch({ gridScale: Math.min(16, config.gridScale * 2) })}
                      disabled={config.gridScale >= 16}
                    >
                      +
                    </Button>
                    <span className="text-xs text-muted-foreground">
                      {fmtCells(gridCells.x)} × {fmtCells(gridCells.y)} Module
                    </span>
                  </div>
                </Field>
              )}

              {isCycle && (
                <>
                  <Field
                    group
                    label="Farben"
                    hint="Der Loop zeigt die gewählten Farben in dieser Reihenfolge, jede so lange wie unten eingestellt – tote oder hängende Pixel fallen auf einer Fläche auf."
                  >
                    <div className="flex flex-wrap gap-1.5">
                      {LOOP_COLOR_OPTIONS.map((o) => {
                        const on = config.cycleColors.includes(o.hex)
                        return (
                          <button
                            key={o.hex}
                            type="button"
                            onClick={() => toggleCycleColor(o.hex)}
                            className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors ${
                              on
                                ? 'border-primary text-foreground'
                                : 'border-border text-muted-foreground'
                            }`}
                          >
                            <span
                              className="size-3 rounded-sm border border-white/25"
                              style={{ background: o.hex }}
                            />
                            {o.label}
                          </button>
                        )
                      })}
                    </div>
                  </Field>
                  <Field label="Sekunden je Farbe">
                    <NumberField
                      value={config.cycleSeconds}
                      min={1}
                      max={600}
                      className="w-24"
                      onCommit={(v) => patch({ cycleSeconds: v })}
                    />
                  </Field>
                </>
              )}

              {isScroll && (
                <Field
                  label="Scroll-Geschwindigkeit"
                  aside={`×${config.scrollSpeed.toFixed(1)}`}
                  hint="Höher = schnellere Balken – Tearing und Judder werden deutlicher."
                >
                  <input
                    type="range"
                    min={0.1}
                    max={6}
                    step={0.1}
                    value={config.scrollSpeed}
                    onChange={(e) => patch({ scrollSpeed: Number(e.target.value) })}
                    className="w-full"
                  />
                </Field>
              )}
            </PanelSection>

            <PanelSection
              id="res"
              title="Auflösung & Anzeige"
              icon={Ratio}
              summary={`${config.width} × ${config.height}${!isMapping && config.showInfo ? (config.label ? ` · „${config.label}“` : ' · Auflösung eingeblendet') : ''}`}
            >
              <AufloesungFeld
                hint="Das Testbild entsteht pixelgenau in dieser Größe – für die Ausgabe und den Export. „Vom Monitor“ übernimmt die Auflösung des Ausgabe-Monitors, „Aus LED-Wall“ die der im Konfigurator gewählten Wand."
                breite={config.width}
                hoehe={config.height}
                onChange={setRes}
                monitor={out.display}
                ledWand
              />

              {/* Mapping-Testbild zeigt Auflösung + Text selbst (Einstellung oben). */}
              {!isMapping && (
                <Checkbox
                  label="Auflösung und Label einblenden"
                  hint="Schreibt die Auflösung (und das Label) groß ins Testbild – auch im Export."
                  checked={config.showInfo}
                  onChange={(showInfo) => patch({ showInfo })}
                />
              )}
              {!isMapping && config.showInfo && (
                <Field
                  label="Label"
                  hint="Optional, z. B. „Bühne links“ – steht unter der Auflösung."
                >
                  <Input
                    value={config.label}
                    placeholder="z. B. Bühne links"
                    onChange={(e) => patch({ label: e.target.value })}
                  />
                </Field>
              )}
            </PanelSection>
          </PanelGroup>

          {/* „Ton“ heißt wie der Schalter der Leiste (B35: Ausgaben so benannt wie ihr Schalter) */}
          <PanelGroup name="Ausgaben">
            <ToneSection
              tone={tone}
              onSignalChange={(signal) => {
                if (signal === 'avsync') patch({ pattern: 'avsync' })
              }}
            />
          </PanelGroup>
        </>
      }
      main={
        // Zwei Felder nach Muster 1 im Leitbild (W3): Die Vorschau füllt die Höhe, der Export
        // steht schmal daneben – vorher lag „Export“ bei 1024 × 600 und 1366 × 768 unter dem Rand.
        // Raster je Stufe in layout.ts; die Felder stehen immer in dieser Reihenfolge.
        <WorkArea raster={TESTBILD_RASTER}>
          <Pane
            area="vorschau"
            title="Vorschau"
            count={`Ausgabe und Export in voller Auflösung: ${config.width} × ${config.height}`}
            testId="feld-vorschau"
            scroll={false}
            kappen={false}
          >
            <PatternPreview config={config} />
          </Pane>

          <Pane area="export" title="Export" testId="feld-export" kappen={false}>
            <div className="space-y-4">
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => void savePng()}
                disabled={busy !== null || isSync}
              >
                <ImageIcon className="size-4" /> PNG speichern
              </Button>

              <div className="space-y-3 border-t border-border pt-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-sm font-medium">Video</span>
                  <Select
                    value={vidFormat}
                    onChange={(e) => setVidFormat(e.target.value as PatternVideoFormat)}
                  >
                    <option value="mp4">MP4 (H.264)</option>
                    <option value="hap_q">HAP Q (.mov)</option>
                  </Select>
                </label>
                <div className="flex flex-wrap items-end gap-3">
                  {!isCycle && (
                    <label className="flex flex-col gap-1.5">
                      <span className="text-sm font-medium">Sekunden</span>
                      <NumberField
                        value={vidSeconds}
                        min={1}
                        max={3600}
                        className="w-24"
                        onCommit={setVidSeconds}
                      />
                    </label>
                  )}
                  <label className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium">fps</span>
                    <NumberField
                      value={vidFps}
                      min={1}
                      max={60}
                      className="w-20"
                      onCommit={setVidFps}
                    />
                  </label>
                </div>
                <Button
                  className="w-full"
                  onClick={() => void exportVideo()}
                  disabled={busy !== null || isSync}
                >
                  <Film className="size-4" /> {isCycle ? 'Loop exportieren' : 'Video exportieren'}
                </Button>
              </div>

              {isSync && (
                <p className="text-xs text-muted-foreground">
                  AV-Sync läuft nur live: Vollbild starten und „Ton“ einschalten – Blitz und Piep
                  kommen zu jeder vollen Sekunde.
                </p>
              )}

              {isCycle && (
                <p className="text-xs text-muted-foreground">
                  Pixelcheck-Loop: {config.cycleColors.length} Farben · Gesamtdauer{' '}
                  {config.cycleColors.length * config.cycleSeconds}s. Auch als „Vollbild anzeigen"
                  live am Monitor.
                </p>
              )}

              {videoProgress !== null && (
                <div>
                  <Progress value={videoProgress} />
                  <p className="mt-1 text-xs text-muted-foreground">
                    Video wird erzeugt … {Math.round(videoProgress * 100)}%
                  </p>
                </div>
              )}
              {note && <p className="break-all text-xs text-muted-foreground">{note}</p>}
            </div>
          </Pane>
        </WorkArea>
      }
    />
  )
}
