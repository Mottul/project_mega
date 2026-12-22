import { describe, expect, it } from 'vitest'
import { GRENZEN, rasterStil, schwebtUnter, stufe } from './workAreaRaster'

describe('stufe – Aufbau der Arbeitsfläche nach ihrem Platz', () => {
  it('breit ab 1180 px, mittel ab 760 px, darunter schmal', () => {
    expect(stufe(1366, 666)).toBe('breit')
    expect(stufe(1180, 666)).toBe('breit')
    expect(stufe(1179, 666)).toBe('mittel')
    expect(stufe(760, 666)).toBe('mittel')
    expect(stufe(759, 666)).toBe('schmal')
  })

  it('zu niedrig ist immer schmal – auch bei viel Breite', () => {
    expect(stufe(1920, 419)).toBe('schmal')
    expect(stufe(1920, 420)).toBe('breit')
    expect(stufe(1000, 419)).toBe('schmal')
  })

  it('die gemessenen Fenster aus dem Plan', () => {
    expect(stufe(1024, 498)).toBe('mittel') // 1024 × 600, Schublade zu
    expect(stufe(1366, 666)).toBe('breit') // 1366 × 768, Schublade zu
    expect(stufe(1006, 666)).toBe('mittel') // 1366 × 768, Schublade angeheftet
    expect(stufe(1920, 978)).toBe('breit') // 1920 × 1080
    expect(stufe(664, 498)).toBe('schmal') // 1024 × 600, Schublade angeheftet
  })

  it('vor der ersten Messung (0 × 0) schmal', () => {
    expect(stufe(0, 0)).toBe('schmal')
  })

  it('eigene Grenzen je Werkzeug', () => {
    const g = { ...GRENZEN, breit: 900, mittel: 500, hoehe: 300 }
    expect(stufe(900, 300, g)).toBe('breit')
    expect(stufe(899, 300, g)).toBe('mittel')
    expect(stufe(499, 300, g)).toBe('schmal')
  })
})

describe('schwebtUnter – ab welcher Fensterbreite die angeheftete Schublade schwebt (B23)', () => {
  it('ohne Arbeitsfläche aus Feldern: unter 1100 px wie bisher, gleich wie breit sie ist', () => {
    expect(schwebtUnter(360, null)).toBe(1100)
    expect(schwebtUnter(340, null)).toBe(1100)
    expect(schwebtUnter(400, null)).toBe(1100)
  })

  // Die Breiten der Schubladen heute: 360 (Vorgabe), 340 (Mini-Manual), 380 (OSC), 400 (Jingle)
  it.each([
    [340, 1100],
    [360, 1120],
    [380, 1140],
    [400, 1160]
  ] as const)('mit Arbeitsfläche, Schublade %i px: unter %i px', (schublade, grenze) => {
    expect(schwebtUnter(schublade, GRENZEN.mittel)).toBe(grenze)
  })

  it('eigene Grenzen: Stage-Timer (zwei Spalten ab 900 px) schwebt unter 1260 px', () => {
    expect(schwebtUnter(360, 900)).toBe(1260)
  })

  it('an der Grenze angeheftet: Die Arbeitsfläche ist genau so breit wie „mittel“ verlangt', () => {
    const grenze = schwebtUnter(360, GRENZEN.mittel)
    expect(stufe(grenze - 360, 666)).toBe('mittel')
    expect(stufe(grenze - 1 - 360, 666)).toBe('schmal') // darum schwebt sie dort
  })

  it('angeheftet nie „schmal“: Fenster in 10-px-Schritten von 1200 auf 1000 px', () => {
    for (const schublade of [340, 360, 380, 400]) {
      const grenze = schwebtUnter(schublade, GRENZEN.mittel)
      for (let fenster = 1200; fenster >= 1000; fenster -= 10) {
        // angeheftet nimmt sie Platz, schwebend liegt sie über der Arbeitsfläche
        const arbeitsflaeche = fenster >= grenze ? fenster - schublade : fenster
        expect(stufe(arbeitsflaeche, 666), `Schublade ${schublade}, Fenster ${fenster}`).not.toBe(
          'schmal'
        )
      }
    }
  })
})

describe('rasterStil', () => {
  it('schreibt Spalten, Zeilen und Bereiche wie CSS sie erwartet', () => {
    expect(
      rasterStil({
        columns: '1fr 2fr',
        rows: 'minmax(0, 3fr) minmax(0, 2fr)',
        areas: [
          ['a', 'b'],
          ['c', 'b']
        ]
      })
    ).toEqual({
      gridTemplateColumns: '1fr 2fr',
      gridTemplateRows: 'minmax(0, 3fr) minmax(0, 2fr)',
      gridTemplateAreas: '"a b" "c b"'
    })
  })

  it('eine Spalte: je Zeile ein Bereich', () => {
    expect(
      rasterStil({ columns: '1fr', rows: 'auto auto', areas: [['x'], ['y']] }).gridTemplateAreas
    ).toBe('"x" "y"')
  })
})
