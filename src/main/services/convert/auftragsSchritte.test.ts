// Jeder Schritt eines Auftrags nennt sich und zeigt seinen Fortschritt (B55): Player-Import und
// Video-Konverter von „Warteschlange“ bis „Fertig“. ffmpeg ist nachgestellt – es meldet 25 % und
// 90 % –, Bibliothek und Datenbank sind echt.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { audioTrack, mediaInfo, videoTrack } from '@renderer/tools/media-info/testFactory'
import { auftragsZustand } from '@shared/auftragsSchritt'
import type { ConverterEnqueueRequest, FitMode, MediaInfo } from '@shared/types'
import type { RunFfmpegOptions } from './runFfmpeg'

let ordner = ''
let info: MediaInfo
let lautheit = true

vi.mock('electron', () => ({ app: { getPath: () => ordner, isPackaged: false } }))
vi.mock('../log', () => ({ logLine: () => {} }))
vi.mock('../store', () => ({
  getSettings: () => ({
    player: { importConcurrency: 1, loudnormEnabled: lautheit },
    encoder: 'cpu'
  }),
  onSettingsChange: () => {}
}))
vi.mock('../ffmpeg/mediaInfo', async (original) => ({
  ...(await original<typeof import('../ffmpeg/mediaInfo')>()),
  probeMediaInfo: async () => ({ ok: true, info })
}))
vi.mock('./capabilities', () => ({
  getConvertCapabilities: async () => ({ tonemap: true, formats: { h264: true } })
}))
// Die Suche nach GPU-Encodern startet echte Probeläufe
vi.mock('./encoders', async (original) => {
  const echt = await original<typeof import('./encoders')>()
  return { ...echt, resolveConverterEncoder: async () => echt.CPU_ENCODERS.h264 }
})
/** Was loudnorm nach dem Messen auf stderr schreibt */
const GEMESSEN = `[Parsed_loudnorm_0 @ 0x1]
{
	"input_i" : "-27.60",
	"input_tp" : "-15.00",
	"input_lra" : "5.00",
	"input_thresh" : "-37.60",
	"output_i" : "-16.00",
	"output_tp" : "-1.50",
	"output_lra" : "5.00",
	"output_thresh" : "-26.00",
	"normalization_type" : "linear",
	"target_offset" : "0.00"
}`
vi.mock('./runFfmpeg', async (original) => ({
  ...(await original<typeof import('./runFfmpeg')>()),
  runFfmpeg: async (args: string[], opts: RunFfmpegOptions = {}) => {
    opts.onProgress?.(0.25)
    opts.onProgress?.(0.9)
    const ziel = args[args.length - 1]
    if (ziel !== '-') writeFileSync(ziel, 'fertig')
    opts.onStderr?.(GEMESSEN)
  }
}))

beforeEach(() => {
  ordner = mkdtempSync(join(tmpdir(), 'mottulbox-schritte-'))
  mkdirSync(join(ordner, 'player-media'), { recursive: true })
  lautheit = true
  info = mediaInfo({ video: [videoTrack({ width: 1280, displayWidth: 1280 })] })
  vi.resetModules()
})
afterEach(async () => {
  ;(await import('../db')).getDb().close() // Windows löscht keine offene Datenbank
  rmSync(ordner, { recursive: true, force: true })
})

/** Zustand in Worten und Balken in Prozent, jede Meldung; dieselbe zweimal hintereinander einmal */
type Meldung = [text: string, balken: number]
function mitschreiben(): {
  hoeren: (job: Parameters<typeof auftragsZustand>[0]) => void
  alles: Meldung[]
} {
  const alles: Meldung[] = []
  return {
    alles,
    hoeren: (job) => {
      const m: Meldung = [auftragsZustand(job), Math.round(job.progress * 100)]
      if (alles.at(-1)?.join() !== m.join()) alles.push(m)
    }
  }
}
const LAEUFT = (wort: string): Meldung[] => [
  [wort, 0],
  [`${wort} · 25 %`, 25],
  [`${wort} · 90 %`, 90]
]

async function importiere(fitMode: FitMode = 'bars', name = 'Clip.mp4'): Promise<Meldung[]> {
  const quelle = join(ordner, name)
  writeFileSync(quelle, 'Video')
  const { convertManager } = await import('../player/convertManager')
  const { hoeren, alles } = mitschreiben()
  convertManager.setSink(hoeren)
  convertManager.enqueue({ sources: [quelle], fitMode, wall: { width: 1920, height: 1080 } })
  await vi.waitFor(() => expect(['done', 'error']).toContain(convertManager.list()[0].status))
  expect(convertManager.list()[0].error).toBeUndefined()
  return alles
}

