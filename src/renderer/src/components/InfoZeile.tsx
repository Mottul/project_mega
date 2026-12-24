// Info-Zeile in der Kopfzeile (B34): Name fett und erster Satz der Erklärung des Elements unter
// der Maus – oder, nach Tab, des Elements im Fokus. Steht im freien Platz der Kopfzeile von
// Startbildschirm, Werkzeug und kleinem Fenster, nie in Ausgaben (die haben keine Kopfzeile).
// Abschalten lässt sie sich nicht (entschieden am 10. Dezember): Sie belegt nur Platz, der sonst
// leer wäre. Die Akku-Warnung bleibt als Tönung der Kopfzeile; ihr Text weicht, solange die Zeile
// etwas zeigt – aber höchstens AKKU_VORRANG_MS ohne Mausbewegung: In der Show ruht die Maus oft
// auf einem Knopf (GO), die Warnung bliebe sonst die ganze Zeit verdeckt. Woher der Text kommt:
// lib/infoZeile.ts.
//
// Für Vorlesewerkzeuge versteckt: Sie lesen Name und Beschreibung am Element selbst, die Zeile
// wiederholte bei jeder Mausbewegung nur dasselbe.

import { useEffect, useState } from 'react'
import { AkkuHinweis, type AkkuKopf } from '@renderer/components/AkkuHinweis'
import { beschreibe, gleicheInfo, type Info } from '@renderer/lib/infoZeile'

/** So lange ohne Mausbewegung verdeckt die Zeile eine Akku-Warnung höchstens */
const AKKU_VORRANG_MS = 3000

/** Nachlauf beim Verlassen: Wer von Knopf zu Knopf fährt, sieht keine flackernde Leerstelle */
const NACHLAUF_MS = 400

function tastaturFokus(el: Element): boolean {
  try {
    return el.matches(':focus-visible')
  } catch {
    return false
  }
}

/**
 * Der gesperrte Knopf unter dem Zeiger: `disabled:pointer-events-none` lässt ihn die Maus nicht
 * annehmen, getroffen wird seine Umgebung. Gerade dort will man aber wissen, was er täte oder
 * warum er gesperrt ist (NDI ohne Modul, Start ohne Abschnitt).
 */
function gesperrtUnter(e: PointerEvent, gesperrte: Element[]): Element | undefined {
  return gesperrte.find((k) => {
    const r = k.getBoundingClientRect()
    return e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom
  })
}

export function useInfoZeile(): Info | null {
  const [info, setInfo] = useState<Info | null>(null)
  useEffect(() => {
    let hover: Info | null = null
    let fokus: Info | null = null
    let gezeigt: Info | null = null
    let timer: ReturnType<typeof setTimeout> | undefined
    const zeigen = (): void => {
      const neu = hover ?? fokus
      clearTimeout(timer)
      if (neu) {
        if (!gleicheInfo(gezeigt, neu)) setInfo((gezeigt = neu))
      } else if (gezeigt) {
        timer = setTimeout(() => setInfo((gezeigt = null)), NACHLAUF_MS)
      }
    }
    // Die Maus löst den Tab-Fokus ab: Wer sie bewegt, will lesen, worauf sie zeigt – auch eine
    // leere Stelle leert die Zeile
    let gesperrte: Element[] = []
    const lesen = (e: PointerEvent): void => {
      hover =
        e.target instanceof Element ? beschreibe(gesperrtUnter(e, gesperrte) ?? e.target) : null
      fokus = null
      zeigen()
    }
    const ueber = (e: PointerEvent): void => {
      gesperrte =
        e.target instanceof Element ? [...e.target.querySelectorAll(':scope > :disabled')] : []
      lesen(e)
    }
    // Von einem gesperrten Knopf zum nächsten wechselt das Ziel nicht, es kommt kein pointerover
    const bewegt = (e: PointerEvent): void => {
      if (gesperrte.length > 0) lesen(e)
    }
    const raus = (e: PointerEvent): void => {
      if (e.relatedTarget) return // innerhalb des Fensters folgt gleich ein pointerover
      hover = null
      zeigen()
    }
    // Tab: der Fokus übernimmt, bis die Maus wieder ein Element betritt
    const fokusRein = (e: FocusEvent): void => {
      if (!(e.target instanceof Element) || !tastaturFokus(e.target)) return
      fokus = beschreibe(e.target)
      hover = null
      zeigen()
    }
    const fokusRaus = (e: FocusEvent): void => {
      if (e.relatedTarget) return
      fokus = null
      zeigen()
    }
    document.addEventListener('pointerover', ueber)
    document.addEventListener('pointermove', bewegt, { passive: true })
    document.addEventListener('pointerout', raus)
    document.addEventListener('focusin', fokusRein)
    document.addEventListener('focusout', fokusRaus)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('pointerover', ueber)
      document.removeEventListener('pointermove', bewegt)
      document.removeEventListener('pointerout', raus)
      document.removeEventListener('focusin', fokusRein)
      document.removeEventListener('focusout', fokusRaus)
    }
  }, [])
  return info
}

