// Werkzeug meldet main, dass in diesem Fenster etwas läuft, das main nicht kennt (Ton im
// Fenster) – die Rückfrage beim Beenden nennt es, und der Rechner bleibt wach
// (main/services/beenden). Beim Verlassen des Werkzeugs gilt es als beendet. In der Gegenrichtung
// beendet „Jetzt live“ auf dem Startbildschirm den Ton in dem Fenster, in dem er läuft (F25).
// Beide Wege setzt die App einmal von außen (main.tsx): Der Ton läuft auch in der
// Rechner-PWA, die keine Programmbrücke hat – dort meldet niemand etwas, und diese Datei darf
// deshalb weder api noch Einstellungen hereinziehen.

import { useEffect } from 'react'

export type AktivKennung = 'testton' | 'jingle'
type Melder = (key: AktivKennung, an: boolean) => void

let melder: Melder | null = null
/** Wie das Werkzeug, das in diesem Fenster offen ist, seinen Ton beendet */
const beenden = new Map<AktivKennung, () => void>()

/** Einmal beim Start der App setzen (main.tsx); ohne Melder bleibt useAktivMelden still */
export function setAktivMelder(fn: Melder | null): void {
  melder = fn
}

/** An main melden – ein Fehler im Melder darf das Werkzeug nicht stören */
export function meldeAktiv(key: AktivKennung, an: boolean): void {
  try {
    melder?.(key, an)
  } catch {
    // Melden ist Beiwerk: Der Ton läuft trotzdem
  }
}

/** Den Ton beenden wie mit „Stopp“ im Werkzeug; ist es nicht offen, gibt es nichts zu beenden */
export function beendeAktiv(key: AktivKennung): void {
  beenden.get(key)?.()
}

/** Anmelden, wie der Ton endet; liefert das Abmelden – aber nur das eigene */
export function setBeenden(key: AktivKennung, fn: () => void): () => void {
  beenden.set(key, fn)
  return () => {
    if (beenden.get(key) === fn) beenden.delete(key)
  }
}

export function useAktivMelden(key: AktivKennung, an: boolean, stopp: () => void): void {
  useEffect(() => {
    meldeAktiv(key, an)
  }, [key, an])
  useEffect(() => () => meldeAktiv(key, false), [key])
  useEffect(() => setBeenden(key, stopp), [key, stopp])
}
