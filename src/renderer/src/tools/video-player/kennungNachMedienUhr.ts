// Kennung eines Videobildes im Spiegel nach der Medien-Uhr (Paket ST8; rein, getestet). Der Spiegel
// des Players (PlaybackEngine) schreibt sie unter jedes Bild, das er zeichnet (shared/bildkennung.ts),
// der Stream legt das Bild danach auf seinen Platz (main/services/stream/bildtakt.ts).
//
// Die Kennung sagt, wann die Uhr des Videos bei diesem Bild stand: die Wanduhr jetzt,
// zurückgerechnet um so viel, wie die Uhr schon darüber hinaus ist. Nach derselben Uhr läuft der
// Ton, den der Spiegel abgreift – so liegt jedes Bild im Stream dort, wo sein Ton liegt, gleich
// wann der Spiegel es zeichnete. Mit der Wanduhr des Zeichnens lag ein Bild um die Verspätung des
// Spiegels daneben, und die wechselt mit jedem Bild: auf dem macOS-Runner abwechselnd 10 ms nach
// und 21 ms vor der Uhr (CI 47281705487, Versuch 2). Der Sender glich nur ihren Median aus, einzelne
// Bilder lagen bis ±37 ms neben dem Ton (Entscheidung 15 in docs/PLAN.md).
//
// Dass die Medien-Uhr bei der Renderzeit des Tons bleibt, nach der der Stream ihn legt
// (stream/tontakt.ts), zeigten zehn CI-Läufe vom 4. Dezember 2026: Renderzeit des Pieps gegen die
// Medien-Uhr des Blitzbildes je Lauf innerhalb von etwa 10 ms gleich, auch wo die Uhr der Soundkarte
// 2.500 ppm falsch ging (einmal −35 ms: das Bild einen Platz später im Takt).

/** Weiter (ms) liegt die Medien-Uhr nur nach einer Schleife oder einem Sprung neben dem Bild */
export const UHR_NEBEN_MAX_MS = 1000

/** Was die Rechnung vom Video braucht (ein HTMLVideoElement – im Test ein einfaches Objekt) */
export type VideoUhr = Pick<HTMLVideoElement, 'paused' | 'seeking' | 'playbackRate' | 'currentTime'>

/**
 * Wanduhr (ms), zu der die Uhr des Videos `v` beim Bild mit der Medienzeit `medienzeit` (s) stand.
 * currentTime gilt für jetzt: Chromium liest die Uhr beim ersten Zugriff seit dem letzten
 * Microtask neu. Steht das Video, sucht es oder liegt die Uhr weit neben dem Bild (Schleife,
 * Sprung): null – dann gilt die Wanduhr des Zeichnens.
 */
export function kennungNachMedienUhr(
  v: VideoUhr,
  medienzeit: number,
  jetztMs: number = Date.now()
): number | null {
  if (v.paused || v.seeking || !(v.playbackRate > 0)) return null
  const neben = ((v.currentTime - medienzeit) * 1000) / v.playbackRate
  if (!Number.isFinite(neben) || Math.abs(neben) > UHR_NEBEN_MAX_MS) return null
  return jetztMs - neben
}
