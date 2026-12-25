// Konvertierungs-Queue des Players: sammelt Quelldateien, backt sie in die
// Wand-Auflösung ein (Fit-Modus) und legt sie als abspielbereite Medien in der
// Bibliothek ab. Analyse, Plan (Drehung, Pixel, Halbbilder, Bildrate, HDR, Fit, Ton,
// Umverpacken) und ffmpeg-Ausführung kommen aus dem gemeinsamen Konvertierungs-Kern
// (wie beim Video-Konverter); hier bleibt nur, was die Bibliothek braucht.
// Import-Art „unverändert“: kein Umrechnen – die Datei wird nach einer Prüfung (spielt Chromium
// sie direkt?) 1:1 in die Bibliothek kopiert und beim Abspielen eingepasst. Passt nur der Ton nicht
// (z.B. Dolby), wird er umgerechnet, das Bild bleibt Bit für Bit.

import {
  createReadStream,
  createWriteStream,
  existsSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  type Dirent
} from 'node:fs'
import { stat } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'
import { randomUUID } from 'node:crypto'
import { basename, extname, join } from 'node:path'
import { rechenSchritt } from '@shared/auftragsSchritt'
import { planConversion, type ConvertPlan } from '@shared/convertPlan'
import type { LoudnessTarget } from '@shared/loudness'
import { dotted, STILL_IMAGE_EXTENSIONS, VIDEO_EXTENSIONS } from '@shared/mediaExtensions'
import type {
  ConvertJob,
  ConvertOptions,
  MediaInfo,
  MediaKind,
  PlayerImportRequest
} from '@shared/types'
import { buildConvertArgs } from '../convert/args'
import { getConvertCapabilities } from '../convert/capabilities'
import { measureLoudness } from '../convert/loudness'
import { FfmpegCanceledError, ffmpegLage, runFfmpeg } from '../convert/runFfmpeg'
import { AUFTRAG_THREADS_LIVE } from '../convert/auftragsPrioritaet'
import { probeMediaInfo } from '../ffmpeg/mediaInfo'
import { JobList } from '../jobs/jobList'
import { jobQueue } from '../jobs/queue'
import { logLine } from '../log'
import { getSettings, onSettingsChange } from '../store'
import { CPU_ENCODERS, encodeWithFallback, encoderWahl } from '../convert/encoders'
import { buildThumbArgs, resolveEncoder } from './encoder'
import {
  analyzeFit,
  AUDIO_ONLY_SUFFIX,
  audioOnlyOptions,
  DIRECT_EXTENSIONS,
  directAudio,
  directKind,
  directPlayProblem,
  directStoredExt,
  playerOptions,
  type PlayerSpec
} from './playerPlan'
import {
  convKeyFor,
  deleteMedia,
  findByConvKey,
  getMedia,
  insertMedia,
  isGifExt,
  isImageExt,
  mediaFilePath,
  storedExtFor,
  storedNameOf,
  updateMediaConversion
} from './mediaLibrary'

const VIDEO_EXT = new Set(dotted(VIDEO_EXTENSIONS))
const IMAGE_EXT = new Set(dotted(STILL_IMAGE_EXTENSIONS))
const MEDIA_EXT = new Set([...VIDEO_EXT, ...IMAGE_EXT, '.gif'])
export const ALLOWED_MEDIA_EXT = MEDIA_EXT

type LibrarySink = () => void

function readEntries(dir: string): Dirent<string>[] {
  try {
    return readdirSync(dir, { withFileTypes: true })
  } catch {
    return []
  }
}

function collectMedia(sources: string[]): string[] {
  const out = new Set<string>()
  const walk = (dir: string): void => {
    for (const e of readEntries(dir)) {
      const fp = join(dir, e.name)
      if (e.isDirectory()) walk(fp)
      else if (MEDIA_EXT.has(extname(e.name).toLowerCase())) out.add(fp)
    }
  }
  for (const p of sources) {
    try {
      if (statSync(p).isDirectory()) walk(p)
      else if (MEDIA_EXT.has(extname(p).toLowerCase())) out.add(p)
    } catch {
      // unzugängliche Pfade ignorieren
    }
  }
  return [...out]
}

function kindOf(path: string): MediaKind {
  if (isGifExt(path)) return 'gif'
  if (isImageExt(path)) return 'image'
  return 'video'
}

