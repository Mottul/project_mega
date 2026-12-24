// Bühne des Stage-Timers – das Feld „was läuft“ der Arbeitsfläche (components/WorkArea.tsx),
// gebaut wie die Bühne des Video-Players (video-player/Stage.tsx): Timer oder Uhr, Vorschau,
// Transport mit denselben Knöpfen, „Danach: …“ und darunter die Nachricht an die Bühne. Alle
// Befehle gehen an den main (autoritativ, spiegelt in alle Fenster und aufs Handy).
//
// Die Vorschau ist so breit wie das Feld – in breit und mittel fest 450 px (layout.ts), also
// 424 × 239 px – und 16 : 9. Fehlt die Höhe (1024 × 600), schrumpft ihr Rahmen (bis 120 px), und
// der Kasten darin passt sich ein (Container-Einheiten, keine Messung). Die Knöpfe stehen immer
// direkt darunter; freier Platz bleibt unten im Feld.

import { useState, type CSSProperties } from 'react'
import {
  Clock,
  MessageSquare,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Square,
  Timer as TimerIcon,
  X
} from 'lucide-react'
import { Pane } from '@renderer/components/WorkArea'
import { Button } from '@renderer/components/ui/button'
import { Checkbox } from '@renderer/components/ui/checkbox'
import { Input } from '@renderer/components/ui/input'
import { Segmented } from '@renderer/components/ui/segmented'
import { api } from '@renderer/lib/api'
import { useElementWidth } from '@renderer/lib/useElementWidth'
import type { StageTimerState, TimerCommand } from '@shared/types'
import { danach } from './layout'
import { TimerDisplay } from './TimerDisplay'

function cmd(c: TimerCommand): void {
  void api.timer.command(c)
}

const QUICK_MESSAGES = ['Bitte zum Ende kommen', 'Letzte Minute!', 'Zeit ist um']

/** Timer oder Uhr: die Grundwahl der Show, als Knopfgruppe über der Vorschau (B35) */
const MODI: {
  value: StageTimerState['displayMode']
  label: string
  Icon: typeof Clock
  info: string
}[] = [
  {
    value: 'timer',
    label: 'Timer',
    Icon: TimerIcon,
    info: 'Zeigt auf der Bühne die Restzeit des Abschnitts.'
  },
  {
    value: 'clock',
    label: 'Uhr',
    Icon: Clock,
    info: 'Zeigt auf der Bühne die Uhrzeit – ein laufender Timer zählt unsichtbar weiter.'
  }
]

/**
 * Ab dieser Breite stehen ±1 min, Transport und Zurücksetzen in einer Zeile, darunter in zweien.
 * Gemessen braucht die Zeile 373 px – in der festen Bühne (424 px innen) passt sie also, und die
 * Vorschau behält bei 1024 × 600 die Höhe einer Knopfzeile mehr. 400 lässt Luft für breitere
 * Schriften (macOS).
 */
const EINZEILIG_AB = 400

/** ±1 min links, Transport in der Mitte, Zurücksetzen rechts – oder Transport oben, beides darunter */
const RASTER_EINZEILIG: CSSProperties = {
  gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
  gridTemplateAreas: '"zeit transport zurueck"'
}
const RASTER_ZWEIZEILIG: CSSProperties = {
  gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
  gridTemplateAreas: '"transport transport" "zeit zurueck"'
}

