import { describe, expect, it } from 'vitest'
import { FeedbackDrossel } from './feedbackDrossel'

function aufbau(): { drossel: FeedbackDrossel; log: string[]; uhr: { t: number } } {
  const log: string[] = []
  const uhr = { t: 10_000 }
  return {
    drossel: new FeedbackDrossel(
      (s) => log.push(s),
      () => uhr.t,
      200
    ),
    log,
    uhr
  }
}

describe('FeedbackDrossel', () => {
  it('lässt bis 200 Meldungen je Sekunde durch und verwirft darüber', () => {
    const { drossel } = aufbau()
    let durch = 0
    for (let i = 0; i < 1000; i++) if (drossel.einraeumen(1)) durch++
    expect(durch).toBe(200)
  })

  it('schreibt eine Logzeile je Flutwelle und eine, wenn sie vorbei ist', () => {
    const { drossel, log, uhr } = aufbau()
    // drei Sekunden Flut mit je 1000 Meldungen
    for (let s = 0; s < 3; s++) {
      for (let i = 0; i < 1000; i++) drossel.einraeumen(1)
      uhr.t += 1000
    }
    expect(log).toHaveLength(1)
    expect(log[0]).toMatch(/gedrosselt/)
    // eine ruhige Sekunde, danach meldet die nächste Sekunde das Ende mit der Summe
    drossel.einraeumen(1)
    uhr.t += 1000
    drossel.einraeumen(1)
    expect(log).toHaveLength(2)
    expect(log[1]).toMatch(/2400 Meldungen verworfen/)
    // neue Welle: wieder genau eine Zeile
    for (let i = 0; i < 500; i++) drossel.einraeumen(1)
    expect(log).toHaveLength(3)
  })

  it('eine lange Pause nach der Flut beendet die Welle beim nächsten Paket', () => {
    const { drossel, log, uhr } = aufbau()
    for (let i = 0; i < 300; i++) drossel.einraeumen(1)
    uhr.t += 10_000
    expect(drossel.einraeumen(1)).toBe(true)
    expect(log[1]).toMatch(/100 Meldungen verworfen/)
  })

  it('verwirft ein Bündel, das nicht mehr ganz ins Budget passt', () => {
    const { drossel, uhr } = aufbau()
    expect(drossel.einraeumen(150)).toBe(true)
    expect(drossel.einraeumen(64)).toBe(false)
    expect(drossel.einraeumen(50)).toBe(true)
    uhr.t += 1000
    expect(drossel.einraeumen(64)).toBe(true)
  })
})
