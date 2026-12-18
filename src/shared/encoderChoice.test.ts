import { describe, expect, it } from 'vitest'
import {
  CPU_ENCODERS,
  PRORES_FAST,
  encoderAusAlterFassung,
  encoderGrund,
  pickEncoder
} from './encoderChoice'
import type { EncoderInfo } from './types'

const nvenc: EncoderInfo = { id: 'h264_nvenc', label: 'NVENC', hardware: true, compat: true }
const vtH264: EncoderInfo = { id: 'h264_videotoolbox', label: 'VT', hardware: true, compat: false }
const vtProres: EncoderInfo = { id: 'prores_videotoolbox', label: 'VT', hardware: true }

describe('Encoder-Wahl', () => {
  it('Automatisch = schnellster geprüfter, Nur CPU = klassischer Encoder', () => {
    const list = [nvenc, CPU_ENCODERS.h264]
    expect(pickEncoder(list, 'h264', 'auto')).toBe(nvenc)
    expect(pickEncoder(list, 'h264', 'cpu')).toBe(CPU_ENCODERS.h264)
    // ohne GPU (oder noch leere Liste) immer die CPU
    expect(pickEncoder([CPU_ENCODERS.hevc], 'hevc', 'auto')).toBe(CPU_ENCODERS.hevc)
    expect(pickEncoder([], 'hevc', 'auto')).toBe(CPU_ENCODERS.hevc)
  })

  it('Player-Boxen: nur Encoder, die Level und Bitraten-Deckel einhalten', () => {
    const list = [vtH264, CPU_ENCODERS.h264]
    expect(pickEncoder(list, 'h264', 'auto')).toBe(vtH264)
    expect(pickEncoder(list, 'h264', 'auto', { compat: true })).toBe(CPU_ENCODERS.h264)
    expect(pickEncoder([nvenc, CPU_ENCODERS.h264], 'h264', 'auto', { compat: true })).toBe(nvenc)
  })

  it('ProRes: schnell (Hardware, sonst prores_aw), mit Alpha nie über Hardware', () => {
    const mac = [vtProres, PRORES_FAST, CPU_ENCODERS.prores]
    expect(pickEncoder(mac, 'prores', 'auto')).toBe(vtProres)
    expect(pickEncoder(mac, 'prores', 'auto', { alpha: true })).toBe(PRORES_FAST)
    expect(pickEncoder(mac, 'prores', 'cpu', { alpha: true })).toBe(CPU_ENCODERS.prores)
    const pc = [PRORES_FAST, CPU_ENCODERS.prores]
    expect(pickEncoder(pc, 'prores', 'auto')).toBe(PRORES_FAST)
    expect(pickEncoder(pc, 'prores', 'cpu')).toBe(CPU_ENCODERS.prores)
  })
})

describe('Grund der Wahl fürs Protokoll (Import und Stream, ST9)', () => {
  const qsv: EncoderInfo = { id: 'h264_qsv', label: 'Intel Quick Sync (GPU)', hardware: true }
  const laptop = [nvenc, qsv, CPU_ENCODERS.h264]

  it('schnellster geprüfter – mit den anderen, die auch bestanden haben', () => {
    expect(encoderGrund(nvenc, laptop, { modus: 'auto' })).toBe(
      'der schnellste geprüfte (auch geprüft: Intel Quick Sync (GPU))'
    )
    expect(encoderGrund(nvenc, [nvenc, CPU_ENCODERS.h264], { modus: 'auto' })).toBe(
      'der schnellste geprüfte'
    )
  })

  it('CPU: eingestellt, ohne GPU oder nach einem gescheiterten Start', () => {
    expect(encoderGrund(CPU_ENCODERS.h264, laptop, { modus: 'cpu' })).toBe(
      '„Nur CPU“ ist eingestellt'
    )
    expect(encoderGrund(CPU_ENCODERS.h264, [CPU_ENCODERS.h264], { modus: 'auto' })).toBe(
      'kein GPU-Encoder hat den Probelauf bestanden'
    )
    expect(
      encoderGrund(CPU_ENCODERS.h264, laptop, { modus: 'auto', gpuGescheitert: true })
    ).toMatch(/scheiterte beim Start – weiter auf der CPU/)
  })
})

describe('Umzug der Encoder-Wahl (B35: eine für die ganze App)', () => {
  it('nichts umzuziehen: schon neu, leer oder kaputt', () => {
    expect(encoderAusAlterFassung({ encoder: 'cpu', converter: { encoder: 'auto' } })).toBeNull()
    expect(encoderAusAlterFassung({})).toBeNull()
    expect(encoderAusAlterFassung({ player: { wallWidth: 1920 } })).toBeNull()
    expect(encoderAusAlterFassung(null)).toBeNull()
    expect(encoderAusAlterFassung([])).toBeNull()
  })

  it('„Nur CPU“ in einem der beiden Werkzeuge gilt für die ganze App', () => {
    expect(encoderAusAlterFassung({ converter: { encoder: 'cpu' } })).toBe('cpu')
    expect(
      encoderAusAlterFassung({ player: { encoder: 'cpu' }, converter: { encoder: 'auto' } })
    ).toBe('cpu')
  })

  it('ein bestimmter Encoder des Players wird „Automatisch“', () => {
    expect(encoderAusAlterFassung({ player: { encoder: 'h264_qsv' } })).toBe('auto')
    expect(
      encoderAusAlterFassung({ player: { encoder: 'auto' }, converter: { encoder: 'auto' } })
    ).toBe('auto')
  })
})
