import { describe, expect, it } from 'vitest'
import {
  abweichungText,
  arcOptions,
  buildSquircle,
  calc169,
  calcArc,
  computeModuleShapes,
  distributeAngles,
  fitArcLength,
  fitRadius,
  gcd,
  getBallastPerBase,
  kreisAbweichung,
  measureArc,
  measureFootprint,
  moduleBisHalbkreis,
  RADIUS_MIN,
  radiusHinweis,
  resizeGrid,
  sagInputFor,
  segsToAngles,
  type ArcResult,
  type RadiusFit,
  winkelGruppen
} from './math'
import { MODULE_D, MODULE_W, MODULES } from './data'

describe('getBallastPerBase (kg pro LSU-Fuß nach Höhe, Stufengrenze zur unteren Stufe)', () => {
  it.each([
    [1.5, 17],
    [2.0, 17], // exakt an erster Stufe
    [2.3, 38],
    [2.5, 38], // exakt an Stufengrenze
    [6.0, 226],
    [7.0, 226] // über Tabellenende -> geklemmt
  ])('h=%s m → %s kg', (h, kg) => {
    expect(getBallastPerBase(h)).toBe(kg)
  })
})

describe('gcd', () => {
  it('1920/1080 → 120 (ergibt 16:9)', () => {
    const g = gcd(1920, 1080)
    expect(g).toBe(120)
    expect(1920 / g).toBe(16)
    expect(1080 / g).toBe(9)
  })
  it('gcd(x,0) === x', () => {
    expect(gcd(7, 0)).toBe(7)
  })
})

describe('calc169 (16:9-Einpassung)', () => {
  it('1920×1080 passt exakt', () => {
    expect(calc169(1920, 1080)).toEqual({ match: true })
  })
  it('zu breit → seitliche Balken (lr)', () => {
    expect(calc169(2000, 1080)).toEqual({ match: false, side: 'lr', barPx: 40, cw: 1920, ch: 1080 })
  })
  it('zu hoch → Balken oben/unten (tb)', () => {
    expect(calc169(1920, 1200)).toEqual({ match: false, side: 'tb', barPx: 60, cw: 1920, ch: 1080 })
  })
  it('Nullmaß → null', () => {
    expect(calc169(0, 1080)).toBeNull()
  })
})

describe('distributeAngles (2,5°-Raster, Bump mittig)', () => {
  it('exakt teilbar → gleichmäßig', () => {
    expect(distributeAngles(90, 6)).toEqual({ angles: [15, 15, 15, 15, 15, 15], achieved: 90 })
  })
  it('Rest als +2,5°-Bump symmetrisch in die Mitte', () => {
    expect(distributeAngles(55, 4)).toEqual({ angles: [12.5, 15, 15, 12.5], achieved: 55 })
  })
  it('Vollkreis 360° auf 8 Module → je 45°', () => {
    expect(distributeAngles(360, 8)).toEqual({
      angles: [45, 45, 45, 45, 45, 45, 45, 45],
      achieved: 360
    })
  })
  it('0° oder 0 Module → keine Biegung', () => {
    expect(distributeAngles(0, 4)).toEqual({ angles: [0, 0, 0, 0], achieved: 0 })
    expect(distributeAngles(90, 0)).toEqual({ angles: [], achieved: 0 })
  })
})

describe('winkelGruppen (gleiche Winkel nebeneinander, von links nach rechts)', () => {
  it('gleiche Nachbarn zusammen, leer bleibt leer', () => {
    expect(winkelGruppen([5, 5, 7.5, 5])).toEqual([
      { anzahl: 2, winkel: 5 },
      { anzahl: 1, winkel: 7.5 },
      { anzahl: 1, winkel: 5 }
    ])
    expect(winkelGruppen([])).toEqual([])
  })
})

