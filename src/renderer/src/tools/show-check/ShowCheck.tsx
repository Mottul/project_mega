// Show-Check (G3): Ist der Rechner bereit für die Show? Oben die Gesamtampel mit „Erneut
// prüfen“, darunter sieben Zeilen. Kleines Werkzeug im eigenen Fenster, nur in der App (braucht
// den main). Gelesen wird im main (services/showcheck/), bewertet rein in shared/showCheck.ts;
// hier nur, was das Fenster selbst weiß (Akkustand, Tongeräte), und die Anzeige.
//
// Live nachgeführt wird, was sich während des Aufbaus ändert: Netzteil und Monitore (Meldung des
// main), Tongeräte (devicechange). Der Rest beim Öffnen und mit „Erneut prüfen“.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ExternalLink, Loader2, MinusCircle, RefreshCw, type LucideIcon } from 'lucide-react'
import {
  bewerte,
  gesamt,
  tonBefund,
  type CheckStufe,
  type CheckZeile,
  type ShowCheckSystem
} from '@shared/showCheck'
import { Button } from '@renderer/components/ui/button'
import { Card } from '@renderer/components/ui/card'
import { InfoTip } from '@renderer/components/ui/info-tip'
import { STATUS } from '@renderer/components/ui/status'
import { api } from '@renderer/lib/api'
import { useAkkuStand } from '@renderer/lib/useAkku'
import { cn } from '@renderer/lib/utils'
import { useJingles } from '../jingle-player/store'
import { useToneGen } from '../tone-generator/store'

/** Symbol und Farbe je Stufe – aus STATUS; „Selbst prüfen“ grau */
const STUFE: Record<CheckStufe, { icon: LucideIcon; className: string; label: string }> = {
  ok: { icon: STATUS.success.icon, className: STATUS.success.className, label: 'in Ordnung' },
  info: { icon: STATUS.info.icon, className: STATUS.info.className, label: 'Befund' },
  hinweis: { icon: STATUS.warning.icon, className: STATUS.warning.className, label: 'Hinweis' },
  problem: { icon: STATUS.danger.icon, className: STATUS.danger.className, label: 'Problem' },
  selbst: { icon: MinusCircle, className: 'text-muted-foreground', label: 'selbst prüfen' }
}

/** Farbe des Befunds: gelb und rot auch in der Schrift, sonst normal */
const BEFUND: Record<CheckStufe, string> = {
  ok: '',
  info: '',
  hinweis: 'font-semibold text-warning',
  problem: 'font-semibold text-danger',
  selbst: ''
}

const uhrzeit = (d: Date): string =>
  d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })

/** Ausgabegeräte (nur Ton raus), neu bei jedem Ein- und Ausstecken */
function useTonAusgaben(): { deviceId: string; label: string }[] | null {
  const [geraete, setGeraete] = useState<{ deviceId: string; label: string }[] | null>(null)
  useEffect(() => {
    const md = navigator.mediaDevices
    if (!md?.enumerateDevices) return
    const laden = (): void => {
      void md
        .enumerateDevices()
        .then((d) =>
          setGeraete(
            d
              .filter((x) => x.kind === 'audiooutput')
              .map((x) => ({ deviceId: x.deviceId, label: x.label }))
          )
        )
        .catch(() => setGeraete(null))
    }
    laden()
    md.addEventListener('devicechange', laden)
    return () => md.removeEventListener('devicechange', laden)
  }, [])
  return geraete
}

