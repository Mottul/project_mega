// Abschnitte des Stage-Timers – ein Feld der Arbeitsfläche (components/WorkArea.tsx), gebaut wie
// die Playlist des Video-Players: im Kopf Anzahl, Gesamtdauer und „Hinzufügen“, darunter die
// Liste – nur sie scrollt. Die Abschnitte laufen nacheinander; der Zustand bleibt im main
// (setSegments), das Fenster spiegelt ihn.
//
// Eine Zeile: Nummer bzw. ▶ (Klick springt hin), Redner, Titel, Dauer, Pfeile, ✕. Der laufende
// Abschnitt bleibt im sichtbaren Teil der Liste – auch, wenn er von selbst weiterschaltet; nicht,
// solange die Hand an der Liste ist oder in einem ihrer Felder getippt wird (lib/useNachruecken.ts).
//
// Leer: Knöpfe mit fester Zeit (F3) legen den ersten Abschnitt an. Sie stehen unter dem Text, also
// tiefer als die neue Zeile – sonst träfe der zweite Klick eines Doppelklicks deren ✕.

import { useRef } from 'react'
import { ArrowDown, ArrowUp, Play, Plus, X } from 'lucide-react'
import { KOPF_KNOPF, Pane } from '@renderer/components/WorkArea'
import { Button } from '@renderer/components/ui/button'
import { api } from '@renderer/lib/api'
import { useLoeschSperre } from '@renderer/lib/doppelklick'
import { useNachruecken } from '@renderer/lib/useNachruecken'
import { cn } from '@renderer/lib/utils'
import type { StageTimerState, TimerSegment } from '@shared/types'
import { DurationInput, SegText } from './Felder'
import { fmtTimer } from './format'
import { gesamtdauer } from './layout'

/** Minuten der Knöpfe im leeren Feld */
const SCHNELLSTART = [5, 10, 15, 20, 30]

function setzen(segments: TimerSegment[]): void {
  void api.timer.command({ type: 'setSegments', segments })
}

function anhaengen(segs: TimerSegment[], minuten: number): void {
  setzen([
    ...segs,
    {
      id: crypto.randomUUID(),
      speaker: `Redner ${segs.length + 1}`,
      title: '',
      durationSec: minuten * 60
    }
  ])
}

