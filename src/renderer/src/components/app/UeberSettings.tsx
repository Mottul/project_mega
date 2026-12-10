// Bereich „Über“ im Einstellungs-Dialog (B9): links die Mottulbox (Version, neue Version, „Was ist
// neu“, Prüfung beim Start), rechts System und Diagnose – die Angaben, die man für eine
// Fehlermeldung braucht, und die Wege zu Protokoll, Datenordner und Diagnosepaket.

import { useEffect, useState } from 'react'
import { Check, ClipboardCopy, FileArchive, FileText, FolderOpen } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { api } from '@renderer/lib/api'
import { angabenText, angabenZeilen, type UeberAngaben } from '@shared/ueber'
import { AppUpdateSettings } from './AppUpdateSettings'
import { Kasten } from './Kasten'
import type { AppUpdate } from './useAppUpdate'

type Meldung = { ton: 'ok' | 'fehler'; text: string } | null

export function UeberSettings({
  update,
  onWasIstNeu
}: {
  update: AppUpdate
  onWasIstNeu: () => void
}): JSX.Element {
  const [angaben, setAngaben] = useState<UeberAngaben | null>(null)
  const [kopiert, setKopiert] = useState(false)
  const [paket, setPaket] = useState<'laeuft' | null>(null)
  const [meldung, setMeldung] = useState<Meldung>(null)

  useEffect(() => {
    let lebt = true
    void api.ueber.angaben().then((a) => lebt && setAngaben(a))
    return () => {
      lebt = false
    }
  }, [])

  useEffect(() => {
    if (!kopiert) return
    const t = setTimeout(() => setKopiert(false), 2000)
    return () => clearTimeout(t)
  }, [kopiert])

  async function kopieren(): Promise<void> {
    if (!angaben) return
    try {
      await navigator.clipboard.writeText(angabenText(angaben))
      setKopiert(true)
    } catch {
      setMeldung({ ton: 'fehler', text: 'Die Zwischenablage hat abgelehnt.' })
    }
  }

  async function diagnosepaket(): Promise<void> {
    setPaket('laeuft')
    setMeldung(null)
    try {
      const r = await api.ueber.diagnosepaket()
      if (r.ok) setMeldung({ ton: 'ok', text: `Gespeichert: ${r.name}` })
      else if (!r.abgebrochen) setMeldung({ ton: 'fehler', text: r.fehler })
    } finally {
      setPaket(null)
    }
  }

  return (
    <>
      <Kasten titel="Mottulbox">
        <AppUpdateSettings update={update} onWasIstNeu={onWasIstNeu} />
      </Kasten>
      <Kasten
        titel="System und Diagnose"
        hint="Für eine Fehlermeldung: „Angaben kopieren“ legt die Versionen als Text in die Zwischenablage. Das Diagnosepaket (ZIP) enthält dazu die Einstellungen ohne Pfade, Adressen und Firmenprofil und das Ende des Protokolls ohne den Benutzerordner – es wird nur gespeichert, nirgends hingeschickt."
      >
        <dl
          className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 text-xs"
          data-testid="ueber-angaben"
        >
          {angaben ? (
            angabenZeilen(angaben).map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="truncate text-right tabular-nums" title={v}>
                  {v}
                </dd>
              </div>
            ))
          ) : (
            <dt className="col-span-2 text-muted-foreground">Wird gelesen …</dt>
          )}
        </dl>
        <div className="flex flex-wrap gap-2 pt-1">
          <Button variant="outline" size="sm" disabled={!angaben} onClick={() => void kopieren()}>
            {kopiert ? <Check className="size-4" /> : <ClipboardCopy className="size-4" />}
            {kopiert ? 'Kopiert' : 'Angaben kopieren'}
          </Button>
          <Button variant="outline" size="sm" onClick={() => void api.ueber.protokollZeigen()}>
            <FileText className="size-4" /> Protokoll zeigen
          </Button>
          <Button variant="outline" size="sm" onClick={() => void api.ueber.datenordnerOeffnen()}>
            <FolderOpen className="size-4" /> Datenordner öffnen
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={paket === 'laeuft'}
            onClick={() => void diagnosepaket()}
          >
            <FileArchive className="size-4" /> Diagnosepaket speichern …
          </Button>
        </div>
        {meldung && (
          <p
            className={meldung.ton === 'ok' ? 'text-xs text-success' : 'text-xs text-danger'}
            role="status"
          >
            {meldung.text}
          </p>
        )}
      </Kasten>
    </>
  )
}
