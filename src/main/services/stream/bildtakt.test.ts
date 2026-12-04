import { describe, expect, it } from 'vitest'
import {
  Bildtakt,
  BILDTAKT_VORGABE,
  rasterStart,
  rueckstandOhneAnlauf,
  rueckstau,
  uhrGesprungen
} from './bildtakt'

const FPS = 30
const T = 1000 / FPS
const { startMs: START } = rasterStart(1_796_300_295_283, FPS)
const TICK = 20

interface Bild {
  /** Ankunft des paint im main */
  t: number
  inhalt: string
  /** Kennung aus der Leiste (ganze ms, wie gelesen) – null: keine */
  kennung: number | null
}

/**
 * Spiegel nachgespielt: Bild n wird bei `ab + n · abstand + phase` gezeichnet (Kennung), sein paint
 * kommt `weg` ms später im main an. Hänger: In [von, bis) läuft im main nichts – kein Takt, die
 * paints dieser Zeit kommen danach gesammelt an, in ihrer Reihenfolge.
 */
function spiegel(
  bisMs: number,
  {
    ab = START + 100,
    abstand = T,
    phase = 0,
    weg = 9,
    zitter = 0,
    kennung = true,
    haenger = [] as [number, number][]
  } = {}
): Bild[] {
  const bilder: Bild[] = []
  for (let n = 0; ; n++) {
    // Zittern deterministisch (kein Zufall im Test): abwechselnd ±zitter
    const d = ab + n * abstand + phase + (n % 2 ? zitter : -zitter)
    if (d > bisMs) break
    let t = d + weg
    for (const [von, bis] of haenger) if (t >= von && t < bis) t = bis + n * 0.01
    bilder.push({ t, inhalt: `f${n}`, kennung: kennung ? Math.round(d) : null })
  }
  return bilder
}

/** Spielt paints und Takt bis `bisMs` ab (ab `vonMs`, wenn ein Lauf fortgesetzt wird) */
function laufen(
  takt: Bildtakt<string>,
  bilder: Bild[],
  bisMs: number,
  haenger: [number, number][] = [],
  vonMs = -Infinity
): string[] {
  const ereignisse: (Bild | { t: number })[] = [
    ...bilder.filter((b) => b.t > vonMs && b.t <= bisMs)
  ]
  for (let t = START; t <= bisMs; t += TICK) {
    if (t > vonMs && !haenger.some(([von, bis]) => t >= von && t < bis)) ereignisse.push({ t })
  }
  // paints gleicher Zeit vor dem Takt (sie warten schon in der Schlange)
  ereignisse.sort((a, b) => a.t - b.t || ('inhalt' in a ? 0 : 1) - ('inhalt' in b ? 0 : 1))
  const strom: string[] = []
  for (const e of ereignisse) {
    if ('inhalt' in e) strom.push(...takt.bild(e.inhalt, e.t, e.kennung))
    else strom.push(...takt.tick(e.t, TICK))
  }
  return strom
}

/** Bildnummern im Strom (Wiederholungen bleiben stehen) */
const nummern = (strom: string[]): number[] => strom.map((s) => Number(s.slice(1)))

/** Wie oft hintereinander dasselbe Bild steht (Wiederholungen) */
const wiederholungen = (strom: string[]): number =>
  strom.filter((s, i) => i > 0 && s === strom[i - 1]).length

