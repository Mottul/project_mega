// Der Player-Zustand nennt die NDI-Ausgabe – daraus zeigt der Startbildschirm „Ausgabe offen“ (E6).
// Der Sender selbst ist nachgebaut (geprüft in ndi/ndiSender.test.ts), das Modul fehlt in der CI.

import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../ndi/ndiSender', () => ({
  NdiSender: class {
    available = true
    running = false
    constructor(
      _name: string,
      private readonly melde: () => void
    ) {}
    async start(): Promise<void> {
      this.running = true
      this.melde()
    }
    stop(emit: boolean): void {
      this.running = false
      if (emit) this.melde()
    }
  }
}))
vi.mock('./playerErfassung', () => ({ playerErfassung: {}, verdrahteSpiegelTon: () => {} }))
vi.mock('../broadcast', () => ({ broadcast: () => {} }))
vi.mock('./mediaLibrary', () => ({ getMedia: () => undefined }))
vi.mock('../store', async () => {
  const { DEFAULT_SETTINGS } = await import('@shared/types')
  return { getSettings: () => DEFAULT_SETTINGS, setSettings: () => {} }
})

const { startPlayerNdi, stopPlayerNdi } = await import('./playerNdi')
const player = await import('./playerState')
const { DEFAULT_PLAYER_NDI } = await import('@shared/types')

afterEach(() => player.setStateSink(() => {}))

describe('NDI im Zustand des Players', () => {
  it('steht dort, solange der Sender läuft – jede Änderung wird genau einmal gemeldet', async () => {
    const gemeldet: boolean[] = []
    player.setStateSink((s) => gemeldet.push(s.ndiActive))
    expect(player.getPlayerState().ndiActive).toBe(false)

    await startPlayerNdi(DEFAULT_PLAYER_NDI)
    // andere Größe: Der Sender startet neu, an der Ausgabe ändert sich nichts
    await startPlayerNdi({ ...DEFAULT_PLAYER_NDI, width: 1280, height: 720 })
    expect(player.getPlayerState().ndiActive).toBe(true)

    stopPlayerNdi()
    expect(player.getPlayerState().ndiActive).toBe(false)
    expect(gemeldet).toEqual([true, false])
  })
})
