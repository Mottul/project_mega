import { describe, expect, it } from 'vitest'
import { kennungNachMedienUhr, UHR_NEBEN_MAX_MS, type VideoUhr } from './kennungNachMedienUhr'

const JETZT = 1_796_300_000_000
const laufend = (currentTime: number, playbackRate = 1): VideoUhr => ({
  paused: false,
  seeking: false,
  playbackRate,
  currentTime
})

describe('Kennung nach der Medien-Uhr (ST8)', () => {
  it('die Uhr ist 21 ms über das Bild hinaus: Kennung 21 ms vor jetzt', () => {
    expect(kennungNachMedienUhr(laufend(10.021), 10, JETZT)).toBeCloseTo(JETZT - 21, 6)
  })

  it('Bild vor der Uhr gezeichnet (Chromium wählt es für den nächsten Frame): Kennung nach jetzt', () => {
    expect(kennungNachMedienUhr(laufend(9.99), 10, JETZT)).toBeCloseTo(JETZT + 10, 6)
  })

  it('gleich wann gezeichnet: dasselbe Bild trägt dieselbe Kennung', () => {
    // einmal gleich, einmal 30 ms später gezeichnet – die Uhr lief in der Zeit mit
    const frueh = kennungNachMedienUhr(laufend(5.005), 5, JETZT)
    const spaet = kennungNachMedienUhr(laufend(5.035), 5, JETZT + 30)
    expect(spaet).toBeCloseTo(frueh!, 6)
  })

  it('doppelte Geschwindigkeit: der Abstand zur Uhr zählt halb in Wanduhr', () => {
    expect(kennungNachMedienUhr(laufend(3.04, 2), 3, JETZT)).toBeCloseTo(JETZT - 20, 6)
  })

  it('Video steht, sucht oder läuft nicht vorwärts: keine Kennung nach der Uhr', () => {
    expect(kennungNachMedienUhr({ ...laufend(1), paused: true }, 1, JETZT)).toBeNull()
    expect(kennungNachMedienUhr({ ...laufend(1), seeking: true }, 1, JETZT)).toBeNull()
    expect(kennungNachMedienUhr(laufend(1, 0), 1, JETZT)).toBeNull()
    expect(kennungNachMedienUhr(laufend(1, Number.NaN), 1, JETZT)).toBeNull()
  })

  it('Uhr weit neben dem Bild (Schleife, Sprung) oder unbrauchbar: keine Kennung nach der Uhr', () => {
    const weit = UHR_NEBEN_MAX_MS / 1000 + 0.001
    expect(kennungNachMedienUhr(laufend(0.04), 29.97, JETZT)).toBeNull()
    expect(kennungNachMedienUhr(laufend(10 + weit), 10, JETZT)).toBeNull()
    expect(kennungNachMedienUhr(laufend(10 - weit), 10, JETZT)).toBeNull()
    expect(kennungNachMedienUhr(laufend(Number.NaN), 10, JETZT)).toBeNull()
    expect(kennungNachMedienUhr(laufend(10.9), 10, JETZT)).toBeCloseTo(JETZT - 900, 6)
  })
})