/** Art des Mediums je nach Import-Art: unverändert zeigt der Player GIFs als Bild */
function kindFor(path: string, fit: PlayerImportRequest['fitMode']): MediaKind {
  return fit === 'original' ? directKind(path) : kindOf(path)
}

/** Datei 1:1 kopieren, abbrechbar, mit Fortschritt (höchstens eine Meldung je Prozent) */
async function copyWithProgress(
  src: string,
  dst: string,
  signal: AbortSignal,
  onProgress: (p: number) => void
): Promise<void> {
  const total = (await stat(src)).size || 1
  let done = 0
  let last = 0
  const rs = createReadStream(src)
  rs.on('data', (chunk: Buffer | string) => {
    done += chunk.length
    const p = done / total
    if (p - last >= 0.01) {
      last = p
      onProgress(Math.min(0.999, p))
    }
  })
  await pipeline(rs, createWriteStream(dst), { signal })
}

/** Was „Medium herstellen“ liefert – gleich für unverändert und gebacken */
interface Made {
  kind: MediaKind
  ext: string
  output: string
  durationSec: number | null
  hasAudio: boolean
  width: number
  height: number
}

function titleWithSuffix(base: string, suffix: string): string {
  return `${base} · ${suffix}`
}

/** Aktive Loudness-Normalisierung aus den Einstellungen (null = aus). */
function currentLoudnorm(): LoudnessTarget | null {
  const p = getSettings().player
  if (!p.loudnormEnabled) return null
  return { i: p.loudnormI ?? -16, tp: p.loudnormTp ?? -1.5, lra: p.loudnormLra ?? 11 }
}

/** Aktuelle Blur-Fill-Parameter aus den Einstellungen (global). */
function currentBlur(): { blurStrength: number; blurDarken: number } {
  const p = getSettings().player
  return { blurStrength: p.blurStrength ?? 50, blurDarken: p.blurDarken ?? 0 }
}

interface Spec extends PlayerSpec {
  /** beim Einreihen festgehalten (wie der Blur-Look) */
  loudnorm: LoudnessTarget | null
  reconvertId?: string
}

/**
 * Schlüssel-Variante: Blur-Look (Stärke/Abdunkelung verändern das Bild) und – bei Videos –
 * die Lautheit. So legt ein Import mit anderer Einstellung eine eigene Fassung an, und
 * „Neu einbacken“ wendet eine geänderte Einstellung an, statt das Medium für aktuell zu halten.
 */
function convVariant(spec: Spec, kind: MediaKind): string | undefined {
  // „v2“: Blur-Rand ohne grünen Streifen (mit Quick Sync gerechnet war er rechts grün, Oktober
  // 2026). Ältere Blur-Medien gelten damit als veraltet – „Vorhandene neu einbacken“ rechnet sie
  // neu, statt sie für aktuell zu halten.
  const blur = spec.fit === 'blur' ? `b${spec.blurStrength}d${spec.blurDarken}v2` : ''
  const l = spec.loudnorm
  const loud = kind === 'video' && l ? `l${l.i}_${l.tp}_${l.lra}` : ''
  // „a2“: Ton wieder mit 192 kbit/s – mit Quick Sync gerechnete Videos hatten nur 45–79 kbit/s
  // (Bild-Option ohne :v, Oktober 2026). Ältere Videos gelten damit als veraltet.
  const audio = kind === 'video' ? 'a2' : ''
  return [blur, loud, audio].filter(Boolean).join('_') || undefined
}

interface Prepared {
  kind: MediaKind
  plan: ConvertPlan
  options: ConvertOptions
  suffix: string
  durationSec: number | null
}

/**
 * Quelle analysieren (Medien-Info, mit Cache) und planen – gemeinsamer Kern. `nurTon`: das Bild
 * übernehmen, wie es ist.
 */
