// Anzeigeformate des Video-Players (Zeit, Restzeit, Dateigröße, Zustand eines Imports, was beim
// Löschen mitgeht) – gemeinsam für Leiste, Bibliothek, Bühne, Playlist und Schublade. Getestet in
// format.test.ts.

import { uploadKennung } from '@shared/player'
import type { ConvertJob, ConvertStatus, MediaItem } from '@shared/types'

export function fmtTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) sec = 0
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

export function fmtBytes(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)} GB`
  if (n >= 1e6) return `${(n / 1e6).toFixed(0)} MB`
  if (n >= 1e3) return `${(n / 1e3).toFixed(0)} KB`
  return `${n} B`
}

/**
 * Restzeit als Countdown („−0:48“, mit echtem Minuszeichen U+2212): aufgerundet wie bei jedem
 * Countdown – „−0:00“ steht erst, wenn wirklich nichts mehr läuft, nicht schon eine Sekunde vorher.
 */
export function fmtRest(position: number, duration: number): string {
  const p = Number.isFinite(position) ? position : 0
  const d = Number.isFinite(duration) ? duration : 0
  return `−${fmtTime(Math.ceil(Math.max(0, d - p)))}`
}

/** Millisekunden als Sekunden mit Komma: 500 -> „0,5“, 1000 -> „1“, 1250 -> „1,25“ */
export function fmtSekunden(ms: number): string {
  return String(Math.round(ms / 10) / 100).replace('.', ',')
}

/** Dieselben Wörter wie im Video-Konverter (STATUS_META) */
const IMPORT_ZUSTAND: Record<Exclude<ConvertStatus, 'converting'>, string> = {
  queued: 'Warteschlange',
  probing: 'Analyse',
  thumbnail: 'Vorschaubild',
  done: 'Fertig',
  error: 'Fehler',
  canceled: 'Abgebrochen'
}

/** Zustand eines Imports: beim Umwandeln der Fortschritt („45 %“), sonst ein Wort */
export function importZustand(job: Pick<ConvertJob, 'status' | 'progress'>): string {
  return job.status === 'converting'
    ? `${Math.round(job.progress * 100)} %`
    : IMPORT_ZUSTAND[job.status]
}

type Quelle = Pick<MediaItem, 'id' | 'sourcePath'>

/**
 * Rückfrage „aus der Bibliothek löschen?“: Originale am Rechner bleiben, wo sie sind. Eines vom Handy
 * liegt nur in der Mottulbox und geht mit dem letzten Medium, das daraus entstand (B49,
 * main/services/player/mediaLibrary.ts).
 */
export function loeschHinweis(m: Quelle, bibliothek: Quelle[]): string {
  const upload = uploadKennung(m.sourcePath)
  const nochEines = bibliothek.some((x) => x.id !== m.id && uploadKennung(x.sourcePath) === upload)
  return upload === null || nochEines
    ? 'Die Datei in der Bibliothek wird entfernt, die Originaldatei bleibt erhalten.'
    : 'Es kam vom Handy: Mit ihm wird auch das hochgeladene Original gelöscht.'
}

/** Rückfrage „Bibliothek leeren?“, dieselbe Regel für alle Medien auf einmal */
export function leerenHinweis(bibliothek: Quelle[]): string {
  const n = bibliothek.filter((m) => uploadKennung(m.sourcePath) !== null).length
  const satz = 'Die Dateien in der Bibliothek werden entfernt,'
  if (n === 0) return `${satz} die Originaldateien bleiben erhalten.`
  if (n === bibliothek.length) return `${satz} auch die vom Handy hochgeladenen Originale.`
  return `${satz} die Originaldateien bleiben erhalten – außer bei ${n === 1 ? 'einem Medium' : `${n} Medien`} vom Handy: Dort wird auch das hochgeladene Original gelöscht.`
}
