import { describe, expect, it } from 'vitest'
import {
  abErsterZeile,
  angabenText,
  angabenZeilen,
  GESCHWAERZT,
  ohneBenutzerordner,
  schwaerzeEinstellungen,
  type UeberAngaben
} from './ueber'

const A: UeberAngaben = {
  app: '0.2.4',
  electron: '43.1.0',
  chromium: '146.0.7000.1',
  node: '24.3.0',
  system: 'Windows 11 Pro 10.0.26300 (x64)',
  ffmpeg: 'ffmpeg-Build vom 07.12.2026',
  ytdlp: null
}

describe('angaben', () => {
  it('Zeilen in fester Reihenfolge, Fehlendes benannt', () => {
    expect(angabenZeilen(A).map(([k]) => k)).toEqual([
      'Mottulbox',
      'Electron',
      'Chromium',
      'Node',
      'ffmpeg',
      'yt-dlp',
      'System'
    ])
    expect(angabenZeilen(A)[5]).toEqual(['yt-dlp', 'nicht vorhanden'])
  })

  it('Text mit Zeitpunkt und bündigen Spalten', () => {
    const t = angabenText(A, new Date('2026-12-10T08:15:00Z')).split('\n')
    expect(t[0]).toBe('Mottulbox – Angaben vom 2026-12-10 08:15 (UTC)')
    expect(t[1]).toBe('Mottulbox  0.2.4')
    expect(t[2]).toBe('Electron   43.1.0')
    expect(t).toHaveLength(8)
  })
})

describe('schwaerzeEinstellungen', () => {
  it('Pfade, Adressen, Mail und IP weg, der Rest bleibt', () => {
    const roh = {
      theme: 'dark',
      accent: 'gold',
      mediaDir: 'C:\\Users\\Anna\\Videos',
      netz: '\\\\nas\\show',
      mac: '/Users/m/Filme',
      projects: { dir: '', recent: ['D:/Kunde/Messe.mottul', 'E:\\x.mottul'] },
      player: { outputDisplayId: 2779098405, fade: 0.5 },
      atem: { host: '192.168.10.240' },
      kontakt: 'm@example.com',
      route: '#/tool/x'
    }
    expect(schwaerzeEinstellungen(roh)).toEqual({
      theme: 'dark',
      accent: 'gold',
      mediaDir: GESCHWAERZT,
      netz: GESCHWAERZT,
      mac: GESCHWAERZT,
      projects: { dir: '', recent: [GESCHWAERZT, GESCHWAERZT] },
      player: { outputDisplayId: 2779098405, fade: 0.5 },
      atem: { host: GESCHWAERZT },
      kontakt: GESCHWAERZT,
      route: '#/tool/x'
    })
  })

  it('Firmenprofil und Online-Ablage ganz, Geheimnisse überall', () => {
    const s = schwaerzeEinstellungen({
      firmenprofil: { name: 'Testfirma', kontakte: [{ mobil: '+43 664 1234567' }] },
      online: { dir: '', url: '' },
      remote: { pin: '1234', pinLeer: '', port: 8090 },
      youtube: { apiKey: 'abc' }
    })
    expect(s).toEqual({
      firmenprofil: GESCHWAERZT,
      online: GESCHWAERZT,
      remote: { pin: GESCHWAERZT, pinLeer: '', port: 8090 },
      youtube: { apiKey: GESCHWAERZT }
    })
  })

  it('nur oben: ein Unterfeld namens „online“ bleibt', () => {
    expect(schwaerzeEinstellungen({ x: { online: true } })).toEqual({ x: { online: true } })
  })
})

describe('ohneBenutzerordner', () => {
  it('ersetzt den Benutzerordner in beiden Schreibweisen, Groß/klein egal', () => {
    const t = 'C:\\Users\\Anna\\Videos\\a.mp4 und c:/users/anna/AppData/log und D:\\x'
    expect(ohneBenutzerordner(t, 'C:\\Users\\Anna')).toBe(
      '~\\Videos\\a.mp4 und ~/AppData/log und D:\\x'
    )
  })

  it('ohne Benutzerordner unverändert', () => {
    expect(ohneBenutzerordner('a', '')).toBe('a')
  })
})

describe('abErsterZeile', () => {
  it('wirft die angeschnittene erste Zeile weg', () => {
    expect(abErsterZeile('halbe Zeile\n[1] ganz\n', true)).toBe('[1] ganz\n')
    expect(abErsterZeile('alles\n', false)).toBe('alles\n')
    expect(abErsterZeile('ohne Umbruch', true)).toBe('')
  })
})
