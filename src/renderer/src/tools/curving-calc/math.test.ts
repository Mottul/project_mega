import { describe, expect, it } from 'vitest'
import { abweichungText, calcArc, RADIUS_ZU_KLEIN } from '../led-wall/math'
import { CIRCLE_TABLE } from '../led-wall/data'
import { BREITE_MAX, curving, winkelGruppen, type CurvingEingabe } from './math'

/** Ab Werk: Kreissegment aus 6 m Bogenlänge, Stichhöhe 0,5 m (Radius 5 m für die Vorgabe Radius) */
const ab: CurvingEingabe = {
  form: 'segment',
  vorgabe: 'bogen',
  breite: 6,
  stich: 0.5,
  radius: 5,
  kreis: 2
}
const mit = (e: Partial<CurvingEingabe>): ReturnType<typeof curving> => curving({ ...ab, ...e })

describe('curving: Kreissegment aus Bogenlänge (ab Werk)', () => {
  it('6 m, Stichhöhe 0,5 m: 12 Module, 35°, gebaut 0,509 m, Sehne 5,893 m, R 9,822 m', () => {
    const r = curving(ab)
    expect(r.invalid).toEqual([])
    expect(r.rand).toBeNull()
    const a = r.antwort
    if (a?.form !== 'segment') throw new Error('kein Segment')
    expect(a.mods).toBe(12)
    expect(a.totalDeg).toBe(35)
    expect(a.stich).toBeCloseTo(0.509, 3)
    expect(a.sehne).toBeCloseTo(5.893, 3)
    expect(a.r).toBeCloseTo(9.822, 3)
    // Fläche mit Modultiefe: 5,89 × 0,58 m
    expect(a.flaecheB).toBeCloseTo(5.89, 2)
    expect(a.flaecheT).toBeCloseTo(0.585, 3)
    expect(a.gruppen).toEqual([
      { anzahl: 5, winkel: 2.5 },
      { anzahl: 2, winkel: 5 },
      { anzahl: 5, winkel: 2.5 }
    ])
  })

  it('die Liste: alle 72 baubaren Stichhöhen, markiert ist 35°', () => {
    const r = curving(ab)
    expect(r.liste?.options).toHaveLength(72)
    expect(r.liste?.options[r.liste.index].totalDeg).toBe(35)
  })

  it('Stichhöhe 1,005 (Zeile 72,5°): Antwort 1,005 m, es bleiben 12 Module', () => {
    const a = mit({ stich: 1.005 }).antwort
    if (a?.form !== 'segment') throw new Error('kein Segment')
    expect(a.mods).toBe(12)
    expect(a.totalDeg).toBe(72.5)
    expect(a.stich).toBeCloseTo(1.005, 3)
  })

  it('zu tief: gebaut wird die tiefste Form (Halbkreis), am Rand der Liste', () => {
    const r = mit({ stich: 2.5 })
    expect(r.rand).toBe('tiefste')
    expect(r.invalid).toEqual([])
    const a = r.antwort
    if (a?.form !== 'segment') throw new Error('kein Segment')
    expect(a.totalDeg).toBe(180)
    expect(a.stich).toBeCloseTo(1.91, 3)
    expect(r.liste?.index).toBe(71)
  })

  it('zu flach: gebaut wird die flachste Form', () => {
    const r = mit({ stich: 0.01 })
    expect(r.rand).toBe('flachste')
    expect(r.antwort?.form === 'segment' && r.antwort.totalDeg).toBe(2.5)
  })
})

describe('curving: Stichhöhe ohne Ergebnis', () => {
  it('leer oder unlesbar (null): kein Ergebnis, nichts in invalid, die Liste bleibt', () => {
    const r = mit({ stich: null })
    expect(r.antwort).toBeNull()
    expect(r.invalid).toEqual([])
    expect(r.liste?.options).toHaveLength(72)
    expect(r.liste?.index).toBe(-1)
  })

  it('0 oder negativ: kein Ergebnis, Stichhöhe in invalid, die Liste bleibt zum Wählen', () => {
    for (const stich of [0, -0.5]) {
      const r = mit({ stich })
      expect(r.antwort).toBeNull()
      expect(r.invalid).toEqual(['stich'])
      expect(r.liste?.options).toHaveLength(72)
    }
  })

  it('Vorgabe Sehne: leer ohne invalid, 0 und negativ in invalid', () => {
    expect(mit({ vorgabe: 'sehne', stich: null })).toMatchObject({ antwort: null, invalid: [] })
    expect(mit({ vorgabe: 'sehne', stich: 0 })).toMatchObject({ antwort: null, invalid: ['stich'] })
    expect(mit({ vorgabe: 'sehne', stich: -1 })).toMatchObject({ invalid: ['stich'] })
  })
})

