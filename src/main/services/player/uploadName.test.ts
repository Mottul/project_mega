import { describe, expect, it } from 'vitest'
import { uploadDateiname } from './uploadName'

describe('uploadDateiname', () => {
  it('lässt normale Namen, auch mit Leerzeichen und Umlaut-Ersatz', () => {
    expect(uploadDateiname('Intro%20Show.mp4')).toBe('Intro Show.mp4')
    expect(uploadDateiname('M%C3%BCller.mov')).toBe('M_ller.mov')
  })

  it('entfernt Pfadanteile', () => {
    expect(uploadDateiname('..%2F..%2Fboot.ini')).toBe('.._.._boot.ini')
    expect(uploadDateiname('C:\\x\\a.mp4')).toBe('C__x_a.mp4')
  })

  it('macht Windows-Gerätenamen unschädlich – auch vor dem ersten Punkt und mit Leerzeichen', () => {
    for (const roh of ['CON.mp4', 'con.x.mp4', 'con%20.mp4', 'Nul.mov', 'COM1.mp4', 'lpt9.a.b']) {
      expect(uploadDateiname(roh).startsWith('_'), roh).toBe(true)
    }
    expect(uploadDateiname('console.mp4')).toBe('console.mp4')
    expect(uploadDateiname('com10.mp4')).toBe('com10.mp4')
  })

  it('streicht Punkte und Leerzeichen am Ende, nur Punkte werden „upload“', () => {
    expect(uploadDateiname('video.mp4. .')).toBe('video.mp4')
    expect(uploadDateiname('..')).toBe('upload')
    expect(uploadDateiname('.')).toBe('upload')
    expect(uploadDateiname('')).toBe('upload')
    expect(uploadDateiname(undefined)).toBe('upload')
  })

  it('übersteht kaputtes Prozent-Encoding und kappt lange Namen', () => {
    expect(uploadDateiname('a%E0%A4%A.mp4')).toBe('a_E0_A4_A.mp4')
    expect(uploadDateiname(`${'x'.repeat(200)}.mp4`)).toHaveLength(120)
  })
})
