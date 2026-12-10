// Freier Platz dort, wo die Mottulbox schreibt – je Laufwerk eine Angabe. Ordner auf
// Netzlaufwerken erst mit Zeitlimit prüfen (isDirReachable): Ein getrenntes Laufwerk hielte
// statfs sonst bis zum SMB-Timeout an.

import { statfs } from 'node:fs/promises'
import { homedir } from 'node:os'
import { parse } from 'node:path'
import { gruppiereSpeicher, type SpeicherMessung, type SpeicherOrt } from '@shared/showCheck'
import { cacheRoot } from '../convert/videoGenCache'
import { mediaDir } from '../player/mediaLibrary'
import { isDirReachable } from '../reachableDir'
import { getSettings } from '../store'

/** Die Ordner der App; leere Einstellungen fallen weg */
function ordner(): { zweck: string; pfad: string }[] {
  const s = getSettings()
  return [
    { zweck: 'System', pfad: homedir() },
    { zweck: 'Player-Bibliothek', pfad: mediaDir() },
    { zweck: 'Video-Generator-Cache', pfad: cacheRoot() },
    { zweck: 'Konverter-Ziel', pfad: s.lastHapOutputDir ?? '' },
    { zweck: 'Video-Generator-Ziel', pfad: s.videoGen.outputDir },
    { zweck: 'YouTube-Ziel', pfad: s.youtube.outputDir }
  ].filter((o) => o.pfad)
}

async function miss(zweck: string, pfad: string): Promise<SpeicherMessung | null> {
  // Noch nicht angelegte Ordner (Cache vor dem ersten Video) fallen still weg
  if (!(await isDirReachable(pfad))) return null
  try {
    const st = await statfs(pfad)
    const freiBytes = st.bavail * st.bsize
    const windows = process.platform === 'win32'
    const wurzel = parse(pfad).root
    return {
      zweck,
      laufwerk: windows ? wurzel.replace(/[\\/]+$/, '').toUpperCase() : '',
      // ohne Laufwerksbuchstaben: gleiche Größe und Art = gleicher Datenträger
      schluessel: windows ? wurzel.toUpperCase() : `${st.type}:${st.blocks}:${st.bsize}`,
      freiBytes
    }
  } catch {
    return null
  }
}

export async function leseSpeicher(): Promise<SpeicherOrt[] | null> {
  const messungen = await Promise.all(ordner().map((o) => miss(o.zweck, o.pfad)))
  const orte = gruppiereSpeicher(messungen.filter((m): m is SpeicherMessung => m !== null))
  return orte.length > 0 ? orte : null
}
