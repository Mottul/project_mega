// Gleichlauf der Vorschau, die nur mitzeigt: Ist ihr Fenster minimiert oder verdeckt, hält Chromium
// ihr stummes Video an, und zurück im Bild liefe es um genau diese Zeit versetzt weiter – mit jedem
// Mal mehr. Hier steht, wohin sie springen muss. Rein, damit es sich testen lässt.

/** Stelle, die die treibende Engine zuletzt gemeldet hat */
export interface Meldung {
  positionSec: number
  /** wann sie hier ankam (performance.now()) */
  ms: number
  /** zu welchem Titel sie gehört */
  seekSeq: number
}

/** So weit (s) darf die stumme Vorschau danebenliegen – ein Sprung ruckelt, das fiele mehr auf */
const TOLERANZ_STUMM = 0.5
/** Ist sie zu hören (neben NDI und Stream), knackst ein Sprung: erst, wenn es wirklich stört */
const TOLERANZ_HOERBAR = 2
/** Ältere Meldungen (ms) sagen nicht mehr, wo ein laufendes Video steht – die nächste kommt gleich */
const MELDUNG_GILT_MS = 1000

/** Stelle, an die das Video springen muss, oder `null`, wenn es passt (oder niemand es weiß) */
export function nachziehen(
  video: { currentTime: number; duration: number; loop: boolean; muted: boolean },
  meldung: Meldung | null,
  state: { playing: boolean; seekSeq: number },
  jetztMs: number
): number | null {
  if (!meldung || meldung.seekSeq !== state.seekSeq || !Number.isFinite(video.duration)) return null
  const alterMs = state.playing ? jetztMs - meldung.ms : 0
  if (alterMs > MELDUNG_GILT_MS) return null
  const dauer = video.duration
  let soll = meldung.positionSec + alterMs / 1000
  let daneben = Math.abs(soll - video.currentTime)
  if (video.loop && dauer > 0) {
    // In der Schleife liegen Ende und Anfang nebeneinander
    soll %= dauer
    daneben = Math.abs(soll - video.currentTime)
    daneben = Math.min(daneben, dauer - daneben)
  } else soll = Math.min(soll, dauer)
  return daneben > (video.muted ? TOLERANZ_STUMM : TOLERANZ_HOERBAR) ? soll : null
}