export function ShowCheck(): JSX.Element {
  const [system, setSystem] = useState<ShowCheckSystem | null>(null)
  const [laeuft, setLaeuft] = useState(false)
  const [zeit, setZeit] = useState<Date | null>(null)
  const akkuStand = useAkkuStand()
  const ausgaben = useTonAusgaben()
  const jingle = useJingles((s) => s.outputDeviceId)
  const testton = useToneGen((s) => s.tone.deviceId)
  // jüngste Prüfung gewinnt: Kommt eine ältere Antwort später an, zählt sie nicht
  const lauf = useRef(0)

  const pruefen = useCallback(async (): Promise<void> => {
    const nr = ++lauf.current
    setLaeuft(true)
    try {
      const s = await api.showCheck.pruefen()
      if (nr !== lauf.current) return
      setSystem(s)
      setZeit(new Date())
    } finally {
      if (nr === lauf.current) setLaeuft(false)
    }
  }, [])

  useEffect(() => {
    void pruefen()
    // Netzteil gezogen, Monitor angesteckt: kurz sammeln, dann neu lesen
    let t: ReturnType<typeof setTimeout> | null = null
    const ab = api.showCheck.onGeaendert(() => {
      if (t) clearTimeout(t)
      t = setTimeout(() => void pruefen(), 400)
    })
    return () => {
      if (t) clearTimeout(t)
      ab()
    }
  }, [pruefen])

  const zeilen = useMemo(() => {
    if (!system) return null
    const ton = ausgaben
      ? tonBefund(ausgaben, [
          { werkzeug: 'Jingle-Player', deviceId: jingle },
          { werkzeug: 'Testton', deviceId: testton }
        ])
      : null
    return bewerte(system, { akkuStand, ton })
  }, [system, ausgaben, jingle, testton, akkuStand])

  const ampel = zeilen ? gesamt(zeilen) : null
  const GesamtIcon = ampel ? STUFE[ampel.stufe].icon : Loader2

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 sm:p-6" data-testid="show-check">
      <Card className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:p-5">
        <GesamtIcon
          className={cn(
            'size-10 shrink-0',
            ampel ? STUFE[ampel.stufe].className : 'animate-spin text-muted-foreground'
          )}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold" data-testid="show-check-gesamt">
            {ampel ? ampel.titel : 'Prüfe den Rechner …'}
          </h2>
          <p className="text-xs text-muted-foreground">
            {zeit ? `Geprüft um ${uhrzeit(zeit)} · ` : ''}Strom, Monitore und Ton laufen live mit
          </p>
        </div>
        <Button variant="outline" onClick={() => void pruefen()} disabled={laeuft}>
          <RefreshCw className={cn('size-4', laeuft && 'animate-spin')} /> Erneut prüfen
        </Button>
      </Card>

      {zeilen && (
        <Card className="divide-y divide-border p-0">
          {zeilen.map((z) => (
            <Zeile key={z.id} zeile={z} />
          ))}
        </Card>
      )}
    </div>
  )
}

function Zeile({ zeile }: { zeile: CheckZeile }): JSX.Element {
  const s = STUFE[zeile.stufe]
  const Icon = s.icon
  return (
    <div
      className="flex flex-wrap items-start gap-x-3 gap-y-1 px-4 py-3"
      data-testid={`check-${zeile.id}`}
      data-stufe={zeile.stufe}
    >
      <div className="flex w-44 shrink-0 items-center gap-2">
        <Icon className={cn('size-5 shrink-0', s.className)} aria-label={s.label} />
        <span className="text-sm font-semibold">{zeile.titel}</span>
        <InfoTip text={zeile.hint} label={`Erklärung zu „${zeile.titel}“`} />
      </div>
      {/* schmaler als ~600 px rutscht der Befund unter den Namen (flex-wrap) */}
      <div className="min-w-[14rem] flex-1 text-sm">
        {zeile.zeilen.map((t, i) => (
          <div key={i} className="tabular-nums">
            <span className={cn(BEFUND[zeile.stufe])}>{t}</span>
            {i === zeile.zeilen.length - 1 && zeile.zusatz && (
              <span className="ml-2 text-xs text-muted-foreground">{zeile.zusatz}</span>
            )}
          </div>
        ))}
      </div>
      {zeile.seite && (
        <Button
          variant="outline"
          size="sm"
          className="h-7"
          onClick={() => void api.showCheck.seite(zeile.seite!)}
        >
          <ExternalLink className="size-3.5" />
          {zeile.stufe === 'selbst' ? 'Systemeinstellungen …' : 'Einstellungen …'}
        </Button>
      )}
    </div>
  )
}
