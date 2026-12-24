// Umschaltbarer Marken-Akzent (Primärfarbe). Wie beim Theme wird der Wert SYNCHRON
// vor dem ersten Rendern angewandt (kein Farb-Flackern). Quelle der Wahrheit bleibt
// settings.json; localStorage spiegelt nur für den Boot.
//
// Technik: ein einziges <style id="accent-vars"> überschreibt --primary/--ring/
// --primary-foreground/--primary-text für :root (dunkel) und :root.light (hell). So bleibt die
// bestehende Hell/Dunkel-Logik aus main.css unangetastet – wir tauschen nur Werte.
//
// --primary ist die Farbe der Flächen, Rahmen und Regler, --primary-text dieselbe als Schrift
// (`text-primary`, tailwind.config.js): Im hellen Design ist der Akzent dafür zu blass (B13).

import type { AccentId } from '@shared/types'
import { hslZuRgb, kontrast, liesHsl, ueber, type Hsl } from './kontrast'

interface AccentVars {
  /** "H S% L%" für --primary und --ring */
  p: string
  /** "H S% L%" für --primary-foreground (Text auf Akzentflächen) */
  pf: string
}
interface Accent {
  id: AccentId
  label: string
  dark: AccentVars
  light: AccentVars
}

// Werte je Akzent für dunkel + hell (hell etwas kräftiger/dunkler, damit der
// Akzent auf weißem Grund lesbar bleibt – analog zur Gold-Marke in main.css).
export const ACCENTS: Accent[] = [
  {
    id: 'gold',
    label: 'Gold',
    dark: { p: '46 100% 59%', pf: '240 8% 8%' },
    light: { p: '41 96% 44%', pf: '40 45% 11%' }
  },
  {
    id: 'amber',
    label: 'Bernstein',
    dark: { p: '32 100% 55%', pf: '30 45% 8%' },
    light: { p: '28 92% 45%', pf: '30 45% 10%' }
  },
  {
    id: 'teal',
    label: 'Türkis',
    dark: { p: '172 80% 45%', pf: '180 60% 6%' },
    light: { p: '174 84% 30%', pf: '0 0% 100%' }
  },
  {
    id: 'blue',
    label: 'Blau',
    dark: { p: '213 94% 62%', pf: '214 80% 10%' },
    light: { p: '221 83% 50%', pf: '0 0% 100%' }
  },
  {
    id: 'violet',
    label: 'Violett',
    dark: { p: '258 92% 68%', pf: '258 60% 10%' },
    light: { p: '262 83% 55%', pf: '0 0% 100%' }
  },
  {
    id: 'pink',
    label: 'Pink',
    dark: { p: '330 90% 64%', pf: '330 60% 10%' },
    light: { p: '333 80% 50%', pf: '0 0% 100%' }
  },
  {
    id: 'green',
    label: 'Grün',
    dark: { p: '142 70% 48%', pf: '144 60% 7%' },
    light: { p: '142 72% 33%', pf: '0 0% 100%' }
  },
  // Rot fehlt bewusst: Rot heißt in der App „live auf der Ausgabe“ (Ausgabe-Leiste).
  {
    id: 'lime',
    label: 'Limette',
    dark: { p: '84 78% 55%', pf: '85 60% 7%' },
    light: { p: '84 80% 34%', pf: '80 60% 6%' }
  },
  {
    id: 'cyan',
    label: 'Cyan',
    dark: { p: '189 85% 52%', pf: '190 70% 7%' },
    light: { p: '191 91% 32%', pf: '0 0% 100%' }
  },
  {
    id: 'indigo',
    label: 'Indigo',
    dark: { p: '234 85% 72%', pf: '235 55% 12%' },
    light: { p: '239 65% 52%', pf: '0 0% 100%' }
  },
  {
    id: 'orchid',
    label: 'Orchidee',
    dark: { p: '292 78% 70%', pf: '292 50% 10%' },
    light: { p: '292 62% 44%', pf: '0 0% 100%' }
  },
  {
    id: 'rose',
    label: 'Rosé',
    dark: { p: '350 90% 78%', pf: '350 55% 12%' },
    light: { p: '345 70% 46%', pf: '0 0% 100%' }
  },
  {
    id: 'silver',
    label: 'Silber',
    dark: { p: '220 12% 78%', pf: '220 20% 8%' },
    light: { p: '220 10% 36%', pf: '0 0% 100%' }
  }
]

const STORAGE_KEY = 'av-accent'
const STYLE_ID = 'accent-vars'

function accentById(id: string): Accent {
  return ACCENTS.find((a) => a.id === id) ?? ACCENTS[0]
}

/** Vorschaufarbe für den Wähler (Hue ist die Identität, daher dunkle Variante). */
export function accentSwatch(a: Accent): string {
  return `hsl(${a.dark.p})`
}

/** Kontrast, den normale Schrift braucht (WCAG AA) */
const LESBAR = 4.5
/** Seite im hellen Design (`--background` in assets/main.css) */
const SEITE_HELL: Hsl = [240, 20, 99]
/** Kräftigster eigener Ton, auf dem Akzentschrift steht (`bg-primary/20`: Badge) */
const TON = 0.2

/**
 * Akzent als Schrift im hellen Design: derselbe Farbton, so weit abgedunkelt, dass er auch auf
 * dem eigenen Ton lesbar ist – dort steht er oft (gewählte Knöpfe, Badges), und der schluckt
 * mehr Kontrast als Weiß.
 */
export function schriftAufHell(p: string): string {
  const [h, s, l] = liesHsl(p)
  const grund = ueber(hslZuRgb([h, s, l]), hslZuRgb(SEITE_HELL), TON)
  let hell = l
  while (hell > 0 && kontrast(hslZuRgb([h, s, hell]), grund) < LESBAR) hell--
  return `${h} ${s}% ${hell}%`
}

/** Variablen eines Akzents für beide Designs */
export function accentCss(a: Accent): string {
  const block = (v: AccentVars, schrift: string): string =>
    `{--primary:${v.p};--ring:${v.p};--primary-foreground:${v.pf};--primary-text:${schrift};}`
  return `:root${block(a.dark, a.dark.p)}:root.light${block(a.light, schriftAufHell(a.light.p))}`
}

/** Akzent als CSS-Variablen am <head> setzen (überschreibt main.css-Werte). */
export function applyAccent(id: AccentId): void {
  const a = accentById(id)
  let el = document.getElementById(STYLE_ID) as HTMLStyleElement | null
  if (!el) {
    el = document.createElement('style')
    el.id = STYLE_ID
    document.head.appendChild(el)
  }
  el.textContent = accentCss(a)
}

export function persistAccent(id: AccentId): void {
  try {
    localStorage.setItem(STORAGE_KEY, id)
  } catch {
    // localStorage nicht verfügbar -> nur für diese Sitzung
  }
}

export function storedAccent(): AccentId {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    if (v && ACCENTS.some((a) => a.id === v)) return v as AccentId
  } catch {
    // ignorieren
  }
  return 'gold'
}
