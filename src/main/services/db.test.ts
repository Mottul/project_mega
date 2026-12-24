// Defekte Datenbank (Stromausfall beim Schreiben): Sie wird weggesichert und neu angelegt, statt
// Bibliothek und Anleitungen bei jedem Zugriff zu blockieren – auch unter Windows, wo sich eine
// noch geöffnete Datei nicht umbenennen lässt.
import { chmodSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let userData = ''
vi.mock('electron', () => ({ app: { getPath: () => userData, isPackaged: false } }))
vi.mock('./log', () => ({ logLine: () => {} }))

let db: typeof import('./db')
const datei = (): string => join(userData, 'library.db')
const medien = (): unknown => db.getDb().prepare('SELECT count(*) AS n FROM media_items').get()

beforeEach(async () => {
  userData = mkdtempSync(join(tmpdir(), 'mottulbox-db-'))
  vi.resetModules()
  db = await import('./db')
})
afterEach(() => {
  try {
    db.getDb().close()
  } catch {
    // ließ sich nicht öffnen – dann ist auch nichts zu schließen
  }
  rmSync(userData, { recursive: true, force: true, maxRetries: 5 })
})

/** Eine echte Datenbank, in der ab dem ersten Kopf nur noch Müll steht */
function beschaedigt(): Buffer {
  const d = new Database(datei())
  d.exec('CREATE TABLE alt (x); INSERT INTO alt VALUES (1)')
  d.close()
  return readFileSync(datei()).fill(0x5a, 100)
}

describe('defekte library.db', () => {
  it.each([
    ['gar keine Datenbank', () => Buffer.from('kein SQLite '.repeat(100))],
    ['Inhalt beschädigt', beschaedigt]
  ])('%s: weggesichert, die neue lässt sich benutzen', (_was, inhalt) => {
    const defekt = inhalt()
    writeFileSync(datei(), defekt)
    expect(medien()).toEqual({ n: 0 })
    const gesichert = readdirSync(userData).filter((n) => n.startsWith('library.db.corrupt-'))
    expect(gesichert).toHaveLength(1)
    expect(readFileSync(join(userData, gesichert[0]))).toEqual(defekt)
    expect(db.datenbankWarDefekt()).toBe(true)
  })

  it('heile Datenbank: nichts wird gesichert', () => {
    expect(medien()).toEqual({ n: 0 })
    expect(readdirSync(userData).filter((n) => n.includes('corrupt'))).toEqual([])
    expect(db.datenbankWarDefekt()).toBe(false)
  })

  it('heil, aber gerade nicht beschreibbar: sie bleibt, wo sie ist, und geht danach wieder', () => {
    const alt = new Database(datei())
    alt.exec('CREATE TABLE alt (x); INSERT INTO alt VALUES (1)')
    alt.close()
    chmodSync(datei(), 0o444)
    expect(medien).toThrow('readonly')
    expect(readdirSync(userData).filter((n) => n.includes('corrupt'))).toEqual([])

    chmodSync(datei(), 0o644)
    expect(medien()).toEqual({ n: 0 })
    expect(db.getDb().prepare('SELECT x FROM alt').all()).toEqual([{ x: 1 }])
  })
})
