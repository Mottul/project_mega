import { describe, expect, it } from 'vitest'
import type { NetInterface } from '@shared/types'
import { adapterCodec, adapterVorwahl } from './adapter'

const adapter = (label: string, address: string): NetInterface => ({
  label,
  address,
  netmask: '255.255.255.0',
  mac: '02:00:00:00:00:01',
  hosts: 254
})

// Reihenfolge wie auf dem Entwicklungsrechner: der Anschluss ohne DHCP steht vorn
const OHNE_DHCP = adapter('Ethernet 2', '169.254.213.138')
const WLAN = adapter('WLAN', '192.168.178.20')
const SHOW = adapter('Ethernet', '10.0.0.5')
const LISTE = [OHNE_DHCP, WLAN, SHOW]

describe('adapterVorwahl', () => {
  it('ohne gemerkten Adapter der erste mit einem Netz, nicht 169.254.x.x', () => {
    expect(adapterVorwahl(LISTE, null)).toBe(WLAN.address)
  })

  it('nur Anschlüsse ohne DHCP: der erste', () => {
    expect(adapterVorwahl([OHNE_DHCP], null)).toBe(OHNE_DHCP.address)
  })

  it('kein Adapter: leer', () => {
    expect(adapterVorwahl([], null)).toBe('')
    expect(adapterVorwahl([], SHOW)).toBe('')
  })

  it('der zuletzt gewählte geht vor – auch ohne DHCP (Kabel direkt zum Mischpult)', () => {
    expect(adapterVorwahl(LISTE, SHOW)).toBe(SHOW.address)
    expect(adapterVorwahl(LISTE, OHNE_DHCP)).toBe(OHNE_DHCP.address)
  })

  it('in einem anderen Netz hat derselbe Adapter eine neue Adresse', () => {
    expect(adapterVorwahl(LISTE, { label: 'Ethernet', address: '192.168.1.77' })).toBe(SHOW.address)
  })

  it('zwei Adressen an einem Adapter: die gemerkte, sonst die mit einem Netz', () => {
    const zweite = adapter('Ethernet', '192.168.0.10')
    const liste = [adapter('Ethernet', '169.254.7.7'), SHOW, zweite]
    expect(adapterVorwahl(liste, zweite)).toBe(zweite.address)
    expect(adapterVorwahl(liste, { label: 'Ethernet', address: '172.16.0.9' })).toBe(SHOW.address)
  })

  it('den gemerkten gibt es nicht mehr: wie ohne', () => {
    expect(adapterVorwahl(LISTE, { label: 'USB-LAN', address: '10.0.0.9' })).toBe(WLAN.address)
  })
})

describe('adapterCodec', () => {
  it('merkt sich nur Name und Adresse', () => {
    const raw = adapterCodec.format(SHOW)
    expect(JSON.parse(raw)).toEqual({ label: 'Ethernet', address: '10.0.0.5' })
    expect(adapterCodec.parse(raw)).toEqual({ label: 'Ethernet', address: '10.0.0.5' })
  })

  it('Fremdes im Speicher zählt als nichts gemerkt', () => {
    for (const raw of ['', 'WLAN', 'null', '[]', '{"label":"WLAN"}', '{"label":1,"address":2}'])
      expect(adapterCodec.parse(raw), raw).toBeNull()
  })
})
