import { describe, expect, it, vi } from 'vitest'

vi.hoisted(() => {
  Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true })
})
vi.mock('@renderer/lib/api', () => ({ api: {} }))

import { sucheErlaubt } from './SchnellSuche'

describe('Strg+K: wo es die Suche gibt (B2)', () => {
  it('am Startbildschirm und in jedem großen Werkzeug, auch im eigenen Fenster', () => {
    expect(sucheErlaubt('/', '')).toBe(true)
    expect(sucheErlaubt('/tool/video-player', '')).toBe(true)
    expect(sucheErlaubt('/tool/video-player', '?fenster=1')).toBe(true)
  })

  it('nicht in der Kundenansicht, in kleinen Fenstern und in Ausgaben', () => {
    expect(sucheErlaubt('/tool/video-player', '?kiosk=1')).toBe(false)
    expect(sucheErlaubt('/tool/rta', '?fenster=1')).toBe(false)
    for (const r of ['/output', '/player-output', '/timer-output', '/player-ndi', '/osc-monitor'])
      expect(sucheErlaubt(r, '')).toBe(false)
  })
})
