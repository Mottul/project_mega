// Was der Rechner mit den Dateien vom Handy macht (B56). Die Steuerseite zeigt es nach dem Hochladen
// in derselben Leiste weiter, und scheitert ein Import, steht der Grund am Handy – vorher sah beides
// nur, wer am Rechner saß.
//
// Gemerkt wird auch, wie es ausging: Ein Handy, das gerade ohne WLAN war oder die Seite neu geladen
// hat, erfährt es so trotzdem, auch nach „Erledigte entfernen“ am Rechner. „Neu einbacken“ gehört
// nicht dazu, obwohl es aus demselben Original rechnet: Das hat niemand am Handy angestoßen.

import { auftragsZustand, fortschrittUnbekannt } from '@shared/auftragsSchritt'
import type { ConvertJob } from '@shared/types'

export type HandyImport =
  /** wartet oder läuft: `progress` 0..1, `null` = es wird gearbeitet, aber noch ohne Zahl */
  | { id: string; text: string; progress: number | null }
  | { id: string; fertig: true }
  | { id: string; fehler: string }

/** So viele Ausgänge bleiben gemerkt – jede Meldung an die Handys trägt die ganze Liste */
const AUSGAENGE = 50
/** Länger ist kein Grund: ffmpeg hängt manchmal sein halbes Protokoll an */
const GRUND_MAX = 300

/** Vom Pfad bleibt der Dateiname: Node nennt in seinen Fehlern alle Ordner, samt Benutzername */
const ohneOrdner = (text: string): string =>
  text.replace(/(^|[\s'"(])(?:[A-Za-z]:|\\)?[\\/](?:[^\\/'"\r\n]+[\\/])+/g, '$1')

const importe = new Map<string, HandyImport>()

function stand(job: ConvertJob): HandyImport {
  const { id, status } = job
  if (status === 'done') return { id, fertig: true }
  if (status === 'canceled') return { id, fehler: 'Am Rechner abgebrochen' }
  if (status === 'error') {
    return { id, fehler: ohneOrdner(job.error || 'Unbekannt').slice(0, GRUND_MAX) }
  }
  return {
    id,
    // Das Wort ohne Zahl: Die Prozente stehen am Handy an eigener Stelle
    text: job.wartet ?? auftragsZustand({ ...job, progress: 0 }),
    progress: fortschrittUnbekannt(job) ? null : job.progress
  }
}

/** Dieser Import kam vom Handy: ab jetzt verfolgen */
export function beginneHandyImport(job: ConvertJob): void {
  importe.set(job.id, stand(job))
}

/** Neuer Stand eines Auftrags; false = er kam nicht vom Handy */
export function verfolgeHandyImport(job: ConvertJob): boolean {
  if (!importe.has(job.id)) return false
  importe.set(job.id, stand(job))
  const vorbei = [...importe.values()].filter((i) => !('text' in i))
  for (const { id } of vorbei.slice(0, -AUSGAENGE)) importe.delete(id)
  return true
}

export const handyImporte = (): HandyImport[] => [...importe.values()]
