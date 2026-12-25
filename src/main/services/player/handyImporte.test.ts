import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ConvertJob } from '@shared/types'

let m: typeof import('./handyImporte')
beforeEach(async () => {
  vi.resetModules()
  m = await import('./handyImporte')
})

const auftrag = (patch: Partial<ConvertJob> = {}): ConvertJob => ({
  id: 'a',
  sourcePath: 'C:/player-uploads/x/Clip.mov',
  title: 'Clip',
  status: 'queued',
  schritt: null,
  progress: 0,
  fitMode: 'blur',
  targetWidth: 1920,
  targetHeight: 1080,
  kind: 'video',
  mediaId: null,
  encoder: null,
  createdAt: 0,
  ...patch
})

describe('Importe vom Handy (B56)', () => {
  it.each<[string, Partial<ConvertJob>, object]>([
    ['wartet', {}, { text: 'Warteschlange', progress: 0 }],
    [
      'wartet hinter zwei Streams',
      { wartet: 'Wartet, solange zwei Streams laufen' },
      { text: 'Wartet, solange zwei Streams laufen', progress: 0 }
    ],
    [
      'arbeitet, noch ohne Zahl',
      { status: 'probing', schritt: 'pruefen' },
      { text: 'Prüft die Datei', progress: null }
    ],
    [
      'misst',
      { status: 'probing', schritt: 'messen', progress: 0.45 },
      { text: 'Misst die Lautheit', progress: 0.45 }
    ],
    ['fertig', { status: 'done', progress: 1, mediaId: 'm' }, { fertig: true }],
    ['gescheitert', { status: 'error', error: 'Keine Videospur' }, { fehler: 'Keine Videospur' }],
    ['am Rechner abgebrochen', { status: 'canceled' }, { fehler: 'Am Rechner abgebrochen' }]
  ])('%s', (_name, patch, erwartet) => {
    m.beginneHandyImport(auftrag())
    expect(m.verfolgeHandyImport(auftrag(patch))).toBe(true)
    expect(m.handyImporte()).toEqual([{ id: 'a', ...erwartet }])
  })

  it('kürzt einen seitenlangen Grund', () => {
    m.beginneHandyImport(auftrag())
    m.verfolgeHandyImport(auftrag({ status: 'error', error: 'x'.repeat(5000) }))
    expect(m.handyImporte()).toEqual([{ id: 'a', fehler: 'x'.repeat(300) }])
  })

  // Node nennt in seinen Fehlern den ganzen Pfad, unter Windows samt Benutzername
  it.each([
    [
      "ENOSPC: no space left, copyfile 'C:\\Users\\A B\\up\\7f\\Clip 1.mov' -> 'D:\\Show\\x.mp4'",
      "ENOSPC: no space left, copyfile 'Clip 1.mov' -> 'x.mp4'"
    ],
    [
      'Error opening output C:/Users/A B/Videos/x.mp4: No such file or directory',
      'Error opening output x.mp4: No such file or directory'
    ],
    [
      "EBUSY: resource busy, stat '\\\\nas\\Show 1\\Clip.mov'",
      "EBUSY: resource busy, stat 'Clip.mov'"
    ],
    [
      "EACCES: permission denied, open '/Users/a/App Support/x.mp4'",
      "EACCES: permission denied, open 'x.mp4'"
    ]
  ])('nennt am Handy keinen Ordner des Rechners: %s', (error, fehler) => {
    m.beginneHandyImport(auftrag())
    m.verfolgeHandyImport(auftrag({ status: 'error', error }))
    expect(m.handyImporte()).toEqual([{ id: 'a', fehler }])
  })

  it('lässt Schrägstriche stehen, die kein Pfad sind', () => {
    const error = 'Kein MOV/MP4/M4V (H.264/H.265) – 25/50/60 fps, siehe a/b'
    m.beginneHandyImport(auftrag())
    m.verfolgeHandyImport(auftrag({ status: 'error', error }))
    expect(m.handyImporte()).toEqual([{ id: 'a', fehler: error }])
  })

  it('was am Rechner importiert oder neu eingebacken wird, geht das Handy nichts an', () => {
    expect(m.verfolgeHandyImport(auftrag())).toBe(false)
    expect(m.handyImporte()).toEqual([])
  })

  it('merkt sich die letzten 50 Ausgänge – was noch läuft, fällt nie heraus', () => {
    m.beginneHandyImport(auftrag({ id: 'läuft' }))
    for (let i = 1; i <= 60; i++) {
      m.beginneHandyImport(auftrag({ id: `f${i}` }))
      m.verfolgeHandyImport(auftrag({ id: `f${i}`, status: 'done' }))
    }
    const ids = m.handyImporte().map((i) => i.id)
    expect(ids).toHaveLength(51)
    expect(ids.slice(0, 2)).toEqual(['läuft', 'f11'])
    expect(ids.at(-1)).toBe('f60')
  })
})
