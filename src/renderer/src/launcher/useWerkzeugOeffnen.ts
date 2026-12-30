import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '@renderer/lib/api'
import { isSmallTool } from '@shared/toolWindows'

/** Werkzeug öffnen wie mit einem Klick auf seine Kachel: kleine immer im eigenen Fenster, nie im
 *  Hauptfenster (shared/toolWindows), große hier. */
export function useWerkzeugOeffnen(): (id: string) => void {
  const navigate = useNavigate()
  return useCallback(
    (id) => (isSmallTool(id) ? void api.openToolWindow(id) : navigate(`/tool/${id}`)),
    [navigate]
  )
}
