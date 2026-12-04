// Persistierte eigene Gerätebezeichnungen des Netzwerk-Scanners. Schlüssel ist
// bevorzugt die MAC (bleibt über IP-Wechsel/DHCP stabil), sonst die IP. Der
// eigentliche Scan-Zustand (Geräteliste) lebt flüchtig in der Komponente.

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { NetDeviceType } from '@shared/types'
import { debouncedStorage, syncAcrossWindows } from '@renderer/lib/persistStorage'

interface NetLabelData {
  labels: Record<string, string> // key (mac||ip) -> Bezeichnung
  types: Record<string, NetDeviceType> // key (mac||ip) -> manuell gesetzter Typ
}

interface NetLabelState extends NetLabelData {
  setLabel: (key: string, label: string) => void
  /** Typ manuell festlegen; null = wieder automatisch erkennen. */
  setType: (key: string, type: NetDeviceType | null) => void
}

/** Stabiler Schlüssel für ein Gerät: MAC bevorzugt, sonst die IP. */
export function deviceKey(mac: string | null, ip: string): string {
  return mac ? `mac:${mac}` : `ip:${ip}`
}

// Bis Version 1 trugen zwei Typen den Namen eines Herstellers (F21: Typen nach Aufgabe).
const UMBENANNT: Record<string, NetDeviceType> = { novastar: 'led', atem: 'switcher' }

/** Gespeicherten Stand auf die aktuelle Version heben. v0 (unversioniert) und v1 haben dieselbe
 *  Form; ab v2 heißen die gemerkten Typen `novastar` -> `led` und `atem` -> `switcher`. */
export function migrateNetLabels(persisted: unknown, version: number): NetLabelData {
  const p = (persisted ?? {}) as Partial<NetLabelData>
  const labels = p.labels && typeof p.labels === 'object' ? p.labels : {}
  const types = p.types && typeof p.types === 'object' ? { ...p.types } : {}
  if (version < 2) {
    for (const [key, typ] of Object.entries(types)) {
      const neu = UMBENANNT[typ as string]
      if (neu) types[key] = neu
    }
  }
  return { labels, types }
}

export const useNetLabels = create<NetLabelState>()(
  persist(
    (set) => ({
      labels: {},
      types: {},
      setLabel: (key, label) =>
        set((s) => {
          const next = { ...s.labels }
          const trimmed = label.trim()
          if (trimmed) next[key] = trimmed
          else delete next[key]
          return { labels: next }
        }),
      setType: (key, type) =>
        set((s) => {
          const next = { ...s.types }
          if (type) next[key] = type
          else delete next[key]
          return { types: next }
        })
    }),
    {
      name: 'netscan-labels',
      storage: debouncedStorage(),
      version: 2,
      migrate: (persisted, version) => migrateNetLabels(persisted, version) as NetLabelState
    }
  )
)

// Ein Werkzeug in mehreren Fenstern: Änderungen der anderen übernehmen, statt sie
// beim nächsten Speichern mit altem Stand zu überschreiben (siehe persistStorage.ts).
syncAcrossWindows(useNetLabels)