describe('curving: Breite', () => {
  it('leer: kein Ergebnis, keine Liste, nichts rot', () => {
    expect(mit({ breite: null })).toMatchObject({ antwort: null, liste: null, invalid: [] })
  })

  it('0, negativ, kein ganzes Modul oder größer als das größte Raster: Breite in invalid', () => {
    for (const breite of [0, -6, 0.2, BREITE_MAX + 1]) {
      for (const vorgabe of ['bogen', 'sehne'] as const) {
        const r = mit({ breite, vorgabe })
        expect(r.antwort, `${vorgabe} ${breite}`).toBeNull()
        expect(r.invalid, `${vorgabe} ${breite}`).toContain('breite')
        expect(r.liste).toBeNull()
      }
    }
  })

  it('Bogenlänge wird auf ganze Module gerundet (6,2 m = 12 Module)', () => {
    expect(mit({ breite: 6.2 }).antwort?.mods).toBe(12)
  })
})

describe('curving: Kreissegment aus Bogenlänge und Radius (F30)', () => {
  const radius = (e: Partial<CurvingEingabe> = {}): ReturnType<typeof curving> =>
    mit({ vorgabe: 'radius', ...e })

  it('6 m, Radius 5 m: 12 Module, 65°, Sehne 5,658 m, Stichhöhe 0,881 m, ± 2,6 cm, kein Hinweis', () => {
    const r = radius()
    expect(r.invalid).toEqual([])
    expect(r.liste).toBeNull()
    expect(r.hinweis).toBeNull()
    expect(r.kreisFit?.abweichung).toBeCloseTo(0.026, 3)
    expect(abweichungText(r.kreisFit!.abweichung)).toBe('± 2,6 cm')
    const a = r.antwort
    if (a?.form !== 'segment') throw new Error('kein Segment')
    expect(a.mods).toBe(12)
    expect(a.totalDeg).toBe(65)
    expect(a.sehne).toBeCloseTo(5.658, 3)
    expect(a.stich).toBeCloseTo(0.881, 3)
    expect(a.gruppen).toEqual([
      { anzahl: 5, winkel: 5 },
      { anzahl: 2, winkel: 7.5 },
      { anzahl: 5, winkel: 5 }
    ])
  })

  it('genau baubar: 2,865 m → 12 × 10°, „genau“', () => {
    const r = radius({ radius: 2.865 })
    expect(r.antwort?.angles).toEqual(Array(12).fill(10))
    expect(abweichungText(r.kreisFit!.abweichung)).toBe('genau')
  })

  it('mehr als ein Halbkreis: 1,5 m → der Halbkreis, mit Hinweis', () => {
    const r = radius({ radius: 1.5 })
    expect(r.antwort?.form === 'segment' && r.antwort.totalDeg).toBe(180)
    expect(r.invalid).toEqual([])
    expect(r.hinweis).toBe(
      'Mit 1,5 m Radius sind 6 m mehr als ein Halbkreis (229°) – gebaut wird der Halbkreis. Bis dahin passen 9 Module.'
    )
  })

  it('kleiner als 0,637 m, 0 oder negativ: kein Ergebnis, Radius rot, Hinweis', () => {
    for (const r of [0.6, 0, -5]) {
      expect(radius({ radius: r }), String(r)).toMatchObject({
        antwort: null,
        invalid: ['radius'],
        hinweis: RADIUS_ZU_KLEIN,
        kreisFit: null
      })
    }
    expect(RADIUS_ZU_KLEIN).toBe('Kleiner als der kleinste Radius des uS2+ (0,637 m).')
  })

  it('leer: kein Ergebnis, nichts rot, kein Hinweis; Breite leer oder falsch wie bei den anderen Vorgaben', () => {
    expect(radius({ radius: null })).toMatchObject({ antwort: null, invalid: [], hinweis: null })
    expect(radius({ breite: null })).toMatchObject({ antwort: null, invalid: [] })
    expect(radius({ breite: null, radius: 0.5 })).toMatchObject({ invalid: ['radius'] })
    expect(radius({ breite: 0.2 })).toMatchObject({ antwort: null, invalid: ['breite'] })
    expect(radius({ breite: 0.2, radius: 0 })).toMatchObject({ invalid: ['breite', 'radius'] })
  })

  it('die anderen Vorgaben und der Kreis haben keinen Radius-Hinweis', () => {
    for (const e of [{}, { vorgabe: 'sehne' as const }, { form: 'kreis' as const }])
      expect(mit({ ...e, radius: 0.5 })).toMatchObject({ hinweis: null, kreisFit: null })
  })
})

