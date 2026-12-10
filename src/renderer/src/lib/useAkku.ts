// Akku für Show-Check und Kopfzeilen: den Stand liest jedes Fenster selbst (Battery Status API –
// der main kennt ihn nicht), ob gewarnt wird, meldet der main (auf Akku, während etwas läuft;
// services/showcheck/akku.ts). Nur in der App: Die PWA bindet diese Datei nicht ein.

import { useEffect, useState } from 'react'
import { akkuKopfzeile, KEINE_AKKU_WARNUNG, type AkkuWarnung } from '@shared/showCheck'
import { api } from './api'

interface Akku extends EventTarget {
  level: number
  charging: boolean
}

type MitAkku = Navigator & { getBattery?: () => Promise<Akku> }

/** Akkustand 0…1; null, solange unbekannt (oder ohne Battery Status API) */
export function useAkkuStand(): number | null {
  const [stand, setStand] = useState<number | null>(null)
  useEffect(() => {
    const nav = navigator as MitAkku
    if (typeof nav.getBattery !== 'function') return
    let akku: Akku | null = null
    let aus = false
    const lesen = (): void => {
      if (akku && !aus) setStand(akku.level)
    }
    void nav
      .getBattery()
      .then((a) => {
        akku = a
        lesen()
        a.addEventListener('levelchange', lesen)
        a.addEventListener('chargingchange', lesen)
      })
      .catch(() => {})
    return () => {
      aus = true
      akku?.removeEventListener('levelchange', lesen)
      akku?.removeEventListener('chargingchange', lesen)
    }
  }, [])
  return stand
}

/** Meldung des main: auf Akku, während etwas läuft */
export function useAkkuWarnung(): AkkuWarnung {
  const [w, setW] = useState<AkkuWarnung>(KEINE_AKKU_WARNUNG)
  useEffect(() => {
    let aus = false
    // erst abmelden lassen, dann den Stand holen: kein Wechsel geht dazwischen verloren
    const ab = api.showCheck.onAkku((neu) => setW(neu))
    void api.showCheck
      .akku()
      .then((neu) => {
        if (!aus) setW(neu)
      })
      .catch(() => {})
    return () => {
      aus = true
      ab()
    }
  }, [])
  return w
}

/** Was die Kopfzeile zeigt – null, solange nicht gewarnt wird */
export function useAkkuKopfzeile(): ReturnType<typeof akkuKopfzeile> {
  const w = useAkkuWarnung()
  const stand = useAkkuStand()
  return akkuKopfzeile(w, stand)
}