describe('measureArc (Sehne + Stichhöhe der gebauten Form)', () => {
  it('90°-Bogen aus 6 Modulen ≈ Kreisbogen (r=L/θ=3/(π/2))', () => {
    // Ideal: r=1,9099 m; Sehne=2r·sin45°=2,7009; Stich=r(1−cos45°)=0,5594.
    const { chord, sag } = measureArc(computeModuleShapes(distributeAngles(90, 6).angles))
    expect(chord).toBeCloseTo(2.701, 2)
    expect(sag).toBeCloseTo(0.559, 2)
  })
  it('gerade Wand → Stichhöhe 0', () => {
    expect(measureArc(computeModuleShapes([0, 0, 0])).sag).toBeCloseTo(0, 10)
  })
  it('leere Form → alles 0', () => {
    expect(measureArc([])).toMatchObject({ chord: 0, sag: 0 })
  })
})

describe('measureFootprint (Grundfläche der Draufsicht)', () => {
  it('gerade 4er-Wand → 4·0,5 m breit, Modultiefe tief', () => {
    const { width, depth } = measureFootprint([0, 0, 0, 0])
    expect(width).toBeCloseTo(4 * MODULE_W, 10)
    expect(depth).toBeCloseTo(MODULE_D, 10)
  })
  it('leere Winkel → {0,0}', () => {
    expect(measureFootprint([])).toEqual({ width: 0, depth: 0 })
  })
})