describe('curving: Vorgabe Sehne wie calcArc', () => {
  it('6 m und 1,5 m: 13 Module, 105°', () => {
    const r = mit({ vorgabe: 'sehne', breite: 6, stich: 1.5 })
    expect(r.liste).toBeNull()
    expect(r.rand).toBeNull()
    const a = r.antwort
    if (a?.form !== 'segment') throw new Error('kein Segment')
    expect(a.mods).toBe(13)
    expect(a.totalDeg).toBe(105)
    expect(a.gruppen).toEqual([
      { anzahl: 5, winkel: 7.5 },
      { anzahl: 3, winkel: 10 },
      { anzahl: 5, winkel: 7.5 }
    ])
  })

  it('dieselbe Form wie calcArc für einige Vorgaben', () => {
    for (const [sehne, stich] of [
      [4, 1],
      [4.6, 1.65],
      [8, 0.3],
      [2, 1.5]
    ]) {
      const k = calcArc(sehne, stich)
      const a = mit({ vorgabe: 'sehne', breite: sehne, stich }).antwort
      if (a?.form !== 'segment' || !k) throw new Error(`${sehne}/${stich}`)
      expect([a.mods, a.totalDeg, a.sehne, a.stich]).toEqual([k.mods, k.totalDeg, k.ca, k.sa])
    }
  })

  it('zu flach für ein einziges Modul: Stichhöhe in invalid; zu schmal: Breite', () => {
    expect(mit({ vorgabe: 'sehne', breite: 6, stich: 0.001 }).invalid).toEqual(['stich'])
    expect(mit({ vorgabe: 'sehne', breite: 0.3, stich: 0.5 }).invalid).toEqual(['breite'])
  })
})

describe('curving: Vollkreis aus CIRCLE_TABLE', () => {
  it('ab Werk 30° je Modul: 12 Module, R 0,955 m, Durchmesser 1,910 m, Umfang 6 m', () => {
    const r = mit({ form: 'kreis' })
    expect(r.invalid).toEqual([])
    expect(r.liste).toBeNull()
    const a = r.antwort
    if (a?.form !== 'kreis') throw new Error('kein Kreis')
    expect(a.mods).toBe(12)
    expect(a.jeModul).toBe(30)
    expect(a.r).toBe(0.955)
    expect(a.durchmesser).toBeCloseTo(1.91, 3)
    expect(a.umfang).toBe(6)
    expect(a.flaecheB).toBeCloseTo(1.91, 2)
    expect(a.gruppen).toEqual([{ anzahl: 12, winkel: 30 }])
  })

  it('jede Zeile der Tabelle; Breite und Stichhöhe zählen nicht (auch leer oder falsch)', () => {
    CIRCLE_TABLE.forEach((row, i) => {
      const r = mit({ form: 'kreis', kreis: i, breite: null, stich: -1 })
      expect(r.invalid).toEqual([])
      const a = r.antwort
      if (a?.form !== 'kreis') throw new Error('kein Kreis')
      expect([a.mods, a.jeModul, a.r, a.umfang]).toEqual([row.mods, row.angle, row.r, row.circ])
      expect(a.angles.reduce((s, x) => s + x, 0)).toBe(360)
    })
  })

  it('Zeile außerhalb der Tabelle: die nächste gültige', () => {
    expect(mit({ form: 'kreis', kreis: 99 }).antwort?.mods).toBe(48)
    expect(mit({ form: 'kreis', kreis: -3 }).antwort?.mods).toBe(8)
  })
})

describe('winkelGruppen (Winkel je Modul von links nach rechts)', () => {
  it('gerade Module außen: 6 m bei 0,25 m Stichhöhe → 3 × 0° · 5 × 2,5° · 4 × 0°', () => {
    const a = mit({ stich: 0.25 }).antwort
    expect(a?.gruppen).toEqual([
      { anzahl: 3, winkel: 0 },
      { anzahl: 5, winkel: 2.5 },
      { anzahl: 4, winkel: 0 }
    ])
  })

  it('gleiche Nachbarn zusammen, leer bleibt leer', () => {
    expect(winkelGruppen([5, 5, 7.5, 5])).toEqual([
      { anzahl: 2, winkel: 5 },
      { anzahl: 1, winkel: 7.5 },
      { anzahl: 1, winkel: 5 }
    ])
    expect(winkelGruppen([])).toEqual([])
  })

  it('höchstens drei Gruppen für jede Form der Liste (die Zeile bricht nicht um)', () => {
    for (const o of mit({}).liste?.options ?? []) {
      expect(winkelGruppen(o.dist.angles).length).toBeLessThanOrEqual(3)
    }
  })
})