async function prepare(
  sourcePath: string,
  kindIn: MediaKind,
  spec: Spec,
  nurTon = false
): Promise<Prepared> {
  const res = await probeMediaInfo(sourcePath, { deep: true })
  if (!res.ok) throw new Error(res.detail ? `${res.error} (${res.detail})` : res.error)
  const v = res.info.video[0]
  if (!v) throw new Error('Keine Videospur gefunden')
  // GIF mit nur einem Bild ist ein Standbild -> als JPG statt als 1-Bild-Video
  const still = res.info.isStill || v.fpsMode === 'still'
  const kind: MediaKind = kindIn === 'gif' && still ? 'image' : kindIn
  const options = nurTon ? audioOnlyOptions(spec) : playerOptions(kind, spec, spec.loudnorm)
  const planned = planConversion(res.info, options, await getConvertCapabilities())
  if (!planned.ok) throw new Error(planned.error)
  const { suffix } = analyzeFit(
    spec.fit,
    v.displayWidth,
    v.displayHeight,
    spec.width,
    spec.height,
    Boolean(v.sar)
  )
  return {
    kind,
    plan: planned.plan,
    options,
    suffix: nurTon ? AUDIO_ONLY_SUFFIX : suffix,
    durationSec: kind === 'image' ? null : res.info.durationSec
  }
}

class ConvertManager extends JobList<ConvertJob, Spec> {
  private librarySink: LibrarySink = () => {}

  constructor() {
    super('player', '[player]')
  }

  setLibrarySink(sink: LibrarySink): void {
    this.librarySink = sink
  }

  protected label(job: ConvertJob): string {
    return job.sourcePath
  }

  // Eigene Spur der gemeinsamen Warteschlange: Importe warten nie auf den Video-Konverter.
  // Aufträge mit gleichem Dateinamen laufen nie gleichzeitig: Doppel-Erkennung und „Neu
  // einbacken“ lesen den Bibliotheksstand und dürfen sich nicht überholen (sonst zwei Einträge
  // mit demselben Schlüssel oder ein Auftrag, der das eben gebackene Medium als Dublette
  // löscht). Der Name statt des Pfads, weil der Dedup-Schlüssel den Ordner nicht kennt –
  // Kopien desselben Clips in Tag1/ und Tag2/ sind eine Quelle.
  private queue(job: ConvertJob, spec: Spec): void {
    // Parallelität aus den Einstellungen (wirkt auch auf schon wartende Aufträge)
    jobQueue.setLimit('player', getSettings().player.importConcurrency ?? 2)
    this.add(job, spec, `player:${basename(job.sourcePath).toLowerCase()}`)
  }

  enqueue(req: PlayerImportRequest): { jobIds: string[] } {
    const files = collectMedia(req.sources)
    const width = Math.max(2, Math.round(req.wall.width))
    const height = Math.max(2, Math.round(req.wall.height))
    const jobIds: string[] = []
    for (const src of files) {
      const id = randomUUID()
      const job: ConvertJob = {
        id,
        sourcePath: src,
        // Vorläufig ohne Zusatz -- der echte („Original"/„Scale"/Fit) steht erst
        // nach dem Prüfen der Quell-Auflösung fest (siehe run()).
        title: basename(src, extname(src)),
        status: 'queued',
        schritt: null,
        progress: 0,
        fitMode: req.fitMode,
        targetWidth: width,
        targetHeight: height,
        kind: kindFor(src, req.fitMode),
        mediaId: null,
        encoder: null,
        createdAt: Date.now()
      }
      this.queue(job, {
        fit: req.fitMode,
        width,
        height,
        ...currentBlur(),
        loudnorm: currentLoudnorm()
      })
      jobIds.push(id)
    }
    return { jobIds }
  }

  /** Vorhandene Bibliotheks-Medien neu auf die (neue) Wand-Auflösung konvertieren. */
  enqueueReconvert(
    items: {
      sourcePath: string
      title: string
      fit: PlayerImportRequest['fitMode']
      width: number
      height: number
      reconvertId: string
    }[]
  ): { jobIds: string[] } {
    const jobIds: string[] = []
    for (const it of items) {
      const id = randomUUID()
      const job: ConvertJob = {
        id,
        sourcePath: it.sourcePath,
        title: it.title,
        status: 'queued',
        schritt: null,
        progress: 0,
        fitMode: it.fit,
        targetWidth: Math.max(2, Math.round(it.width)),
        targetHeight: Math.max(2, Math.round(it.height)),
        kind: kindFor(it.sourcePath, it.fit),
        mediaId: it.reconvertId,
        encoder: null,
        createdAt: Date.now()
      }
      this.queue(job, {
        fit: it.fit,
        width: job.targetWidth,
        height: job.targetHeight,
        ...currentBlur(),
        loudnorm: currentLoudnorm(),
        reconvertId: it.reconvertId
      })
      jobIds.push(id)
    }
    return { jobIds }
  }

