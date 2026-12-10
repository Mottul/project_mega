// yt-dlp der App (im App-Menü, wie ffmpeg): welche Version läuft, ob sie aktuell ist, die
// Prüfung beim Start und „Jetzt prüfen“. Die Binary liegt in userData/bin und wird im
// main-Prozess gegen ihre Prüfsumme getauscht (services/ytdlp). Der YouTube-Downloader nutzt
// denselben Hook für seinen Hinweis, wenn yt-dlp fehlt. Dazu die Anmeldung (Cookies aus dem
// Browser oder einer cookies.txt) – sie gilt für yt-dlp überhaupt und stand bis B35 in der
// Schublade des Downloaders; gespeichert ist sie weiter unter `youtube` in settings.json.

import { useEffect, useState } from 'react'
import { Download, KeyRound, RefreshCw } from 'lucide-react'
import { DEFAULT_YOUTUBE_SETTINGS, type YtCookieSource, type YtToolStatus } from '@shared/types'
import { Button } from '@renderer/components/ui/button'
import { Checkbox } from '@renderer/components/ui/checkbox'
import { Field } from '@renderer/components/ui/field'
import { Select } from '@renderer/components/ui/select'
import { api } from '@renderer/lib/api'
import { updateSettings, useSettings } from '@renderer/lib/settings'

export interface Ytdlp {
  status: YtToolStatus | null
  /** Prüfung oder Download läuft (von hier oder beim Start) */
  busy: boolean
  /** Fehler der letzten Prüfung, sonst null */
  problem: string | null
  /** prüfen bzw. – fehlt yt-dlp – herunterladen */
  update: () => Promise<void>
}

export function useYtdlp(): Ytdlp {
  const [status, setStatus] = useState<YtToolStatus | null>(null)
  const [updating, setUpdating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void api.youtube.status().then(setStatus)
    // Die Startprüfung läuft im main-Prozess und kann jederzeit fertig werden.
    return api.youtube.onStatusUpdate(setStatus)
  }, [])

  async function update(): Promise<void> {
    setUpdating(true)
    setError(null)
    try {
      setStatus(await api.youtube.updateTool())
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setUpdating(false)
    }
  }

  return {
    status,
    busy: updating || !!status?.checking,
    problem: error ?? status?.lastError ?? null,
    update
  }
}

/** Knopf „Jetzt prüfen“ bzw. „yt-dlp herunterladen“ (fehlt es noch) */
export function YtdlpUpdateButton({ yt }: { yt: Ytdlp }): JSX.Element {
  const available = !!yt.status?.available
  return (
    <Button
      variant={available ? 'outline' : 'default'}
      size="sm"
      disabled={yt.busy}
      onClick={() => void yt.update()}
    >
      {available ? (
        <RefreshCw className={yt.busy ? 'size-4 animate-spin' : 'size-4'} />
      ) : (
        <Download className="size-4" />
      )}
      {available ? 'Jetzt prüfen' : 'yt-dlp herunterladen'}
    </Button>
  )
}

export function YtdlpSettings(): JSX.Element {
  const yt = useYtdlp()
  const auto = useSettings((s) => s.ytdlpAutoUpdate) ?? true
  const st = yt.status

  if (!st) return <p className="text-xs text-muted-foreground">Wird gelesen …</p>

  return (
    <div className="space-y-2" data-testid="ytdlp-settings">
      <p className="break-all text-xs tabular-nums text-muted-foreground">
        {st.available
          ? `${st.version} · ${st.location === 'managed' ? 'von der App verwaltet' : 'aus dem System-PATH'}`
          : 'nicht vorhanden'}
      </p>
      {st.upToDate === true && <p className="text-xs text-success">aktuell</p>}
      {st.upToDate === false && (
        <p className="text-xs text-warning">
          Neuer verfügbar: {st.latest}
          {st.location === 'path' && ' (vom System verwaltet – dort aktualisieren)'}
        </p>
      )}
      <Checkbox
        checked={auto}
        onChange={(on) => void updateSettings({ ytdlpAutoUpdate: on })}
        label="Beim Start auf neue Version prüfen"
        hint="Neue Versionen werden gegen ihre Prüfsumme geprüft. Scheitern Downloads, hilft meist eine neue yt-dlp-Version."
      />
      <YtdlpUpdateButton yt={yt} />
      {yt.problem && <p className="text-xs text-danger">{yt.problem}</p>}
    </div>
  )
}

/** Woher yt-dlp die Cookies nimmt; Safari gibt es nur auf dem Mac */
const COOKIE_SOURCES: { value: YtCookieSource; label: string; mac?: boolean }[] = [
  { value: 'none', label: 'Keine (ohne Anmeldung)' },
  { value: 'firefox', label: 'Firefox' },
  { value: 'chrome', label: 'Chrome' },
  { value: 'edge', label: 'Edge' },
  { value: 'brave', label: 'Brave' },
  { value: 'opera', label: 'Opera' },
  { value: 'vivaldi', label: 'Vivaldi' },
  { value: 'chromium', label: 'Chromium' },
  { value: 'safari', label: 'Safari', mac: true },
  { value: 'file', label: 'cookies.txt-Datei' }
]
const IS_MAC = /Mac/i.test(navigator.userAgent)

/** Anmeldung für yt-dlp: Cookies aus einem Browser oder einer cookies.txt */
export function YtdlpAnmeldung(): JSX.Element {
  const cfg = useSettings((s) => s.youtube) ?? DEFAULT_YOUTUBE_SETTINGS

  async function pickCookies(): Promise<void> {
    const paths = await api.selectPaths({
      title: 'cookies.txt wählen',
      filters: [{ name: 'Cookies (Netscape-Format)', extensions: ['txt'] }]
    })
    if (paths[0]) void updateSettings({ youtube: { cookiesFile: paths[0] } })
  }

  return (
    <div className="space-y-2" data-testid="ytdlp-anmeldung">
      <Select
        className="w-full"
        aria-label="Cookies aus"
        value={cfg.cookies}
        onChange={(e) =>
          void updateSettings({ youtube: { cookies: e.target.value as YtCookieSource } })
        }
      >
        {COOKIE_SOURCES.filter((c) => !c.mac || IS_MAC || cfg.cookies === c.value).map((c) => (
          <option key={c.value} value={c.value}>
            {c.value === 'none' || c.value === 'file' ? c.label : `Cookies aus ${c.label}`}
          </option>
        ))}
      </Select>
      {cfg.cookies === 'file' && (
        <Field
          label="cookies.txt"
          hint="Im Netscape-Format, z. B. mit einer Browser-Erweiterung wie „Get cookies.txt LOCALLY“ exportiert. yt-dlp hält die Datei beim Laden aktuell."
        >
          <div className="flex min-w-0 items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void pickCookies()}>
              <KeyRound className="size-4" />{' '}
              {cfg.cookiesFile ? 'Andere wählen …' : 'Datei wählen …'}
            </Button>
            {cfg.cookiesFile && (
              <span
                className="min-w-0 truncate text-xs text-muted-foreground"
                title={cfg.cookiesFile}
              >
                {cfg.cookiesFile}
              </span>
            )}
          </div>
        </Field>
      )}
    </div>
  )
}
