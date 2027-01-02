// „Was ist neu“ in der Rechner-PWA: was sich für Anwender geändert hat, neuester Tag zuerst.
// Jede sichtbare Änderung an der Handy-App bekommt hier im selben Pull Request einen Eintrag
// (Skill rechner-pwa): Datum = Tag der Veröffentlichung (Merge auf main), kurze Sätze mit „du“,
// ohne Paket-Kennungen und Dateinamen – die liest ein Kollege am Handy, nicht der Plan. Was die
// PWA nur unsichtbar ändert, braucht keinen Eintrag (die Version ändert sich trotzdem).
// Gemerkt wird nur, bis zu welchem Tag man die Liste gesehen hat (Punkt an „Was ist neu“).
import type { Codec } from '@renderer/lib/usePersistentState'

export interface Neuigkeit {
  /** Tag der Veröffentlichung, JJJJ-MM-TT */
  datum: string
  /** Was neu ist, je ein kurzer Satz */
  punkte: string[]
}

export const NEUIGKEITEN: Neuigkeit[] = [
  {
    datum: '2027-01-01',
    punkte: [
      'Curving-Rechner: Die Zeichnung füllt den freien Platz. Tiefe Bögen und Kreise sind viel größer als vorher.',
      'Wenn du unter Android etwas eintippst, bleibt über der Tastatur keine große Lücke mehr.'
    ]
  },
  {
    datum: '2026-12-24',
    punkte: [
      'Eine Erklärung hinter dem ⓘ bleibt beim Wischen offen und läuft mit. Tippe daneben, dann schließt sie.',
      'Im hellen Design ist Schrift in der Akzentfarbe dunkler und damit besser zu lesen.'
    ]
  },
  {
    datum: '2026-12-23',
    punkte: [
      'RTA: Ein doppelter Tipp auf den Papierkorb einer Referenz löscht nur noch diese, nicht auch die nächste.'
    ]
  },
  {
    datum: '2026-12-21',
    punkte: [
      'Curving-Rechner: Mit „Kreis“ passt die Seite jetzt ganz aufs Handy, auch „Zurücksetzen“ darunter.'
    ]
  },
  {
    datum: '2026-12-20',
    punkte: [
      'Curving-Rechner: In der Zeichnung überdeckt keine Beschriftung mehr die Wand oder eine andere.',
      'Die Winkel stehen über der Wand, bei wenig Platz zusammengefasst („5 × 2,5°“).',
      'Die Stichhöhe ist eine Maßlinie rechts neben der Wand, „Sehne“ wird nicht mehr abgeschnitten.'
    ]
  },
  {
    datum: '2026-12-19',
    punkte: [
      'Curving-Rechner: Unter „Vorgabe“ gibt es jetzt „Radius“. Gib Bogenlänge und Radius ein.',
      'Gebaut wird die Form, die am wenigsten neben dem Kreis liegt.',
      'Neben dem Radius steht, wie weit die Wand höchstens danebenliegt („± 2,6 cm“) oder „genau“.',
      'Segment und Kreis wählst du jetzt oben rechts in der Karte.'
    ]
  },
  {
    datum: '2026-12-06',
    punkte: [
      'Neu: Betrachtungsabstand & Schrift – ab wann eine LED-Wand geschlossen wirkt und wie groß Schrift für die letzte Reihe sein muss.',
      'Die Schriftgröße steht in Millimetern, in Pixeln der Wand und in PowerPoint-Punkten, wenn die Folie die ganze Wand füllt.',
      'Auch für die Leinwand: Aus Breite und Auflösung folgt der Pixelabstand.'
    ]
  },
  {
    datum: '2026-12-03',
    punkte: [
      'Curving-Rechner mit Vorgabe Sehne: Der Bogen wird höchstens ein Halbkreis, die Enden biegen nicht mehr nach innen.'
    ]
  },
  {
    datum: '2026-11-29',
    punkte: [
      'Neu: der Curving-Rechner fürs uS2+ – Kreissegment und Vollkreis mit Draufsicht und den Winkeln je Modul.',
      'Gib die Bogenlänge vor, und die Liste zeigt alle baubaren Stichhöhen. Ein Tipp auf eine Zeile übernimmt sie.'
    ]
  },
  {
    datum: '2026-11-27',
    punkte: [
      'Den RTA kannst du quer halten: Spektrum und Wasserfall nutzen die ganze Höhe, die Bedienung steht rechts daneben.',
      'Quer öffnet „Einstellungen“ im RTA die Karten als Schublade über dem Spektrum.',
      'Hältst du das Handy quer, fällt auf einem Rechner die Kopfzeile weg. Der runde Knopf oben links führt zur Übersicht.',
      'Unter Android schaltest du im Menü „Darstellung“ auf Vollbild: Status- und Navigationsleiste verschwinden.',
      'Unten auf der Startseite steht die Version. Nach „Neu laden“ siehst du dort, dass die neue läuft.',
      '„Was ist neu“ zeigt, was sich an der App geändert hat.',
      'Auf dem iPhone steht die Kopfzeile ganz unter der Statusleiste, „Neu laden“ lässt sich wieder antippen.'
    ]
  },
  {
    datum: '2026-11-26',
    punkte: [
      'Alle Rechner merken sich deine Eingaben. „Zurücksetzen“ unter den Karten holt die Beispielwerte zurück.',
      'Rigging, Kameraobjektiv, Timecode, Beamer-Lumen, Audio-Delay und Projektion passen aufs Handy: Zugeklappte Karten nennen ihr Ergebnis.',
      'Einstellungen wählst du per Knopf statt aus einer Liste, auch in den Karten des RTA.'
    ]
  },
  {
    datum: '2026-11-24',
    punkte: [
      'Stromlast: „Max. Geräte“ steht über den Feldern, Anschluss, Absicherung und Auslastung wählst du per Knopf.'
    ]
  },
  {
    datum: '2026-11-16',
    punkte: [
      'Felder, mit denen nicht gerechnet werden kann, sind rot umrandet. Kein Rechner ersetzt mehr still einen Wert.',
      'Timecode tippst du nur mit Ziffern, die Temperatur im Audio-Delay auch mit Minus.',
      'Stromlast am Drehstrom: „Geräte pro Stromkreis“ zählt je Außenleiter.',
      'DMX-Dip-Schalter: Die Adresse ist die Summe der eingeschalteten Schalter, wie an den Geräten.'
    ]
  },
  {
    datum: '2026-11-13',
    punkte: ['Neu: der Testtongenerator – Sinus, Rauschen, Sweep, Metronom und Kanaltest.']
  },
  {
    datum: '2026-11-06',
    punkte: [
      'Die App heißt „MottulBox“.',
      'Mit dem Stern heftest du Werkzeuge oben an, „Ordnen“ stellt ihre Reihenfolge ein.'
    ]
  }
]