export function AbschnitteFeld({ state }: { state: StageTimerState }): JSX.Element {
  const segs = state.segments
  const listeRef = useRef<HTMLDivElement>(null)
  const hand = useNachruecken(listeRef, `${state.current}:${segs[state.current]?.id ?? ''}`)
  const loeschen = useLoeschSperre(segs.map((s) => s.id).join())

  const aendern = (i: number, patch: Partial<TimerSegment>): void =>
    setzen(segs.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  const tauschen = (a: number, b: number): void => {
    const next = [...segs]
    ;[next[a], next[b]] = [next[b], next[a]]
    setzen(next)
  }

  return (
    <Pane
      area="abschnitte"
      testId="feld-abschnitte"
      title="Abschnitte"
      count={
        segs.length > 0 ? (
          <span
            data-info-name="Abschnitte"
            data-info="Wie viele es sind und wie lange sie zusammen dauern."
          >
            {segs.length} · {fmtTimer(gesamtdauer(segs))}
          </span>
        ) : undefined
      }
      actions={
        <Button
          variant="ghost"
          size="sm"
          className={KOPF_KNOPF}
          title="Abschnitt hinzufügen"
          data-info="Hängt unten einen neuen Abschnitt mit 10 Minuten an."
          onClick={() => anhaengen(segs, 10)}
        >
          <Plus className="size-3.5" /> Hinzufügen
        </Button>
      }
      scroll={false}
    >
      <div
        ref={listeRef}
        data-testid="abschnitte-liste"
        className="min-h-0 flex-1 space-y-1 overflow-auto"
        {...hand}
      >
        {segs.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <p className="text-sm text-muted-foreground">
              Noch keine Abschnitte. Sie laufen nacheinander – z. B. „Begrüßung 5:00“, „Vortrag
              20:00“, „Q&amp;A 10:00“. „Hinzufügen“ oben rechts legt einen an, diese Knöpfe gleich
              mit fester Zeit:
            </p>
            <div
              role="group"
              aria-label="Schnellstart"
              className="mt-4 flex flex-wrap justify-center gap-2"
            >
              {SCHNELLSTART.map((min) => (
                <Button
                  key={min}
                  variant="outline"
                  size="sm"
                  data-info="Legt einen Abschnitt mit dieser Zeit an – danach genügt „Start“."
                  onClick={() => anhaengen(segs, min)}
                >
                  {min} min
                </Button>
              ))}
            </div>
          </div>
        ) : (
          segs.map((seg, i) => {
            const laeuft = i === state.current
            return (
              <div
                key={seg.id}
                aria-current={laeuft ? 'true' : undefined}
                className={cn(
                  'flex items-center gap-2 rounded-md border px-2 py-1',
                  laeuft ? 'border-primary bg-primary/10' : 'border-transparent hover:bg-muted/40'
                )}
              >
                <button
                  type="button"
                  title="Zu diesem Abschnitt springen"
                  data-info-name={`Abschnitt ${i + 1}`}
                  data-info={
                    laeuft
                      ? 'Dieser Abschnitt ist gerade dran – ein Klick beginnt ihn von vorn.'
                      : 'Springt zu diesem Abschnitt, mit seiner vollen Zeit.'
                  }
                  onClick={() => void api.timer.command({ type: 'goto', index: i })}
                  className={cn(
                    'flex h-8 w-6 shrink-0 items-center justify-end text-xs tabular-nums',
                    laeuft
                      ? 'font-semibold text-primary'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {laeuft && state.running ? <Play className="size-3.5" /> : i + 1}
                </button>
                <SegText
                  value={seg.speaker}
                  placeholder="Redner"
                  aria-label="Redner"
                  data-info="Steht auf der Bühne klein über dem Titel."
                  className="h-8 w-40 min-w-16 text-xs"
                  onCommit={(v) => aendern(i, { speaker: v })}
                />
                <SegText
                  value={seg.title}
                  placeholder="Titel / Beitrag"
                  aria-label="Titel"
                  data-info="Steht oben links auf der Bühne."
                  className="h-8 min-w-24 flex-1 text-sm font-medium"
                  onCommit={(v) => aendern(i, { title: v })}
                />
                <DurationInput
                  seconds={seg.durationSec}
                  aria-label="Dauer"
                  data-info="Minuten und Sekunden, z. B. 7:30 – eine Zahl allein zählt als Minuten."
                  className="h-8 w-20 shrink-0 text-center text-sm tabular-nums"
                  onCommit={(sec) => aendern(i, { durationSec: sec })}
                />
                <div className="flex shrink-0 flex-col">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-4 w-5 text-muted-foreground"
                    disabled={i === 0}
                    aria-label="Abschnitt nach oben"
                    title="nach oben"
                    data-info="Schiebt den Abschnitt einen Platz nach oben."
                    onClick={() => tauschen(i - 1, i)}
                  >
                    <ArrowUp className="size-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-4 w-5 text-muted-foreground"
                    disabled={i === segs.length - 1}
                    aria-label="Abschnitt nach unten"
                    title="nach unten"
                    data-info="Schiebt den Abschnitt einen Platz nach unten."
                    onClick={() => tauschen(i, i + 1)}
                  >
                    <ArrowDown className="size-3.5" />
                  </Button>
                </div>
                <button
                  type="button"
                  className="shrink-0 text-muted-foreground hover:text-foreground"
                  onClick={() => loeschen(() => setzen(segs.filter((_, j) => j !== i)))}
                  aria-label="Abschnitt löschen"
                  title="Abschnitt löschen"
                  data-info={
                    laeuft && state.running
                      ? 'Löscht den laufenden Abschnitt sofort – der Timer hält dann an.'
                      : 'Löscht den Abschnitt sofort, ohne Rückfrage.'
                  }
                >
                  <X className="size-4" />
                </button>
              </div>
            )
          })
        )}
      </div>
    </Pane>
  )
}
