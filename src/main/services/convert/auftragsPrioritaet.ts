// Mit welcher Priorität rechnet ffmpeg für Aufträge (Import, Konverter, Video-Generator, Testbild-
// Export)? – rein und getestet (auftragsPrioritaet.test.ts); den Stand sammelt beenden/laufend.ts,
// angewandt wird es in runFfmpeg.ts. Dritte Regel aus demselben Stand wie „Wirklich beenden?“ und
// das Wachhalten.
//
// Gemessen für ST9 (Dezember 2026, Laptop i7-8750H mit Quadro P1000 und Intel-Grafik): Gebremst
// hat nicht der Encoder – NVENC war zu 30 % ausgelastet –, sondern CPU und Speicher. Ohne Electron
// (Stream nachgestellt, zwei Importe von 4K-HEVC) reichte die Priorität: 13,5 s hinter der Uhr
// normal, 0,07 s niedrig. In der App kaum: Dort kopiert der main-Prozess jedes Bild (8 MB) aus der
// Erfassung, und das wird langsam, wenn ein Decoder alle Kerne belegt. Erst wenige Threads halfen:
// ein Stream, ein 4K-Import: 5,3 s hinter der Uhr vorher, 2,0 s mit niedriger Priorität, 0,1 s
// mit 2 Threads. Ein anderer Encoder für den Import half nirgends (Quick Sync, CPU), darum bleibt
// die Wahl des Encoders, wie sie ist.

import type { LaufendStand } from '../beenden/laufendText'
import type { FfmpegLage } from './runFfmpeg'

/**
 * Niedrig, solange etwas live hinausgeht: Stream fürs Heimnetz, NDI oder ein Ausgabefenster
 * (Video-Player, Stage-Timer, Testbild) – dort darf kein Bild fehlen, ein Auftrag darf warten.
 * Spielt der Player nur in seinem Werkzeug (ohne Ausgabe), rechnen Aufträge normal. Ein Stream ohne
 * Empfänger zählt mit: Ein Empfänger kann jederzeit dazukommen, und ein Auftrag bekommt seine
 * Threads nur beim Start (mitWenigThreads).
 */
export function auftragsPrioritaet(s: LaufendStand): FfmpegLage {
  const grund: string[] = []
  if (s.player.stream) grund.push('Video-Player: Stream fürs Heimnetz')
  if (s.player.ndi) grund.push('Video-Player: NDI')
  if (s.player.ausgabe) grund.push('Video-Player: Ausgabe')
  if (s.timer.stream) grund.push('Stage-Timer: Stream fürs Heimnetz')
  if (s.timer.ndi) grund.push('Stage-Timer: NDI')
  if (s.timer.ausgabe) grund.push('Stage-Timer: Ausgabe')
  if (s.testbild) grund.push('Testbild-Ausgabe')
  return { niedrig: grund.length > 0, grund }
}

/**
 * So viele Threads je Auftrag, solange eine Ausgabe läuft. Die Priorität allein reichte in der App
 * nicht: Der Stream wartete nicht auf CPU-Zeit, sondern auf Speicher und Kerne, die ein Decoder
 * mit allen Threads belegt (beide Hyperthreads eines Kerns, der gemeinsame Cache) – das sieht die
 * Priorität nicht. Gemessen (ein Stream, Import von 4K-HEVC): alle Threads 2,0 s hinter der Uhr,
 * 4 Threads 0,4 s, 2 Threads 0,1 s bei 30 % langsamerem Import.
 */
export const AUFTRAG_THREADS_LIVE = 2

/**
 * ffmpeg-Argumente mit wenigen Threads: Decoder je Eingang (`-threads` vor jedem `-i`), Filter
 * einzeln, und für den Encoder (`-threads` vor der Ausgabe, dem letzten Argument – ein GPU-Encoder
 * übergeht es). Ein schon laufender Auftrag behält seine Threads; nur die Priorität lässt sich
 * nachträglich ändern.
 */
export function mitWenigThreads(args: string[], threads = AUFTRAG_THREADS_LIVE): string[] {
  const n = String(threads)
  const ersterEingang = args.indexOf('-i')
  if (ersterEingang < 0) return args
  const out: string[] = []
  args.forEach((a, i) => {
    if (i === ersterEingang) out.push('-filter_threads', '1', '-filter_complex_threads', '1')
    // jedes „-i“ ist ein Eingang: Pfade kommen absolut, ein Wert heißt nie so
    if (a === '-i') out.push('-threads', n)
    if (i === args.length - 1) out.push('-threads', n)
    out.push(a)
  })
  return out
}
