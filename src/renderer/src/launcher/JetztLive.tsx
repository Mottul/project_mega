// Leiste „Jetzt live“ auf dem Startbildschirm (F25): je Ausgabe ein Feld mit Werkzeug, Ziel und
// dem, was gerade läuft, dazu „Beenden“. Aussehen und Platz wie die Ausgabe-Leiste in den
// Werkzeugen (ToolBar in components/ToolShell.tsx): Rot heißt überall dasselbe, etwas geht hinaus.
// Geht nichts hinaus, ist die Leiste weg.
//
// „Beenden“ statt „Stopp“: Im Stage-Timer setzt „Stopp“ den Ablauf auf den ersten Abschnitt zurück,
// hier endet nur die eine Ausgabe – wie mit „Vollbild beenden“ im Werkzeug, aber mit Rückfrage: Vom
// Startbildschirm aus sieht man nicht, was dort gerade läuft.

import { useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@renderer/components/ui/button'
import { api } from '@renderer/lib/api'
import { findTool } from '@renderer/tools/registry'
import { istFensterTon, type LiveAusgabe, type LiveKennung } from '@shared/live'
import { beendenFrage, type LiveWas } from './liveText'
import { useJetztLive, usePlayerWas, useTimerWas } from './useJetztLive'

export function JetztLive(): JSX.Element | null {
  const navigate = useNavigate()
  const stand = useJetztLive()
  const player = usePlayerWas(stand.some((a) => a.id === 'player:ausgabe'))
  const timer = useTimerWas(stand.some((a) => a.id === 'timer:ausgabe'))
  /** Rückfrage offen – ein Doppelklick auf „Beenden“ stellt sie nur einmal */
  const fragt = useRef(false)

  function was(a: LiveAusgabe): LiveWas | null {
    if (a.id === 'player:ausgabe') return player
    if (a.id === 'timer:ausgabe') return timer
    return a.was === null ? null : { titel: a.was, zeit: null }
  }

  function oeffnen(a: LiveAusgabe): void {
    if (istFensterTon(a.id)) void api.live.zeigen(a.id)
    else navigate(`/tool/${a.werkzeug}`)
  }

  async function beenden(id: LiveKennung): Promise<void> {
    if (fragt.current) return
    fragt.current = true
    try {
      // Frisch geholt: Die Frage nennt, wer gerade zuschaut und was mit Player oder Timer passiert
      let a = (await api.live.stand()).find((x) => x.id === id) ?? null
      while (a) {
        if ((await api.choose(beendenFrage(a))) !== 0) return
        // Liegt die Ausgabe inzwischen auf einem anderen Monitor, galt die Antwort dem alten
        a = await api.live.beenden(a.id, a.wohin)
      }
    } finally {
      fragt.current = false
    }
  }

  if (stand.length === 0) return null
  return (
    <section
      aria-label="Jetzt live"
      data-testid="jetzt-live"
      data-info-name="Jetzt live"
      data-info="Was gerade hinausgeht: Ausgaben auf Monitoren, NDI, Streams und Ton aus anderen Fenstern."
      className="flex shrink-0 items-start gap-3 border-b border-border bg-danger/10 px-8 py-2.5 ring-2 ring-inset ring-danger"
    >
      <span className="flex h-12 shrink-0 items-center">
        <span className="rounded bg-destructive px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-destructive-foreground">
          Live
        </span>
      </span>
      <div className="flex min-w-0 flex-1 flex-wrap gap-2">
        {stand.map((a) => (
          <Feld
            key={a.id}
            ausgabe={a}
            was={was(a)}
            onOeffnen={() => oeffnen(a)}
            onBeenden={() => void beenden(a.id)}
          />
        ))}
      </div>
    </section>
  )
}

function Feld({
  ausgabe: a,
  was,
  onOeffnen,
  onBeenden
}: {
  ausgabe: LiveAusgabe
  was: LiveWas | null
  onOeffnen: () => void
  onBeenden: () => void
}): JSX.Element {
  const Icon = findTool(a.werkzeug)?.icon
  const name = `${a.name} · ${a.wohin}`
  return (
    <div
      data-testid="live-feld"
      className="flex h-12 min-w-0 items-center gap-2 rounded-lg border border-border bg-card p-1 pr-1.5"
    >
      <button
        type="button"
        onClick={onOeffnen}
        data-info-name={name}
        data-info={
          istFensterTon(a.id)
            ? 'Holt das Fenster nach vorn, in dem der Ton läuft.'
            : 'Öffnet das Werkzeug, die Ausgabe läuft weiter.'
        }
        className="flex h-full min-w-0 items-center gap-2.5 rounded-md px-1.5 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
      >
        {Icon && <Icon className="size-5 shrink-0 text-primary" aria-hidden />}
        <span className="min-w-0">
          <span className="block truncate text-sm leading-tight">
            <span className="font-semibold">{a.name}</span>
            <span className="text-muted-foreground"> · {a.wohin}</span>
          </span>
          {was && (
            <span className="flex max-w-[14rem] text-xs tabular-nums text-muted-foreground">
              <span className="truncate">{was.titel}</span>
              {was.zeit && <span className="shrink-0 whitespace-pre"> · {was.zeit}</span>}
            </span>
          )}
        </span>
      </button>
      <Button
        size="sm"
        variant="destructive"
        className="shrink-0"
        aria-label={`Beenden: ${name}`}
        data-info-name={`Beenden: ${name}`}
        data-info="Fragt kurz nach und beendet dann nur das – alles andere läuft weiter."
        onClick={onBeenden}
      >
        Beenden
      </Button>
    </div>
  )
}
