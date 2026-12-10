// App-Menü „Mottulbox ▾“: alles, was die GANZE App betrifft – Version und neue Versionen (S5),
// Design, Akzentfarbe, Dichte, der Projektordner (mehrere Werkzeuge speichern dort) und die
// mitgelieferten Programme (ffmpeg, yt-dlp). Steht links in der Kopfleiste jedes Werkzeugs
// und rechts auf dem Startbildschirm; der Knopf öffnet den Dialog mit Reitern
// (`EinstellungenDialog.tsx`, B7). Werkzeug-Einstellungen gehören nie hierher, sondern in
// die Schublade des Werkzeugs – so kann man beides nicht verwechseln. Gibt es eine neue Version,
// trägt der Knopf in der Kopfleiste eines Werkzeugs nur einen Punkt – kein Hinweis mitten in der
// Arbeit; den Hinweis mit Text zeigt der Startbildschirm.
import { useEffect, useState } from 'react'
import { ChevronDown, Settings2 } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { MottulboxLogo } from '@renderer/components/MottulboxLogo'
import { useSettings } from '@renderer/lib/settings'
import { DEFAULT_FIRMENPROFIL } from '@shared/types'
import { EinstellungenDialog } from './EinstellungenDialog'
import { useEinstellungenWunsch } from './einstellungenOeffnen'
import { FirmenprofilDialog } from './FirmenprofilDialog'
import { useAppUpdate } from './useAppUpdate'
import { WasIstNeuDialog } from './WasIstNeu'

export function AppMenu({
  variant = 'brand'
}: {
  /** brand: Logo + „Mottulbox“ (Kopfleiste der Werkzeuge); plain: „App-Einstellungen“ */
  variant?: 'brand' | 'plain'
}): JSX.Element {
  const [open, setOpen] = useState(false)
  const [profilOffen, setProfilOffen] = useState(false)
  const [neuOffen, setNeuOffen] = useState(false)
  const profil = useSettings((s) => s.firmenprofil)
  const update = useAppUpdate()
  // Punkt nur in der Kopfleiste eines Werkzeugs – auf dem Startbildschirm steht der Hinweis als Text
  const punkt = variant === 'brand' && update.hinweis
  // „Ändern …“ in einer Schublade (Encoder) oder „Anmeldung einstellen …“ im Downloader öffnen den
  // Dialog über diesen Wunsch – den Bereich hat einstellungenOeffnen.ts schon gemerkt
  const wunsch = useEinstellungenWunsch((s) => s.wunsch)
  useEffect(() => {
    if (!wunsch) return
    useEinstellungenWunsch.setState({ wunsch: false })
    setProfilOffen(false)
    setNeuOffen(false)
    setOpen(true)
  }, [wunsch])

  return (
    <div className="relative">
      <Button
        variant="ghost"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((o) => !o)}
        title={
          punkt
            ? `Mottulbox ${update.status?.latest?.version} ist da – und die Einstellungen der ganzen App`
            : 'Einstellungen der ganzen App: Version, Design, Akzentfarbe, Projektordner, ffmpeg, yt-dlp'
        }
        className="relative gap-2 px-2.5"
      >
        {variant === 'brand' ? (
          <>
            <MottulboxLogo height={20} className="shrink-0 text-foreground" title="" />
            Mottulbox
          </>
        ) : (
          <>
            <Settings2 className="size-4" /> App-Einstellungen
          </>
        )}
        <ChevronDown className="size-4" />
        {punkt && (
          <>
            <span
              aria-hidden="true"
              className="absolute right-1 top-1 size-2 rounded-full bg-primary"
              data-testid="app-update-punkt"
            />
            <span className="sr-only">(neue Version)</span>
          </>
        )}
      </Button>
      {open && (
        <EinstellungenDialog
          update={update}
          onClose={() => setOpen(false)}
          onWasIstNeu={() => {
            setOpen(false)
            setNeuOffen(true)
          }}
          onFirmenprofil={() => {
            setOpen(false)
            setProfilOffen(true)
          }}
        />
      )}
      {profilOffen && (
        <FirmenprofilDialog
          profil={profil ?? DEFAULT_FIRMENPROFIL}
          onClose={() => setProfilOffen(false)}
        />
      )}
      {neuOffen && <WasIstNeuDialog update={update} onClose={() => setNeuOffen(false)} />}
    </div>
  )
}