/**
 * Der Text: Name fett, dahinter der Satz, fließend über höchstens zwei Zeilen und links bündig,
 * damit er beim Wechsel nicht hin und her springt. Zwei Zeilen zu 18 px sind 36 px, so hoch wie die
 * Knöpfe der Kopfzeile (entschieden am 10. Dezember: gleiche Schrift, kein Rahmen, der sähe aus wie
 * ein Suchfeld oder ein Knopf; die feine Linie davor setzt der Kopf). Die Zeile liegt über dem
 * freien Platz statt in ihm (`absolute`, senkrecht mittig; der Platz ist `relative` und so hoch
 * wie die Kopfzeile): Der Kopf eines kleinen Fensters ist innen nur 24 px hoch – im Fluss wüchse
 * er um 12 px und mit ihm das Fenster, sobald ein Satz umbricht. So reicht sie in seinen Rand.
 * Er steht nur als CSS-Inhalt (`content: attr(…)`) im Bild, nicht als Text im DOM: Sonst stünde
 * der Name des Knopfs unter der Maus zweimal auf der Seite – Suchen nach Text (Tests mit
 * `getByText`, Textauswahl) fänden ihn doppelt. Für Tests liegen Name und Text in
 * `data-name`/`data-text`.
 */
export function InfoZeile({ info }: { info: Info }): JSX.Element {
  return (
    <div
      data-testid="info-zeile"
      data-name={info.name}
      data-text={info.text ?? ''}
      aria-hidden="true"
      className="absolute inset-x-0 top-1/2 line-clamp-2 -translate-y-1/2 break-words text-sm leading-[18px]"
    >
      <span
        data-inhalt={info.name}
        className="font-semibold text-foreground before:content-[attr(data-inhalt)]"
      />
      {info.text && (
        <span
          data-inhalt={info.text}
          className="ml-2 text-muted-foreground before:content-[attr(data-inhalt)]"
        />
      )}
    </div>
  )
}

/** true, sobald Maus und Tastatur `ms` lang ruhen; mit `null` nie (dann ohne Listener) */
function useRuht(ms: number | null): boolean {
  const [ruht, setRuht] = useState(false)
  useEffect(() => {
    setRuht(false)
    if (ms == null) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let still = false
    const bewegt = (): void => {
      clearTimeout(timer)
      if (still) setRuht((still = false))
      timer = setTimeout(() => setRuht((still = true)), ms)
    }
    bewegt()
    document.addEventListener('pointermove', bewegt, { passive: true })
    document.addEventListener('keydown', bewegt)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('pointermove', bewegt)
      document.removeEventListener('keydown', bewegt)
    }
  }, [ms])
  return ruht
}

/** Inhalt des freien Platzes der Kopfzeile: Info-Zeile oder Akku-Warnung (s. o.) */
export function KopfzeileFrei({ akku }: { akku: AkkuKopf }): JSX.Element | null {
  const info = useInfoZeile()
  const ruht = useRuht(akku ? AKKU_VORRANG_MS : null)
  return info && !(akku && ruht) ? <InfoZeile info={info} /> : <AkkuHinweis kopf={akku} />
}