/** Gesehen bis zu diesem Tag (JJJJ-MM-TT); „“ = noch nie geöffnet */
export const GESEHEN_KEY = 'pwa:neuigkeiten-gesehen'

const DATUM = /^\d{4}-\d{2}-\d{2}$/

export const gesehenCodec: Codec<string> = {
  parse: (raw) => (DATUM.test(raw) ? raw : null),
  format: (d) => d
}

/** Tag des neuesten Eintrags */
export function neuesterTag(liste: Neuigkeit[] = NEUIGKEITEN): string {
  return liste[0]?.datum ?? ''
}

/**
 * Gibt es Neues seit dem letzten Blick? Wer die Liste noch nie gesehen hat, bekommt keinen
 * Punkt – beim ersten Start ist alles neu, ein Punkt sagte dann nichts.
 */
export function hatNeues(gesehen: string, liste: Neuigkeit[] = NEUIGKEITEN): boolean {
  return gesehen !== '' && gesehen < neuesterTag(liste)
}

const MONATE = [
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember'
]

/** „2026-11-27“ -> „27.11.2026“ (von Hand zerlegt: new Date() läse den Tag als UTC) */
export function tagKurz(datum: string): string {
  const [j, m, t] = datum.split('-')
  return `${t}.${m}.${j}`
}

/** „2026-11-27“ -> „27. November 2026“ */
export function tagLang(datum: string): string {
  const [j, m, t] = datum.split('-')
  return `${Number(t)}. ${MONATE[Number(m) - 1]} ${j}`
}
