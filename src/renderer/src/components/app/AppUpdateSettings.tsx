// Abschnitt „Mottulbox“ im App-Menü (S5), wie ffmpeg und yt-dlp: welche Version läuft, ob es eine
// neuere gibt, „Herunterladen“, „Was ist neu“, die Prüfung beim Start und „Jetzt prüfen“. Erreichbar
// aus jeder Kopfleiste – der Hinweis auf dem Startbildschirm erscheint dort, wo man ohnehin
// hinschaut, dieser Abschnitt ist der feste Ort für alles Weitere (main: services/appUpdate).

import { Download, RefreshCw } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { Checkbox } from '@renderer/components/ui/checkbox'
import { api } from '@renderer/lib/api'
import { updateSettings, useSettings } from '@renderer/lib/settings'
import type { AppUpdate } from './useAppUpdate'

/** „heute 09:12“ bzw. „am 27.11. 18:03“ */
function wann(ts: number): string {
  const d = new Date(ts)
  const uhr = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
  if (d.toDateString() === new Date().toDateString()) return `heute ${uhr}`
  return `am ${d.toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })} ${uhr}`
}

export function AppUpdateSettings({
  update,
  onWasIstNeu
}: {
  update: AppUpdate
  onWasIstNeu: () => void
}): JSX.Element {
  const beimStart = useSettings((s) => s.appUpdateCheck) ?? true
  const st = update.status
  if (!st) return <p className="text-xs text-muted-foreground">Wird gelesen …</p>

  return (
    <div className="space-y-2" data-testid="app-update-settings">
      <p className="text-xs tabular-nums text-muted-foreground">
        Version {st.current}
        {st.latest ? (
          <span className="font-semibold text-primary"> · {st.latest.version} ist da</span>
        ) : (
          st.supported &&
          st.lastCheck !== null &&
          !st.lastError && <span className="text-success"> · aktuell</span>
        )}
      </p>
      <div className="flex flex-wrap gap-2">
        {st.latest && (
          <Button size="sm" onClick={() => void api.appUpdate.openDownload()}>
            <Download className="size-4" /> Herunterladen
          </Button>
        )}
        <Button variant="outline" size="sm" onClick={onWasIstNeu}>
          Was ist neu
        </Button>
      </div>
      {st.supported ? (
        <>
          <Checkbox
            checked={beimStart}
            onChange={(on) => void updateSettings({ appUpdateCheck: on })}
            label="Beim Start nach neuen Versionen suchen"
            hint="Fragt GitHub nach der neuesten Version – eine Minute nach dem Start und danach einmal am Tag, ohne Daten von dir. Geladen wird nichts: „Herunterladen“ öffnet die Seite des Release im Browser."
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={st.checking}
              onClick={() => void api.appUpdate.check()}
            >
              <RefreshCw className={st.checking ? 'size-4 animate-spin' : 'size-4'} /> Jetzt prüfen
            </Button>
            <span className="text-xs text-muted-foreground">
              {st.lastCheck !== null ? `Geprüft ${wann(st.lastCheck)}` : 'Noch nicht geprüft'}
            </span>
          </div>
          {st.lastError && <p className="text-xs text-danger">{st.lastError}</p>}
        </>
      ) : (
        <p className="text-xs text-muted-foreground">{st.unsupportedReason}</p>
      )}
    </div>
  )
}
