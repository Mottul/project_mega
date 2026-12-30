// „Zuletzt benutzt“ am Startbildschirm (B18) – rein, geschrieben wird die Liste nur im main
// (services/windows/zuletzt.ts): Zwei Fenster, die sie je selbst zurückschrieben, verlören Einträge.

/** So viele Werkzeuge zeigt die Reihe – bei mittlerer Kachel genau eine Zeile im Hauptfenster */
export const ZULETZT_MAX = 6

/** Das geöffnete Werkzeug nach vorn; steht es schon dort, dieselbe Liste (nichts zu speichern) */
export function mitGeoeffnetem(liste: string[], id: string): string[] {
  if (liste[0] === id) return liste
  return [id, ...liste.filter((x) => x !== id)].slice(0, ZULETZT_MAX)
}
