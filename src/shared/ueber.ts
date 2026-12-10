// „Über“ im Einstellungs-Dialog (B9): Versionen für eine Fehlermeldung und das Diagnosepaket.
// Rein, damit Text und Schwärzung ohne Electron getestet werden. Das Diagnosepaket geht nach einer
// Show an jemanden, der helfen soll – darin dürfen keine Pfade (Benutzername, Kundenordner),
// Adressen (Online-Ablage, Geräte im Netz) und kein Firmenprofil (Telefonnummern) stehen.

/** Was main über sich und seine Hilfsprogramme weiß (api.ueber.angaben) */
export interface UeberAngaben {
  app: string
  electron: string
  chromium: string
  node: string
  /** z. B. „Windows 11 Pro 10.0.26300 (x64)“ */
  system: string
  /** erste Zeile von ffmpeg -version, null = nicht gefunden */
  ffmpeg: string | null
  /** Version von yt-dlp, null = nicht vorhanden */
  ytdlp: string | null
}

/** Ergebnis von „Diagnosepaket speichern …“ */
export type DiagnoseErgebnis =
  | { ok: true; name: string }
  | { ok: false; abgebrochen: true }
  | { ok: false; abgebrochen: false; fehler: string }

/** Zeilen für die Tabelle und den kopierten Text, in fester Reihenfolge */
export function angabenZeilen(a: UeberAngaben): [string, string][] {
  return [
    ['Mottulbox', a.app],
    ['Electron', a.electron],
    ['Chromium', a.chromium],
    ['Node', a.node],
    ['ffmpeg', a.ffmpeg ?? 'nicht gefunden'],
    ['yt-dlp', a.ytdlp ?? 'nicht vorhanden'],
    ['System', a.system]
  ]
}

/** Als Text für eine Fehlermeldung (Zwischenablage, angaben.txt im Diagnosepaket) */
export function angabenText(a: UeberAngaben, jetzt = new Date()): string {
  const breite = Math.max(...angabenZeilen(a).map(([k]) => k.length))
  return [
    `Mottulbox – Angaben vom ${jetzt.toISOString().slice(0, 16).replace('T', ' ')} (UTC)`,
    ...angabenZeilen(a).map(([k, v]) => `${k.padEnd(breite)}  ${v}`)
  ].join('\n')
}

export const GESCHWAERZT = '«entfernt»'

/** Ganze Bereiche der Einstellungen, die nie ins Paket gehören */
const OHNE_BEREICH = new Set(['firmenprofil', 'online'])
/** Schlüssel, deren Wert ein Geheimnis sein könnte, gleich wo */
const GEHEIM = /pin|pass|token|secret|key/i

const PFAD = /^(?:[a-z]:[\\/]|\\\\|\/|~[\\/])/i
const ADRESSE = /^[a-z][a-z0-9+.-]*:\/\//i
const IP = /\b\d{1,3}(?:\.\d{1,3}){3}\b/
const MAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/

function heikel(s: string): boolean {
  return PFAD.test(s) || ADRESSE.test(s) || IP.test(s) || MAIL.test(s)
}

/**
 * Einstellungen ohne Pfade, Adressen und Geheimnisse: Werte, die danach aussehen, werden zu
 * „«entfernt»“ (der Schlüssel bleibt – man sieht, DASS etwas gesetzt war). Listen von Pfaden
 * (zuletzt geöffnete Dateien) behalten ihre Länge.
 */
export function schwaerzeEinstellungen(wert: unknown, schluessel = ''): unknown {
  if (typeof wert === 'string') return heikel(wert) ? GESCHWAERZT : wert
  if (Array.isArray(wert)) return wert.map((w) => schwaerzeEinstellungen(w))
  if (wert && typeof wert === 'object') {
    const aus: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(wert)) {
      if (schluessel === '' && OHNE_BEREICH.has(k)) {
        aus[k] = GESCHWAERZT
        continue
      }
      aus[k] = GEHEIM.test(k) && v !== null && v !== '' ? GESCHWAERZT : schwaerzeEinstellungen(v, k)
    }
    return aus
  }
  return wert
}

/**
 * Protokoll und Angaben: den Benutzerordner durch „~“ ersetzen – darin steht der Name des
 * Benutzers, und fast jeder Pfad beginnt dort. Groß/klein egal (Windows), beide Schrägstriche.
 */
export function ohneBenutzerordner(text: string, home: string): string {
  if (!home) return text
  const varianten = new Set([home, home.replace(/\\/g, '/'), home.replace(/\//g, '\\')])
  let aus = text
  for (const v of varianten) {
    const muster = new RegExp(v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')
    aus = aus.replace(muster, '~')
  }
  return aus
}

/** Das Ende eines Protokolls ab der ersten ganzen Zeile (vorne abgeschnitten) */
export function abErsterZeile(text: string, abgeschnitten: boolean): string {
  if (!abgeschnitten) return text
  const i = text.indexOf('\n')
  return i < 0 ? '' : text.slice(i + 1)
}
