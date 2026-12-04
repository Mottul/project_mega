// Kennung je Bild im Spiegel des Video-Players (Paket ST6; rein, getestet). Der Spiegel zeichnet
// jedes Videobild im Rückruf des Videos (requestVideoFrameCallback) selbst in eine Leinwand und
// im selben Rückruf in eine Leiste unter dem Bild, wann die Medien-Uhr bei diesem Bild stand (ST8:
// Wanduhr − (currentTime − Medienzeit des Bildes), in ms) als schwarz-weiße Felder, dazu Prüfbits.
// Nach derselben Uhr läuft der Ton – so liegt jedes Bild im Stream dort, wo sein Ton liegt, gleich
// wann der Spiegel es zeichnete. Steht das Video, gilt die Wanduhr des Zeichnens. Was ein Rückruf
// zeichnet, landet im selben paint – der main liest also aus jedem paint die Zeit genau dieses
// Bildes, auch wenn die paints nach einem Stocken gestaut ankommen. Gemessen (Labor 3.12.2026,
// Windows): 1.100 von 1.100 paints passten, auch bei 30 Stockungen des main bis 200 ms. Unter
// Last hat das Video beim Zeichnen oft schon das nächste Bild (Chromium wechselt es auf einem
// anderen Thread; CI-Linux 25 von 140) – der Spiegel zeichnet dann dieses als VideoFrame, und die
// Kennung gilt dessen Medienzeit (PlaybackEngine). Die Kennung gilt dem Bild, das man sieht:
// Zeichnet die verborgene Ebene (nächstes Medium vorgeladen), bleibt die Leiste. Eine Marke im
// Rückruf neben einem <video>, das der Compositor selbst zeigt, landete dagegen je nach System im
// selben paint oder eines später (Messung #250: macOS 31 % zu 68 %; Skill review-checkliste).
//
// Schwarz und Weiß statt der untersten Bits einzelner Pixel: Farbprofil (macOS) und Bildschirm-
// Skalierung verändern Zwischenwerte, Schwarz und Weiß bleiben. NDI und Stream bekommen das Bild
// ohne die Leiste (erfassung/offscreenErfassung.ts).

/** Höhe der Leiste unter dem Bild (CSS-px) – um so viel ist das Spiegelfenster höher als das Bild */
export const KENNUNG_HOEHE = 8
/** Breite eines Feldes (CSS-px) */
export const KENNUNG_FELD = 6
/** 32 Bit Wanduhr (ms, die unteren – sie laufen alle 49,7 Tage über) und 8 Prüfbits */
const ZEIT_BITS = 32
const PRUEF_BITS = 8
export const KENNUNG_BITS = ZEIT_BITS + PRUEF_BITS
/** So breit sind alle Felder zusammen (CSS-px) – passt ins kleinste Fenster (320 px) */
export const KENNUNG_BREITE = KENNUNG_BITS * KENNUNG_FELD

const ZWEI32 = 2 ** 32

/** CRC-8 (Polynom 0x07) mit Startwert 0xFF: Eine ganz schwarze Leiste (noch nichts gezeichnet)
 *  ist so keine gültige Kennung für die Zeit 0. */
function pruefsumme(wert: number): number {
  let crc = 0xff
  for (let i = 0; i < 4; i++) {
    crc ^= (wert >>> (8 * i)) & 0xff
    for (let b = 0; b < 8; b++) crc = crc & 0x80 ? ((crc << 1) ^ 0x07) & 0xff : (crc << 1) & 0xff
  }
  return crc
}

/** Felder der Kennung von links nach rechts (true = weiß): Zeit (niedrigstes Bit zuerst), Prüfbits */
export function kennungFelder(ms: number): boolean[] {
  const unten = Math.round(ms) % ZWEI32
  const crc = pruefsumme(unten)
  const felder: boolean[] = []
  for (let k = 0; k < ZEIT_BITS; k++) felder.push(((unten >>> k) & 1) === 1)
  for (let k = 0; k < PRUEF_BITS; k++) felder.push(((crc >> k) & 1) === 1)
  return felder
}

/**
 * So viele Zeilen unten im paint gehören zur Leiste. Mit Bildschirm-Skalierung malt das unsichtbare
 * Fenster nicht genau in der geplanten Größe (1280 × 728 kam als 1282 × 729), die Leiste wächst mit.
 */
export function leistenZeilen(paintHoehe: number, bildHoehe: number): number {
  return Math.round((KENNUNG_HOEHE * paintHoehe) / (bildHoehe + KENNUNG_HOEHE))
}

/**
 * Kennung aus einem paint (BGRA, Zeilen ohne Lücke): die unteren 32 Bit der Wanduhr, zu der die
 * Medien-Uhr des Spiegels bei diesem Bild stand – null, wenn keine gültige darin steht (noch
 * nichts gezeichnet, ein Prüfbit passt nicht). Gelesen wird je Feld ein Pixel in der Mitte der
 * Leiste. `skala`: paint-Breite durch geplante Breite.
 */
export function liesKennung(
  bgra: Uint8Array,
  breite: number,
  hoehe: number,
  leiste: number,
  skala: number
): number | null {
  if (leiste < 1 || leiste >= hoehe || !(skala > 0)) return null
  const y = hoehe - leiste + Math.floor(leiste / 2)
  const bit = (k: number): boolean | null => {
    const x = Math.floor((k * KENNUNG_FELD + KENNUNG_FELD / 2) * skala)
    if (x >= breite) return null
    const i = (y * breite + x) * 4
    if (i + 2 >= bgra.length) return null
    return (bgra[i] + bgra[i + 1] + bgra[i + 2]) / 3 > 127
  }
  let unten = 0
  for (let k = 0; k < ZEIT_BITS; k++) {
    const b = bit(k)
    if (b === null) return null
    if (b) unten += 2 ** k
  }
  let crc = 0
  for (let k = 0; k < PRUEF_BITS; k++) {
    const b = bit(ZEIT_BITS + k)
    if (b === null) return null
    if (b) crc |= 1 << k
  }
  return crc === pruefsumme(unten) ? unten : null
}

/** Volle Wanduhr (ms) aus den unteren 32 Bit: die, die `jetztMs` am nächsten liegt */
export function kennungZeit(unten: number, jetztMs: number): number {
  const basis = jetztMs - (((jetztMs % ZWEI32) + ZWEI32) % ZWEI32)
  let beste = basis + unten
  for (const k of [basis - ZWEI32 + unten, basis + ZWEI32 + unten]) {
    if (Math.abs(k - jetztMs) < Math.abs(beste - jetztMs)) beste = k
  }
  return beste
}
