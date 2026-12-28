// „Jetzt live“ auf dem Startbildschirm (F25): was gerade hinausgeht, je Weg ein Eintrag. Den Stand
// führt der main (services/live/jetztLive.ts), die Leiste zeichnet launcher/JetztLive.tsx.

/** Alle Wege nach draußen, in der Reihenfolge der Leiste – so tauscht kein Feld den Platz */
export const LIVE_KENNUNGEN = [
  'player:ausgabe',
  'player:ndi',
  'player:stream',
  'timer:ausgabe',
  'timer:ndi',
  'timer:stream',
  'testbild:ausgabe',
  'testton:ton',
  'jingle:ton'
] as const
export type LiveKennung = (typeof LIVE_KENNUNGEN)[number]

export interface LiveAusgabe {
  id: LiveKennung
  /** Kennung des Werkzeugs: Symbol des Felds und was ein Klick auf den Namen öffnet */
  werkzeug: string
  /** kurz wie in „Wirklich beenden?“: „Video-Player“, „Stage-Timer“, „Testbild“, „Testton“ */
  name: string
  /** wohin es geht: „Monitor 2“, „Fenster“, „NDI“, „Stream“, „Ton“ */
  wohin: string
  /** Was der main dazu weiß: Testbild und Maße, Name der NDI-Quelle, Zuschauer. Was der Player
   *  oder der Timer auf einem Monitor zeigt, ergänzt die Leiste selbst (launcher/liveText.ts) */
  was: string | null
  /** Was dann mit dem Ablauf ist, für die Rückfrage: „Der Timer läuft weiter.“ */
  danach: string | null
}

/**
 * Entsteht der Ton in einem Fenster der App? Dann holt ein Klick auf den Namen dieses Fenster nach
 * vorn: Das Werkzeug neu zu öffnen, ergäbe ein zweites, in dem nichts läuft.
 */
export function istFensterTon(id: LiveKennung): id is 'testton:ton' | 'jingle:ton' {
  return id === 'testton:ton' || id === 'jingle:ton'
}