describe('calcArc (Kreissegment aus Sehne+Stichhöhe, bleibt INNERHALB der Vorgaben)', () => {
  it('Sehne 4 m / Stich 1 m: passendes Segment, gebaute Form im Toleranzband', () => {
    const r = calcArc(4, 1)
    expect(r).not.toBeNull()
    if (!r) return
    expect(r.mods).toBe(9)
    expect(r.arcLen).toBeCloseTo(r.mods * MODULE_W, 10)
    // Kerngarantie: die ECHTE gebaute Form überschreitet die Vorgabe nur um die Toleranz.
    expect(r.ca).toBeLessThanOrEqual(4 + 0.001)
    expect(r.sa).toBeLessThanOrEqual(1 + 0.001)
  })
  it('ungültige Vorgaben → null', () => {
    expect(calcArc(0, 1)).toBeNull()
    expect(calcArc(4, 0)).toBeNull()
  })

  // F19: Der frühere Vorfilter am Idealkreis warf bei tiefen Bögen Formen weg, die passen – die
  // echte Form (höhere Winkel mittig) ist dort um mehr als 0,1 m schmaler als der Idealkreis.
  it('tiefer Bogen: Sehne 4,6 m / Stich 1,65 m → 12 Module (135°), nicht 11', () => {
    const r = calcArc(4.6, 1.65)
    expect(r?.mods).toBe(12)
    expect(r?.totalDeg).toBe(135)
    expect(r?.ca).toBeCloseTo(4.596, 3)
  })

  it('tiefer Bogen: Sehne 5 m / Stich 2,1 m → 14 Module (Sehne 4,97 m), nicht 13', () => {
    const r = calcArc(5, 2.1)
    expect(r?.mods).toBe(14)
    expect(r?.ca).toBeCloseTo(4.97, 2)
    expect(r?.sa).toBeLessThanOrEqual(2.1 + 0.001)
  })

  // F20: Bis zum Halbkreis sucht calcArc den Winkel wie arcOptions – das frühere Fenster bis 10°
  // über dem Idealkreis ließ die Enden nach innen biegen (über 180°) oder blieb flacher als möglich.
  it('Sehne 4 m / Stich 2 m (Halbkreis): 12 Module mit 180°, nicht 185°', () => {
    const r = calcArc(4, 2)
    expect(r?.mods).toBe(12)
    expect(r?.totalDeg).toBe(180)
    expect(r?.sa).toBeLessThanOrEqual(2 + 0.001)
  })

  it('Sehne 1,2 m / Stich 0,2 m: 2 Module mit 90°, nicht 85°', () => {
    const r = calcArc(1.2, 0.2)
    expect(r?.mods).toBe(2)
    expect(r?.totalDeg).toBe(90)
  })

  it('Stichhöhe größer als die halbe Sehne: über den Halbkreis hinaus wie bisher', () => {
    // Sehne 2 m / Stich 1,5 m: schon der Idealkreis ist mehr als ein Halbkreis
    expect(calcArc(2, 1.5)?.totalDeg).toBe(237.5)
  })

  it('Raster Sehne 1–12 m × Stich 0,1 m bis Halbkreis: dieselbe Form wie eine Suche bis zum Halbkreis, nie mehr als 180°', () => {
    // Jede Form einmal messen – sie hängt nur an Modulzahl und Gesamtwinkel, nicht an der Vorgabe.
    const gemessen = new Map<string, { chord: number; sag: number }>()
    const messe = (n: number, td: number): { chord: number; sag: number } => {
      const key = `${n}:${td}`
      let m = gemessen.get(key)
      if (!m) {
        m = measureArc(computeModuleShapes(distributeAngles(td, n).angles))
        gemessen.set(key, m)
      }
      return m
    }
    // Ohne Vorfilter (F19) und bis zum Halbkreis (F20): jede Modulzahl, die überhaupt in Frage kommt
    // (ein Bogen bis zum Halbkreis ist nie länger als Sehne plus zweimal Stichhöhe), jeden Winkel bis
    // 180° (höchstens 45° je Modul) an der echten Form gemessen. Größte Modulzahl zuerst, dann
    // größter Winkel.
    const bisHalbkreis = (chord: number, sag: number): { mods: number; deg: number } | null => {
      for (let n = Math.ceil((chord + 2 * sag) / MODULE_W) + 2; n >= 1; n--) {
        for (let td = Math.min(n * 45, 180); td >= 2.5; td -= 2.5) {
          const m = messe(n, td)
          if (m.chord <= chord + 0.001 && m.sag <= sag + 0.001) return { mods: n, deg: td }
        }
      }
      return null
    }
    const abweichend: string[] = []
    let eingaben = 0
    // Sehne in 0,1-m-Schritten, Stichhöhe bis zur halben Sehne (ganzzahlig gezählt, ohne Rundung)
    for (let c10 = 10; c10 <= 120; c10++) {
      const chord = c10 / 10
      for (let s10 = 1; s10 <= Math.floor(c10 / 2); s10++) {
        const sag = s10 / 10
        eingaben++
        const soll = bisHalbkreis(chord, sag)
        const ist = calcArc(chord, sag)
        const passt = ist && ist.ca <= chord + 0.001 && ist.sa <= sag + 0.001
        if (
          !soll ||
          !passt ||
          ist.totalDeg > 180 ||
          ist.mods !== soll.mods ||
          ist.totalDeg !== soll.deg
        )
          abweichend.push(
            `${chord}/${sag}: ${ist?.mods}·${ist?.totalDeg}° statt ${soll?.mods}·${soll?.deg}°`
          )
      }
    }
    expect(eingaben).toBe(3580)
    expect(abweichend).toEqual([])
  }, 120000)
})

