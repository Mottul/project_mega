import { describe, expect, it, vi } from 'vitest'

// der Store hängt sich an localStorage (debouncedStorage) – im Test ein schlichter Ersatz
vi.stubGlobal('localStorage', {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {}
})
vi.stubGlobal('window', { addEventListener: () => {}, removeEventListener: () => {} })

const { migrateNetLabels } = await import('./store')

describe('gemerkte Bezeichnungen des Netzwerk-Scanners', () => {
  it('bis Version 1: Typen nach Hersteller heißen jetzt nach Aufgabe', () => {
    expect(
      migrateNetLabels(
        {
          labels: { 'mac:7c:2e:0d:16:29:1c': 'Mischer' },
          types: { a: 'novastar', b: 'atem', c: 'camera' }
        },
        1
      )
    ).toEqual({
      labels: { 'mac:7c:2e:0d:16:29:1c': 'Mischer' },
      types: { a: 'led', b: 'switcher', c: 'camera' }
    })
    expect(migrateNetLabels({ types: { a: 'atem' } }, 0)).toEqual({
      labels: {},
      types: { a: 'switcher' }
    })
  })

  it('Version 2 bleibt, wie sie ist', () => {
    expect(migrateNetLabels({ labels: {}, types: { a: 'mixer' } }, 2)).toEqual({
      labels: {},
      types: { a: 'mixer' }
    })
  })

  it('Kaputtes wird zu leer', () => {
    expect(migrateNetLabels(null, 1)).toEqual({ labels: {}, types: {} })
    expect(migrateNetLabels({ labels: 'x', types: 3 }, 1)).toEqual({ labels: {}, types: {} })
  })
})
