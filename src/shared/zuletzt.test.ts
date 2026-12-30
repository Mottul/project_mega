import { describe, expect, it } from 'vitest'
import { mitGeoeffnetem, ZULETZT_MAX } from './zuletzt'

describe('Zuletzt benutzt (B18)', () => {
  it('das Neueste steht vorn, jedes Werkzeug nur einmal', () => {
    const liste = ['a', 'b', 'a', 'c', 'b'].reduce(mitGeoeffnetem, [])
    expect(liste).toEqual(['b', 'c', 'a'])
  })

  it('mehr als sechs merkt sie sich nicht', () => {
    const liste = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].reduce(mitGeoeffnetem, [])
    expect(liste).toHaveLength(ZULETZT_MAX)
    expect(liste).toEqual(['g', 'f', 'e', 'd', 'c', 'b'])
  })

  it('steht es schon vorn, bleibt die Liste dieselbe (kein Schreiben)', () => {
    const liste = ['a', 'b']
    expect(mitGeoeffnetem(liste, 'a')).toBe(liste)
  })
})