  /**
   * „Neu einbacken“ abbrechen, das noch wartet oder läuft: für ein Medium oder, ohne Angabe, für
   * alle. Vor dem Löschen, denn mit dem Medium geht auch die Quelle, wenn sie vom Handy kam.
   */
  cancelReconvert(mediaId?: string): void {
    for (const job of this.list()) {
      // Ein Import kennt sein Medium erst, wenn er fertig ist
      if (job.mediaId === null) continue
      if (mediaId === undefined || job.mediaId === mediaId) this.cancel(job.id)
    }
  }

  /** Plan ausführen (Fortschritt am Auftrag, Abbrechen über den AbortController). */
  private async convert(
    job: ConvertJob,
    p: Prepared,
    output: string,
    signal: AbortSignal
  ): Promise<void> {
    const copy = Boolean(p.plan.video?.copy)
    const wahl = p.kind === 'image' || copy ? null : await encoderWahl(getSettings().encoder)
    const encoder = wahl?.encoder
    // während der (ersten, langsamen) GPU-Erkennung abgebrochen -> „canceled" nicht überschreiben
    if (this.isCanceled(job)) throw new FfmpegCanceledError()
    if (wahl) {
      // Welcher Encoder und warum, und ob der Import hinter einer Ausgabe zurücksteht (ST9) –
      // wechselt das unterwegs, meldet runFfmpeg es selbst
      const lage = ffmpegLage()
      logLine(
        `[player] Import „${job.title}“: ${wahl.encoder.id} – ${wahl.grund};`,
        lage.niedrig
          ? `niedrige Priorität und ${AUFTRAG_THREADS_LIVE} Threads, solange läuft: ${lage.grund.join(', ')}`
          : 'normale Priorität (keine Ausgabe läuft)'
      )
    }
    // Lautheit vorab messen – der Lauf braucht die Messwerte
    const loudness = await measureLoudness(p.plan, job.sourcePath, {
      signal,
      onProgress: (v) => this.update(job, { schritt: 'messen', progress: v })
    })
    if (this.isCanceled(job)) throw new FfmpegCanceledError()
    const run = async (enc: string | undefined): Promise<void> => {
      this.update(job, {
        status: 'converting',
        schritt: rechenSchritt(p.plan),
        progress: 0,
        encoder: copy ? 'copy' : (enc ?? null)
      })
      const args = buildConvertArgs(p.plan, p.options, {
        input: job.sourcePath,
        output,
        encoder: enc,
        loudness
      })
      await runFfmpeg(args, {
        durationSec: p.plan.durationSec,
        signal,
        onProgress: (v) => this.update(job, { progress: v })
      })
    }
    if (!encoder) return run(undefined)
    // GPU-Fehler mitten im Import (Treiber, Sitzungslimit) -> einmal auf der CPU wiederholen
    await encodeWithFallback(encoder, CPU_ENCODERS.h264, (e) => run(e.id))
  }

  /** Vorschaubild aus dem AUFBEREITETEN Ergebnis (zeigt Blur-Rand/Letterbox/Streckung). */
  private async thumbnail(
    job: ConvertJob,
    input: string,
    output: string,
    m: { durationSec: number | null; kind: MediaKind },
    signal: AbortSignal
  ): Promise<boolean> {
    this.update(job, { status: 'thumbnail', schritt: 'vorschaubild', progress: 1 })
    try {
      const seek = Math.min(1, (m.durationSec ?? 1) * 0.1)
      await runFfmpeg(
        buildThumbArgs({ input, output, seekSec: seek, isVideo: m.kind !== 'image' }),
        { signal }
      )
      return existsSync(output)
    } catch (thumbErr) {
      // best effort -> ein fehlendes Vorschaubild darf den Import nicht versenken
      if (!(thumbErr instanceof FfmpegCanceledError)) {
        logLine(
          '[player] Thumbnail fehlgeschlagen:',
          thumbErr instanceof Error ? thumbErr.message : String(thumbErr)
        )
      }
      return false
    }
  }

  protected run(job: ConvertJob, spec: Spec, signal: AbortSignal): Promise<void> {
    return spec.reconvertId
      ? this.runReconvert(job, spec, spec.reconvertId, signal)
      : this.runImport(job, spec, signal)
  }

