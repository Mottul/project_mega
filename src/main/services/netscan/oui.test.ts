import { describe, expect, it } from 'vitest'
import { vendorFor } from './oui'
import { OUI_AV_L, OUI_AV_M, OUI_AV_S } from './ouiAv'

describe('oui – vendorFor', () => {
  it('erkennt bekannte OUIs (erste drei Oktette)', () => {
    expect(vendorFor('b8:27:eb:11:22:33')).toBe('Raspberry Pi')
    expect(vendorFor('7c:2e:0d:aa:bb:cc')).toBe('Blackmagic Design')
    expect(vendorFor('00:40:8c:00:00:01')).toBe('Axis Communications')
  })

  it('AV-Hersteller aus dem IEEE-Register', () => {
    expect(vendorFor('54:b5:6c:01:02:03')).toBe("Xi'an NovaStar Tech Co., Ltd")
    expect(vendorFor('00:1b:66:01:02:03')).toBe('Sennheiser electronic GmbH & Co. KG')
    expect(vendorFor('10:c7:3f:01:02:03')).toBe('Midas Klark Teknik Ltd')
  })

  it('kleine Blöcke: 28 Bit (MA-M) und 36 Bit (MA-S) genau', () => {
    expect(vendorFor('f0:40:af:01:02:03')).toBe('Colorlight Cloud Tech Ltd')
    expect(vendorFor('f0:40:af:11:02:03')).toBeNull() // nächster 28-Bit-Block
    expect(vendorFor('70:b3:d5:0b:e1:23')).toBe('Chamsys Ltd')
    expect(vendorFor('70:b3:d5:0b:f1:23')).toBeNull()
  })

  it('liefert null für Unbekanntes/leeres', () => {
    expect(vendorFor('ff:ff:ff:00:00:00')).toBeNull()
    expect(vendorFor(null)).toBeNull()
  })
})

describe('oui – erzeugte Tabelle (scripts/oui-av.mjs)', () => {
  it('Schlüssel: 6, 7 und 9 Hex-Ziffern, klein', () => {
    for (const k of Object.keys(OUI_AV_L)) expect(k).toMatch(/^[0-9a-f]{6}$/)
    for (const k of Object.keys(OUI_AV_M)) expect(k).toMatch(/^[0-9a-f]{7}$/)
    for (const k of Object.keys(OUI_AV_S)) expect(k).toMatch(/^[0-9a-f]{9}$/)
  })

  it('keine Fehltreffer der Filter (Spielkonsolen, Autos, Elektronenröhren …)', () => {
    const alle = [
      ...Object.values(OUI_AV_L),
      ...Object.values(OUI_AV_M),
      ...Object.values(OUI_AV_S)
    ]
    const falsch = alle.filter((v) =>
      /interactive|computer entertainment|honda|automotive|electron tubes|photoelectric/i.test(v)
    )
    expect(falsch).toEqual([])
  })
})
