// Zeilen für „Wirklich beenden?“ aus dem Stand der Dienste – rein und getestet
// (laufendText.test.ts); den Stand sammelt laufend.ts.

/** Was ein Fenster meldet – nur diese Kennungen (fremde Eingabe vom Renderer) */
export const RENDERER_AKTIV = ['testton', 'jingle'] as const
export type RendererAktiv = (typeof RENDERER_AKTIV)[number]

const RENDERER_NAME: Record<RendererAktiv, string> = {
  testton: 'Testton läuft',
  jingle: 'Jingle-Player spielt'
}

/** Log-Kennung des Fernsteuer-Servers → Werkzeug */
const FERNSTEUERUNG: Record<string, string> = {
  remote: 'Video-Player',
  'timer-remote': 'Stage-Timer',
  'jingle-remote': 'Jingle-Player',
  'osc-remote': 'OSC-Steuerung',
  'remote-app': 'Fernsteuer-App'
}

export interface LaufendStand {
  player: { ausgabe: boolean; spielt: boolean; ndi: boolean; stream: boolean }
  /** Dateien, die vom Handy in den Video-Player laden – auch bei ausgeschalteter Fernsteuerung */
  uploads: number
  timer: { ausgabe: boolean; laeuft: boolean; ndi: boolean; stream: boolean }
  testbild: boolean
  /** laufende und wartende Aufträge (Konverter, Import, Download, Video-Generator) */
  auftraege: number
  vorschau: boolean
  /** Log-Kennung → verbundene Geräte */
  fernsteuerung: Record<string, number>
  /** Geräte, die die App steuert (F26) */
  verbindungen: {
    /** `verloren`: vor Kurzem abgerissen, die App baut die Verbindung selbst wieder auf */
    atem: 'mischer' | 'probe' | 'verloren' | null
    novastar: boolean
    /** vor Kurzem ging eine Nachricht hinaus oder kam eine herein – OSC kennt keine Verbindung */
    osc: boolean
  }
  renderer: RendererAktiv[]
}

const ATEM_ZEILE = {
  mischer: 'ATEM-Steuerung verbunden',
  probe: 'ATEM-Steuerung verbunden (Probebetrieb)',
  verloren: 'ATEM-Steuerung: Verbindung verloren, wird wieder aufgebaut'
} as const

const geraete = (n: number): string => `${n} ${n === 1 ? 'Gerät' : 'Geräte'}`
const uploads = (n: number): string =>
  n === 1 ? '1 Datei vom Handy lädt noch' : `${n} Dateien vom Handy laden noch`

/** Zeilen für den Dialog (rein, getestet); leer = nichts läuft, keine Rückfrage */
export function laufendesAus(s: LaufendStand): string[] {
  const out: string[] = []
  const p = s.player
  if (p.ausgabe) out.push(`Video-Player: Ausgabe offen${p.spielt ? ', spielt' : ''}`)
  else if (p.spielt) out.push('Video-Player spielt')
  if (p.ndi) out.push('Video-Player: NDI-Ausgabe')
  if (p.stream) out.push('Video-Player: Stream fürs Heimnetz')
  if (s.uploads > 0) out.push(`Video-Player: ${uploads(s.uploads)}`)
  const t = s.timer
  if (t.ausgabe) out.push(`Stage-Timer: Ausgabe offen${t.laeuft ? ', läuft' : ''}`)
  else if (t.laeuft) out.push('Stage-Timer läuft')
  if (t.ndi) out.push('Stage-Timer: NDI-Ausgabe')
  if (t.stream) out.push('Stage-Timer: Stream fürs Heimnetz')
  if (s.testbild) out.push('Testbild-Ausgabe offen')
  if (s.auftraege > 0)
    out.push(
      `${s.auftraege} ${s.auftraege === 1 ? 'Auftrag' : 'Aufträge'} (Konvertierung, Import, Download oder Video-Generator)`
    )
  if (s.vorschau) out.push('Video-Generator rechnet die Vorschau')
  const fern = Object.entries(s.fernsteuerung)
    .filter(([, n]) => n > 0)
    .map(
      ([tag, n]) =>
        `${Object.hasOwn(FERNSTEUERUNG, tag) ? FERNSTEUERUNG[tag] : tag} (${geraete(n)})`
    )
  if (fern.length) out.push(`Fernsteuerung verbunden: ${fern.join(', ')}`)
  const v = s.verbindungen
  if (v.atem) out.push(ATEM_ZEILE[v.atem])
  if (v.novastar) out.push('NovaStar-Steuerung verbunden')
  if (v.osc) out.push('OSC-Steuerung: Nachrichten in den letzten zehn Minuten')
  for (const k of RENDERER_AKTIV) if (s.renderer.includes(k)) out.push(RENDERER_NAME[k])
  return out
}
