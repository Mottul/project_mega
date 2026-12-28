// Namen der Testbilder: für die Auswahl im Testbildgenerator und im Video-Player („Wenn nichts
// läuft“) und kurz für „Jetzt live“. Gezeichnet werden sie in tools/test-patterns/patterns.ts.

import type { PatternId } from './types'

export const PATTERN_OPTIONS: { value: PatternId; label: string }[] = [
  { value: 'mapping', label: 'Mapping-Testbild' },
  { value: 'grid', label: 'Gitter / Kreuzraster' },
  { value: 'checkerboard', label: 'Schachbrett' },
  { value: 'geometry', label: 'Geometrie (Kreise/Diagonalen)' },
  { value: 'frame-info', label: 'Rahmen + Info' },
  { value: 'bars-smpte', label: 'Farbbalken SMPTE (75%)' },
  { value: 'bars-ebu', label: 'Farbbalken EBU (100%)' },
  { value: 'grayscale-steps', label: 'Graustufen-Treppe' },
  { value: 'grayscale-ramp', label: 'Graustufen-Verlauf' },
  { value: 'solid', label: 'Vollfarbe (Pixelfehler/Uniformität)' },
  { value: 'siemens', label: 'Siemensstern (Schärfe/Fokus)' },
  { value: 'convergence', label: 'Konvergenz (Feingitter)' },
  { value: 'colorcycle', label: 'Pixelcheck-Loop (Vollfarben-Zyklus)' },
  { value: 'scroll', label: 'Bewegt: Scroll-Balken (Tearing)' },
  { value: 'timecode', label: 'Bewegt: Timecode (Latenz)' },
  { value: 'avsync', label: 'AV-Sync: Blitz + Piep (Bildverzögerung)' }
]

/** Name ohne den Zusatz in Klammern, wo wenig Platz ist: „Farbbalken SMPTE“ */
export function testbildKurz(pattern: PatternId): string {
  const name = PATTERN_OPTIONS.find((o) => o.value === pattern)?.label ?? 'Testbild'
  return name.replace(/ \([^)]*\)$/, '')
}
