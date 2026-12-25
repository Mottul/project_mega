// Die echte Verbindung mit einer nachgestellten Bibliothek: Was landet im Protokoll?

import { EventEmitter } from 'node:events'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const zeilen: string[] = []
let bibliothek: EventEmitter

vi.mock('electron', () => ({ app: { quit: () => {} } }))
vi.mock('../log', () => ({ logLine: (...teile: unknown[]) => zeilen.push(teile.join(' ')) }))
vi.mock('atem-connection', () => ({
  Enums: { ProtocolVersion: {} },
  Atem: class extends EventEmitter {
    state = null
    constructor() {
      super()
      // eslint-disable-next-line @typescript-eslint/no-this-alias -- der Test löst ihre Ereignisse aus
      bibliothek = this
    }
    connect = async (): Promise<void> => {}
    destroy = async (): Promise<void> => {}
  }
}))

const { echteVerbindung } = await import('./atemVerbindung')

describe('Protokoll der Verbindung', () => {
  const sucht = (mal: number): void => {
    for (let i = 0; i < mal; i++) bibliothek.emit('info', 'reconnect')
  }

  beforeEach(async () => {
    zeilen.length = 0
    const nichts = (): void => {}
    await echteVerbindung('127.0.0.1', {
      ...{ verbunden: nichts, verloren: nichts, zustand: nichts, fehler: nichts }
    }).start()
  })

  // „Beim Start verbinden“ an und kein Mischer da: alle 30 s ein Versuch, wochenlang
  it('solange kein Mischer antwortet, steht die Suche nur einmal da', () => {
    sucht(100)
    expect(zeilen).toHaveLength(1)
    expect(zeilen[0]).toMatch(/^\[atem\] reconnect/)
  })

  it('nach jeder Verbindung beginnt es von vorn: eine Zeile je Abriss', () => {
    sucht(3)
    bibliothek.emit('connected')
    sucht(3)
    expect(zeilen).toHaveLength(2)
  })

  it('andere Meldungen der Bibliothek bleiben alle stehen', () => {
    bibliothek.emit('info', 'Retransmit from timeout: 20')
    bibliothek.emit('info', 'Retransmit from timeout: 20')
    expect(zeilen).toEqual(Array(2).fill('[atem] Retransmit from timeout: 20'))
  })
})
