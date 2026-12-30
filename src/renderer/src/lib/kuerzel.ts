// Alle Tastenkürzel der App an einer Stelle (B20): Die Übersicht im Einstellungs-Dialog, das ⓘ des
// Players, der Bereich „Tastatur“ der ATEM-Steuerung und die Menüs lesen hier – abgeschrieben liefe
// es auseinander. Ausgewertet werden die Tasten weiter dort, wo sie wirken; dass beides
// zusammenpasst, prüft kuerzel.test.ts. Rein, ohne DOM.
//
// Nicht hier: was jedes Programm so macht (Enter im Feld, Pfeile in einem Menü oder am Regler).

import { HOTKEYS } from '@renderer/tools/jingle-player/hotkeys'
import { istMac } from './istMac'

/** Kürzel, die auch in Menüs und Hinweisen stehen. `Mod` ist Strg, am Mac Cmd */
export const TASTEN = {
  suche: 'Mod+K',
  kundenansichtEnde: 'Strg+Umschalt+K',
  oeffnen: 'Mod+O',
  speichern: 'Mod+S',
  speichernUnter: 'Mod+Umschalt+S',
  nachVorn: 'Alt+←',
  nachHinten: 'Alt+→',
  entfernen: 'Entf'
} as const

export interface Kuerzel {
  /** gleichwertige Tasten oder ein Paar („←“, „→“) */
  tasten: readonly string[]
  wirkung: string
}

export interface KuerzelGruppe {
  /** `app`, `projektdatei` oder die Kennung des Werkzeugs */
  id: string
  /** wo oder wann sie gelten, wenn nicht überall im Werkzeug */
  wo?: string
  eintraege: readonly Kuerzel[]
}

const ersteUndLetzte = (t: readonly string[]): string =>
  `${t[0]}–${t[t.length - 1]}`.toLocaleUpperCase('de')

export const KUERZEL: readonly KuerzelGruppe[] = [
  {
    id: 'app',
    eintraege: [
      { tasten: [TASTEN.suche], wirkung: 'Werkzeug suchen und öffnen' },
      { tasten: [TASTEN.kundenansichtEnde], wirkung: 'Kundenansicht verlassen' },
      { tasten: ['2 × Esc'], wirkung: 'Ausgabefenster schließen' },
      { tasten: ['Esc'], wirkung: 'Dialog oder Menü schließen' }
    ]
  },
  {
    id: 'projektdatei',
    wo: 'LED-Wall-Konfigurator, Mini-Manual',
    eintraege: [
      { tasten: [TASTEN.oeffnen], wirkung: 'Öffnen' },
      { tasten: [TASTEN.speichern], wirkung: 'Speichern' },
      { tasten: [TASTEN.speichernUnter], wirkung: 'Speichern unter' }
    ]
  },
  {
    id: 'video-player',
    eintraege: [
      { tasten: ['Leertaste', 'K'], wirkung: 'Play/Pause' },
      { tasten: ['←', '→'], wirkung: '5 s zurück / vor' },
      { tasten: ['J', 'L'], wirkung: '10 s zurück / vor' },
      { tasten: ['Pos1'], wirkung: 'an den Anfang' },
      { tasten: ['P', 'N'], wirkung: 'voriger / nächster Titel' },
      { tasten: ['↑', '↓'], wirkung: 'lauter / leiser' },
      { tasten: ['M'], wirkung: 'Stumm' },
      { tasten: ['D'], wirkung: 'Diagnose, nur im Ausgabefenster' }
    ]
  },
  {
    id: 'jingle-player',
    eintraege: [
      {
        tasten: [ersteUndLetzte(HOTKEYS.slice(0, 9)), ersteUndLetzte(HOTKEYS.slice(9))],
        wirkung: 'Pads der Reihe nach, nur in „Live“'
      },
      { tasten: ['Leertaste', 'Esc'], wirkung: 'alles stoppen' }
    ]
  },
  {
    id: 'atem-control',
    wo: 'Seite „Mischen“',
    eintraege: [
      { tasten: ['1–9'], wirkung: 'Vorschau' },
      { tasten: ['Umschalt+1–9'], wirkung: 'Programm' },
      { tasten: ['Leertaste'], wirkung: 'Cut' },
      { tasten: ['Eingabe'], wirkung: 'Auto' }
    ]
  },
  {
    id: 'video-generator',
    wo: 'Storyboard',
    eintraege: [
      { tasten: ['Mod+A'], wirkung: 'alles wählen' },
      { tasten: ['Esc'], wirkung: 'nichts wählen' },
      { tasten: [TASTEN.nachVorn, TASTEN.nachHinten], wirkung: 'nach vorn / nach hinten' },
      { tasten: [TASTEN.entfernen], wirkung: 'entfernen' }
    ]
  },
  {
    id: 'tone-generator',
    eintraege: [{ tasten: ['Leertaste'], wirkung: 'Start/Stopp' }]
  },
  {
    id: 'media-info',
    wo: 'Dateiliste',
    eintraege: [{ tasten: ['↑', '↓'], wirkung: 'vorige / nächste Datei' }]
  },
  {
    id: 'manuals',
    eintraege: [{ tasten: ['Strg+Mausrad'], wirkung: 'größer / kleiner' }]
  }
]

const MAC: Record<string, string> = { Mod: '⌘', Strg: '⌃', Umschalt: '⇧', Alt: '⌥' }

/** „Mod+Umschalt+S“ -> „Strg+Umschalt+S“, am Mac „⌘⇧S“ */
export function tastenText(taste: string, mac = istMac): string {
  const teile = taste.split('+')
  return mac
    ? teile.map((t) => MAC[t] ?? t).join('')
    : teile.map((t) => (t === 'Mod' ? 'Strg' : t)).join('+')
}

export function kuerzelVon(id: string): readonly Kuerzel[] {
  return KUERZEL.find((g) => g.id === id)?.eintraege ?? []
}

/** Als Text für ein ⓘ, je Zeile eins: „Leertaste / K: Play/Pause“ */
export function kuerzelZeilen(id: string): string {
  return kuerzelVon(id)
    .map((k) => `${k.tasten.map((t) => tastenText(t)).join(' / ')}: ${k.wirkung}`)
    .join('\n')
}
