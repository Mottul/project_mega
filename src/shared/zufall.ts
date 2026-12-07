// Zufall mit festem Startwert für Zufallstests an Grenzflächen zu fremden Eingaben (parseRange,
// decodeOsc, pruefeHerkunft): Ein roter Lauf soll sich wiederholen lassen, Math.random kann das
// nicht. Nicht kryptografisch – nur für Tests.

/** mulberry32 – kleiner, schneller Zufall mit festem Startwert; liefert Zahlen in [0, 1). */
export function zufall(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Ganze Zahl in [0, n) aus einem Zufall von `zufall()`. */
export const wuerfel = (rnd: () => number, n: number): number => Math.floor(rnd() * n)
