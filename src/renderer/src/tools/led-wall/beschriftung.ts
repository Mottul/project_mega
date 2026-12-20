// Beschriftungen der Curving-Zeichnung als Kästen (B29): wie breit eine Beschriftung ist und ob
// sie eine andere, ein Modul oder eine Linie berührt. Alles in Bildschirm-Pixeln.
// Läuft auch in der Handy-PWA (Curving-Rechner): kein `api`, nichts außer ./math einbinden.

import type { Pt } from './math'

/** Achsparalleler Kasten (px) */
export interface Kasten {
  x0: number
  y0: number
  x1: number
  y1: number
}

/** Höhe einer Beschriftung in Vielfachen der Schriftgröße */
export const ZEILE_EM = 1.2

/**
 * Breite einer Beschriftung (px), aus den Zeichen geschätzt – eher zu breit als zu schmal, denn
 * die Systemschrift ist je Gerät eine andere (Segoe UI, SF, Roboto): Ziffern und Buchstaben 0,6 em
 * (fette Ziffern sind in SF so breit), Satzzeichen und Leerzeichen 0,3 em, „°“ 0,4 em, „m“ und
 * der Pfeil 0,9 em.
 */
export function textBreite(text: string, px: number): number {
  let em = 0
  for (const z of text) {
    if (/[,.:;' ]/.test(z)) em += 0.3
    else if (z === '°') em += 0.4
    else if (z === 'm' || z === '↓') em += 0.9
    else em += 0.6
  }
  return em * px
}

/** Kasten einer Beschriftung, deren Mitte (bzw. linker Rand bei `start`) bei x und y steht */
export function textKasten(
  x: number,
  y: number,
  text: string,
  px: number,
  anker: 'start' | 'middle' = 'middle'
): Kasten {
  const w = textBreite(text, px)
  const h = ZEILE_EM * px
  const x0 = anker === 'start' ? x : x - w / 2
  return { x0, y0: y - h / 2, x1: x0 + w, y1: y + h / 2 }
}

/** Kasten um `d` px größer (negativ: kleiner) */
export function weiter(k: Kasten, d: number): Kasten {
  return { x0: k.x0 - d, y0: k.y0 - d, x1: k.x1 + d, y1: k.y1 + d }
}

/** Überlappen sich zwei Kästen? Berührung zählt nicht. */
export function ueberlappt(a: Kasten, b: Kasten): boolean {
  return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
}

/** Kleinster Kasten um alle Punkte und Kästen */
export function umschliessend(punkte: Pt[], kaesten: Kasten[] = []): Kasten {
  const k = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
  for (const p of punkte) {
    k.x0 = Math.min(k.x0, p.x)
    k.y0 = Math.min(k.y0, p.y)
    k.x1 = Math.max(k.x1, p.x)
    k.y1 = Math.max(k.y1, p.y)
  }
  for (const b of kaesten) {
    k.x0 = Math.min(k.x0, b.x0)
    k.y0 = Math.min(k.y0, b.y0)
    k.x1 = Math.max(k.x1, b.x1)
    k.y1 = Math.max(k.y1, b.y1)
  }
  return k
}

/** Schneidet die Strecke a–b den Kasten (auch ganz darin)? Liang-Barsky */
export function streckeTrifft(a: Pt, b: Pt, k: Kasten): boolean {
  let t0 = 0
  let t1 = 1
  const dx = b.x - a.x
  const dy = b.y - a.y
  const grenzen: [number, number][] = [
    [-dx, a.x - k.x0],
    [dx, k.x1 - a.x],
    [-dy, a.y - k.y0],
    [dy, k.y1 - a.y]
  ]
  for (const [p, q] of grenzen) {
    if (p === 0) {
      if (q < 0) return false
    } else {
      const t = q / p
      if (p < 0) t0 = Math.max(t0, t)
      else t1 = Math.min(t1, t)
      if (t0 > t1) return false
    }
  }
  return true
}

/** Liegt der Punkt im Polygon? (Strahlverfahren) */
export function imPolygon(p: Pt, poly: Pt[]): boolean {
  let drin = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]
    const b = poly[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x)
      drin = !drin
  }
  return drin
}

/** Berührt der Kasten das (geschlossene) Polygon – Rand oder Fläche? */
export function polygonTrifft(poly: Pt[], k: Kasten): boolean {
  for (let i = 0; i < poly.length; i++) {
    if (streckeTrifft(poly[i], poly[(i + 1) % poly.length], k)) return true
  }
  return imPolygon({ x: (k.x0 + k.x1) / 2, y: (k.y0 + k.y1) / 2 }, poly)
}
