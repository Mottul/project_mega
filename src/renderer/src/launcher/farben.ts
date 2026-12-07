// Farbreihe des Startbildschirms: Die Kategorien des Katalogs tragen je eine feste Farbe (B31),
// eigene Favoriten-Kategorien eine, die man selbst wählt – aus derselben Reihe, damit beides
// zusammenpasst und jede Farbe geprüft ist (Kontrast und Abstand in kategorien.test.ts, Werte
// in assets/kategorien.css). Rein -> auch normalizeGroups prüft damit gespeicherte Werte.

import type { KategorieFarbe, ToolCategoryId } from '@shared/types'

export interface FarbKlassen {
  label: string
  /** Symbol im Titel */
  text: string
  /** Strich links am Titel */
  strich: string
  /** Fläche eines getönten Blocks (Favoriten-Kategorie) – leicht, die Kacheln bleiben lesbar */
  flaeche: string
  /** Rahmen des getönten Blocks */
  rahmen: string
  /** Farbfeld in der Auswahl */
  punkt: string
}

// Klassen ausgeschrieben, damit Tailwind sie findet. Reihenfolge = Reihenfolge in der Auswahl
// (nach Farbton, Grau zuletzt).
export const FARBE: Record<KategorieFarbe, FarbKlassen> = {
  tuerkis: {
    label: 'Türkis',
    text: 'text-kat-tuerkis',
    strich: 'border-kat-tuerkis',
    flaeche: 'bg-kat-tuerkis/10',
    rahmen: 'border-kat-tuerkis/40',
    punkt: 'bg-kat-tuerkis'
  },
  blau: {
    label: 'Blau',
    text: 'text-kat-blau',
    strich: 'border-kat-blau',
    flaeche: 'bg-kat-blau/10',
    rahmen: 'border-kat-blau/40',
    punkt: 'bg-kat-blau'
  },
  violett: {
    label: 'Violett',
    text: 'text-kat-violett',
    strich: 'border-kat-violett',
    flaeche: 'bg-kat-violett/10',
    rahmen: 'border-kat-violett/40',
    punkt: 'bg-kat-violett'
  },
  magenta: {
    label: 'Magenta',
    text: 'text-kat-magenta',
    strich: 'border-kat-magenta',
    flaeche: 'bg-kat-magenta/10',
    rahmen: 'border-kat-magenta/40',
    punkt: 'bg-kat-magenta'
  },
  pink: {
    label: 'Pink',
    text: 'text-kat-pink',
    strich: 'border-kat-pink',
    flaeche: 'bg-kat-pink/10',
    rahmen: 'border-kat-pink/40',
    punkt: 'bg-kat-pink'
  },
  grau: {
    label: 'Grau',
    text: 'text-kat-grau',
    strich: 'border-kat-grau',
    flaeche: 'bg-kat-grau/10',
    rahmen: 'border-kat-grau/40',
    punkt: 'bg-kat-grau'
  }
}

export const FARBEN = Object.keys(FARBE) as KategorieFarbe[]

/** Gespeicherter Wert ist eine Farbe der Reihe (settings.json kann alles enthalten) */
export const istFarbe = (x: unknown): x is KategorieFarbe =>
  typeof x === 'string' && Object.hasOwn(FARBE, x)

/** Feste Farbe je Kategorie des Katalogs – jede eine andere */
export const KATEGORIE_FARBE: Record<ToolCategoryId, KategorieFarbe> = {
  playback: 'blau',
  control: 'violett',
  visual: 'pink',
  media: 'tuerkis',
  rigging: 'grau',
  calc: 'magenta'
}
