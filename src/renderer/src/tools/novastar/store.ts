// Gemerkter Stand der NovaStar-Steuerung (W4): Prozessor-IP, Port und das Ausblenden. Eigener
// Store mit Fenster-Abgleich, weil das Werkzeug im eigenen kleinen Fenster läuft: Der
// Netzwerk-Scanner im Hauptfenster übergibt die IP hierüber (setzen, flushStore, dann das Fenster
// öffnen) – ein schon offenes Fenster übernimmt sie per syncAcrossWindows. Der frühere
// Übergabe-Speicher (lib/handoff) gilt nur je Fenster und käme dort nie an.
// Helligkeit, Blackout, Einfrieren und das letzte Preset bleiben flüchtig in der Komponente: Sie
// zeigen den zuletzt gesendeten Stand, nicht den des Geräts – gemerkt stimmten sie nach einem
// Neustart erst recht nicht.
// Der gemerkte Stand ist fremde Eingabe: normalizeNovastar prüft ihn beim Laden.

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { debouncedStorage, syncAcrossWindows } from '@renderer/lib/persistStorage'

export interface NovastarEingaben {
  /** Prozessor-IP (oder Name), wie getippt */
  host: string
  /** Steuer-Port, ab Werk 5200 */
  port: number
  /** Dauer von „Fade to Black“ in Sekunden */
  ftbSec: number
  /** Ziel beim Wieder-Aufblenden in %; null = der Wert vor dem Ausblenden */
  fadeUpTarget: number | null
}

export const NOVASTAR_VORGABE: NovastarEingaben = {
  host: '',
  port: 5200,
  ftbSec: 2,
  fadeUpTarget: null
}

/** Längster Rechnername nach DNS – mehr ist keine IP und kein Name */
export const HOST_MAX = 253
export const FTB_MIN = 0.1
export const FTB_MAX = 60

const zahl = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

/** Stand auf gültige Werte bringen – auch Unsinn aus dem Speicher; Fehlendes nimmt die Vorgabe */
export function normalizeNovastar(x: unknown): NovastarEingaben {
  const s = x && typeof x === 'object' ? (x as Record<string, unknown>) : {}
  const port = zahl(s.port)
  const ftb = zahl(s.ftbSec)
  const ziel = zahl(s.fadeUpTarget)
  return {
    host: typeof s.host === 'string' ? s.host.slice(0, HOST_MAX) : NOVASTAR_VORGABE.host,
    port:
      port != null && Number.isInteger(port) && port >= 1 && port <= 65535
        ? port
        : NOVASTAR_VORGABE.port,
    ftbSec: ftb != null ? Math.min(FTB_MAX, Math.max(FTB_MIN, ftb)) : NOVASTAR_VORGABE.ftbSec,
    fadeUpTarget: ziel != null ? Math.min(100, Math.max(0, Math.round(ziel))) : null
  }
}

interface NovastarState extends NovastarEingaben {
  set: (patch: Partial<NovastarEingaben>) => void
}

export const useNovastar = create<NovastarState>()(
  persist(
    (set) => ({
      ...NOVASTAR_VORGABE,
      set: (patch) => set((s) => normalizeNovastar({ ...s, ...patch }))
    }),
    {
      name: 'novastar',
      storage: debouncedStorage(),
      version: 1,
      partialize: (s) =>
        ({
          host: s.host,
          port: s.port,
          ftbSec: s.ftbSec,
          fadeUpTarget: s.fadeUpTarget
        }) as NovastarState,
      merge: (persisted, current) => ({ ...current, ...normalizeNovastar(persisted) })
    }
  )
)
syncAcrossWindows(useNovastar)