  /** Dedup-Schlüssel: unverändert hängt nur an der Quelle, gebacken auch an Wand und Look */
  private async keyFor(job: ConvertJob, spec: Spec): Promise<string> {
    return spec.fit === 'original'
      ? convKeyFor(job.sourcePath, 'original', 0, 0)
      : convKeyFor(
          job.sourcePath,
          spec.fit,
          spec.width,
          spec.height,
          convVariant(spec, job.kind ?? kindOf(job.sourcePath))
        )
  }

  /**
   * Medium herstellen: unverändert kopieren (nach der Prüfung, ob der Player es direkt kann) oder
   * analysieren, planen und rechnen – auf die Wand gebacken, bei „unverändert“ nur den Ton.
   * `name(ext)` = Zieldatei; null = abgebrochen.
   */
  private async make(
    job: ConvertJob,
    spec: Spec,
    name: (ext: string) => string,
    signal: AbortSignal
  ): Promise<Made | null> {
    const base = basename(job.sourcePath, extname(job.sourcePath))
    this.update(job, { status: 'probing', schritt: 'pruefen' })
    const original = spec.fit === 'original'
    if (original) {
      const res = await probeMediaInfo(job.sourcePath, { deep: true })
      if (this.isCanceled(job)) return null
      if (!res.ok) throw new Error(res.detail ? `${res.error} (${res.detail})` : res.error)
      const problem = directPlayProblem(res.info, job.sourcePath, process.platform)
      if (problem) throw new Error(problem)
      if (directAudio(res.info)) return this.copy(job, base, res.info, name, signal)
    }
    const p = await prepare(job.sourcePath, job.kind ?? kindOf(job.sourcePath), spec, original)
    if (this.isCanceled(job)) return null
    this.update(job, { title: titleWithSuffix(base, p.suffix), kind: p.kind })
    const ext = storedExtFor(p.kind)
    const output = name(ext)
    await this.convert(job, p, output, signal)
    // Gebacken hat das Bild die Maße der Wand, unverändert seine eigenen
    const { width, height } = (original && p.plan.video) || spec
    return {
      kind: p.kind,
      ext,
      output,
      durationSec: p.durationSec,
      hasAudio: p.kind !== 'image' && Boolean(p.plan.audio),
      width,
      height
    }
  }

  /** Datei 1:1 in die Bibliothek: Der Player spielt sie, wie sie ist */
  private async copy(
    job: ConvertJob,
    base: string,
    info: MediaInfo,
    name: (ext: string) => string,
    signal: AbortSignal
  ): Promise<Made> {
    const kind = directKind(job.sourcePath)
    const ext = directStoredExt(job.sourcePath)
    const output = name(ext)
    const v = info.video[0]
    this.update(job, {
      title: titleWithSuffix(base, analyzeFit('original', null, null, 0, 0).suffix),
      kind,
      status: 'converting',
      schritt: 'kopieren',
      progress: 0,
      encoder: 'unverändert'
    })
    await copyWithProgress(job.sourcePath, output, signal, (p) => this.update(job, { progress: p }))
    return {
      kind,
      ext,
      output,
      durationSec: kind === 'image' ? null : info.durationSec,
      hasAudio: kind !== 'image' && info.audio.length > 0,
      width: v?.displayWidth ?? 0,
      height: v?.displayHeight ?? 0
    }
  }

