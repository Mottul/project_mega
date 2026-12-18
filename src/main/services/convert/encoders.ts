// Encoder für den gemeinsamen Konvertierungs-Kern (Video-Konverter und Player-Import).
// H.264 und H.265 können statt auf der CPU auf der GPU laufen (NVIDIA NVENC, Intel Quick
// Sync, AMD AMF, Apple VideoToolbox), ProRes auf dem Mac über VideoToolbox. GPU-Encoder
// werden erkannt UND per Mini-Probelauf VALIDIERT – im Build vorhanden heißt nicht, dass die
// passende Hardware da ist. Ohne GPU geht alles auf der CPU weiter; scheitert eine GPU erst
// mitten im Auftrag (Treiber, Sitzungslimit), wiederholt encodeWithFallback ihn auf der CPU.
// Scheitert ein Probelauf, steht der Grund im Protokoll (probelaufGrund.ts) – ein zu alter
// NVIDIA-Treiber auch in der Anzeige der App (Dialog „Programme“).

import { execFile, spawn } from 'node:child_process'
import { join } from 'node:path'
import { promisify } from 'node:util'
import type {
  ConvertQuality,
  ConverterEncoderStatus,
  EncoderInfo,
  EncoderModus,
  PlayerEncoderStatus,
  UnusableEncoder
} from '@shared/types'
import {
  CPU_ENCODERS,
  PRORES_FAST,
  encoderGrund,
  pickEncoder,
  type EncoderFamily
} from '@shared/encoderChoice'
import { binaryVersion } from '../binaryVersion'
import { logLine } from '../log'
import { ffmpegBinPath } from '../ffmpeg/ffmpegPath'
import { nvencApiFehler, probelaufGrund, treiberVersion } from './probelaufGrund'
import { FfmpegCanceledError } from './runFfmpeg'

export { CPU_ENCODERS, PRORES_FAST, pickEncoder, type EncoderFamily }

const pexecFile = promisify(execFile)

/** Hardware-Kandidaten je Plattform, bester zuerst. */
export function hardwareCandidates(
  family: EncoderFamily,
  platform: NodeJS.Platform = process.platform
): EncoderInfo[] {
  if (family === 'prores') {
    return platform === 'darwin'
      ? [{ id: 'prores_videotoolbox', label: 'Apple VideoToolbox (Hardware)', hardware: true }]
      : []
  }
  const gpu = (suffix: string, label: string): EncoderInfo => ({
    id: `${family}_${suffix}`,
    label,
    hardware: true
  })
  const nvenc = gpu('nvenc', 'NVIDIA NVENC (GPU)')
  const qsv = gpu('qsv', 'Intel Quick Sync (GPU)')
  const amf = gpu('amf', 'AMD AMF (GPU)')
  const vt = gpu('videotoolbox', 'Apple VideoToolbox (GPU)')
  if (platform === 'darwin') return [vt]
  if (platform === 'win32') return [nvenc, amf, qsv]
  return [nvenc, qsv] // Linux (VAAPI bewusst nicht: braucht Geräte-Setup)
}

/** H.264 für USB-/LED-Player: festes Level und Bitraten-Deckel. */
export interface H264Compat {
  level: string // '4.1' … '5.2'
  maxrate: string // '60M'
  bufsize: string // '120M'
}

/** nv12 für Quick Sync (interner Hardware-Pixelpfad), sonst das Format des Plans. */
export function encoderPixFmt(encoder: string, planned: string): string {
  return encoder.endsWith('_qsv') ? 'nv12' : planned
}

// Qualitätsstufen der GPU-Encoder; „standard“ = die bewährten Werte des Player-Imports.
// NVENC/QSV/AMF: kleiner = besser (H.265 je 2 Stufen höher, wie bei x264/x265);
// VideoToolbox: 0–100, größer = besser.
const GPU_QUALITY: Record<'nvenc' | 'qsv' | 'amf' | 'vt', Record<ConvertQuality, number>> = {
  nvenc: { high: 19, standard: 23, small: 28 },
  qsv: { high: 19, standard: 23, small: 28 },
  amf: { high: 18, standard: 22, small: 27 },
  vt: { high: 65, standard: 55, small: 45 }
}

function halfRate(rate: string): string {
  const m = /^(\d+(?:\.\d+)?)([kKmM]?)$/.exec(rate)
  return m ? `${Math.max(1, Math.round(Number(m[1]) / 2))}${m[2]}` : rate
}

