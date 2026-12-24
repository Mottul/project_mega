import { describe, expect, it } from 'vitest'
import type { ConvertStatus } from '@shared/types'
import {
  fmtRest,
  fmtSekunden,
  fmtTime,
  importZustand,
  leerenHinweis,
  loeschHinweis
} from './format'

describe('fmtTime', () => {
  it('Minuten und Sekunden, Sekunden abgerundet', () => {
    expect(fmtTime(0)).toBe('0:00')
    expect(fmtTime(59.9)).toBe('0:59')
    expect(fmtTime(125)).toBe('2:05')
  })

  it('Unsinn zählt als 0', () => {
    expect(fmtTime(Number.NaN)).toBe('0:00')
    expect(fmtTime(-3)).toBe('0:00')
  })
})

describe('fmtRest', () => {
  it('Countdown mit echtem Minuszeichen', () => {
    expect(fmtRest(12, 60)).toBe('−0:48')
  })

  it('aufgerundet: „−0:00“ erst am Ende', () => {
    expect(fmtRest(59.2, 60)).toBe('−0:01')
    expect(fmtRest(12.3, 60)).toBe('−0:48')
    expect(fmtRest(60, 60)).toBe('−0:00')
  })

  it('nie negativ, auch wenn die Position über die Länge hinausläuft', () => {
    expect(fmtRest(61, 60)).toBe('−0:00')
    expect(fmtRest(5, 0)).toBe('−0:00')
    expect(fmtRest(Number.NaN, Number.NaN)).toBe('−0:00')
  })
})

describe('fmtSekunden', () => {
  it('Millisekunden als Sekunden mit Komma', () => {
    expect(fmtSekunden(500)).toBe('0,5')
    expect(fmtSekunden(1000)).toBe('1')
    expect(fmtSekunden(1250)).toBe('1,25')
    expect(fmtSekunden(100)).toBe('0,1')
  })
})

describe('Was beim Löschen mit den Originalen geschieht (B49)', () => {
  const uuid = (n: number): string => `0b9f6c1e-0000-4000-8000-00000000000${n}`
  const vomHandy = (n: number, ordner = 'C:\\Users\\Anna\\Mottulbox'): string =>
    `${ordner}\\player-uploads\\${uuid(n)}\\Clip.mp4`
  const medium = (id: string, sourcePath: string | null) => ({ id, sourcePath })
  const daheim = medium('a', 'D:\\Videos\\Clip.mp4')
  const handy = medium('b', vomHandy(1))
  const nochEins = medium('c', vomHandy(1))
  const unixAlterOrdner = medium('d', `/Users/anna/MegaToolBox/player-uploads/${uuid(2)}/Clip.mp4`)

  it('ein Medium: Nur ein Original vom Handy geht mit, und nur mit dem letzten Medium daraus', () => {
    const bleibt = 'Die Datei in der Bibliothek wird entfernt, die Originaldatei bleibt erhalten.'
    const geht = 'Es kam vom Handy: Mit ihm wird auch das hochgeladene Original gelöscht.'
    expect(loeschHinweis(daheim, [daheim, handy])).toBe(bleibt)
    expect(loeschHinweis(medium('e', null), [])).toBe(bleibt) // von früher, Quelle unbekannt
    expect(loeschHinweis(handy, [daheim, handy])).toBe(geht)
    expect(loeschHinweis(unixAlterOrdner, [unixAlterOrdner, handy])).toBe(geht)
    expect(loeschHinweis(handy, [handy, nochEins])).toBe(bleibt)
  })

  it('kein Upload: ein Ordner, der nur so heißt', () => {
    const fremd = medium('f', 'D:\\player-uploads\\Sommerfest\\Clip.mp4')
    expect(loeschHinweis(fremd, [fremd])).toMatch(/bleibt erhalten/)
  })

  it('Bibliothek leeren: nennt, wie viele ihr Original verlieren', () => {
    const anfang = 'Die Dateien in der Bibliothek werden entfernt, '
    expect(leerenHinweis([daheim])).toBe(`${anfang}die Originaldateien bleiben erhalten.`)
    expect(leerenHinweis([daheim, handy])).toBe(
      `${anfang}die Originaldateien bleiben erhalten – außer bei einem Medium vom Handy: Dort wird auch das hochgeladene Original gelöscht.`
    )
    expect(leerenHinweis([daheim, handy, unixAlterOrdner])).toMatch(/außer bei 2 Medien vom Handy/)
    expect(leerenHinweis([handy, unixAlterOrdner])).toBe(
      `${anfang}auch die vom Handy hochgeladenen Originale.`
    )
  })
})

describe('importZustand', () => {
  // Record: Ein neuer Zustand ohne deutsches Wort fällt schon beim Typecheck auf
  const worte: Record<ConvertStatus, string> = {
    queued: 'Warteschlange',
    probing: 'Analyse',
    converting: '45 %',
    thumbnail: 'Vorschaubild',
    done: 'Fertig',
    error: 'Fehler',
    canceled: 'Abgebrochen'
  }

  it.each(Object.entries(worte) as [ConvertStatus, string][])('%s heißt „%s“', (status, wort) => {
    expect(importZustand({ status, progress: 0.454 })).toBe(wort)
  })
})