  private async runImport(job: ConvertJob, spec: Spec, signal: AbortSignal): Promise<void> {
    let inserted = false
    try {
      const convKey = await this.keyFor(job, spec)

      // Dedup: gleiche Quelle, gleicher Fit, gleiche Auflösung, gleicher Look, gleiche Lautheit
      // (unverändert: gleiche Quelle).
      const existing = findByConvKey(convKey)
      if (existing) {
        this.update(job, { status: 'done', progress: 1, mediaId: existing.id })
        return
      }

      const made = await this.make(job, spec, (ext) => mediaFilePath(`${job.id}${ext}`), signal)
      if (!made || this.isCanceled(job)) return
      // eigener Suffix -> kollidiert nicht mit der gebackenen Bild-Datei (${id}.jpg)
      const thumbName = `${job.id}_thumb.jpg`
      const thumbOk = await this.thumbnail(job, made.output, mediaFilePath(thumbName), made, signal)
      if (this.isCanceled(job)) return

      const sizeBytes = (() => {
        try {
          return statSync(made.output).size
        } catch {
          return 0
        }
      })()

      // Rückversicherung: kam derselbe Stand doch inzwischen in die Bibliothek, diesen
      // übernehmen statt an UNIQUE zu scheitern und verwaiste Dateien zu hinterlassen
      const late = findByConvKey(convKey)
      if (late) {
        this.removeOutputs(job.id)
        this.update(job, { status: 'done', progress: 1, mediaId: late.id })
        this.librarySink()
        return
      }
      const item = insertMedia({
        id: job.id,
        kind: made.kind,
        title: job.title,
        originalName: basename(job.sourcePath),
        storedName: basename(made.output),
        thumbName: thumbOk ? thumbName : null,
        width: made.width,
        height: made.height,
        durationSec: made.durationSec,
        fitMode: spec.fit,
        hasAudio: made.hasAudio,
        convKey,
        sizeBytes,
        sourcePath: job.sourcePath
      })
      inserted = true
      this.update(job, { status: 'done', progress: 1, mediaId: item.id })
      this.librarySink()
    } catch (err) {
      // erst jetzt ist ffmpeg beendet -> Reste sicher löschbar (Windows sperrt offene Dateien).
      // Auch nach einem Fehler: Die Dateien gehören nur diesem Auftrag, ohne Bibliothekseintrag
      // blieben sie sonst verwaist im Medienordner liegen. Mit Eintrag gehören sie der Bibliothek.
      if (!inserted) this.removeOutputs(job.id)
      this.fail(job, err)
    }
  }

  /** Mögliche Endungen der Dateien eines Mediums (gebacken oder unverändert kopiert) */
  private static readonly EXTS = [...new Set(['.mp4', '.jpg', ...DIRECT_EXTENSIONS])]

  private cleanupReconvertTmp(id: string): void {
    const names = [...ConvertManager.EXTS.map((e) => `${id}__re${e}`), `${id}__re_thumb.jpg`]
    for (const name of names) {
      try {
        const f = mediaFilePath(name)
        if (existsSync(f)) rmSync(f)
      } catch {
        // ignorieren
      }
    }
  }

  // Neu-Konvertierung eines vorhandenen Mediums (gleiche id). In Temp-Dateien
  // konvertieren, dann die alten ersetzen -> die laufende Wiedergabe bricht nicht ab.
  private async runReconvert(
    job: ConvertJob,
    spec: Spec,
    id: string,
    signal: AbortSignal
  ): Promise<void> {
    try {
      // Inzwischen entfernt – etwa als Dublette, weil ein anderes Medium eben auf denselben
      // Stand gebacken wurde (zwei Lautheits-/Blur-Fassungen desselben Clips): nichts tun.
      // Sonst hielte dieser Auftrag seinerseits das neu gebackene Medium für die Dublette
      // und löschte es – am Ende wären beide weg.
      const before = getMedia(id)
      if (!before) {
        this.update(job, { status: 'done', progress: 1, mediaId: null })
        return
      }
      const convKey = await this.keyFor(job, spec)
      const collision = findByConvKey(convKey)
      if (collision && collision.id === id) {
        this.update(job, { status: 'done', progress: 1, mediaId: id }) // bereits in dieser Auflösung
        return
      }
      if (collision && collision.id !== id) deleteMedia(collision.id) // Duplikat -> UNIQUE frei

      const tmpThumb = mediaFilePath(`${id}__re_thumb.jpg`)
      const made = await this.make(job, spec, (ext) => mediaFilePath(`${id}__re${ext}`), signal)
      if (!made || this.isCanceled(job)) return this.cleanupReconvertTmp(id)
      // Art bleibt (Bild bleibt Bild, Video bleibt Video), sonst passte die Playlist nicht – z.B.
      // ein früher als Video übernommenes Einzelbild-GIF, das jetzt als Standbild gilt
      if (made.kind !== before.kind) {
        throw new Error(
          'Art des Mediums hat sich geändert – bitte aus der Bibliothek entfernen und neu importieren'
        )
      }
      const thumbOk = await this.thumbnail(job, made.output, tmpThumb, made, signal)
      if (this.isCanceled(job)) return this.cleanupReconvertTmp(id)

      // Rückversicherung wie beim Import: UNIQUE erst prüfen, dann Dateien tauschen – sonst
      // passten die Dateien danach nicht mehr zum Bibliothekseintrag
      const late = findByConvKey(convKey)
      if (late && late.id !== id) deleteMedia(late.id)

      // Dateien tauschen; die Endung kann wechseln (unverändert .mov <-> gebacken .mp4)
      const oldStored = storedNameOf(id)
      const finalName = `${id}${made.ext}`
      const finalStored = mediaFilePath(finalName)
      const finalThumb = mediaFilePath(`${id}_thumb.jpg`)
      try {
        if (existsSync(finalStored)) rmSync(finalStored)
      } catch {
        // ignorieren
      }
      renameSync(made.output, finalStored)
      if (oldStored && oldStored !== finalName) {
        try {
          const old = mediaFilePath(oldStored)
          if (existsSync(old)) rmSync(old)
        } catch {
          // ignorieren (z.B. unter Windows noch geöffnet)
        }
      }
      if (thumbOk) {
        try {
          if (existsSync(finalThumb)) rmSync(finalThumb)
        } catch {
          // ignorieren
        }
        renameSync(tmpThumb, finalThumb)
      }

      const sizeBytes = (() => {
        try {
          return statSync(finalStored).size
        } catch {
          return 0
        }
      })()

      updateMediaConversion(id, {
        width: made.width,
        height: made.height,
        durationSec: made.durationSec,
        fitMode: spec.fit,
        hasAudio: made.hasAudio,
        convKey,
        sizeBytes,
        thumbName: existsSync(finalThumb) ? `${id}_thumb.jpg` : null,
        // Namens-Zusatz an das tatsächliche Ergebnis anpassen (Original/Scale/Fit).
        title: job.title,
        ...(oldStored !== finalName ? { storedName: finalName } : {})
      })
      this.update(job, { status: 'done', progress: 1, mediaId: id })
      this.librarySink()
    } catch (err) {
      this.cleanupReconvertTmp(id)
      this.fail(job, err)
    }
  }