describe('Bildtakt – Plätze im Strom', () => {
  it('Start auf dem Raster von ffmpeg (Vielfache von 1/fps seit 1970), nicht davor', () => {
    for (const fps of [25, 30, 50, 60]) {
      const jetzt = 1_796_300_295_283.4
      const { startMs, k0 } = rasterStart(jetzt, fps)
      expect(Number.isInteger(k0)).toBe(true)
      expect(startMs).toBeCloseTo((k0 * 1000) / fps, 6)
      expect(startMs).toBeGreaterThanOrEqual(jetzt)
      expect(startMs - jetzt).toBeLessThan(1000 / fps)
    }
  })

  it('Video im Takt des Stroms: jedes Bild auf seinem Platz, keins doppelt, keins verloren', () => {
    for (const phase of [0, 10, -12, 16.4, -16.4]) {
      const takt = new Bildtakt<string>(START, BILDTAKT_VORGABE)
      const strom = laufen(takt, spiegel(START + 5000, { phase, zitter: 0.6 }), START + 5000)
      const n = nummern(strom)
      // vor dem ersten Bild steht es selbst (Plätze ab dem Start), danach lückenlos
      const ab = n.indexOf(1)
      expect(n.slice(0, ab).every((x) => x === 0)).toBe(true)
      expect(n.slice(ab)).toEqual(n.slice(ab).map((_, i) => i + 1))
      expect(takt.zaehler.verworfen).toBe(0)
      // Die Plätze liegen um die Phase neben den Anzeigezeiten, der Ton bekommt es mit. An der
      // Rundungsgrenze (±16,4 ms) darf es die eine oder die andere Seite sein – ein Platz Abstand
      const rest = (((takt.versatzMs! + phase + T / 2) % T) + T) % T
      expect(Math.abs(rest - T / 2)).toBeLessThan(1)
      expect(Math.abs(takt.versatzMs!)).toBeLessThanOrEqual(0.75 * T)
    }
  })

  it('an der Rundungsgrenze pendelt nichts: Bilder bei einem halben Platz, ±1 ms Zittern', () => {
    const takt = new Bildtakt<string>(START, BILDTAKT_VORGABE)
    const strom = laufen(takt, spiegel(START + 5000, { phase: T / 2, zitter: 1 }), START + 5000)
    expect(takt.zaehler.verworfen).toBe(0)
    expect(wiederholungen(strom.slice(10))).toBe(0)
  })

  it('Hänger des main (0,8 s): die gestauten paints kommen auf ihre Plätze, keine Wiederholung', () => {
    const haenger: [number, number][] = [[START + 1500, START + 2300]]
    const takt = new Bildtakt<string>(START, BILDTAKT_VORGABE)
    const strom = laufen(takt, spiegel(START + 4000, { haenger }), START + 4000, haenger)
    const n = nummern(strom)
    const ab = n.indexOf(1)
    expect(n.slice(ab)).toEqual(n.slice(ab).map((_, i) => i + 1))
    expect(takt.zaehler.verworfen).toBe(0)
    // Position folgt der Uhr: höchstens Geduld plus ein Platz dahinter
    const soll = ((START + 4000 - START) * FPS) / 1000
    expect(takt.position).toBeGreaterThan(soll - (BILDTAKT_VORGABE.geduldMs / T + 2))
  })

  it('Takt-Schläge zwischen den gestauten paints füllen nichts vor', () => {
    // Nach dem Hänger arbeitet der main die gestauten paints ab (je 4 ms: Bild umwandeln,
    // schreiben), dazwischen kommt der Takt wieder dran – er darf ihre Plätze nicht vorher mit
    // Wiederholungen füllen, sonst fielen die echten Bilder weg
    const haenger: [number, number][] = [[START + 1500, START + 2300]]
    // der Reihe nach: Was nach dem Hänger kommt, wartet hinter der Schlange
    let frei = -Infinity
    let gestaut = 0
    const bilder = spiegel(START + 4000).map((b) => {
      const bereit = b.t >= START + 1500 && b.t < START + 2300 ? START + 2300 : b.t
      const t = Math.max(bereit, frei)
      if (t > b.t) gestaut++
      frei = t + 4
      return { ...b, t }
    })
    expect(gestaut).toBeGreaterThan(20)
    const takt = new Bildtakt<string>(START, BILDTAKT_VORGABE)
    const strom = laufen(takt, bilder, START + 4000, haenger)
    const n = nummern(strom)
    const ab = n.indexOf(1)
    expect(n.slice(ab)).toEqual(n.slice(ab).map((_, i) => i + 1))
    expect(takt.zaehler.verworfen).toBe(0)
  })

  it('paints verspätet, der main läuft weiter: Plätze schon wiederholt, das jüngste Bild bleibt', () => {
    // Die letzten 300 ms Video kommen erst 300 ms später an, gesammelt (GPU beschäftigt) – länger
    // als die Geduld: Ihre Plätze sind schon mit dem Bild davor gefüllt. Danach steht das Video.
    const bilder = spiegel(START + 1300).map((b, n) =>
      b.t > START + 1000 ? { ...b, t: START + 1600 + n * 0.01 } : b
    )
    const takt = new Bildtakt<string>(START, BILDTAKT_VORGABE)
    const strom = laufen(takt, bilder, START + 2500)
    expect(takt.zaehler.verworfen).toBeGreaterThan(0)
    // die Reihenfolge im Strom bleibt aufsteigend, stehen bleibt das jüngste Bild
    const n = nummern(strom)
    expect(n.every((x, i) => i === 0 || x >= n[i - 1])).toBe(true)
    expect(strom.at(-1)).toBe(bilder.at(-1)!.inhalt)
    expect(takt.position).toBeGreaterThan(((2500 - BILDTAKT_VORGABE.geduldMs) * FPS) / 1000 - 2)
  })

  it('ein Bild spät gezeichnet (0,6 Platz): bleibt auf seinem Platz, keine Lücke, kein Wegfall', () => {
    const bilder = spiegel(START + 3000).map((b, n) =>
      n === 40 ? { ...b, t: b.t + 0.6 * T, kennung: b.kennung! + Math.round(0.6 * T) } : b
    )
    const takt = new Bildtakt<string>(START, BILDTAKT_VORGABE)
    const strom = laufen(takt, bilder, START + 3000)
    const n = nummern(strom)
    const ab = n.indexOf(1)
    expect(n.slice(ab)).toEqual(n.slice(ab).map((_, i) => i + 1))
    expect(takt.zaehler.verworfen).toBe(0)
  })

  it('erstes Bild außer der Reihe: die Phase stellt sich ein, ohne dass ein Bild wegfällt', () => {
    // Der Spiegel zeichnet im Raster einen halben Platz neben dem des Stroms, das erste Bild aber
    // kam zu einer anderen Zeit (Seite gerade geladen) – es gibt die Phase zuerst falsch vor
    const bilder = spiegel(START + 3000, { phase: T / 2, zitter: 1 })
    bilder[0] = { ...bilder[0], kennung: bilder[0].kennung! - Math.round(T / 2) }
    const takt = new Bildtakt<string>(START, BILDTAKT_VORGABE)
    const strom = laufen(takt, bilder, START + 3000)
    expect(takt.zaehler.verworfen).toBe(0)
    expect(wiederholungen(strom.slice(5))).toBeLessThanOrEqual(1)
  })

  it('Raster des Fensters verschoben, dann Pause: danach liegen die Bilder wie vorher', () => {
    // 2 s Video 3 ms neben dem Raster des Stroms, dann verschiebt sich das Fenster um 17 ms (sein
    // Takt setzte nach einem Stocken neu an), dann 1 s Pause. Nach der Pause sollen die Bilder so
    // neben ihrer Zeit liegen wie davor – sonst spränge die Verschiebung des Tons mit.
    const bilder: Bild[] = []
    const dazu = (n: number, neben: number): void => {
      const d = START + 100 + neben + n * T
      bilder.push({ t: d + 9, inhalt: `f${n}`, kennung: Math.round(d) })
    }
    for (let n = 0; n < 60; n++) dazu(n, 3)
    for (let n = 60; n < 120; n++) dazu(n, 20)
    for (let n = 150; n < 240; n++) dazu(n, 20)
    const takt = new Bildtakt<string>(START, BILDTAKT_VORGABE)
    laufen(takt, bilder, START + 4100)
    const vorher = takt.versatzMs!
    laufen(takt, bilder, START + 9000, [], START + 4100)
    expect(Math.abs(takt.versatzMs! - vorher)).toBeLessThan(2)
    expect(takt.zaehler.verworfen).toBe(0)
  })

  it('Überblendung mit 60 Hz zum stehenden Video: Zwischenbilder verdrängen keine Videobilder', () => {
    // Videobilder (gerade Nummern, neue Kennung) mit 30 Bildern/s, dazwischen paints der
    // Überblendung (ungerade, Kennung des Videobildes davor), alle 20 ms unterwegs. Ab 1,5 s steht
    // das Video, die Überblendung läuft weiter.
    const weg = 20
    const bilder: Bild[] = []
    let kennung = 0
    for (let i = 0; START + 100 + i * (T / 2) <= START + 2500; i++) {
      const d = START + 100 + 15 + i * (T / 2)
      const video = i % 2 === 0 && d <= START + 1500
      if (video) kennung = Math.round(d)
      bilder.push({ t: d + weg, inhalt: `f${i}`, kennung })
    }
    const takt = new Bildtakt<string>(START, BILDTAKT_VORGABE)
    const strom = laufen(takt, bilder, START + 3000)
    const n = nummern(strom)
    // nie zurück zu einem älteren paint, kein Videobild verloren
    expect(n.every((x, i) => i === 0 || x >= n[i - 1])).toBe(true)
    const videos = bilder.filter((b, i) => i % 2 === 0 && b.t - weg <= START + 1500)
    for (const b of videos) expect(n).toContain(Number(b.inhalt.slice(1)))
    expect(takt.zaehler.verworfen).toBe(0)
    // die Überblendung danach kommt an, bis zum letzten paint
    expect(strom.at(-1)).toBe(bilder.at(-1)!.inhalt)
  })

  it('Standbild: nach der Geduld wiederholt der Takt das letzte Bild, die Zeit läuft mit', () => {
    const takt = new Bildtakt<string>(START, BILDTAKT_VORGABE)
    const strom = laufen(takt, spiegel(START + 400), START + 3000)
    const letztes = strom.at(-1)
    expect(strom.slice(-30).every((s) => s === letztes)).toBe(true)
    const soll = ((3000 - BILDTAKT_VORGABE.geduldMs) * FPS) / 1000
    expect(Math.abs(takt.position - soll)).toBeLessThanOrEqual(2)
  })

  it('Video mit 25 Bildern/s im 30er-Strom: jedes Bild da, jeder sechste Platz wiederholt', () => {
    const takt = new Bildtakt<string>(START, BILDTAKT_VORGABE)
    const strom = laufen(takt, spiegel(START + 6000, { abstand: 40 }), START + 6000)
    expect(takt.zaehler.verworfen).toBe(0)
    const mitte = strom.slice(30, 150)
    expect(wiederholungen(mitte)).toBeGreaterThanOrEqual(19)
    expect(wiederholungen(mitte)).toBeLessThanOrEqual(21)
  })

  it('Fenster mit 60 Bildern/s (NDI), Strom mit 30: jedes zweite Bild fällt weg, keine Lücke', () => {
    const takt = new Bildtakt<string>(START, BILDTAKT_VORGABE)
    const strom = laufen(takt, spiegel(START + 4000, { abstand: T / 2, zitter: 0.4 }), START + 4000)
    const mitte = nummern(strom.slice(15, 100))
    expect(wiederholungen(strom.slice(15, 100))).toBe(0)
    for (let i = 1; i < mitte.length; i++) expect(mitte[i] - mitte[i - 1]).toBeLessThanOrEqual(3)
    // überzählig, nicht zu spät: Das Protokoll meldet nur, was zu spät kam
    expect(takt.zaehler.verworfen).toBe(0)
    expect(takt.zaehler.ueberzaehlig).toBeGreaterThan(50)
  })

  it('ohne Kennung (Stage-Timer): auf dem Platz der Ankunft, dazwischen Wiederholungen', () => {
    // ein Bild je Sekunde, mal früher, mal später angekommen
    const bilder: Bild[] = [0, 1, 2, 3].map((s) => ({
      t: START + 200 + s * 1000 + (s % 2 ? 7 : -5),
      inhalt: `f${s}`,
      kennung: null
    }))
    const takt = new Bildtakt<string>(START, BILDTAKT_VORGABE)
    const strom = laufen(takt, bilder, START + 4500)
    const n = nummern(strom)
    // das erste Bild füllt auch die Plätze ab dem Start, jedes weitere beginnt an seiner Ankunft
    for (const [s, b] of bilder.entries()) {
      if (s > 0) expect(n.indexOf(s)).toBe(Math.round(((b.t - START) * FPS) / 1000))
    }
    expect(takt.versatzMs).toBeNull()
  })

  it('gleiche Kennung wie zuvor (Video steht, Bild drumherum neu): gilt ab seiner Ankunft', () => {
    const video = spiegel(START + 1000)
    const letzte = video.at(-1)!
    // Video angehalten; 500 ms später zeigt die Seite ein Standbild – die Leiste trägt noch die
    // Kennung des letzten Videobildes
    const standbild: Bild = { t: letzte.t + 500, inhalt: 'f999', kennung: letzte.kennung }
    const takt = new Bildtakt<string>(START, BILDTAKT_VORGABE)
    const strom = laufen(takt, [...video, standbild], START + 2500)
    const platz = Math.round(((standbild.t - START) * FPS) / 1000)
    expect(strom[platz - 1]).toBe(letzte.inhalt)
    expect(strom[platz]).toBe('f999')
    expect(strom.at(-1)).toBe('f999')
    expect(takt.zaehler.verworfen).toBe(0)
  })

  it('Bilder vor dem Start zählen nicht, der Strom beginnt mit dem ersten danach', () => {
    const takt = new Bildtakt<string>(START, BILDTAKT_VORGABE)
    const strom = laufen(takt, spiegel(START + 1000, { ab: START - 40 }), START + 1000)
    expect(strom[0]).toBe('f1')
    expect(nummern(strom).slice(0, 10)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  })

  it('Kennung kurz nach der Ankunft (Bild vor der Uhr gezeichnet, ST8): gilt bis 100 ms', () => {
    // Chromium wählt ein Bild für den nächsten Frame – der Spiegel zeichnet es, bevor die
    // Medien-Uhr es erreicht (CI: bis 44 ms), der paint kommt kaum später an
    for (const weg of [-45, -90]) {
      const takt = new Bildtakt<string>(START, BILDTAKT_VORGABE)
      const n = nummern(laufen(takt, spiegel(START + 3000, { weg }), START + 3000))
      const ab = n.indexOf(1)
      expect(n.slice(ab)).toEqual(n.slice(ab).map((_, i) => i + 1))
      expect(takt.zaehler.ohneKennung).toBe(0)
      expect(takt.zaehler.verworfen).toBe(0)
    }
    const weit = new Bildtakt<string>(START, BILDTAKT_VORGABE)
    laufen(weit, spiegel(START + 1000, { weg: -150 }), START + 1000)
    expect(weit.zaehler.ohneKennung).toBeGreaterThan(20)
  })

  it('unglaubwürdige Kennung (Sekunden alt oder in der Zukunft): Platz der Ankunft', () => {
    const takt = new Bildtakt<string>(START, BILDTAKT_VORGABE)
    expect(takt.bild('a', START + 500, START - 5000)).toHaveLength(16)
    expect(takt.bild('b', START + 1000, START + 3000)).toHaveLength(15)
    expect(takt.versatzMs).toBeNull()
  })
})

describe('Bildtakt – Rückstau bei ffmpeg', () => {
  const BYTES = 1280 * 720 * 4

  it('ein Schub nach einem Hänger geht ganz hinaus, mit den echten Bildern', () => {
    // 0,8 s Hänger: 24 Bilder auf einmal – ffmpeg liest sie in Sekundenbruchteilen
    expect(rueckstau(0, BYTES, FPS)).toBe('schreiben')
    expect(rueckstau(24 * BYTES, BYTES, FPS)).toBe('schreiben')
    expect(rueckstau(30 * BYTES, BYTES, FPS)).toBe('schreiben')
  })

  it('kommt ffmpeg nicht nach (über 1 s Rückstand): das letzte Bild wiederholen', () => {
    expect(rueckstau(31 * BYTES, BYTES, FPS)).toBe('wiederholen')
    expect(rueckstau(90 * BYTES, BYTES, FPS)).toBe('wiederholen')
  })

  it('über 3 s Rückstand: ffmpeg neu starten', () => {
    expect(rueckstau(91 * BYTES, BYTES, FPS)).toBe('neustart')
    // in Sekunden gemessen, nicht in Bildern: bei 15 Bildern/s schon ab 46
    expect(rueckstau(46 * BYTES, BYTES, 15)).toBe('neustart')
  })

  it('der Anlauf (Plätze bis zur Verbindung, auf einmal geschrieben) ist kein Rückstand', () => {
    // ffmpeg verband sich erst nach 4 s: 120 Plätze mit dem ersten Bild auf einmal
    const anlauf = 120 * BYTES
    expect(rueckstandOhneAnlauf(anlauf, anlauf, anlauf)).toBe(0)
    // ein neues Bild dahinter, ffmpeg hat noch nichts gelesen: nur das zählt
    expect(rueckstandOhneAnlauf(anlauf + BYTES, anlauf + BYTES, anlauf)).toBe(BYTES)
    // ffmpeg hat 100 Plätze gelesen, 20 Bilder kamen dazu: 20 vom Anlauf + 20 neue warten
    const gesendet = anlauf + 20 * BYTES
    expect(rueckstandOhneAnlauf(40 * BYTES, gesendet, anlauf)).toBe(20 * BYTES)
    expect(rueckstau(rueckstandOhneAnlauf(40 * BYTES, gesendet, anlauf), BYTES, FPS)).toBe(
      'schreiben'
    )
  })

  it('nach dem Anlauf zählt wieder alles, was wartet', () => {
    const anlauf = 36 * BYTES
    // Anlauf ganz hinaus, danach staut sich ffmpeg: 31 Bilder warten – kommt nicht nach
    expect(rueckstandOhneAnlauf(31 * BYTES, anlauf + 40 * BYTES, anlauf)).toBe(31 * BYTES)
    // ohne Anlauf (0) ist es der Rückstand selbst
    expect(rueckstandOhneAnlauf(31 * BYTES, 500 * BYTES, 0)).toBe(31 * BYTES)
  })
})

describe('Bildtakt – Uhr gesprungen', () => {
  it('vor dem ersten Bild nie (das Spiegelfenster lädt noch)', () => {
    expect(uhrGesprungen(0, START, START + 60_000, FPS)).toBe(false)
  })

  it('Rückstand nach einem Hänger von einigen Sekunden ist kein Sprung', () => {
    expect(uhrGesprungen(30, START, START + 1000 + 8000, FPS)).toBe(false)
  })

  it('Uhr vor- oder zurückgestellt (über 10 s neben dem Strom): Sprung', () => {
    expect(uhrGesprungen(300, START, START + 10_000 + 3_600_000, FPS)).toBe(true)
    expect(uhrGesprungen(300, START, START + 10_000 - 11_000, FPS)).toBe(true)
  })
})
