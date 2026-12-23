// Doppelklick auf ✕ oder Papierkorb: Die Liste rückt sofort nach, dann liegt das ✕ des nächsten
// Eintrags unter dem Zeiger, und der zweite Klick löschte auch ihn – ohne Rückfrage (B41, B43).
// Darum nimmt nach einem Klick kurz kein ✕ etwas an.
//
// Überall, wo ein Klick ohne Rückfrage etwas entfernt und der nächste Eintrag nachrückt:
//   onClick={() => ohneDoppelklick(() => entferne(id))}
// Ändert sich die Liste auch ohne einen Klick in diesem Fenster (ihr Stand lebt im main, ein Handy
// steuert mit, ein Auftrag wird fertig), stattdessen die Funktion aus `useLoeschSperre`.

import { useCallback, useLayoutEffect, useRef } from 'react'

/** So lange nimmt ✕ nach einem Klick und nach jeder neuen Reihenfolge nichts an (wie am Handy) */
export const SPERRE_MS = 300

/**
 * Der letzte Klick, der gezählt hat – einer fürs ganze Fenster, nicht je Zeile: Der zweite Klick
 * trifft das ✕ der nächsten Zeile, oft eine eigene Komponente, die vom ersten nichts weiß.
 */
let geklickt = -SPERRE_MS

/** `loeschen` ausführen – außer, der Klick kommt kurz nach dem vorigen (der zweite eines Doppelklicks) */
export function ohneDoppelklick(loeschen: () => void): void {
  const jetzt = performance.now()
  if (jetzt - geklickt < SPERRE_MS) return
  geklickt = jetzt
  loeschen()
}

/**
 * Wie `ohneDoppelklick`, dazu nach jeder neuen Reihenfolge der Liste: Rückt sie von selbst nach,
 * während man auf ein ✕ zielt, träfe schon der erste Klick den falschen Eintrag.
 *
 * `folge`: die Kennungen aller Einträge, wie sie dastehen – alle, denn steht derselbe zweimal
 * hintereinander, sieht die Zeile nach dem Nachrücken aus wie vorher. Und nur Kennungen, keine
 * Namen oder Werte: Ein Feld übernimmt seinen Text beim Verlassen, also mit dem Drücken auf ✕ –
 * dieser Klick zählte dann nicht.
 */
export function useLoeschSperre(folge: string): (loeschen: () => void) => void {
  const neuSeit = useRef(0)
  useLayoutEffect(() => {
    neuSeit.current = performance.now()
  }, [folge])
  return useCallback((loeschen) => {
    if (performance.now() - neuSeit.current >= SPERRE_MS) ohneDoppelklick(loeschen)
  }, [])
}