  // unfertige Ausgaben aufräumen (ein noch laufender Import räumt nach Prozessende nach)
  protected onCanceled(id: string): void {
    this.removeOutputs(id)
  }

  private removeOutputs(id: string): void {
    for (const name of [...ConvertManager.EXTS.map((e) => `${id}${e}`), `${id}_thumb.jpg`]) {
      try {
        const f = mediaFilePath(name)
        if (existsSync(f)) rmSync(f)
      } catch {
        // ignorieren (z.B. unter Windows noch geöffnet)
      }
    }
  }

  /**
   * Eigenes Idle-Medium (Bild/Video) genau wie Bibliotheks-Medien auf die Wand-
   * Auflösung backen (Fit) und nach H.264/MP4 bzw. JPG konvertieren -> spielt auf
   * der Ausgabe sauber und formatfüllend. Legt KEINEN DB-Eintrag an, nur die Datei.
   */
  async convertIdle(sourcePath: string): Promise<{ storedName: string; kind: 'image' | 'video' }> {
    const s = getSettings().player
    const spec: Spec = {
      fit: s.defaultFit,
      width: Math.max(2, Math.round(s.wallWidth)),
      height: Math.max(2, Math.round(s.wallHeight)),
      ...currentBlur(),
      loudnorm: currentLoudnorm()
    }
    const p = await prepare(sourcePath, kindOf(sourcePath), spec)
    const kind = p.kind === 'image' ? 'image' : 'video'
    const storedName = `__idle-${Date.now()}${storedExtFor(p.kind)}`
    const output = mediaFilePath(storedName)
    const encoder =
      kind === 'image' || p.plan.video?.copy
        ? undefined
        : await resolveEncoder(getSettings().encoder)
    const loudness = await measureLoudness(p.plan, sourcePath)
    const run = (enc: string | undefined): Promise<void> =>
      runFfmpeg(
        buildConvertArgs(p.plan, p.options, { input: sourcePath, output, encoder: enc, loudness })
      )
    if (encoder) await encodeWithFallback(encoder, CPU_ENCODERS.h264, (e) => run(e.id))
    else await run(undefined)
    return { storedName, kind }
  }
}

export const convertManager = new ConvertManager()

// Geänderte Parallelität sofort anwenden (auch auf schon wartende Importe)
onSettingsChange((s) => jobQueue.setLimit('player', s.player.importConcurrency ?? 2))
