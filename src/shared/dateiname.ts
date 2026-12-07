// Prüfung der Dateinamen, die die App selbst vergibt (<uuid>.<ext>, Cache-Schlüssel) und die über
// media:/jingle:, die Fernsteuerung oder den Video-Generator wieder hereinkommen – fremde
// Eingabe, die auf einen Ordner der App zeigt. EINE Prüfung für Player, Jingles und Cache.

const GESPEICHERTER_NAME = /^[a-zA-Z0-9._-]+$/

/**
 * true, wenn `name` ein schlichter, von der App vergebener Dateiname sein kann: nur Buchstaben,
 * Ziffern, Punkt, Unterstrich, Bindestrich. Nur Punkte („.“, „..“) sind ausgeschlossen – sie
 * wären der Ordner selbst oder sein Elternordner (vorher lieferte `..` den Benutzerordner aus).
 */
export function istGespeicherterName(name: string): boolean {
  return GESPEICHERTER_NAME.test(name) && !/^\.+$/.test(name)
}
