// Version und „Was ist neu“ der App am Rechner (S5, Skizze docs/bilder/update-hinweis.svg):
// - Startbildschirm, neben dem Namen: die Version klein und „Was ist neu“ (mit Punkt, solange die
//   laufende Version Neues seit dem letzten Blick bringt) – dort schaut man nach dem Start hin.
// - Startbildschirm, rechts: „0.3.0 ist da“, nur wenn es eine neuere Version gibt. Nie als Fenster
//   oder Toast mitten in der Arbeit, nie in Ausgabefenstern, kleinen Werkzeugen oder der
//   Kundenansicht (dort gibt es weder Startbildschirm noch App-Menü).
// - Der Dialog: oben die neuere Version mit ihren Punkten, „Herunterladen“ (Seite des Release im
//   Browser) und „Später“; darunter, was die installierten Versionen gebracht haben.

import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Download, X } from 'lucide-react'
import { datumLang } from '@shared/appUpdate'
import { Button } from '@renderer/components/ui/button'
import { Card } from '@renderer/components/ui/card'
import { api } from '@renderer/lib/api'
import { APP_NEUIGKEITEN } from './neuigkeiten'
import type { AppUpdate } from './useAppUpdate'

/** Neben dem Namen auf dem Startbildschirm: Version und „Was ist neu“ */
export function StartVersion({
  update,
  onOpen
}: {
  update: AppUpdate
  onOpen: () => void
}): JSX.Element {
  const version = update.status?.current
  return (
    <span className="flex items-baseline gap-2 self-end pb-1 text-sm">
      {version && <span className="tabular-nums text-muted-foreground">{version}</span>}
      {version && (
        <span aria-hidden="true" className="text-muted-foreground">
          ·
        </span>
      )}
      <button
        type="button"
        onClick={onOpen}
        className="flex items-center gap-1.5 rounded text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
      >
        Was ist neu
        {update.neues && (
          <>
            <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />
            <span className="sr-only">(Neues seit deinem letzten Blick)</span>
          </>
        )}
      </button>
    </span>
  )
}

/** Rechts auf dem Startbildschirm, nur wenn es eine neuere Version gibt */
export function UpdateKnopf({
  update,
  onOpen
}: {
  update: AppUpdate
  onOpen: () => void
}): JSX.Element | null {
  const latest = update.status?.latest
  if (!update.hinweis || !latest) return null
  return (
    <Button
      variant="outline"
      onClick={onOpen}
      title="Neue Version der Mottulbox – was sie bringt und wo es sie gibt"
      className="mr-1 border-primary/35 bg-primary/[0.09] font-semibold text-primary hover:bg-primary/15"
    >
      <Download className="size-4" /> {latest.version} ist da
    </Button>
  )
}

/** „Was ist neu“ – wer es öffnet, hat alles gesehen */
export function WasIstNeuDialog({
  update,
  onClose
}: {
  update: AppUpdate
  onClose: () => void
}): JSX.Element {
  const { gesehen } = update
  useEffect(() => gesehen(), [gesehen])
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const st = update.status
  const latest = st?.latest ?? null
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onMouseDown={onClose}
    >
      <Card
        role="dialog"
        aria-modal="true"
        aria-label="Was ist neu"
        className="flex max-h-[85vh] w-full max-w-lg flex-col"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
          <h2 className="font-semibold">Was ist neu</h2>
          <Button variant="ghost" size="icon" aria-label="Schließen" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </div>
        <div className="space-y-5 overflow-y-auto px-5 py-4">
          {latest && (
            <section className="space-y-2.5 rounded-lg border border-primary/35 bg-primary/[0.09] p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <h3 className="font-semibold text-primary">Mottulbox {latest.version} ist da</h3>
                <span className="text-xs tabular-nums text-muted-foreground">
                  du hast {st?.current}
                </span>
              </div>
              {latest.datum && (
                <p className="text-xs text-muted-foreground">
                  Veröffentlicht am {datumLang(latest.datum)}
                </p>
              )}
              {latest.punkte.length > 0 ? (
                <ul className="list-disc space-y-1 pl-5 text-sm marker:text-primary">
                  {latest.punkte.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Was sie bringt, steht auf der Seite des Release.
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button onClick={() => void api.appUpdate.openDownload()}>
                  <Download className="size-4" /> Herunterladen
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    update.spaeter()
                    onClose()
                  }}
                >
                  Später
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                „Herunterladen“ öffnet die Seite des Release im Browser – dort liegen die Installer
                für Windows, macOS und Linux.
              </p>
            </section>
          )}
          {APP_NEUIGKEITEN.map((n) => (
            <section key={n.version} className="space-y-1.5">
              <h3 className="text-sm font-semibold tabular-nums">
                {n.version} · {datumLang(n.datum)}
                {n.version === st?.current && (
                  <span className="ml-2 text-xs font-normal text-muted-foreground">läuft</span>
                )}
              </h3>
              <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground marker:text-primary">
                {n.punkte.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Card>
    </div>,
    document.body
  )
}
