import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ohneDoppelklick, SPERRE_MS } from './doppelklick'

let uhr = 0
const warte = (ms: number): void => {
  uhr += ms
}
vi.spyOn(performance, 'now').mockImplementation(() => uhr)

describe('ohneDoppelklick', () => {
  // die Sperre gilt je Fenster, also auch von Test zu Test: weit genug weg vom vorigen Klick
  beforeEach(() => warte(SPERRE_MS))

  it('der zweite Klick eines Doppelklicks zählt nicht, einer nach 0,3 s wieder', () => {
    const geloescht: string[] = []
    ohneDoppelklick(() => geloescht.push('a'))
    warte(80)
    ohneDoppelklick(() => geloescht.push('b'))
    expect(geloescht).toEqual(['a'])
    warte(SPERRE_MS - 80)
    ohneDoppelklick(() => geloescht.push('b'))
    expect(geloescht).toEqual(['a', 'b'])
  })

  describe('mit der Zeit des Klicks (B52)', () => {
    const klick = (timeStamp: number, tun: () => void): void => {
      vi.stubGlobal('window', { event: { timeStamp } })
      ohneDoppelklick(tun)
    }
    afterEach(() => vi.unstubAllGlobals())

    it('hängt das Fenster dazwischen, zählt der zweite trotzdem nicht', () => {
      const loeschen = vi.fn()
      const erster = uhr
      klick(erster, loeschen)
      warte(SPERRE_MS * 2)
      klick(erster + 120, loeschen)
      expect(loeschen).toHaveBeenCalledTimes(1)
      klick(erster + SPERRE_MS, loeschen)
      expect(loeschen).toHaveBeenCalledTimes(2)
    })

    it('ohne brauchbare Zeit gilt die Uhr', () => {
      const loeschen = vi.fn()
      klick(0, loeschen)
      warte(80)
      // Eine andere Uhr (Zeit seit 1970) darf die Sperre weder umgehen noch für immer zuziehen
      klick(1.7e12, loeschen)
      expect(loeschen).toHaveBeenCalledTimes(1)
      warte(SPERRE_MS)
      klick(1.7e12, loeschen)
      expect(loeschen).toHaveBeenCalledTimes(2)
    })
  })

  it('ein Klick, der nicht zählt, verlängert die Sperre nicht', () => {
    const loeschen = vi.fn()
    ohneDoppelklick(loeschen)
    warte(SPERRE_MS - 1)
    ohneDoppelklick(loeschen)
    expect(loeschen).toHaveBeenCalledTimes(1)
    warte(1)
    ohneDoppelklick(loeschen)
    expect(loeschen).toHaveBeenCalledTimes(2)
  })
})