describe('arcOptions / fitArcLength (Kreissegment aus Bogenlänge + Stichhöhe, F18)', () => {
  const sechs = arcOptions(12) // 6 m Bogenlänge

  it('6 m = 12 Module: 72 baubare Formen von 2,5° bis zum Halbkreis', () => {
    expect(sechs).toHaveLength(72)
    expect(sechs[0].totalDeg).toBe(2.5)
    expect(sechs.at(-1)?.totalDeg).toBe(180)
  })

  it('alle Zeilen haben dieselbe Bogenlänge, die Stichhöhe steigt mit dem Gesamtwinkel', () => {
    for (const o of sechs) {
      expect(o.mods).toBe(12)
      expect(o.arcLen).toBeCloseTo(12 * MODULE_W, 10)
    }
    for (let i = 1; i < sechs.length; i++) {
      expect(sechs[i].totalDeg).toBeGreaterThan(sechs[i - 1].totalDeg)
      expect(sechs[i].sa).toBeGreaterThan(sechs[i - 1].sa)
    }
  })

  it('jede Zeile baut: Messung der echten Form gleich der Angabe, höchstens 45° je Modul', () => {
    for (const o of sechs) {
      expect(o.dist.angles).toHaveLength(12)
      expect(o.dist.achieved).toBe(o.totalDeg)
      expect(Math.max(...o.dist.angles)).toBeLessThanOrEqual(45)
      const m = measureArc(computeModuleShapes(o.dist.angles))
      expect(o.ca).toBeCloseTo(m.chord, 9)
      expect(o.sa).toBeCloseTo(m.sag, 9)
      // Radius wie bei calcArc: Idealkreis mit dieser Bogenlänge und diesem Winkel
      expect(o.r).toBeCloseTo(o.arcLen / ((o.totalDeg * Math.PI) / 180), 9)
    }
  })

  it('gewählt wird die nächste baubare Stichhöhe; es bleiben 12 Module, Sehne und Radius ändern sich', () => {
    const at = (sag: number): { deg: number; mods: number; ca: number; r: number } => {
      const fit = fitArcLength(6, sag)
      if (!fit) throw new Error('kein Ergebnis')
      const o = fit.options[fit.index]
      return { deg: o.totalDeg, mods: o.mods, ca: o.ca, r: o.r }
    }
    const a = at(0.5)
    const b = at(1)
    const c = at(1.5)
    expect([a.deg, b.deg, c.deg]).toEqual([35, 72.5, 122.5])
    expect([a.mods, b.mods, c.mods]).toEqual([12, 12, 12])
    expect(a.ca).toBeCloseTo(5.893, 3)
    expect(b.ca).toBeCloseTo(5.55, 3)
    expect(c.ca).toBeCloseTo(4.899, 3)
    expect(a.r).toBeCloseTo(9.822, 3)
    expect(c.r).toBeCloseTo(2.806, 3)
    expect(fitArcLength(6, 0.5)?.outside).toBeNull()
  })

  it('Bogenlänge wird auf ganze Module gerundet', () => {
    const fit = fitArcLength(6.2, 0.5)
    expect(fit?.options[0].mods).toBe(12)
    expect(fit?.options[0].arcLen).toBeCloseTo(6, 10)
  })

  it('Grenzen: Stichhöhe 0, negativ oder keine Zahl → keine Zeile gewählt, die Liste bleibt', () => {
    for (const sag of [0, -0.3, Number.NaN]) {
      const fit = fitArcLength(6, sag)
      expect(fit?.index).toBe(-1)
      expect(fit?.options).toHaveLength(72)
      expect(fit?.outside).toBeNull()
    }
  })

  it('Grenzen: weniger als ein Modul, keine Zahl, größer als das größte Raster → keine Form', () => {
    expect(fitArcLength(0.2, 0.5)).toBeNull()
    expect(fitArcLength(Number.POSITIVE_INFINITY, 0.5)).toBeNull()
    expect(fitArcLength(Number.NaN, 0.5)).toBeNull()
    expect(fitArcLength(1000 * MODULE_W + 1, 0.5)).toBeNull()
    expect(arcOptions(0)).toEqual([])
    expect(arcOptions(2.5)).toEqual([])
  })

  it('Grenze Halbkreis: nie mehr als 180°; tiefer gewünscht → Halbkreis mit Hinweis', () => {
    const tief = fitArcLength(6, 2.5)
    expect(tief?.index).toBe(71)
    expect(tief?.outside).toBe('tiefer')
    const flach = fitArcLength(6, 0.01)
    expect(flach?.index).toBe(0)
    expect(flach?.outside).toBe('flacher')
    expect(arcOptions(40).at(-1)?.totalDeg).toBe(180)
  })

  it('Grenze 45° je Modul: 1 Modul endet bei 45°, 2 Module bei 90°', () => {
    expect(arcOptions(1).at(-1)?.totalDeg).toBe(45)
    expect(arcOptions(1)).toHaveLength(18)
    expect(arcOptions(2).at(-1)?.totalDeg).toBe(90)
    for (const o of arcOptions(2)) expect(Math.max(...o.dist.angles)).toBeLessThanOrEqual(45)
  })

  it('sagInputFor: kurzer Text, der beim Eintippen genau diese Zeile wieder trifft', () => {
    const i35 = sechs.findIndex((o) => o.totalDeg === 35)
    expect(sagInputFor(sechs, i35)).toBe('0,509')
    sechs.forEach((_, i) => {
      const text = sagInputFor(sechs, i)
      expect(fitArcLength(6, Number(text.replace(',', '.')))?.index).toBe(i)
    })
    // 175° und 177,5° liegen nur 0,5 mm auseinander: dort braucht es eine Stelle mehr
    const i1775 = sechs.findIndex((o) => o.totalDeg === 177.5)
    expect(sagInputFor(sechs, i1775)).toMatch(/^1,909\d$/)
  })
})

