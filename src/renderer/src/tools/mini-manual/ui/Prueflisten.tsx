// Prüflisten des Mini-Manuals in der Arbeitsfläche über der Vorschau (B35, Frage 6): „Was fehlt
// noch“ (wenige Meilensteine mit Fortschritt) und „Vor dem Export“ (Hinweise der Prüfung). Vorher
// standen sie in der Schublade und machten sie 3,2-fach so hoch wie sichtbar – Prüflisten sind
// keine Einstellungen. Zugeklappt sagt der Kopf, wie weit es ist; ein Klick auf einen offenen
// Punkt führt an seine Stelle. Die Listen scrollen in sich, damit die Vorschau im Bild bleibt.
import { useMemo } from 'react'
import { Circle, CircleCheck, ClipboardCheck, ListTodo } from 'lucide-react'
import { PanelSection } from '@renderer/components/ToolShell'
import { Badge } from '@renderer/components/ui/badge'
import { STATUS } from '@renderer/components/ui/status'
import { cn } from '@renderer/lib/utils'
import { fortschritt } from '../fortschritt'
import type { PruefPunkt } from '../pruefung'
import { useMiniManual } from '../store'
import type { Auswahl } from './KapitelEditor'

/** „Was fehlt noch“: wenige Meilensteine mit Fortschritt; ein Klick führt an die Stelle */
function FortschrittPanel({
  punkte,
  waehle
}: {
  punkte: PruefPunkt[]
  waehle: (a: Auswahl) => void
}): JSX.Element {
  const a = useMiniManual((s) => s.anleitung)
  const liste = useMemo(() => fortschritt(a, punkte), [a, punkte])
  const fertig = liste.filter((m) => m.erledigt).length
  return (
    <PanelSection
      id="pruefliste-fortschritt"
      defaultOpen={false}
      title="Was fehlt noch"
      icon={ListTodo}
      summary={
        fertig === liste.length ? 'alles erledigt' : `${fertig} von ${liste.length} erledigt`
      }
    >
      <div className="flex items-center gap-2" aria-hidden="true">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-[width]"
            style={{ width: `${Math.round((fertig / Math.max(1, liste.length)) * 100)}%` }}
          />
        </div>
        <span className="text-xs text-muted-foreground">
          {fertig} von {liste.length}
        </span>
      </div>
      <ul className="max-h-56 space-y-1 overflow-y-auto" aria-label="Was fehlt noch">
        {liste.map((m) => (
          <li key={m.id}>
            {m.erledigt ? (
              <span className="flex items-start gap-2 px-1 py-0.5 text-sm text-muted-foreground">
                <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" />
                {m.text}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => waehle(m.ziel)}
                className="flex w-full items-start gap-2 rounded px-1 py-0.5 text-left text-sm hover:bg-muted/60"
              >
                <Circle className="mt-0.5 size-4 shrink-0 text-warning" />
                <span>
                  {m.text} <span className="text-primary">→</span>
                </span>
              </button>
            )}
          </li>
        ))}
      </ul>
    </PanelSection>
  )
}

function PruefPanel({
  punkte,
  waehle
}: {
  punkte: PruefPunkt[]
  waehle: (a: Auswahl) => void
}): JSX.Element {
  const ernst = punkte.filter((p) => p.schwere !== 'info').length
  return (
    <PanelSection
      id="pruefliste-export"
      defaultOpen={false}
      title="Vor dem Export"
      icon={ClipboardCheck}
      summary={ernst ? `${ernst} Hinweis(e)` : 'alles bereit'}
      right={
        ernst ? (
          <Badge tone={punkte.some((p) => p.schwere === 'fehler') ? 'danger' : 'warning'}>
            {ernst}
          </Badge>
        ) : undefined
      }
    >
      {punkte.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nichts zu beanstanden.</p>
      ) : (
        <ul className="max-h-56 space-y-1.5 overflow-y-auto" aria-label="Prüfung vor dem Export">
          {punkte.map((p, i) => {
            const st =
              STATUS[
                p.schwere === 'fehler' ? 'danger' : p.schwere === 'warnung' ? 'warning' : 'info'
              ]
            return (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => waehle(p.kapitel)}
                  className={cn(
                    'flex w-full items-start gap-2 rounded px-1 py-0.5 text-left text-sm hover:bg-muted/60',
                    st.className
                  )}
                >
                  <st.icon className="mt-0.5 size-4 shrink-0" />
                  <span>{p.text}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </PanelSection>
  )
}

export function Prueflisten({
  punkte,
  waehle
}: {
  punkte: PruefPunkt[]
  waehle: (a: Auswahl) => void
}): JSX.Element {
  return (
    <div className="space-y-2" data-testid="prueflisten">
      <FortschrittPanel punkte={punkte} waehle={waehle} />
      <PruefPanel punkte={punkte} waehle={waehle} />
    </div>
  )
}
