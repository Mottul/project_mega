import { describe, expect, it } from 'vitest'
import { stufe } from '@renderer/components/workAreaRaster'
import type { TimerSegment } from '@shared/types'
import {
  BUEHNE_BREITE,
  TIMER_GRENZEN,
  TIMER_RASTER,
  UHR_RASTER,
  abschnittName,
  danach,
  gesamtdauer
} from './layout'

const seg = (title: string, speaker = '', durationSec = 300): TimerSegment => ({
  id: title || speaker,
  title,
  speaker,
  durationSec
})

/** Spalten bzw. Zeilen eines Rasters zählen – Leerzeichen in Klammern trennen nicht */
const teile = (s: string): number => s.trim().split(/\s+(?![^(]*\))/).length

describe('TIMER_RASTER', () => {
  it('jede Stufe kennt beide Felder', () => {
    for (const [s, r] of Object.entries(TIMER_RASTER)) {
      expect([...new Set(r.areas.flat())].sort(), s).toEqual(['abschnitte', 'buehne'])
    }
  })

  it('breit und mittel: Bühne fest links über die ganze Höhe, Abschnitte nehmen den Rest', () => {
    for (const s of ['breit', 'mittel'] as const) {
      const r = TIMER_RASTER[s]
      expect(r.areas, s).toEqual([['buehne', 'abschnitte']])
      expect(r.columns, s).toBe(`${BUEHNE_BREITE}px minmax(0, 1fr)`)
      expect(r.rows, s).toBe('minmax(0, 1fr)')
    }
  })

  it('schmal: Bühne vor Abschnitten in einer Spalte', () => {
    expect(TIMER_RASTER.schmal.areas).toEqual([['buehne'], ['abschnitte']])
    expect(TIMER_RASTER.schmal.columns).toBe('minmax(0, 1fr)')
  })

  it('Uhr: nur die Bühne, am selben Platz und so breit wie beim Timer', () => {
    for (const s of ['breit', 'mittel', 'schmal'] as const) {
      expect(UHR_RASTER[s].columns, s).toBe(TIMER_RASTER[s].columns)
      expect(
        UHR_RASTER[s].areas.flat().filter((a) => a !== '.'),
        s
      ).toEqual(['buehne'])
      expect(UHR_RASTER[s].areas[0][0], s).toBe('buehne')
    }
  })

  it('so viele Spalten und Zeilen, wie das Raster angibt', () => {
    for (const r of [...Object.values(TIMER_RASTER), ...Object.values(UHR_RASTER)]) {
      const spalten = r.areas[0].length
      expect(r.areas.every((z) => z.length === spalten)).toBe(true)
      expect(teile(r.columns)).toBe(spalten)
      expect(teile(r.rows)).toBe(r.areas.length)
    }
  })
})

describe('TIMER_GRENZEN', () => {
  // Fenstergrößen aus e2e/timer-layout.mjs: Arbeitsfläche = Fenster (Schublade zu oder
  // schwebend unter 1100 px) bzw. Fenster − 360 px (angeheftete Schublade)
  it.each([
    [1024, 498, 'mittel'],
    [1366, 666, 'breit'],
    [1006, 666, 'mittel'],
    [1920, 978, 'breit'],
    [700, 498, 'schmal'],
    [1560, 978, 'breit']
  ] as const)('Arbeitsfläche %i × %i: %s', (b, h, erwartet) => {
    expect(stufe(b, h, TIMER_GRENZEN)).toBe(erwartet)
  })

  it('neben der Bühne bleiben an der Grenze zu mittel mindestens 400 px für die Liste', () => {
    // Rand der Arbeitsfläche 2 × 12 px, Abstand zwischen den Feldern 12 px
    expect(TIMER_GRENZEN.mittel - 24 - 12 - BUEHNE_BREITE).toBeGreaterThanOrEqual(400)
  })
})

describe('Kopf und „Danach“', () => {
  const segments = [seg('Begrüßung', 'Anna', 300), seg('', 'Ben', 600), seg('', '', 120)]

  it('Gesamtdauer zählt alle Abschnitte', () => {
    expect(gesamtdauer(segments)).toBe(1020)
    expect(gesamtdauer([])).toBe(0)
  })

  it('Name: Titel und Redner, sonst die Nummer', () => {
    expect(abschnittName(segments[0], 0)).toBe('Begrüßung · Anna')
    expect(abschnittName(segments[1], 1)).toBe('Ben')
    expect(abschnittName(segments[2], 2)).toBe('Abschnitt 3')
    expect(abschnittName(seg('  ', ' '), 4)).toBe('Abschnitt 5')
  })

  it('Danach: der nächste Abschnitt, nach dem letzten „Ende“, ohne laufenden nichts', () => {
    expect(danach({ segments, current: 0 })).toBe('Ben')
    expect(danach({ segments, current: 1 })).toBe('Abschnitt 3')
    expect(danach({ segments, current: 2 })).toBe('Ende')
    expect(danach({ segments, current: -1 })).toBeNull()
    expect(danach({ segments: [], current: 0 })).toBeNull()
  })
})
