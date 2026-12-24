// Kontrast zweier Farben nach WCAG – eine Rechnung für die Akzentschrift im hellen Design
// (accent.ts), die Schrift im Mapping-Testbild (test-patterns/mappingCard.ts) und den Test der
// Farbreihe (launcher/kategorien.test.ts). Rein; läuft auch in der Handy-PWA.

/** Farbton 0–360, Sättigung und Helligkeit in % – wie in den CSS-Variablen */
export type Hsl = [number, number, number]
/** sRGB, Kanäle 0 bis 1 */
export type Rgb = [number, number, number]

/** Wert einer CSS-Variablen lesen: „41 96% 44%“ */
export function liesHsl(wert: string): Hsl {
  const [h, s, l] = wert.split(/\s+/).map((x) => parseFloat(x))
  return [h, s, l]
}

export function hslZuRgb([h, s, l]: Hsl): Rgb {
  const hell = l / 100
  const a = (s / 100) * Math.min(hell, 1 - hell)
  const kanal = (n: number): number => {
    const k = (n + h / 30) % 12
    return hell - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
  }
  return [kanal(0), kanal(8), kanal(4)]
}

/** Farbe mit Deckkraft über einem Grund (wie `bg-primary/20`) */
export function ueber(farbe: Rgb, grund: Rgb, deckkraft: number): Rgb {
  const misch = (i: number): number => deckkraft * farbe[i] + (1 - deckkraft) * grund[i]
  return [misch(0), misch(1), misch(2)]
}

/** Relative Leuchtdichte: 0 = Schwarz … 1 = Weiß */
export function leuchtdichte(farbe: Rgb): number {
  const [r, g, b] = farbe.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Kontrastverhältnis, 1 … 21 – normale Schrift braucht 4,5, Grafik 3 */
export function kontrast(a: Rgb, b: Rgb): number {
  const [hell, dunkel] = [leuchtdichte(a), leuchtdichte(b)].sort((x, y) => y - x)
  return (hell + 0.05) / (dunkel + 0.05)
}
