import { describe, expect, it } from 'vitest'
import { TESTBILD_RASTER } from './layout'

describe('TESTBILD_RASTER', () => {
  it('jede Stufe kennt beide Felder', () => {
    for (const [stufe, r] of Object.entries(TESTBILD_RASTER)) {
      expect([...new Set(r.areas.flat())].sort(), stufe).toEqual(['export', 'vorschau'])
    }
  })

  it('breit und mittel: Vorschau links, Export als schmales Feld rechts über die ganze Höhe', () => {
    for (const stufe of ['breit', 'mittel'] as const) {
      const r = TESTBILD_RASTER[stufe]
      expect(r.areas, stufe).toEqual([['vorschau', 'export']])
      expect(r.rows, stufe).toBe('minmax(0, 1fr)')
      // die rechte Spalte hat Grenzen in Pixeln, die linke nimmt den Rest
      expect(r.columns, stufe).toMatch(/^minmax\(0, 1fr\) clamp\(\d+px, \d+%, \d+px\)$/)
    }
  })

  it('schmal: Vorschau vor Export in einer Spalte', () => {
    expect(TESTBILD_RASTER.schmal.areas).toEqual([['vorschau'], ['export']])
    expect(TESTBILD_RASTER.schmal.columns).toBe('minmax(0, 1fr)')
  })

  it('so viele Spalten und Zeilen, wie das Raster angibt', () => {
    for (const r of Object.values(TESTBILD_RASTER)) {
      const spalten = r.areas[0].length
      expect(r.areas.every((z) => z.length === spalten)).toBe(true)
      expect(r.columns.trim().split(/\s+(?![^(]*\))/).length).toBe(spalten)
      expect(r.rows.trim().split(/\s+(?![^(]*\))/).length).toBe(r.areas.length)
    }
  })
})
