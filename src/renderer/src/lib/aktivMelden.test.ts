import { afterEach, describe, expect, it } from 'vitest'
import { beendeAktiv, meldeAktiv, setAktivMelder, setBeenden } from './aktivMelden'

describe('„läuft“ an main melden', () => {
  afterEach(() => setAktivMelder(null))

  it('reicht Kennung und Zustand an den gesetzten Melder', () => {
    const got: [string, boolean][] = []
    setAktivMelder((key, an) => got.push([key, an]))
    meldeAktiv('testton', true)
    meldeAktiv('testton', false)
    expect(got).toEqual([
      ['testton', true],
      ['testton', false]
    ])
  })

  it('ohne Melder (Rechner-PWA) und bei einem Fehler darin: still', () => {
    expect(() => meldeAktiv('jingle', true)).not.toThrow()
    setAktivMelder(() => {
      throw new Error('Brücke weg')
    })
    expect(() => meldeAktiv('jingle', true)).not.toThrow()
  })
})

describe('„Beenden“ vom Startbildschirm (F25)', () => {
  it('ruft das Stopp des Werkzeugs, das diesen Ton meldet – nach dem Verlassen nichts mehr', () => {
    const got: string[] = []
    const abTon = setBeenden('testton', () => got.push('testton'))
    const abJingle = setBeenden('jingle', () => got.push('jingle'))
    beendeAktiv('testton')
    expect(got).toEqual(['testton'])
    abTon()
    beendeAktiv('testton')
    beendeAktiv('jingle')
    expect(got).toEqual(['testton', 'jingle'])
    abJingle()
  })

  it('das alte Werkzeug meldet beim Aufräumen nur sich selbst ab, nicht seinen Nachfolger', () => {
    const got: string[] = []
    const abAlt = setBeenden('testton', () => got.push('alt'))
    const abNeu = setBeenden('testton', () => got.push('neu'))
    abAlt()
    beendeAktiv('testton')
    expect(got).toEqual(['neu'])
    abNeu()
  })
})