/**
 * Ausgabe-Argumente eines Hardware-Encoders. Mit `compat` (nur H.264): festes Level und
 * Bitraten-Deckel für USB-/LED-Player – qualitätsbasierte Modi kennen keinen Deckel,
 * deshalb dort ein Spitzen-begrenzter VBR-Modus.
 *
 * Allgemeine Encoder-Optionen (global_quality, level, maxrate, bufsize, g) IMMER mit `:v`:
 * Ohne gelten sie für jeden Encoder des Laufs, auch für den Ton. Der AAC-Encoder schaltet bei
 * global_quality auf Qualitätsstufen um und ignoriert -b:a – mit Quick Sync kamen 45–79 statt
 * 192 kbit/s heraus (Oktober 2026). Encoder-eigene Optionen (cq, rc, qp_i …) betrifft das nicht.
 */
export function hardwareEncoderArgs(
  encoder: string,
  quality: ConvertQuality = 'standard',
  compat?: H264Compat
): string[] {
  const hevc = encoder.startsWith('hevc_')
  const off = hevc ? 2 : 0
  if (encoder === 'prores_videotoolbox') return ['-c:v', encoder]
  if (encoder.endsWith('_nvenc')) {
    const q = GPU_QUALITY.nvenc[quality] + off
    const args = ['-c:v', encoder, '-preset', 'p5', '-rc', 'vbr', '-cq', String(q), '-b:v', '0']
    if (compat) {
      args.push('-maxrate:v', compat.maxrate, '-bufsize:v', compat.bufsize)
      args.push('-profile:v', 'high', '-level:v', compat.level)
    }
    return args
  }
  if (encoder.endsWith('_qsv')) {
    if (compat) {
      return [
        '-c:v',
        encoder,
        '-profile:v',
        'high',
        '-level:v',
        compat.level.replace('.', ''),
        '-b:v',
        halfRate(compat.maxrate),
        '-maxrate:v',
        compat.maxrate,
        '-bufsize:v',
        compat.bufsize
      ]
    }
    return ['-c:v', encoder, '-global_quality:v', String(GPU_QUALITY.qsv[quality] + off)]
  }
  if (encoder.endsWith('_amf')) {
    if (compat) {
      return [
        '-c:v',
        encoder,
        '-quality',
        'balanced',
        '-rc',
        'vbr_peak',
        '-b:v',
        halfRate(compat.maxrate),
        '-maxrate:v',
        compat.maxrate,
        '-bufsize:v',
        compat.bufsize,
        '-profile:v',
        'high',
        '-level:v',
        compat.level
      ]
    }
    const q = String(GPU_QUALITY.amf[quality] + off)
    return ['-c:v', encoder, '-quality', 'balanced', '-rc', 'cqp', '-qp_i', q, '-qp_p', q]
  }
  if (encoder.endsWith('_videotoolbox')) {
    // ohne Level-/Deckel-Variante: USB-/LED-Player bekommen hier die CPU (compat=false)
    return ['-c:v', encoder, '-q:v', String(GPU_QUALITY.vt[quality])]
  }
  return ['-c:v', encoder]
}

/* ----------------------------- Probelauf + Cache ----------------------------- */

const TEST_COMPAT: H264Compat = { level: '4.2', maxrate: '60M', bufsize: '120M' }
const TEST_PIXFMT: Record<EncoderFamily, string> = {
  h264: 'yuv420p',
  hevc: 'yuv420p',
  prores: 'yuv422p10le'
}

interface Probe {
  ok: boolean
  /** Fehlerausgabe (`-v error`), gekürzt – daraus der Grund eines Fehlschlags */
  stderr: string
}

const MAX_STDERR = 16 * 1024

function runProbe(args: string[]): Promise<Probe> {
  return new Promise((resolve) => {
    // Bytes sammeln und erst am Ende lesen: ein Zeichen auf der Grenze zweier Blöcke (Pfad mit
    // Umlaut) würde blockweise gelesen zu zwei Ersatzzeichen
    const chunks: Buffer[] = []
    let size = 0
    const proc = spawn(ffmpegBinPath('ffmpeg'), args, { windowsHide: true })
    proc.stderr?.on('data', (c: Buffer) => {
      if (size >= MAX_STDERR) return
      chunks.push(c)
      size += c.length
    })
    proc.on('error', (err) => resolve({ ok: false, stderr: err.message }))
    proc.on('close', (code) =>
      resolve({ ok: code === 0, stderr: Buffer.concat(chunks).toString('utf8') })
    )
  })
}

