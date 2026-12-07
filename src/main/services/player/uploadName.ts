// Dateiname für einen Upload vom Handy (Kopfzeile X-Filename) – fremde Eingabe, die zu einer
// Datei auf dem Rechner wird. Rein, damit die Fälle ohne Server prüfbar sind.

// Windows-Gerätenamen: createWriteStream("CON.mp4") schreibt ins Gerät statt in eine Datei – der
// Upload meldete Erfolg, die Konvertierung scheiterte später. Windows wertet dabei den Teil vor dem
// ERSTEN Punkt (auch „CON.x.mp4“) und übergeht Leerzeichen davor („con .mp4“).
const GERAET = /^(con|prn|aux|nul|com\d|lpt\d)$/i

/** Sicherer Dateiname (ohne Pfad, höchstens 120 Zeichen) aus dem rohen Kopfzeilenwert. */
export function uploadDateiname(roh: string | undefined): string {
  let name: string
  try {
    name = decodeURIComponent(roh || 'upload')
  } catch {
    name = roh || 'upload'
  }
  name = name
    // Pfadanteile und heikle Zeichen entfernen
    .replace(/[/\\]/g, '_')
    .replace(/[^\w.\- ]+/g, '_')
    .slice(0, 120)
    // Punkte und Leerzeichen am Ende übergeht Windows – „video.mp4.“ wäre sonst ein anderer
    // Name als der geschriebene
    .replace(/[. ]+$/, '')
  // Nur Punkte (`.`, `..`) wären Ordner, kein Dateiname
  if (/^\.*$/.test(name)) return 'upload'
  const stamm = name.split('.')[0].trimEnd()
  return GERAET.test(stamm) ? `_${name}` : name
}
