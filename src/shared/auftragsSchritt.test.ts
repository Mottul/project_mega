import { describe, expect, it } from 'vitest'
import { audioTrack, mediaInfo, videoTrack } from '../renderer/src/tools/media-info/testFactory'
import { auftragsZustand, fortschrittUnbekannt, rechenSchritt } from './auftragsSchritt'
import { planConversion } from './convertPlan'
import type { AuftragsSchritt, ConvertOptions, ConvertStatus, JobStatus } from './types'

describe('auftragsZustand – dieselben Wörter am Rechner und am Handy (B55)', () => {
  // Record: Ein neuer Zustand oder Schritt ohne deutsches Wort fällt schon beim Typecheck auf
  const ruhe: Record<'queued' | 'done' | 'error' | 'canceled', string> = {
    queued: 'Warteschlange',
    done: 'Fertig',
    error: 'Fehler',
    canceled: 'Abgebrochen'
  }
  const arbeit: Record<AuftragsSchritt, string> = {
    pruefen: 'Prüft die Datei',
    messen: 'Misst die Lautheit · 45 %',
    umrechnen: 'Rechnet um · 45 %',
    ton: 'Rechnet den Ton um · 45 %',
    kopieren: 'Kopiert · 45 %',
    vorschaubild: 'Vorschaubild'
  }

  it.each(Object.entries(ruhe) as [keyof typeof ruhe, string][])('%s: „%s“', (status, wort) => {
    // der letzte Schritt steht noch am Auftrag, zählt aber nicht mehr
    expect(auftragsZustand({ status, schritt: 'umrechnen', progress: 0.45 })).toBe(wort)
  })

  it.each(Object.entries(arbeit) as [AuftragsSchritt, string][])('%s: „%s“', (schritt, wort) => {
    const progress = schritt === 'pruefen' ? 0 : schritt === 'vorschaubild' ? 1 : 0.454
    for (const status of ['probing', 'running', 'converting', 'thumbnail'] as (
      ConvertStatus | JobStatus
    )[])
      expect(auftragsZustand({ status, schritt, progress }), status).toBe(wort)
  })

  it('ohne bekannten Fortschritt keine Zahl – „0 %“ sähe aus, als hinge es', () => {
    expect(auftragsZustand({ status: 'converting', schritt: 'umrechnen', progress: 0 })).toBe(
      'Rechnet um'
    )
    // eben erst angefangen: Die Prüfung kommt immer zuerst
    expect(auftragsZustand({ status: 'probing', schritt: null, progress: 0 })).toBe(
      'Prüft die Datei'
    )
  })
})

describe('fortschrittUnbekannt – der Balken läuft durch', () => {
  it('sobald gearbeitet wird, bis die erste Zahl kommt; ein wartender steht leer da', () => {
    expect(fortschrittUnbekannt({ schritt: 'pruefen', progress: 0 })).toBe(true)
    expect(fortschrittUnbekannt({ schritt: 'messen', progress: 0 })).toBe(true)
    expect(fortschrittUnbekannt({ schritt: 'messen', progress: 0.01 })).toBe(false)
    expect(fortschrittUnbekannt({ schritt: 'vorschaubild', progress: 1 })).toBe(false)
    expect(fortschrittUnbekannt({ schritt: null, progress: 0 })).toBe(false)
  })
})

describe('rechenSchritt – was ffmpeg mit dem Plan wirklich tut', () => {
  const wand: ConvertOptions = {
    format: 'h264',
    quality: 'standard',
    compat: false,
    keepAlpha: false,
    size: { mode: 'exact', width: 1920, height: 1080, fit: 'blur' },
    fps: { mode: 'original' },
    deinterlace: true,
    toSdr: true,
    audio: 'auto',
    hapCompressor: 'snappy',
    hapChunks: { kind: 'auto' },
    allowCopy: true
  }
  const schritt = (
    video: Parameters<typeof videoTrack>[0],
    audio: Parameters<typeof audioTrack>[0] | null,
    opts: Partial<ConvertOptions> = {}
  ): AuftragsSchritt => {
    const p = planConversion(
      mediaInfo({ video: [videoTrack(video)], audio: audio ? [audioTrack(audio)] : [] }),
      { ...wand, ...opts },
      { tonemap: true }
    )
    if (!p.ok) throw new Error(p.error)
    return rechenSchritt(p.plan)
  }
  const aac = { codecName: 'aac', codec: 'AAC' }
  const loudnorm = { i: -16, tp: -1.5, lra: 11 }

  it('Bild muss umgerechnet werden: „Rechnet um“, egal was mit dem Ton ist', () => {
    expect(schritt({ width: 1280, height: 720 }, aac)).toBe('umrechnen')
    expect(schritt({ width: 1280, height: 720 }, null)).toBe('umrechnen')
  })

  it('Bild passt schon: „Kopiert“, solange auch der Ton nur übernommen wird', () => {
    expect(schritt({}, aac)).toBe('kopieren')
    expect(schritt({}, null)).toBe('kopieren')
  })

  it('Bild passt, der Ton nicht: „Rechnet den Ton um“ – PCM, oder die Lautheit wird angeglichen', () => {
    expect(schritt({}, { codecName: 'pcm_s16le', codec: 'PCM' })).toBe('ton')
    expect(schritt({}, aac, { loudnorm })).toBe('ton')
  })

  it('nur Ton (WAV aus dem Video-Konverter) ebenso', () => {
    expect(schritt({}, aac, { format: 'wav' })).toBe('ton')
  })
})
