// Ablage der Dateien vom Handy (remoteServer.ts): `player-uploads/<Kennung>/<Name>` im
// Benutzerordner. Sie sind die Originale, aus denen „Neu einbacken“ rechnet, und liegen sonst
// nirgends auf dem Rechner. Welches Medium aus welchem entstand, weiß nur die Datenbank – wann ein
// Original gehen darf, entscheidet deshalb mediaLibrary.ts.

import { mkdirSync, readdirSync, rmSync } from 'node:fs'
import { readdir, rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { app } from 'electron'
import { logLine } from '../log'

const uploadsPfad = (): string => join(app.getPath('userData'), 'player-uploads')

export function uploadsDir(): string {
  const d = uploadsPfad()
  mkdirSync(d, { recursive: true })
  return d
}

/** So endet eine Datei, die noch lädt. Ihren Namen bekommt sie erst, wenn sie ganz da ist. */
export const UNFERTIG = '.unfertig'

/** So heißt der Ordner eines Originals (`randomUUID`) – alles andere hier hat kein Upload angelegt */
const KENNUNG = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

const grund = (e: unknown): string => (e instanceof Error ? e.message : String(e))

/**
 * Beim Start, bevor die Fernsteuerung wieder etwas annimmt: Wird die App mitten im Upload beendet,
 * bleibt die halbe Datei liegen. Ganze Dateien nie anfassen – sie sind die Originale, aus denen die
 * Bibliothek neu konvertiert. Sie liegen in Unterordnern und enden nie auf `UNFERTIG`.
 */
export function raeumeHalbeUploads(): void {
  let namen: string[]
  try {
    namen = readdirSync(uploadsPfad())
  } catch {
    return // noch nie etwas hochgeladen
  }
  for (const name of namen) {
    if (!name.endsWith(UNFERTIG)) continue
    try {
      rmSync(join(uploadsPfad(), name), { force: true })
      logLine('[remote] halben Upload vom letzten Mal entfernt:', name)
    } catch (e) {
      logLine('[remote] Upload-Rest nicht entfernt:', grund(e))
    }
  }
}

/** Kennungen der Originale, die seit mehr als so vielen Tagen hier liegen */
export async function alteUploads(tage: number): Promise<string[]> {
  const grenze = Date.now() - tage * 86_400_000
  const alt: string[] = []
  for (const name of await readdir(uploadsPfad()).catch((): string[] => [])) {
    if (!KENNUNG.test(name)) continue
    const s = await stat(join(uploadsPfad(), name)).catch(() => null)
    if (s && s.mtimeMs < grenze) alt.push(name)
  }
  return alt
}

/**
 * Ein Original samt seinem Ordner löschen. Nebenher, denn eine Aufnahme darf mehrere GB haben, und
 * mit mehreren Anläufen: Windows löscht keine Datei, die ein eben abgebrochener Auftrag noch liest.
 */
export async function loescheUpload(kennung: string): Promise<void> {
  const ordner = join(uploadsPfad(), kennung)
  const namen = await readdir(ordner).catch(() => null)
  if (!namen) return // schon weg
  try {
    await rm(ordner, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
    logLine('[player] Original vom Handy gelöscht:', namen.join(', '))
  } catch (e) {
    logLine('[player] Original vom Handy nicht gelöscht:', namen.join(', '), grund(e))
  }
}