describe('kreisAbweichung / fitRadius (Kreissegment aus Bogenlänge + Radius, F30)', () => {
  const rad = (d: number): number => (d * Math.PI) / 180
  /** Radius eines echten Kreisbogens: gleicher Winkel je Modul */
  const rGleich = (grad: number): number => MODULE_W / rad(grad)
  const gebaut = (f: RadiusFit | null): ArcResult | undefined => f?.options[f.index]
  /** Die Zeile mit dem nächsten mittleren Radius – die einfache Wahl, gegen die gemessen wird */
  const naechsterMittelwert = (f: RadiusFit, r: number): ArcResult =>
    f.options.reduce((a, b) => (Math.abs(b.r - r) < Math.abs(a.r - r) ? b : a))

  it('kreisAbweichung: echter Kreisbogen ≈ 0, gerade Wand und engerer Bogen wie von Hand gerechnet', () => {
    expect(kreisAbweichung(Array(12).fill(10), rGleich(10))).toBeLessThan(0.001)
    // Gerade 6 m gegen 5 m, Wandmitte auf dem Kreis: am Ende √(3² + 5²) − 5
    expect(kreisAbweichung(Array(12).fill(0), 5)).toBeCloseTo(Math.sqrt(34) - 5, 4)
    // 12 × 10° (r1 = 2,865 m) gegen 3 m: am Ende, 60° von der Mitte
    const r1 = rGleich(10)
    const ende = Math.hypot(r1 * Math.sin(rad(60)), 3 - r1 * (1 - Math.cos(rad(60)))) - 3
    expect(kreisAbweichung(Array(12).fill(10), 3)).toBeCloseTo(Math.abs(ende), 3)
    // ungerade Modulzahl: Mitte im mittleren Modul
    expect(kreisAbweichung(Array(7).fill(15), rGleich(15))).toBeLessThan(0.001)
  })

  it('RADIUS_MIN: 45° je Modul – der kleinste Radius des uS2+ aus dem Datenblatt (0,637 m)', () => {
    expect(RADIUS_MIN).toBeCloseTo(rGleich(45), 9)
    expect(RADIUS_MIN).toBeCloseTo(MODULES['uS2+'].minRadius ?? 0, 3)
  })

  it('abweichungText: eine Stelle in cm, ab einem Meter in m, unter 0,5 mm „genau“', () => {
    expect(abweichungText(0.0262)).toBe('± 2,6 cm')
    expect(abweichungText(0.03)).toBe('± 3,0 cm')
    expect(abweichungText(0.0005)).toBe('± 0,1 cm')
    expect(abweichungText(0.0004)).toBe('genau')
    expect(abweichungText(0)).toBe('genau')
    expect(abweichungText(0.4531)).toBe('± 45,3 cm')
    expect(abweichungText(1.924)).toBe('± 1,92 m')
  })

  it('5 m Radius, 6 m Bogenlänge: 65° (5 × 5° · 2 × 7,5° · 5 × 5°), 2,6 cm neben dem Kreis – nicht die Zeile mit dem nächsten mittleren Radius (70°, 9,8 cm)', () => {
    const f = fitRadius(6, 5)
    const o = gebaut(f)
    expect(o?.totalDeg).toBe(65)
    expect(o?.mods).toBe(12)
    expect(o?.dist.angles).toEqual([5, 5, 5, 5, 5, 7.5, 7.5, 5, 5, 5, 5, 5])
    expect(o?.ca).toBeCloseTo(5.658, 3)
    expect(o?.sa).toBeCloseTo(0.881, 3)
    expect(f?.abweichung).toBeCloseTo(0.026, 3)
    expect(f?.ideal).toBeCloseTo(68.755, 3)
    expect(f?.outside).toBeNull()
    const einfach = naechsterMittelwert(f!, 5)
    expect(einfach.totalDeg).toBe(70)
    expect(kreisAbweichung(einfach.dist.angles, 5)).toBeCloseTo(0.098, 3)
  })

  it('genau baubar: gleicher Winkel je Modul von 2,5° bis 15° – auch mit dem Radius auf 3 Stellen getippt', () => {
    for (let k = 1; k <= 6; k++) {
      const grad = k * 2.5
      for (const r of [rGleich(grad), Number(rGleich(grad).toFixed(3))]) {
        const f = fitRadius(6, r)
        expect(gebaut(f)?.dist.angles, `${grad}° / ${r}`).toEqual(Array(12).fill(grad))
        expect(f?.abweichung, `${grad}° / ${r}`).toBeLessThan(0.0005)
      }
    }
    // 45° je Modul: der kleinste Radius, 4 Module = Halbkreis
    const eng = fitRadius(2, 0.637)
    expect(gebaut(eng)?.dist.angles).toEqual([45, 45, 45, 45])
    expect(eng?.outside).toBeNull()
  })

  it('Grenze Halbkreis: 1,5 m Radius bei 6 m → Halbkreis (12 × 15°), Hinweis mit 229° und 9 Modulen', () => {
    const f = fitRadius(6, 1.5)
    expect(gebaut(f)?.totalDeg).toBe(180)
    expect(gebaut(f)?.dist.angles).toEqual(Array(12).fill(15))
    expect(f?.outside).toBe('tiefer')
    expect(moduleBisHalbkreis(1.5)).toBe(9)
    expect(moduleBisHalbkreis(rGleich(15))).toBe(12)
    expect(radiusHinweis(f!, 1.5)).toBe(
      'Mit 1,5 m Radius sind 6 m mehr als ein Halbkreis (229°) – gebaut wird der Halbkreis. Bis dahin passen 9 Module.'
    )
    // knapp über dem Halbkreis (181°): der Halbkreis ist die nächste Stufe, kein Hinweis
    const knapp = fitRadius(6, 6 / rad(181))
    expect(gebaut(knapp)?.totalDeg).toBe(180)
    expect(knapp?.outside).toBeNull()
    expect(radiusHinweis(knapp!, 6 / rad(181))).toBeNull()
  })

  it('Grenze flach: unter der halben 2,5°-Stufe → die flachste Form mit Hinweis; 100 m bei 6 m noch nicht', () => {
    const f = fitRadius(6, 1000)
    expect(f?.index).toBe(0)
    expect(f?.outside).toBe('flacher')
    expect(radiusHinweis(f!, 1000)).toBe(
      'Flacher geht es mit 12 Modulen nicht – gebaut wird die flachste Form (2,5°).'
    )
    const hundert = fitRadius(6, 100)
    expect(hundert?.outside).toBeNull()
    expect(radiusHinweis(hundert!, 100)).toBeNull()
    expect(radiusHinweis(fitRadius(6, 5)!, 5)).toBeNull()
  })

  it('Grenzen: Radius unter 0,637 m, 0, negativ oder keine Zahl, Bogenlänge unter einem Modul → kein Ergebnis', () => {
    for (const r of [0.6, 0.636, 0, -5, Number.NaN, Number.POSITIVE_INFINITY])
      expect(fitRadius(6, r), String(r)).toBeNull()
    expect(fitRadius(0.2, 5)).toBeNull()
    expect(fitRadius(Number.NaN, 5)).toBeNull()
    expect(fitRadius(1000 * MODULE_W + 1, 5)).toBeNull()
    // Bogenlänge auf ganze Module gerundet: 6,2 m sind 12 Module
    expect(gebaut(fitRadius(6.2, 5))?.mods).toBe(12)
  })

  it('Raster Bogenlänge 1–20 m × Radius 0,637–40 m: nie weiter vom Kreis als die Zeile mit dem nächsten mittleren Radius, nie über den Halbkreis', () => {
    for (const bogen of [1, 2, 3.5, 6, 10, 20]) {
      for (let r = RADIUS_MIN; r <= 40; r *= 1.15) {
        const f = fitRadius(bogen, r)
        const o = gebaut(f)
        expect(o, `${bogen} m / ${r} m`).toBeDefined()
        if (!f || !o) continue
        expect(o.totalDeg).toBeLessThanOrEqual(180)
        expect(f.abweichung).toBeCloseTo(kreisAbweichung(o.dist.angles, r), 9)
        if (!f.outside) {
          const einfach = kreisAbweichung(naechsterMittelwert(f, r).dist.angles, r)
          expect(f.abweichung, `${bogen} m / ${r} m`).toBeLessThanOrEqual(einfach + 1e-9)
          for (const x of f.options)
            expect(f.abweichung).toBeLessThanOrEqual(kreisAbweichung(x.dist.angles, r) + 1e-9)
        }
      }
    }
  })
})

