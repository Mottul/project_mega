import { beforeEach, describe, expect, it, vi } from 'vitest'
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
