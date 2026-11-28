// Stand der Versionsprüfung (main: services/appUpdate) und was die Oberfläche daraus macht: den
// Hinweis „0.3.0 ist da“ (bis „Später“) und den Punkt an „Was ist neu“ (bis man es öffnet).

import { useCallback, useEffect, useState } from 'react'
import { hatNeues } from '@shared/appUpdate'
import type { AppUpdateStatus } from '@shared/types'
import { api } from '@renderer/lib/api'
import { APP_NEUIGKEITEN, gesehenBis, spaeterFuer, useMerker } from './neuigkeiten'

export interface AppUpdate {
  status: AppUpdateStatus | null
  /** „0.3.0 ist da“ zeigen: Es gibt eine neuere Version, und „Später“ galt nicht ihr */
  hinweis: boolean
  /** Punkt an „Was ist neu“: Die laufende Version bringt Neues seit dem letzten Blick */
  neues: boolean
  /** „Später“: bis zur nächsten Version kein Hinweis */
  spaeter: () => void
  /** „Was ist neu“ geöffnet: alles gesehen */
  gesehen: () => void
}

const NEUESTE = APP_NEUIGKEITEN[0]?.version ?? ''

/** stabil (außerhalb der Komponente) – ein Effekt darf es ohne Schleife als Abhängigkeit nehmen */
function allesGesehen(): void {
  if (NEUESTE) gesehenBis.set(NEUESTE)
}

export function useAppUpdate(): AppUpdate {
  const [status, setStatus] = useState<AppUpdateStatus | null>(null)
  const gesehen = useMerker(gesehenBis)
  const spaeter = useMerker(spaeterFuer)

  useEffect(() => {
    void api.appUpdate.status().then(setStatus)
    // Die Prüfung läuft im main-Prozess und kann jederzeit fertig werden
    return api.appUpdate.onStatus(setStatus)
  }, [])

  // Beim allerersten Start ist alles neu – der Punkt kommt erst mit einer neueren Version
  useEffect(() => {
    if (gesehen === '' && NEUESTE) gesehenBis.set(NEUESTE)
  }, [gesehen])

  const neuere = status?.latest?.version ?? null
  const spaeterSetzen = useCallback(() => {
    if (neuere) spaeterFuer.set(neuere)
  }, [neuere])
  return {
    status,
    hinweis: neuere !== null && neuere !== spaeter,
    neues: hatNeues(gesehen, APP_NEUIGKEITEN),
    spaeter: spaeterSetzen,
    gesehen: allesGesehen
  }
}