/** Installierter NVIDIA-Treiber (nvidia-smi liegt beim Treiber), null = unbekannt. */
async function nvidiaTreiber(): Promise<string | null> {
  const bin =
    process.platform === 'win32'
      ? join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'nvidia-smi.exe')
      : 'nvidia-smi'
  const args = ['--query-gpu=driver_version', '--format=csv,noheader']
  return treiberVersion(await binaryVersion(bin, args, { timeoutMs: 5000 }))
}

/** Gescheiterter Probelauf -> Eintrag mit Grund; den Treiber fragt nur der NVENC-Fall ab. */
async function unusableEntry(enc: EncoderInfo, stderr: string): Promise<UnusableEncoder> {
  const treiber = nvencApiFehler(stderr) ? await nvidiaTreiber() : null
  const grund = probelaufGrund(enc.id, stderr, treiber)
  return {
    id: enc.id,
    label: enc.label,
    reason: grund?.text ?? null,
    driverTooOld: grund?.treiberZuAlt ?? false
  }
}

/** Mini-Probelauf (1 Bild, 256×256) -> läuft der Encoder auf DIESER Hardware wirklich? */
function testEncode(enc: EncoderInfo, family: EncoderFamily, compat?: H264Compat): Promise<Probe> {
  const pf = encoderPixFmt(enc.id, TEST_PIXFMT[family])
  const encArgs =
    family === 'prores'
      ? [...hardwareEncoderArgs(enc.id), '-profile:v', '2']
      : hardwareEncoderArgs(enc.id, 'standard', compat)
  return runProbe([
    '-hide_banner',
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    'color=c=black:s=256x256:r=25',
    '-frames:v',
    '1',
    '-vf',
    `format=${pf}`,
    ...encArgs,
    '-f',
    'null',
    '-'
  ])
}

interface Listing {
  ok: boolean
  version: string | null
  error?: string
  present: (id: string) => boolean
}

let listingPromise: Promise<Listing> | null = null
function encoderListing(force: boolean): Promise<Listing> {
  if (!listingPromise || force) {
    listingPromise = (async () => {
      const ffmpeg = ffmpegBinPath('ffmpeg')
      try {
        const { stdout } = await pexecFile(ffmpeg, ['-hide_banner', '-encoders'], {
          maxBuffer: 8 * 1024 * 1024
        })
        let version: string | null = null
        try {
          const v = await pexecFile(ffmpeg, ['-version'], { maxBuffer: 1024 * 1024 })
          version = v.stdout.split('\n')[0]?.trim() ?? null
        } catch {
          // Version optional
        }
        const present = (id: string): boolean =>
          new RegExp(`^\\s*[A-Z.]{6}\\s+${id}\\b`, 'm').test(stdout)
        return { ok: true, version, present }
      } catch (err) {
        listingPromise = null // ffmpeg kann nachträglich bereitgestellt werden
        return {
          ok: false,
          version: null,
          error: err instanceof Error ? err.message : String(err),
          present: () => false
        }
      }
    })()
  }
  return listingPromise
}

interface FamilyResult {
  /** funktionierende GPU-Encoder zuerst, dann CPU */
  available: EncoderInfo[]
  /** GPU-Encoder des Builds, deren Probelauf scheiterte */
  unusable: UnusableEncoder[]
}

const familyCache = new Map<EncoderFamily, Promise<FamilyResult>>()

