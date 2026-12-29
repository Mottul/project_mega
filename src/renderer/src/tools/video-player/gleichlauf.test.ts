import { describe, expect, it } from 'vitest'
import { nachziehen, type Meldung } from './gleichlauf'

const film = { currentTime: 3, duration: 60, loop: false, muted: true }
const laeuft = { playing: true, seekSeq: 7 }
const bei = (positionSec: number, ms = 1000): Meldung => ({ positionSec, ms, seekSeq: 7 })

describe('nachziehen – die Vorschau bleibt bei der Ausgabe', () => {
  it('stand das Fenster fünf Sekunden im Hintergrund, springt sie dorthin, wo die Ausgabe ist', () => {
    expect(nachziehen(film, bei(8), laeuft, 1000)).toBe(8)
  })

  it('rechnet mit, was seit der Meldung vergangen ist', () => {
    expect(nachziehen(film, bei(8), laeuft, 1200)).toBeCloseTo(8.2)
  })

  it('kleine Abweichungen bleiben, ein Sprung fiele mehr auf – ist sie zu hören, erst recht', () => {
    expect(nachziehen(film, bei(3.4), laeuft, 1000)).toBeNull()
    expect(nachziehen(film, bei(2.6), laeuft, 1000)).toBeNull()
    expect(nachziehen({ ...film, muted: false }, bei(4.5), laeuft, 1000)).toBeNull()
    expect(nachziehen({ ...film, muted: false }, bei(8), laeuft, 1000)).toBe(8)
  })

  it('auch zurück, wenn sie voraus ist', () => {
    expect(nachziehen({ ...film, currentTime: 20 }, bei(8), laeuft, 1000)).toBe(8)
  })

  it('in der Schleife zählt der kurze Weg über das Ende', () => {
    const schleife = { ...film, loop: true }
    expect(nachziehen({ ...schleife, currentTime: 59.9 }, bei(0.1), laeuft, 1000)).toBeNull()
    expect(nachziehen({ ...schleife, currentTime: 30 }, bei(59.8), laeuft, 1500)).toBeCloseTo(0.3)
  })

  it('ohne Schleife nie über das Ende hinaus', () => {
    expect(nachziehen(film, bei(59.8), laeuft, 1500)).toBe(60)
  })

  it('angehalten zählt die gemeldete Stelle, egal wie alt sie ist', () => {
    const steht = { playing: false, seekSeq: 7 }
    expect(nachziehen(film, bei(8), steht, 90_000)).toBe(8)
    expect(nachziehen(film, bei(3.2), steht, 90_000)).toBeNull()
  })

  it('ohne brauchbare Meldung nichts: keine, zu alt, von einem anderen Titel, Dauer unbekannt', () => {
    expect(nachziehen(film, null, laeuft, 1000)).toBeNull()
    expect(nachziehen(film, bei(8), laeuft, 2500)).toBeNull()
    expect(nachziehen(film, bei(8), { playing: true, seekSeq: 8 }, 1000)).toBeNull()
    expect(nachziehen({ ...film, duration: NaN }, bei(8), laeuft, 1000)).toBeNull()
  })
})
