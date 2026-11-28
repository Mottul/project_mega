// „Was ist neu“ der App am Rechner (S5): die mitgelieferten Neuigkeiten jeder Version aus
// src/shared/neuigkeiten.json – der Versions-PR eines Release trägt sie ein (Skill release) – und
// zwei Merker: bis zu welcher Version man „Was ist neu“ gesehen hat (Punkt) und für welche neuere
// Version „Später“ galt (Hinweis „0.3.0 ist da“ weg bis zur nächsten). Wie in der Handy-App, nur
// je Version statt je Tag.
//
// Die Merker sind Bedien-Kleinigkeiten im localStorage, aber für alle Stellen eines Fensters EIN
// Stand (Startbildschirm, App-Menü, Dialog): Wer „Was ist neu“ im Menü öffnet, nimmt auch den
// Punkt am Startbildschirm weg.

import { useSyncExternalStore } from 'react'
import { isVersionText, readNeuigkeiten } from '@shared/appUpdate'
import NEUIGKEITEN_JSON from '@shared/neuigkeiten.json'
import { readStored, writeStored, type Codec } from '@renderer/lib/usePersistentState'

/** Neueste zuerst; die erste ist die laufende Version (geprüft in shared/appUpdate.test.ts) */
export const APP_NEUIGKEITEN = readNeuigkeiten(NEUIGKEITEN_JSON)

const versionCodec: Codec<string> = {
  parse: (raw) => (isVersionText(raw) ? raw : null),
  format: (v) => v
}

interface Merker {
  get: () => string
  set: (v: string) => void
  subscribe: (l: () => void) => () => void
}

function merker(key: string): Merker {
  let wert: string | null = null
  const listeners = new Set<() => void>()
  const melden = (): void => listeners.forEach((l) => l())
  // Andere Fenster (ein großes Werkzeug im eigenen Fenster) schreiben denselben Schlüssel: Ihr
  // „Später“ nimmt auch hier den Punkt am Menü weg – der Browser meldet es nur den übrigen Fenstern
  const vonAussen = (e: StorageEvent): void => {
    if (e.key !== key) return
    wert = readStored(key, '', versionCodec)
    melden()
  }
  return {
    get: () => (wert ??= readStored(key, '', versionCodec)),
    set: (v) => {
      if (v === wert) return
      wert = v
      writeStored(key, v, versionCodec)
      melden()
    },
    subscribe: (l) => {
      if (listeners.size === 0) window.addEventListener('storage', vonAussen)
      listeners.add(l)
      return () => {
        listeners.delete(l)
        if (listeners.size === 0) window.removeEventListener('storage', vonAussen)
      }
    }
  }
}

/** bis zu welcher Version „Was ist neu“ gesehen wurde */
export const gesehenBis = merker('app:neuigkeiten-gesehen')
/** für welche neuere Version „Später“ gedrückt wurde */
export const spaeterFuer = merker('app:update-spaeter')

export function useMerker(m: Merker): string {
  return useSyncExternalStore(m.subscribe, m.get)
}