describe('buildSquircle (Rechteck mit runden Ecken)', () => {
  it('4×2 m, 3 Eck-Module', () => {
    const sq = buildSquircle(4, 2, 3)
    expect(sq.cornerR).toBeCloseTo(0.955, 3) // 3·0,5 / (π/2)
    expect(sq.straightW).toBe(4)
    expect(sq.straightD).toBe(0) // 0-Segmente entfallen
    expect(sq.totalMods).toBe(20) // 2·4 Geraden + 4·3 Ecken
    expect(sq.segs.every((s) => s.count > 0)).toBe(true)
  })
})

describe('segsToAngles (Builder-Segmente → Winkel je Modul)', () => {
  it('gerade → 0°, konkav → negative Winkel, Modulzahl erhalten', () => {
    const angles = segsToAngles([
      { type: 'straight', count: 2 },
      { type: 'curved', count: 4, angle: 90, dir: 'concave' }
    ])
    expect(angles.length).toBe(6)
    expect(angles.slice(0, 2)).toEqual([0, 0])
    expect(angles.slice(2).every((a) => a < 0)).toBe(true)
    expect(angles.slice(2).reduce((s, a) => s + a, 0)).toBeCloseTo(-90, 6)
  })
})

describe('resizeGrid (Belegung im Überlapp behalten, neue Zellen frei=-1)', () => {
  it('2×2 → 3×3', () => {
    const orig = [
      [5, 6],
      [7, 8]
    ]
    expect(resizeGrid(orig, 3, 3)).toEqual([
      [5, 6, -1],
      [7, 8, -1],
      [-1, -1, -1]
    ])
    expect(orig).toEqual([
      [5, 6],
      [7, 8]
    ]) // Original unverändert
  })
})
