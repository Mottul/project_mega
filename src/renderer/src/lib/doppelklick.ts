// Doppelklick auf ✕ oder Papierkorb: Die Liste rückt sofort nach, dann liegt das ✕ des nächsten
// Eintrags unter dem Zeiger, und der zweite Klick löschte auch ihn – ohne Rückfrage (B41, B43).
// Darum nimmt nach einem Klick kurz kein ✕ etwas an.
//
// Überall, wo ein Klick ohne Rückfrage etwas entfernt und der nächste Eintrag nachrückt:
//   onClick={() => ohneDoppelklick(() => entferne(id))}
// Ändert sich die Liste auch ohne einen Klick in diesem Fenster (ihr Stand lebt im main, ein Handy
// steuert mit, ein Auftrag wird fertig), stattdessen die Funktion aus `useLoeschSperre`.
//
// Dasselbe gilt für einen Knopf, unter dem nach dem Klick sein Gegenteil liegt („Vollbild starten“,
// dann „Vollbild beenden“, B46): Beide bekommen die Funktion aus `useWechselSperre`.
//
// Ordnet ein Knopf alles um und liegt danach irgendetwas unter dem Zeiger (Vorschau des
// Video-Players ausblenden, B25), hält eine Fläche darüber den zweiten Klick auf: `useSchild`.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

/** So lange nimmt ein Knopf nach einem Klick und nach jeder Änderung nichts an (wie am Handy) */
export const SPERRE_MS = 300

/**
 * Wann der Klick kam, nicht wann das Fenster ihn verarbeitet: Hängt es nach dem ersten, wartet der
 * zweite so lange, und nach der Uhr wäre die Sperre dann vorbei – gemessen 459 statt 122 ms, zwei
 * Einträge weg (B52). `timeStamp` läuft nach derselben Uhr wie `performance.now()`. Ein Klick, der vor
 * der neuen Liste kam, galt der alten und zählt damit nie.
 */
function zeitDesKlicks(): number {
  const jetzt = performance.now()
  const kam = typeof window === 'undefined' ? undefined : window.event?.timeStamp
  return kam ? Math.min(kam, jetzt) : jetzt
}

/**
 * Der letzte Klick, der gezählt hat – einer fürs ganze Fenster, nicht je Zeile: Der zweite Klick
 * trifft das ✕ der nächsten Zeile, oft eine eigene Komponente, die vom ersten nichts weiß.
 */
let geklickt = -SPERRE_MS

/** `tun` ausführen – außer, der Klick kommt kurz nach dem vorigen (der zweite eines Doppelklicks) */
export function ohneDoppelklick(tun: () => void): void {
  const kam = zeitDesKlicks()
  if (kam - geklickt < SPERRE_MS) return
  geklickt = kam
  tun()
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
    if (zeitDesKlicks() - neuSeit.current >= SPERRE_MS) ohneDoppelklick(loeschen)
  }, [])
}

/**
 * Für Start und Stopp an derselben Stelle: Der zweite Klick eines Doppelklicks nähme den ersten
 * gleich zurück – die Ausgabe ging auf und sofort wieder zu (B46). Gesperrt ist auch kurz nach einem
 * Wechsel ohne Klick (zweimal Esc, der Scan ist fertig), sonst startete neu, wer gerade stoppen
 * will. Beim Öffnen des Werkzeugs nicht: Da hat nichts gewechselt.
 *
 * `laeuft`: was die Knöpfe an dieser Stelle gerade zeigen.
 *
 * Nicht für ein „Stopp“, unter dem vorher kein „Start“ lag (Jingle-Player): Das muss auch direkt
 * nach dem Start sofort gehen.
 */
export function useWechselSperre(laeuft: boolean): (tun: () => void) => void {
  const vorher = useRef(laeuft)
  const gewechselt = useRef(-SPERRE_MS)
  useLayoutEffect(() => {
    if (vorher.current !== laeuft) gewechselt.current = performance.now()
    vorher.current = laeuft
  }, [laeuft])
  return useCallback((tun) => {
    if (zeitDesKlicks() - gewechselt.current >= SPERRE_MS) ohneDoppelklick(tun)
  }, [])
}

/**
 * Für einen Knopf, der die Anordnung ändert: Unter dem Zeiger liegt danach etwas anderes, und der
 * zweite Klick eines Doppelklicks träfe es – im Player ein Medium der Bibliothek. Im Klick `auf()`
 * rufen und, solange `da`, eine leere Fläche über den Inhalt legen.
 */
export function useSchild(): [da: boolean, auf: () => void] {
  const [da, setDa] = useState(false)
  const uhr = useRef(0)
  useEffect(() => () => window.clearTimeout(uhr.current), [])
  const auf = useCallback(() => {
    window.clearTimeout(uhr.current)
    setDa(true)
    uhr.current = window.setTimeout(() => setDa(false), SPERRE_MS)
  }, [])
  return [da, auf]
}
