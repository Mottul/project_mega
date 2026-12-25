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
