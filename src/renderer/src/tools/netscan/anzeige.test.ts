import { describe, expect, it } from 'vitest'
import { geraeteZeile, handbuchSuche } from './anzeige'

describe('Netzwerk-Scanner – Anzeige eines Geräts', () => {
  it('Modell, Name und Firmware, soweit gemeldet', () => {
    expect(geraeteZeile({ model: 'Midas M32', name: 'FOH', firmware: '4.06' })).toBe(
      'Midas M32 · FOH · Firmware 4.06'
    )
    expect(geraeteZeile({ model: null, name: null, firmware: '3.0.5' })).toBe('Firmware 3.0.5')
    expect(geraeteZeile({ model: null, name: null, firmware: null })).toBeNull()
  })

  it('ein Name, der nur das Modell wiederholt, entfällt', () => {
    expect(
      geraeteZeile({
        model: 'ATEM Mini Extreme ISO',
        name: 'atem mini extreme iso',
        firmware: null
      })
    ).toBe('ATEM Mini Extreme ISO')
  })

  it('Handbuch-Suche: das gemeldete Modell, sonst der Hersteller', () => {
    expect(handbuchSuche({ model: 'Behringer WING Compact', vendor: 'BEHRINGER' })).toBe(
      'Behringer WING Compact'
    )
    expect(handbuchSuche({ model: null, vendor: "Xi'an NovaStar Tech Co., Ltd" })).toBe('NovaStar')
    expect(handbuchSuche({ model: null, vendor: null })).toBeNull()
  })
})
