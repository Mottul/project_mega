// Die laufende Zeile einer Liste im Blick halten – Playlist des Video-Players, Abschnitte des
// Stage-Timers. Die laufende Zeile ist das Kind der Liste mit aria-current="true".
//
// Wechselt sie, rückt die Liste nach – nur die Liste: Ohne `container: 'nearest'` schiebt
// scrollIntoView auch die Bereiche darum mit (gemessen); in der Stufe schmal liefe die Bühne bei
// jedem Wechsel aus dem Bild. Nicht, solange die Hand an der Liste ist – die Maus bewegt sich
// darüber, ein Ziehen läuft (auch aus der Bibliothek) oder in einem Feld der Liste wird getippt:
// Die Zeilen rückten sonst unter dem Zeiger weg, ein Klick auf ✕ träfe einen anderen Eintrag, und
// das Feld, in das man schreibt, liefe aus dem Bild. Nachgeholt wird, sobald die Hand weg ist –
// oder die Maus drei Sekunden still über der Liste liegt (in der Show bleibt sie dort gern liegen;
// die Liste folgte sonst nie mehr).

import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

/** So lange nach der letzten Mausbewegung über der Liste rückt sie nicht von selbst nach */
const RUHE_MS = 3000

/** Nur die Liste scrollen. `container` kennt Chromium seit Version 140, lib.dom noch nicht. */
const NUR_IN_DER_LISTE = { block: 'nearest', container: 'nearest' } as ScrollIntoViewOptions

/** Ereignisse für das Element der Liste (das mit `ref`) */
export interface ListenHand {
  onPointerMove: (e: { clientX: number; clientY: number }) => void
  onPointerLeave: () => void
  onBlur: () => void
}

/** Ein Eingabefeld der Liste hat den Fokus – ein Knopf (Nummer, Pfeil) zählt nicht */
function tipptIn(liste: HTMLElement | null): boolean {
  const el = document.activeElement
  return !!liste && !!el && liste.contains(el) && el.matches('input, textarea, select')
}

/**
 * `laufend`: Kennung der laufenden Zeile – ändert sie sich, rückt die Liste nach (auch derselbe
 * Platz mit einem anderen Eintrag, etwa nach dem Laden einer Playlist).
 */
export function useNachruecken(liste: RefObject<HTMLElement>, laufend: string): ListenHand {
  // `bewegt`: Zeitpunkt der letzten Mausbewegung, 0 = nicht über der Liste. `offen`: Die laufende
  // Zeile hat gewechselt, die Liste ist noch nicht nachgerückt.
  const hand = useRef({ bewegt: 0, x: -1, y: -1, zieht: false, offen: false, timer: 0 })
  const holeHeran = useCallback((): void => {
    const h = hand.current
    window.clearTimeout(h.timer)
    const ruhe = h.bewegt ? RUHE_MS - (Date.now() - h.bewegt) : 0
    const tippt = tipptIn(liste.current)
    if (h.zieht || tippt || ruhe > 0) {
      h.offen = true
      // Ziehen und Tippen enden mit einem Ereignis (dragend, blur) – nur die Ruhe braucht die Uhr
      if (!h.zieht && !tippt) h.timer = window.setTimeout(holeHeran, ruhe + 50)
      return
    }
    h.offen = false
    liste.current
      ?.querySelector<HTMLElement>(':scope > [aria-current="true"]')
      ?.scrollIntoView(NUR_IN_DER_LISTE)
  }, [liste])

  useLayoutEffect(() => holeHeran(), [laufend, holeHeran])

  // Auch eine niedrigere Liste rückt nach (Schublade auf, Fenster kleiner, Vorschau des Players
  // wieder eingeblendet) – die laufende Zeile läge sonst unter ihrem Rand
  useEffect(() => {
    if (!liste.current) return
    const hoehe = new ResizeObserver(holeHeran)
    hoehe.observe(liste.current)
    return () => hoehe.disconnect()
  }, [liste, holeHeran])

  useEffect(() => {
    const h = hand.current
    const an = (): void => {
      h.zieht = true
    }
    // Nach einem Ziehen (oder spätestens beim nächsten Klick, falls das Ende nicht ankam)
    const aus = (): void => {
      if (!h.zieht) return
      h.zieht = false
      if (h.offen) holeHeran()
    }
    window.addEventListener('dragstart', an)
    window.addEventListener('dragend', aus)
    window.addEventListener('drop', aus)
    window.addEventListener('pointerdown', aus)
    return () => {
      window.clearTimeout(h.timer)
      window.removeEventListener('dragstart', an)
      window.removeEventListener('dragend', aus)
      window.removeEventListener('drop', aus)
      window.removeEventListener('pointerdown', aus)
    }
  }, [holeHeran])

  return {
    onPointerMove: (e) => {
      // Nur echte Bewegung: Chromium schickt nach Änderungen an der Seite (die Restzeit tickt)
      // Mausereignisse ohne neue Lage – sonst gälte eine ruhende Maus nie als ruhend
      const h = hand.current
      if (e.clientX === h.x && e.clientY === h.y) return
      h.x = e.clientX
      h.y = e.clientY
      h.bewegt = Date.now()
    },
    onPointerLeave: () => {
      const h = hand.current
      h.bewegt = 0
      h.x = h.y = -1
      if (h.offen) holeHeran()
    },
    // Der Fokus verlässt ein Feld: Während des Ereignisses steht er noch nirgends – erst danach
    // zeigt sich, ob er in ein anderes Feld der Liste gewandert ist
    onBlur: () => {
      const h = hand.current
      if (!h.offen) return
      window.clearTimeout(h.timer)
      h.timer = window.setTimeout(holeHeran, 0)
    }
  }
}