export function Buehne({
  state,
  remaining
}: {
  state: StageTimerState
  remaining: number
}): JSX.Element {
  const [msgText, setMsgText] = useState('')
  const [msgFlash, setMsgFlash] = useState(false)
  const [transportRef, transportBreite] = useElementWidth<HTMLDivElement>()
  const einzeilig = transportBreite === 0 || transportBreite >= EINZEILIG_AB

  const segs = state.segments
  const uhr = state.displayMode === 'clock'
  const naechster = uhr ? null : danach(state)
  const senden = (text: string): void => {
    if (text.trim()) cmd({ type: 'message', text: text.trim(), flash: msgFlash })
  }

  return (
    <Pane area="buehne" label="Bühne" testId="feld-buehne" scroll={false} kappen={false}>
      <Segmented
        label="Timer oder Uhr"
        value={state.displayMode}
        onChange={(mode) => cmd({ type: 'setDisplayMode', mode })}
        options={MODI}
        className="mb-2 w-full shrink-0"
      />

      {/* Vorschau: dieselbe Anzeige wie im Ausgabefenster. Der Rahmen hat 16 : 9 und darf
      schrumpfen (flex-shrink, höchstens bis 120 px; nie höher als 60 % des Fensters); der Kasten
      darin ist so groß, wie Breite und Höhe des Rahmens erlauben (container-type: size). */}
      <div
        className="mb-2 flex max-h-[60vh] min-h-[120px] w-full shrink items-center justify-center [container-type:size]"
        style={{ aspectRatio: 16 / 9 }}
      >
        <div
          data-testid="timer-vorschau"
          data-info-name="Vorschau"
          data-info="Dasselbe Bild wie auf der Bühne, auch wenn noch keine Ausgabe läuft."
          className="relative aspect-video overflow-hidden rounded-md border border-border bg-black"
          style={{ width: 'min(100cqw, calc(100cqh * 16 / 9))' }}
        >
          <TimerDisplay state={state} remainingSec={remaining} />
        </div>
      </div>

      {/* Zeit · Transport · Zurücksetzen – die Bereiche wandern, die Reihenfolge im DOM bleibt.
      Knöpfe wie in der Bühne des Players: Symbole, der Name steht im Tooltip */}
      {!uhr && (
        <div
          ref={transportRef}
          className="mb-2 grid shrink-0 items-center gap-x-3 gap-y-2"
          style={einzeilig ? RASTER_EINZEILIG : RASTER_ZWEIZEILIG}
        >
          <div className="flex items-center gap-1 justify-self-start [grid-area:zeit]">
            <Button
              variant="ghost"
              size="sm"
              className="px-2"
              onClick={() => cmd({ type: 'adjust', deltaSec: -60 })}
              disabled={state.current < 0}
              title="Eine Minute weniger"
              data-info="Nimmt dem Abschnitt eine Minute weg, auch während er läuft."
            >
              −1 min
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="px-2"
              onClick={() => cmd({ type: 'adjust', deltaSec: 60 })}
              disabled={state.current < 0}
              title="Eine Minute mehr"
              data-info="Gibt dem Abschnitt eine Minute dazu, auch während er läuft."
            >
              +1 min
            </Button>
          </div>

          <div className="flex items-center gap-2 justify-self-center [grid-area:transport]">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => cmd({ type: 'prev' })}
              disabled={state.current <= 0}
              aria-label="Voriger Abschnitt"
              title="Voriger Abschnitt"
              data-info="Wechselt zum Abschnitt davor, mit voller Zeit – ein laufender Timer läuft weiter."
            >
              <SkipBack className="size-5" />
            </Button>
            <Button
              size="icon"
              className="size-12 rounded-full"
              onClick={() => cmd({ type: 'toggle' })}
              disabled={segs.length === 0}
              aria-label={state.running ? 'Pause' : 'Start'}
              title={state.running ? 'Pause' : 'Start'}
              data-info={
                state.running
                  ? 'Hält die Zeit an – auf der Bühne steht dann PAUSE.'
                  : segs.length === 0
                    ? 'Erst einen Abschnitt hinzufügen, dann startet hier die Zeit.'
                    : state.pausiert
                      ? 'Lässt die Zeit dort weiterlaufen, wo sie angehalten wurde.'
                      : 'Startet die Zeit dieses Abschnitts.'
              }
            >
              {state.running ? <Pause className="size-6" /> : <Play className="size-6" />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => cmd({ type: 'next' })}
              disabled={state.current >= segs.length - 1}
              aria-label="Nächster Abschnitt"
              title="Nächster Abschnitt"
              data-info="Wechselt zum nächsten Abschnitt, mit voller Zeit – ein laufender Timer läuft weiter."
            >
              <SkipForward className="size-5" />
            </Button>
          </div>

          <div className="flex items-center gap-1 justify-self-end [grid-area:zurueck]">
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              onClick={() => cmd({ type: 'reset' })}
              disabled={state.current < 0}
              aria-label="Abschnitt von vorn"
              title="Abschnitt von vorn – wieder die volle Zeit"
              data-info="Gibt dem Abschnitt wieder die volle Zeit – ein laufender Timer läuft weiter."
            >
              <RotateCcw className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              onClick={() => cmd({ type: 'resetAll' })}
              disabled={segs.length === 0}
              aria-label="Stopp"
              title="Stoppen und zurück zum ersten Abschnitt"
              data-info="Hält den Timer an und geht zurück zum ersten Abschnitt."
            >
              <Square className="size-4 fill-current" />
            </Button>
          </div>
        </div>
      )}

      {naechster !== null && (
        <p
          data-testid="danach"
          className="shrink-0 truncate text-center text-xs text-muted-foreground"
          title={naechster}
          data-info={
            state.current >= segs.length - 1
              ? 'Das ist der letzte Abschnitt.'
              : 'Dieser Abschnitt kommt als Nächstes.'
          }
        >
          Danach: <span className="text-foreground/80">{naechster}</span>
        </p>
      )}

      {/* Nachricht an die Bühne: Unterteilung wie im Feld „Export“ des Testbildgenerators */}
      <div className="mt-3 shrink-0 space-y-2 border-t border-border pt-3">
        <h3 className="text-sm font-medium">Nachricht an die Bühne</h3>
        <div className="flex gap-2">
          <Input
            value={msgText}
            placeholder="z.B. Bitte lauter sprechen"
            aria-label="Nachricht an die Bühne"
            data-info="Erscheint auf der Bühne, bis sie ausgeblendet wird – Enter sendet."
            className="min-w-0"
            onChange={(e) => setMsgText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') senden(msgText)
            }}
          />
          <Button
            className="shrink-0"
            onClick={() => senden(msgText)}
            disabled={!msgText.trim()}
            data-info="Zeigt die Nachricht unten auf der Bühne."
          >
            <MessageSquare className="size-4" /> Senden
          </Button>
          {state.message && (
            <Button
              variant="outline"
              className="shrink-0"
              data-info="Nimmt die Nachricht wieder von der Bühne."
              onClick={() => cmd({ type: 'clearMessage' })}
            >
              <X className="size-4" /> Ausblenden
            </Button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* nur für die Info-Zeile: ein ⓘ (`hint`) bräche die Zeile bei 424 px um */}
          <span data-info="Die nächste Nachricht blinkt auf der Bühne.">
            <Checkbox checked={msgFlash} onChange={setMsgFlash} label="blinkend" />
          </span>
          <span className="h-4 w-px bg-border" />
          {QUICK_MESSAGES.map((q) => (
            <button
              key={q}
              type="button"
              data-info="Schickt diesen Text sofort auf die Bühne."
              onClick={() => senden(q)}
              className="rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground hover:border-primary hover:text-primary"
            >
              {q}
            </button>
          ))}
        </div>
      </div>
    </Pane>
  )
}
