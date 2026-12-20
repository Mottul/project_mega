import { describe, expect, it } from 'vitest'
import { pwaToolIds } from '@shared/toolWindows'
import { findPwaTool, PWA_TOOLS } from './tools'

describe('Werkzeuge der Rechner-PWA', () => {
  it('sind genau die kleinen Werkzeuge der App ohne „nur App“ (neuer Rechner -> auch in src/pwa/tools.ts)', () => {
    expect(PWA_TOOLS.map((t) => t.id).sort()).toEqual(pwaToolIds().sort())
  })

  it('findet Rechner nur über ihre id', () => {
    expect(findPwaTool('timecode')?.id).toBe('timecode')
    expect(findPwaTool('video-player')).toBeUndefined()
    expect(findPwaTool('show-check')).toBeUndefined()
    // braucht den main (TCP 5200), steht deshalb mit „nur App“ in SMALL_TOOLS (W4)
    expect(findPwaTool('novastar')).toBeUndefined()
    expect(findPwaTool(undefined)).toBeUndefined()
  })
})
