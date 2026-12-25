// Labortest des Player-Imports: Quellen per lavfi, dann genau der Plan und die Argumente des
// Imports (playerOptions -> planConversion -> buildConvertArgs) mit dem gebündelten ffmpeg –
// je Encoder, den dieser Rechner hat (der Import nimmt bevorzugt die GPU). Geprüft wird das
// Bild selbst: Die Quelle ist einfarbig magenta, also darf im Ergebnis nirgends Grün stehen
// (Grün = Nullen in YUV, typisch für nicht beschriebene Bildbereiche). Dazu der Weg Konverter
// (Laptop-Playout) -> Import: nur umverpacken, und der Ton behält seine 192 kbit/s. Und „Unverändert“
// mit Ton, den der Player nicht spielt: Das Bild ist danach Bit für Bit dasselbe.
// Ohne gebündeltes ffmpeg (CI, frischer Checkout ohne `npm run ff:fetch`) übersprungen.

import { existsSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { planConversion } from '@shared/convertPlan'
import type { MediaInfo } from '@shared/types'
import { laborLauf } from './laborLauf'

// args/capabilities ziehen über ffmpegPath nur `electron` (app) herein
vi.mock('electron', () => ({
  app: { getPath: () => tmpdir(), isPackaged: false, getAppPath: () => process.cwd() }
}))
vi.mock('../log', () => ({ logLine: () => {} }))

const { buildConvertArgs } = await import('./args')
const { capabilitiesFrom, parseEncoderNames, parseFilterNames } = await import('./capabilities')
const { parseMediaInfo } = await import('../ffmpeg/mediaInfoParse')
const { audioOnlyOptions, directAudio, directPlayProblem, playerOptions } =
  await import('../player/playerPlan')
const { probeMediaInfo } = await import('../ffmpeg/mediaInfo')
const { DEFAULT_OPTIONS, presetOptions } = await import('@renderer/tools/hap-converter/presets')

/** Analyse wie in der App (mit Tiefenanalyse: Halbbilder, GOP) */
async function deepInfo(path: string): Promise<MediaInfo> {
  const res = await probeMediaInfo(path, { deep: true })
  if (!res.ok) throw new Error(res.error)
  return res.info
}

const osDir = { win32: 'win', darwin: 'mac' }[process.platform as string] ?? 'linux'
const exe = (n: string): string =>
  join(process.cwd(), 'resources', 'ffmpeg', osDir, process.platform === 'win32' ? `${n}.exe` : n)
const FF = exe('ffmpeg')
const FP = exe('ffprobe')
const have = existsSync(FF) && existsSync(FP)
const dir = have ? mkdtempSync(join(tmpdir(), 'player-lab-')) : ''
afterAll(() => {
  if (dir && process.env.PLAYER_LAB_KEEP) console.log('Labordateien:', dir)
  else if (dir) rmSync(dir, { recursive: true, force: true })
})

const ff = (args: string[]): Buffer => laborLauf(FF, ['-hide_banner', '-v', 'error', ...args])

function info(path: string): MediaInfo {
  const json = JSON.parse(
    laborLauf(FP, [
      ...['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', path]
    ]).toString()
  )
  const st = statSync(path)
  return parseMediaInfo(json, { path, sizeBytes: st.size, modifiedMs: st.mtimeMs })
}

const caps = have
  ? capabilitiesFrom(
      parseEncoderNames(ff(['-encoders']).toString()),
      parseFilterNames(ff(['-filters']).toString()),
      null
    )
  : null

/** Encoder, die hier wirklich laufen (Probelauf wie in convert/encoders.ts) */
const encoders: string[] = !have
  ? []
  : ['libx264', 'h264_nvenc', 'h264_qsv', 'h264_amf'].filter((e) => {
      try {
        ff(['-f', 'lavfi', '-i', 'color=c=black:s=256x256:d=0.1', '-c:v', e, '-f', 'null', '-'])
        return true
      } catch {
        return false
      }
    })

/** Einfarbige Quelle (magenta), 1 s, mit Ton */
function source(name: string, w: number, h: number): string {
  const out = join(dir, `${name}.mp4`)
  ff([
    ...['-f', 'lavfi', '-i', `color=c=0xc040c0:s=${w}x${h}:r=25:d=1`],
    ...['-f', 'lavfi', '-i', 'sine=frequency=440:duration=1'],
    ...['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', '-y', out]
  ])
  return out
}

/** RGB eines Bildes (0,5 s) und die Stellen, an denen Grün steht */
function greenColumns(file: string, w: number, h: number): number[] {
  const rgb = ff([
    '-ss',
    '0.5',
    '-i',
    file,
    '-frames:v',
    '1',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgb24',
    '-'
  ])
  const y = Math.floor(h / 2)
  const cols: number[] = []
  for (let x = 0; x < w; x += Math.max(1, Math.floor(w / 64))) {
    const i = (y * w + x) * 3
    const [r, g, b] = [rgb[i], rgb[i + 1], rgb[i + 2]]
    if (g > r + 40 && g > b + 40) cols.push(x)
  }
  return cols
}

/** Quelle -> Wand: schmaler (Ränder links/rechts), breiter (oben/unten), sehr breite LED-Wand */
const CASES = [
  { name: '4zu3', w: 1440, h: 1080, wall: { w: 1920, h: 1080 } },
  { name: 'hochkant', w: 1080, h: 1920, wall: { w: 1920, h: 1080 } },
  { name: 'vga', w: 640, h: 480, wall: { w: 3840, h: 1080 } },
  { name: '16zu9', w: 1920, h: 1080, wall: { w: 1280, h: 1024 } }
]

// Echte Kodierläufe: auf CI-Rechnern dauert einer leicht länger als die 5 s Vorgabe von Vitest
const LAB = { timeout: 120_000 }

describe.skipIf(!have)('Labor Player-Import: Blur-Rand', LAB, () => {
  for (const enc of encoders) {
    for (const c of CASES) {
      {
        const wall = c.wall
        it(`${enc}: ${c.name} ${c.w}×${c.h} auf ${wall.w}×${wall.h} – kein Grün im Bild`, () => {
          const src = source(c.name, c.w, c.h)
          const opts = playerOptions(
            'video',
            { fit: 'blur', width: wall.w, height: wall.h, blurStrength: 50, blurDarken: 0 },
            null
          )
          const planned = planConversion(info(src), opts, caps!)
          expect(planned.ok).toBe(true)
          if (!planned.ok) return
          const out = join(dir, `${enc}-${c.name}-${wall.w}x${wall.h}.mp4`)
          const args = buildConvertArgs(planned.plan, opts, {
            input: src,
            output: out,
            encoder: enc
          })
          ff(args.filter((a) => a !== '-hide_banner'))
          const res = info(out)
          expect([res.video[0]?.width, res.video[0]?.height]).toEqual([wall.w, wall.h])
          expect(greenColumns(out, wall.w, wall.h)).toEqual([])
        })
      }
    }
  }
})

describe.skipIf(!have)(
  'Labor: Video aus dem Konverter (Laptop-Playout) beim Player-Import',
  LAB,
  () => {
    for (const enc of encoders) {
      it(`${enc}: gleiche Größe wie die Wand -> nur umverpacken, kein zweites Kodieren`, async () => {
        // Kameradatei, die der Konverter neu kodiert (MPEG-2 mit PCM-Ton)
        const cam = join(dir, `kamera-${enc}.mov`)
        ff([
          ...['-f', 'lavfi', '-i', 'testsrc2=s=1920x1080:r=25:d=3'],
          ...['-f', 'lavfi', '-i', 'sine=frequency=440:duration=3:sample_rate=48000'],
          ...['-c:v', 'mpeg2video', '-q:v', '4', '-c:a', 'pcm_s16le', '-shortest', '-y', cam]
        ])
        const conv = presetOptions('laptop', DEFAULT_OPTIONS)
        const cp = planConversion(await deepInfo(cam), conv, caps!)
        expect(cp.ok).toBe(true)
        if (!cp.ok) return
        const laptop = join(dir, `laptop-${enc}.mp4`)
        const cargs = buildConvertArgs(cp.plan, conv, { input: cam, output: laptop, encoder: enc })
        ff(cargs.filter((a) => a !== '-hide_banner'))
        // Ton wie geplant mit 192 kbit/s – Bild-Optionen ohne :v (Quick Sync: global_quality)
        // schalteten den AAC-Encoder auf Qualitätsstufen und drückten ihn auf 45–79 kbit/s
        const audioRate = info(laptop).audio[0]?.bitRate ?? 0
        expect(audioRate, `Ton ${audioRate} bit/s`).toBeGreaterThan(150_000)

        const opts = playerOptions(
          'video',
          { fit: 'blur', width: 1920, height: 1080, blurStrength: 50, blurDarken: 0 },
          null
        )
        const pp = planConversion(await deepInfo(laptop), opts, caps!)
        expect(pp.ok).toBe(true)
        if (!pp.ok) return
        expect(
          { video: pp.plan.video?.copy, audio: pp.plan.audio?.codec },
          `Schritte: ${pp.plan.steps.join(' | ')} – Filter: ${pp.plan.video?.filters.join(',')}`
        ).toEqual({ video: true, audio: 'copy' })
      })
    }
  }
)

describe.skipIf(!have)('Labor „Unverändert“: nur der Ton wird umgerechnet (B57)', LAB, () => {
  /** Prüfsumme der Videopakete, wie sie in der Datei stehen */
  const bildSumme = (path: string): string =>
    ff(['-i', path, '-map', '0:v:0', '-c', 'copy', '-f', 'md5', '-']).toString().trim()
  /** Anfang und Länge des hörbaren Tons (die Quelle beginnt und endet mit Stille) */
  const tonLage = (path: string): number[] => {
    const pcm = ff([
      ...['-i', path, '-map', '0:a:0', '-af', 'aresample=48000:async=1:first_pts=0'],
      ...['-ac', '1', '-f', 's16le', '-']
    ])
    const laut: number[] = []
    for (let i = 0; i < pcm.length / 2; i++)
      if (Math.abs(pcm.readInt16LE(i * 2)) > 1000) laut.push(i / 48000)
    return [laut[0], laut[laut.length - 1]]
  }

  // Der Ton der Quellen ist Absicht: ein reiner Ton, mono, davor und danach völlige Stille. Daran
  // rechnete der AAC-Encoder von ffmpeg 9.1 (bis 0.2.4 am Mac) endlos, sobald der Ton unverändert
  // ankam – also aus Apple Lossless, nicht aus AC-3 (B59).
  // Die Quelle für AV1 schreibt, was der Build hat: Dem ffmpeg am Mac (evermeet) fehlt SVT-AV1
  const svt = have && ff(['-encoders']).toString().includes('libsvtav1')
  const av1 = svt
    ? ['-c:v', 'libsvtav1', '-preset', '12']
    : ['-c:v', 'libaom-av1', '-usage', 'realtime', '-cpu-used', '8']

  it.each([
    // B-Bilder, wie Kameras und Handys sie schreiben: Das erste Bild ist nicht das erste Paket
    ['H.264, hochkant gehalten', 'mov', 'ac3', ['-c:v', 'libx264', '-bf', '2'], 90],
    ['H.265 als hvc1', 'mov', 'alac', ['-c:v', 'libx265', '-tag:v', 'hvc1'], 0],
    ['VP9', 'mp4', 'eac3', ['-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8'], 0],
    ['AV1', 'mp4', 'ac3', av1, 0]
  ])(
    '%s: Bild Bit für Bit, Ton AAC, gleich lang und an derselben Stelle',
    async (name, ext, ton, codec, drehung) => {
      const roh = join(dir, `roh-${codec[1]}.${ext}`)
      const src = join(dir, `ton-${codec[1]}.${ext}`)
      ff([
        ...['-f', 'lavfi', '-i', 'testsrc2=s=320x180:r=25:d=4'],
        ...['-f', 'lavfi', '-i', 'sine=f=440:r=48000:d=2,adelay=1000:all=1,apad=whole_dur=4'],
        ...[...codec, '-pix_fmt', 'yuv420p', '-g', '25', '-aspect', '4:3'],
        ...['-c:a', ton, '-strict', '-2', '-y', roh]
      ])
      ff(['-display_rotation', String(-drehung), '-i', roh, '-c', 'copy', '-y', src])
      const vorher = await deepInfo(src)
      expect(vorher.video[0].rotation ?? 0, name).toBe(drehung)
      expect(directPlayProblem(vorher, src, 'win32')).toBeNull()
      expect(directAudio(vorher)).toBe(false)

      const opts = audioOnlyOptions({
        ...{ fit: 'original', width: 1920, height: 1080, blurStrength: 50, blurDarken: 0 }
      })
      const p = planConversion(vorher, opts, caps!)
      if (!p.ok) throw new Error(p.error)
      const out = join(dir, `fertig-${codec[1]}.mp4`)
      ff(buildConvertArgs(p.plan, opts, { input: src, output: out }).slice(1))

      expect(bildSumme(out)).toBe(bildSumme(src))
      const nachher = await deepInfo(out)
      expect(nachher.audio.map((a) => a.codecName)).toEqual(['aac'])
      const bild = (i: MediaInfo): unknown => {
        const { codecName, fourcc, rotation, sar, displayWidth, displayHeight, frames } = i.video[0]
        return { codecName, fourcc, rotation, sar, displayWidth, displayHeight, frames }
      }
      expect(bild(nachher)).toEqual(bild(vorher))
      expect(nachher.durationSec).toBeCloseTo(vorher.durationSec ?? 0, 1)
      const [a, b] = [tonLage(src), tonLage(out)]
      expect(Math.abs(a[0] - b[0]), `Ton beginnt bei ${a[0]} statt ${b[0]} s`).toBeLessThan(0.01)
      expect(Math.abs(a[1] - b[1]), `Ton endet bei ${a[1]} statt ${b[1]} s`).toBeLessThan(0.01)
    }
  )
})
