import { describe, expect, it } from 'vitest'
import { HOST_MAX, normalizeNovastar, NOVASTAR_VORGABE } from './store'

describe('gemerkter Stand der NovaStar-Steuerung', () => {
  it('übernimmt gültige Werte', () => {
    const s = { host: '192.168.0.10', port: 5200, ftbSec: 1.5, fadeUpTarget: 80 }
    expect(normalizeNovastar(s)).toEqual(s)
  })

  it('nimmt für Fehlendes und Unsinn die Vorgaben', () => {
    for (const bad of [null, undefined, 'x', 42, []]) {
      expect(normalizeNovastar(bad)).toEqual(NOVASTAR_VORGABE)
    }
    expect(normalizeNovastar({ host: 7, port: '5200', ftbSec: NaN, fadeUpTarget: 'voll' })).toEqual(
      NOVASTAR_VORGABE
    )
  })

  it('begrenzt Port, Dauer und Ziel', () => {
    expect(normalizeNovastar({ port: 0 }).port).toBe(5200)
    expect(normalizeNovastar({ port: 70000 }).port).toBe(5200)
    expect(normalizeNovastar({ port: 52.5 }).port).toBe(5200)
    expect(normalizeNovastar({ ftbSec: 0 }).ftbSec).toBe(0.1)
    expect(normalizeNovastar({ ftbSec: 3600 }).ftbSec).toBe(60)
    expect(normalizeNovastar({ fadeUpTarget: 140 }).fadeUpTarget).toBe(100)
    expect(normalizeNovastar({ fadeUpTarget: -3 }).fadeUpTarget).toBe(0)
    expect(normalizeNovastar({ fadeUpTarget: 33.6 }).fadeUpTarget).toBe(34)
    // null heißt „zurück auf den Wert vor dem Ausblenden“
    expect(normalizeNovastar({ fadeUpTarget: null }).fadeUpTarget).toBeNull()
  })

  it('kürzt eine überlange Adresse', () => {
    expect(normalizeNovastar({ host: 'a'.repeat(1000) }).host).toHaveLength(HOST_MAX)
  })
})