/** Geprüfte Encoder einer Familie. */
function detectFamily(family: EncoderFamily, force = false): Promise<FamilyResult> {
  const cached = familyCache.get(family)
  if (cached && !force) return cached
  const p = (async () => {
    const listing = await encoderListing(force)
    const available: EncoderInfo[] = []
    const unusable: UnusableEncoder[] = []
    for (const cand of hardwareCandidates(family)) {
      if (!listing.present(cand.id)) continue
      const probe = await testEncode(cand, family)
      if (!probe.ok) {
        const u = await unusableEntry(cand, probe.stderr)
        unusable.push(u)
        logLine(`[encoder] Probelauf ${cand.id}: nicht nutzbar${u.reason ? ` – ${u.reason}` : ''}`)
        continue
      }
      const compat =
        family === 'h264' && !cand.id.endsWith('_videotoolbox')
          ? (await testEncode(cand, family, TEST_COMPAT)).ok
          : false
      logLine(
        `[encoder] Probelauf ${cand.id}: OK${family === 'h264' ? ` (USB-/LED-Grenzen: ${compat ? 'ja' : 'nein'})` : ''}`
      )
      available.push(family === 'h264' ? { ...cand, compat } : cand)
    }
    if (family === 'prores') available.push(PRORES_FAST)
    available.push(CPU_ENCODERS[family])
    if (!listing.ok) familyCache.delete(family)
    return { available, unusable }
  })()
  familyCache.set(family, p)
  return p
}

/** Alle Familien für den Video-Konverter (gecacht; der erste Aufruf macht die Probeläufe). */
export async function detectConverterEncoders(force = false): Promise<ConverterEncoderStatus> {
  return {
    h264: (await detectFamily('h264', force)).available,
    hevc: (await detectFamily('hevc', force)).available,
    prores: (await detectFamily('prores', force)).available
  }
}

export async function resolveConverterEncoder(
  family: EncoderFamily,
  mode: 'auto' | 'cpu',
  need: { alpha?: boolean; compat?: boolean } = {}
): Promise<EncoderInfo> {
  return pickEncoder((await detectFamily(family)).available, family, mode, need)
}

/**
 * Mit dem gewählten Encoder kodieren; scheitert ein Hardware-Encoder (Treiber, Sitzungslimit
 * der GPU bei mehreren parallelen Aufträgen …), EINMAL mit dem CPU-Encoder wiederholen.
 * Abbrechen durch den Nutzer wird durchgereicht. Liefert den tatsächlich genutzten Encoder.
 */
export async function encodeWithFallback(
  primary: EncoderInfo,
  cpu: EncoderInfo,
  run: (encoder: EncoderInfo) => Promise<void>,
  onFallback?: (err: unknown) => void
): Promise<EncoderInfo> {
  try {
    await run(primary)
    return primary
  } catch (err) {
    if (err instanceof FfmpegCanceledError || !primary.hardware || primary.id === cpu.id) throw err
    logLine(
      `[encoder] ${primary.id} fehlgeschlagen, wiederhole auf der CPU:`,
      err instanceof Error ? err.message : String(err)
    )
    onFallback?.(err)
    await run(cpu)
    return cpu
  }
}

/* ------------------------------ Player (H.264) ------------------------------ */

/** Erkennt + validiert die H.264-Encoder (Player-Einstellung „Encoder“). */
export async function detectEncoders(force = false): Promise<PlayerEncoderStatus> {
  const listing = await encoderListing(force)
  if (!listing.ok) {
    return {
      ffmpegFound: false,
      version: null,
      available: [],
      recommended: CPU_ENCODERS.h264.id,
      unusable: [],
      error: listing.error
    }
  }
  const { available, unusable } = await detectFamily('h264', force)
  return {
    ffmpegFound: true,
    version: listing.version,
    available,
    recommended: available[0]?.id ?? CPU_ENCODERS.h264.id,
    unusable
  }
}

/** Encoder-Wahl der App -> tatsächlich zu nutzender, geprüfter H.264-Encoder (Player-Import,
 *  Stream). Einen bestimmten Encoder wählt seit B35 niemand mehr: Automatisch ist der schnellste
 *  geprüfte, und scheitert er, wiederholt encodeWithFallback auf der CPU. */
export async function resolveEncoder(modus: EncoderModus): Promise<EncoderInfo> {
  return (await encoderWahl(modus)).encoder
}

/** Wie resolveEncoder, dazu der Grund fürs Protokoll (Player-Import, Stream – ST9). */
export async function encoderWahl(
  modus: EncoderModus
): Promise<{ encoder: EncoderInfo; grund: string }> {
  if (modus === 'cpu') {
    return { encoder: CPU_ENCODERS.h264, grund: encoderGrund(CPU_ENCODERS.h264, [], { modus }) }
  }
  const { available } = await detectEncoders()
  const encoder = available[0] ?? CPU_ENCODERS.h264
  return { encoder, grund: encoderGrund(encoder, available, { modus }) }
}
