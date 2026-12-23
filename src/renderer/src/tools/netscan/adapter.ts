// Welcher Netzwerk-Adapter beim Öffnen gewählt ist. Nur der erste der Liste reichte nicht: Windows
// nennt auch einen Anschluss ohne DHCP (169.254.x.x) vor dem WLAN – dort findet ein Scan nichts.
// Rein, damit es ohne Oberfläche getestet werden kann.

import type { Codec } from '@renderer/lib/usePersistentState'
import type { NetInterface } from '@shared/types'

/** Zuletzt gewählter Adapter. Die Adresse allein reicht nicht: In jedem Netz ist sie eine andere. */
export type GemerkterAdapter = Pick<NetInterface, 'label' | 'address'>

export const adapterCodec: Codec<GemerkterAdapter | null> = {
  parse: (raw) => {
    try {
      const v = JSON.parse(raw) as Partial<Record<keyof GemerkterAdapter, unknown>> | null
      return typeof v?.label === 'string' && typeof v.address === 'string'
        ? { label: v.label, address: v.address }
        : null
    } catch {
      return null
    }
  },
  format: (a) => JSON.stringify(a && { label: a.label, address: a.address })
}

/** Der erste mit einem Netz; haben alle keine Adresse per DHCP bekommen, der erste */
const ersterMitNetz = (liste: NetInterface[]): NetInterface | undefined =>
  liste.find((i) => !i.address.startsWith('169.254.')) ?? liste[0]

/**
 * Adresse des gewählten Adapters ('' ohne Adapter): der zuletzt gewählte, solange es ihn gibt –
 * auch ohne DHCP, denn so hängt ein Mischpult direkt am Kabel –, sonst der erste mit einem Netz.
 * Hat ein Adapter mehrere Adressen, gilt die gemerkte.
 */
export function adapterVorwahl(liste: NetInterface[], zuletzt: GemerkterAdapter | null): string {
  const derselbe = liste.filter((i) => i.label === zuletzt?.label)
  const wahl =
    derselbe.find((i) => i.address === zuletzt?.address) ??
    ersterMitNetz(derselbe) ??
    ersterMitNetz(liste)
  return wahl?.address ?? ''
}
