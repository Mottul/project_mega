// Bibliothek des Players mit echter Datenbank in einem temporären Benutzerordner. Dateien vom Handy
// liegen als Original in player-uploads, jede in einem Ordner mit eigener Kennung: Sie gehen mit dem
// letzten Medium, das sie nennt; was liegen blieb, räumt der Start weg (B49).
import { randomUUID } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  utimesSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let userData = ''
vi.mock('electron', () => ({ app: { getPath: () => userData, isPackaged: false } }))
vi.mock('../log', () => ({ logLine: () => {} }))
vi.mock('../store', () => ({
  getSettings: () => ({ player: { importConcurrency: 2 }, encoder: 'auto' }),
  onSettingsChange: () => {}
}))
// Die Analyse kommt nie zurück: So ist ein Auftrag so lange „in Arbeit“, wie der Test ihn braucht
vi.mock('../ffmpeg/mediaInfo', () => ({ probeMediaInfo: () => new Promise(() => {}) }))

let lib: typeof import('./mediaLibrary')
let db: typeof import('../db')

beforeEach(async () => {
  userData = mkdtempSync(join(tmpdir(), 'mottulbox-bibliothek-'))
  vi.resetModules()
  lib = await import('./mediaLibrary')
  db = await import('../db')
})
afterEach(() => {
  db.getDb().close() // Windows löscht keine offene Datenbank
  rmSync(userData, { recursive: true, force: true })
})

const uploads = (): string => join(userData, 'player-uploads')
const liegtDa = (): string[] => (existsSync(uploads()) ? readdirSync(uploads()) : [])

/** Datei anlegen, auf Wunsch schon einige Tage alt (samt Ordner) */
function datei(pfad: string, tage = 0): string {
  mkdirSync(dirname(pfad), { recursive: true })
  writeFileSync(pfad, 'Video')
  const zeit = new Date(Date.now() - tage * 86_400_000)
  utimesSync(pfad, zeit, zeit)
  utimesSync(dirname(pfad), zeit, zeit)
  return pfad
}
/** Original, wie es ein Upload vom Handy hinterlässt */
const vomHandy = (tage = 0): string => datei(join(uploads(), randomUUID(), 'Clip.mp4'), tage)

function medium(id: string, sourcePath: string | null): void {
  lib.insertMedia({
    id,
    kind: 'video',
    title: id,
    originalName: 'Clip.mp4',
    storedName: `${id}.mp4`,
    thumbName: null,
    width: 1920,
    height: 1080,
    durationSec: 10,
    fitMode: 'blur',
    hasAudio: false,
    convKey: id,
    sizeBytes: 5,
    sourcePath
  })
}

/** Gelöscht wird nebenher: warten, bis die Datei samt ihrem Ordner weg ist */
const istWeg = (pfad: string): Promise<void> =>
  vi.waitFor(() => expect(existsSync(dirname(pfad))).toBe(false), { timeout: 3000 })

