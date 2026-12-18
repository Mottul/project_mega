// Knopf „Trotzdem jetzt“ für einen Auftrag, der wartet, solange zwei Streams laufen (ST10) – in
// allen Auftragslisten gleich (Player-Import, Video-Konverter, Video-Generator): Beschriftung,
// Erklärung in der Info-Zeile und eine Höhe, die in eine Zeile von 24 px passt. Warten ist kein
// Fehler: Text und Knopf bleiben neutral, nie rot.

import { Button } from '@renderer/components/ui/button'

/** Was der Knopf tut – auch in der Info-Zeile der Kopfzeile */
export const TROTZDEM_INFO =
  'Startet den Auftrag sofort – mit niedriger Priorität und wenigen Threads. Die Streams können dabei stocken.'

export function TrotzdemJetzt({
  name,
  onClick
}: {
  /** Name des Auftrags für Vorleser und Tests („Import von … trotzdem jetzt starten“) */
  name: string
  onClick: () => void
}): JSX.Element {
  return (
    <Button
      variant="outline"
      size="sm"
      className="h-6 shrink-0 px-2"
      aria-label={`„${name}“ trotzdem jetzt starten`}
      title={TROTZDEM_INFO}
      data-info={TROTZDEM_INFO}
      onClick={onClick}
    >
      Trotzdem jetzt
    </Button>
  )
}