describe('Player-Import', () => {
  it('Lautheit an: erst messen, dann umrechnen, jeweils mit Prozent; beim Vorschaubild bleibt der Balken voll', async () => {
    expect(await importiere()).toEqual([
      ['Warteschlange', 0],
      ['Prüft die Datei', 0],
      ...LAEUFT('Misst die Lautheit'),
      ...LAEUFT('Rechnet um'),
      ['Vorschaubild', 100],
      ['Fertig', 100]
    ])
  })

  it('Lautheit aus: gleich umrechnen', async () => {
    lautheit = false
    expect(await importiere()).toEqual([
      ['Warteschlange', 0],
      ['Prüft die Datei', 0],
      ...LAEUFT('Rechnet um'),
      ['Vorschaubild', 100],
      ['Fertig', 100]
    ])
  })

  it('Bild in Wandgröße: kopieren – ist die Lautheit an, wird dabei der Ton gerechnet', async () => {
    info = mediaInfo()
    const mitTon = (await importiere()).map(([text]) => text)
    expect(mitTon).toContain('Rechnet den Ton um · 25 %')
    expect(mitTon.join()).not.toMatch(/Rechnet um|Kopiert/)
  })

  it('„Unverändert“: prüfen und kopieren', async () => {
    const texte = (await importiere('original')).map(([text]) => text)
    expect(texte.slice(0, 3)).toEqual(['Warteschlange', 'Prüft die Datei', 'Kopiert'])
    expect(texte.at(-1)).toBe('Fertig')
    expect(texte.join()).not.toMatch(/Rechnet|Misst/)
  })

  it('„Unverändert“ mit Dolby-Ton: Er wird umgerechnet, das Bild behält seine Größe (B57)', async () => {
    info = mediaInfo({
      video: [videoTrack({ width: 1280, height: 720, displayWidth: 1280, displayHeight: 720 })],
      audio: [audioTrack({ codecName: 'ac3', codec: 'AC-3' })]
    })
    expect(await importiere('original', 'Film.mov')).toEqual([
      ['Warteschlange', 0],
      ['Prüft die Datei', 0],
      // auch mit Lautheit an: „Unverändert“ gleicht sie nicht an
      ...LAEUFT('Rechnet den Ton um'),
      ['Vorschaubild', 100],
      ['Fertig', 100]
    ])
    const { getMedia, storedNameOf } = await import('../player/mediaLibrary')
    const { convertManager } = await import('../player/convertManager')
    const id = convertManager.list()[0].mediaId ?? ''
    expect(getMedia(id)).toMatchObject({
      title: 'Film · Ton umgerechnet',
      originalName: 'Film.mov',
      fitMode: 'original',
      width: 1280,
      height: 720,
      hasAudio: true
    })
    expect(storedNameOf(id)).toBe(`${id}.mp4`)
  })
})

describe('Video-Konverter', () => {
  it('nennt dieselben Schritte', async () => {
    const quelle = join(ordner, 'Clip.mp4')
    writeFileSync(quelle, 'Video')
    const { converterJobs } = await import('./converterJobs')
    const { hoeren, alles } = mitschreiben()
    converterJobs.setSink(hoeren)
    await converterJobs.enqueue({
      inputs: [quelle],
      outputDir: null,
      concurrency: 1,
      options: {
        format: 'h264',
        quality: 'standard',
        compat: false,
        keepAlpha: false,
        size: { mode: 'original' },
        fps: { mode: 'original' },
        deinterlace: true,
        toSdr: true,
        audio: 'auto',
        hapCompressor: 'snappy',
        hapChunks: { kind: 'auto' },
        loudnorm: { i: -16, tp: -1.5, lra: 11 }
      }
    } satisfies ConverterEnqueueRequest)
    await vi.waitFor(() => expect(['done', 'error']).toContain(converterJobs.list()[0].status))
    expect(converterJobs.list()[0].error).toBeUndefined()
    expect(alles).toEqual([
      ['Warteschlange', 0],
      ['Prüft die Datei', 0],
      ...LAEUFT('Misst die Lautheit'),
      ...LAEUFT('Rechnet um'),
      ['Fertig', 100]
    ])
  })
})