describe('Originale vom Handy gehen mit ihrem Medium (B49)', () => {
  it('aber erst mit dem letzten, das daraus entstand', async () => {
    const clip = vomHandy()
    const anderer = vomHandy()
    medium('a', clip)
    medium('b', clip)
    medium('c', anderer)
    lib.deleteMedia('a')
    lib.deleteMedia('c')
    await istWeg(anderer) // danach gelöscht und schon weg: „clip“ bleibt also wirklich
    expect(existsSync(clip)).toBe(true)
    lib.deleteMedia('b')
    await istWeg(clip)
    expect(liegtDa()).toEqual([])
  })

  it('was am Rechner importiert wurde, bleibt – auch die Kopie eines Uploads anderswo', async () => {
    const clip = vomHandy()
    const daheim = datei(join(userData, 'Videos', 'Clip.mp4'))
    const kopie = datei(clip.replace(uploads(), join(userData, 'Sicherung', 'player-uploads')))
    medium('handy', clip)
    medium('daheim', daheim)
    medium('kopie', kopie)
    lib.clearLibrary()
    await istWeg(clip)
    expect(existsSync(daheim)).toBe(true)
    expect(existsSync(kopie)).toBe(true)
  })

  it('Bibliothek leeren: Was noch auf seinen Import wartet, bleibt', async () => {
    const fertig = [vomHandy(), vomHandy()]
    const wartet = vomHandy()
    fertig.forEach((pfad, i) => medium(`m${i}`, pfad))
    medium('ohne Quelle', null)
    lib.clearLibrary()
    await Promise.all(fertig.map(istWeg))
    expect(existsSync(wartet)).toBe(true)
  })

  it('wird das Medium gerade neu eingebacken, bricht das ab – seine Quelle ist ja gleich weg', async () => {
    const { convertManager } = await import('./convertManager')
    const wand = { fit: 'blur' as const, width: 1280, height: 720 }
    const quellen = ['a', 'b', 'c'].map((id) => {
      const sourcePath = vomHandy()
      medium(id, sourcePath)
      return { sourcePath, title: id, reconvertId: id, ...wand }
    })
    convertManager.enqueueReconvert(quellen)
    convertManager.enqueue({ sources: [vomHandy()], fitMode: 'blur', wall: wand })
    const stand = (): string[] =>
      convertManager.list().map((j) => (j.status === 'canceled' ? 'abgebrochen' : 'offen'))

    convertManager.cancelReconvert('b')
    expect(stand()).toEqual(['offen', 'abgebrochen', 'offen', 'offen'])
    convertManager.cancelReconvert() // Bibliothek geleert: alle, der Import läuft weiter
    expect(stand()).toEqual(['abgebrochen', 'abgebrochen', 'abgebrochen', 'offen'])
  })
})

describe('Beim Start: Originale vom Handy, die kein Medium mehr nennt (B49)', () => {
  it('gehen, wenn sie älter als 30 Tage sind', async () => {
    const verwaist = vomHandy(31)
    const jung = vomHandy(29) // etwa: App mitten in der Konvertierung beendet
    const genannt = vomHandy(400)
    medium('a', genannt)
    await lib.raeumeVerwaisteOriginale()
    expect(existsSync(dirname(verwaist))).toBe(false)
    expect(existsSync(jung)).toBe(true)
    expect(existsSync(genannt)).toBe(true)
  })

  it('bleiben, wenn der Benutzerordner umgezogen ist – das Medium nennt noch den alten Pfad', async () => {
    const clip = vomHandy(400)
    medium('a', clip.replace(userData, 'C:\\Users\\Anna\\AppData\\Roaming\\MegaToolBox'))
    const verwaist = vomHandy(400)
    await lib.raeumeVerwaisteOriginale()
    expect(existsSync(dirname(verwaist))).toBe(false)
    expect(existsSync(clip)).toBe(true)
    // und mit dem Medium geht es trotzdem
    lib.deleteMedia('a')
    await istWeg(clip)
  })

  it('bleiben alle, wenn die Datenbank defekt war: Die neue kennt die alten Medien nicht', async () => {
    const clip = vomHandy(400)
    writeFileSync(join(userData, 'library.db'), 'keine Datenbank'.repeat(100))
    await lib.raeumeVerwaisteOriginale()
    expect(readdirSync(userData).some((n) => n.startsWith('library.db.corrupt-'))).toBe(true)
    expect(existsSync(clip)).toBe(true)
    // auch bei den nächsten Starten, wenn die neue sich normal öffnen lässt
    await lib.raeumeVerwaisteOriginale()
    expect(existsSync(clip)).toBe(true)
  })

  it('rührt nichts an, was kein Upload angelegt hat', async () => {
    const fremd = datei(join(uploads(), 'Eigene Sicherung', 'Clip.mp4'), 400)
    const lose = datei(join(uploads(), 'Clip.mp4'), 400)
    await lib.raeumeVerwaisteOriginale()
    expect(existsSync(fremd)).toBe(true)
    expect(existsSync(lose)).toBe(true)
  })

  it('hat noch nie jemand etwas hochgeladen, wird nicht einmal die Datenbank geöffnet', async () => {
    await lib.raeumeVerwaisteOriginale()
    expect(readdirSync(userData)).toEqual([])
  })
})
