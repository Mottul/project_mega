// Den Dialog „Einstellungen der ganzen App“ aus einem Werkzeug heraus öffnen, gleich im richtigen
// Bereich (B35, Schritt 3): Encoder und die Anmeldung von yt-dlp stehen seitdem dort statt in der
// Schublade von Player, Konverter und YouTube-Downloader – ein Verweis dort führt mit einem Klick
// hin. Geöffnet wird der Dialog vom App-Menü in der Kopfleiste (AppMenu.tsx); dieses Modul
// merkt nur den Wunsch, das Menü nimmt ihn ab.

import { create } from 'zustand'
import { writeStored, type Codec } from '@renderer/lib/usePersistentState'

export type EinstellungenReiter = 'darstellung' | 'ordner' | 'programme' | 'kuerzel' | 'ueber'

const REITER_IDS: readonly EinstellungenReiter[] = [
  'darstellung',
  'ordner',
  'programme',
  'kuerzel',
  'ueber'
]

/** Der zuletzt offene Bereich gilt beim nächsten Öffnen wieder (Bedien-Kleinigkeit) */
export const REITER_KEY = 'app:einstellungen-reiter'
export const reiterCodec: Codec<EinstellungenReiter> = {
  parse: (raw) =>
    REITER_IDS.includes(raw as EinstellungenReiter) ? (raw as EinstellungenReiter) : null,
  format: (v) => v
}

/** true, bis das App-Menü den Dialog geöffnet hat */
export const useEinstellungenWunsch = create<{ wunsch: boolean }>(() => ({ wunsch: false }))

/** Dialog im Bereich `reiter` öffnen */
export function oeffneEinstellungen(reiter: EinstellungenReiter): void {
  // Der Dialog liest den Bereich beim Öffnen aus dem Gemerkten – also vorher dorthin schreiben
  writeStored(REITER_KEY, reiter, reiterCodec)
  useEinstellungenWunsch.setState({ wunsch: true })
}
