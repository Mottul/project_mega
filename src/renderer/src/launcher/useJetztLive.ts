// Stand für „Jetzt live“ (F25): Was hinausgeht, meldet der main (services/live/jetztLive.ts). Was
// Player und Timer auf ihrem Monitor zeigen, steht schon in ihren eigenen Meldungen. Nur in der
// Leiste benutzen, nicht im Startbildschirm selbst: Die Restzeit ändert sich jede Sekunde, und mit
// ihr zeichnete sich sonst jede Kachel neu.

import { useEffect, useState } from 'react'
import type { LiveAusgabe } from '@shared/live'
import type { PlayerState, StageTimerState } from '@shared/types'
import { api } from '@renderer/lib/api'
import { playerWas, timerWas, type LiveWas } from './liveText'

export function useJetztLive(): LiveAusgabe[] {
  const [stand, setStand] = useState<LiveAusgabe[]>([])
  useEffect(() => {
    let warten = true
    // Erst anmelden, dann den Stand holen: So geht kein Wechsel dazwischen verloren. Kam schon einer
    // an, ist die Antwort überholt
    const ab = api.live.onStand((s) => {
      warten = false
      setStand(s)
    })
    void api.live.stand().then((s) => {
      if (warten) setStand(s)
    })
    return () => {
      warten = false
      ab()
    }
  }, [])
  return stand
}

interface Quelle<S> {
  getState: () => Promise<S>
  onState: (cb: (s: S) => void) => () => void
  /** Leichte Meldung mehrmals je Sekunde: nur die Felder, die sich dabei ändern */
  onTick: (cb: (t: Partial<S>) => void) => () => void
}

const PLAYER: Quelle<PlayerState> = {
  getState: () => api.player.getState(),
  onState: (cb) => api.player.onState(cb),
  onTick: (cb) => api.player.onTick(cb)
}
const TIMER: Quelle<StageTimerState> = {
  getState: () => api.timer.getState(),
  onState: (cb) => api.timer.onState(cb),
  onTick: (cb) => api.timer.onTick(cb)
}

function useWas<S>(an: boolean, quelle: Quelle<S>, text: (s: S) => LiveWas): LiveWas | null {
  const [was, setWas] = useState<LiveWas | null>(null)
  useEffect(() => {
    if (!an) return
    let stand: S | null = null
    let aus = false
    const neu = (s: S): void => {
      stand = s
      const w = text(s)
      setWas((alt) => (alt?.titel === w.titel && alt.zeit === w.zeit ? alt : w))
    }
    const abState = quelle.onState(neu)
    const abTick = quelle.onTick((t) => {
      if (stand) neu({ ...stand, ...t })
    })
    void quelle.getState().then((s) => {
      // wie oben: eine Meldung von inzwischen ist neuer
      if (!aus && !stand) neu(s)
    })
    return () => {
      aus = true
      abState()
      abTick()
    }
  }, [an, quelle, text])
  return an ? was : null
}

export const usePlayerWas = (an: boolean): LiveWas | null => useWas(an, PLAYER, playerWas)
export const useTimerWas = (an: boolean): LiveWas | null => useWas(an, TIMER, timerWas)
