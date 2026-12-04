import { describe, expect, it } from 'vitest'
import {
  KENNUNG_BREITE,
  KENNUNG_FELD,
  KENNUNG_HOEHE,
  kennungFelder,
  kennungZeit,
  leistenZeilen,
  liesKennung
} from './bildkennung'

const ZWEI32 = 2 ** 32
const JETZT = 1_796_300_295_283

/**
 * Ein paint wie aus dem Spiegelfenster: grauer Bildinhalt, darunter die Leiste (Hintergrund
 * schwarz, die Felder links). `skala`: so viel größer malt das Fenster als geplant (Bildschirm-
 * Skalierung – 1280 × 728 kommt z. B. als 1282 × 729); gezeichnet wird wie der Compositor, das
 * Feld an jeder Stelle nach seiner Lage in CSS-Pixeln.
 */
function paint(
  felder: boolean[] | null,
  breite = 1280,
  bildHoehe = 720,
  skala = 1
): { bgra: Uint8Array; breite: number; hoehe: number; leiste: number } {
  const b = Math.round(breite * skala)
  const h = Math.round((bildHoehe + KENNUNG_HOEHE) * skala)
  const leiste = leistenZeilen(h, bildHoehe)
  const bgra = new Uint8Array(b * h * 4)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < b; x++) {
      const i = (y * b + x) * 4
      let v = 0x80
      if (y >= h - leiste) {
        const k = Math.floor(x / skala / KENNUNG_FELD)
        v = felder && k < felder.length && felder[k] ? 0xff : 0x00
      }
      bgra[i] = bgra[i + 1] = bgra[i + 2] = v
      bgra[i + 3] = 0xff
    }
  }
  return { bgra, breite: b, hoehe: h, leiste }
}

describe('Kennung je Bild (Leiste unter dem Bild)', () => {
  it('Wanduhr hin und zurück: die unteren 32 Bit, daraus wieder die volle Zeit', () => {
    for (const ms of [JETZT, JETZT + 0.4, JETZT - 33.3, 0, ZWEI32 - 1, ZWEI32 * 3 + 5]) {
      const p = paint(kennungFelder(ms))
      const unten = liesKennung(p.bgra, p.breite, p.hoehe, p.leiste, 1)
      expect(unten).toBe(Math.round(ms) % ZWEI32)
      expect(kennungZeit(unten!, Math.round(ms) + 250)).toBe(Math.round(ms))
    }
  })

  it('40 Felder passen auch ins kleinste Fenster (320 px)', () => {
    expect(kennungFelder(JETZT)).toHaveLength(40)
    expect(KENNUNG_BREITE).toBeLessThanOrEqual(320)
  })

  it('mit Bildschirm-Skalierung (paint etwas größer als geplant) gelesen', () => {
    for (const skala of [729 / 728, 1.25, 1.5, 2]) {
      const p = paint(kennungFelder(JETZT), 1280, 720, skala)
      expect(liesKennung(p.bgra, p.breite, p.hoehe, p.leiste, p.breite / 1280)).toBe(JETZT % ZWEI32)
    }
  })

  it('ohne gültige Kennung: schwarz (noch nichts gezeichnet), weiß, ein Bit falsch', () => {
    const schwarz = paint(null)
    expect(liesKennung(schwarz.bgra, schwarz.breite, schwarz.hoehe, schwarz.leiste, 1)).toBeNull()
    const weiss = paint(new Array(40).fill(true))
    expect(liesKennung(weiss.bgra, weiss.breite, weiss.hoehe, weiss.leiste, 1)).toBeNull()
    for (const k of [0, 17, 31, 32, 39]) {
      const f = kennungFelder(JETZT)
      f[k] = !f[k]
      const p = paint(f)
      expect(liesKennung(p.bgra, p.breite, p.hoehe, p.leiste, 1)).toBeNull()
    }
  })

  it('zu schmal oder ohne Leiste: null statt Lesen über das Ende', () => {
    const p = paint(kennungFelder(JETZT), 200)
    expect(liesKennung(p.bgra, p.breite, p.hoehe, p.leiste, 1)).toBeNull()
    expect(liesKennung(p.bgra, p.breite, p.hoehe, 0, 1)).toBeNull()
    expect(liesKennung(new Uint8Array(16), 4, 8, 4, 1)).toBeNull()
  })

  it('volle Zeit über den Überlauf der 32 Bit hinweg: die nächste an jetzt', () => {
    const vorUeberlauf = ZWEI32 * 418 - 10 // 10 ms vor dem Überlauf der unteren 32 Bit
    const unten = vorUeberlauf % ZWEI32
    // gelesen 30 ms später, schon nach dem Überlauf
    expect(kennungZeit(unten, vorUeberlauf + 30)).toBe(vorUeberlauf)
    // und umgekehrt: Kennung kurz nach dem Überlauf, jetzt noch davor (Uhren nie ganz gleich)
    expect(kennungZeit(5, ZWEI32 * 418 - 2)).toBe(ZWEI32 * 418 + 5)
  })

  it('Zeilen der Leiste im paint: geplant 8, mit Skalierung mehr', () => {
    expect(leistenZeilen(728, 720)).toBe(8)
    expect(leistenZeilen(729, 720)).toBe(8)
    expect(leistenZeilen(1092, 720)).toBe(12)
    expect(leistenZeilen(1088, 1080)).toBe(8)
  })
})
