// Texte der Leiste „Jetzt live“ (F25), rein und getestet (liveText.test.ts): was Video-Player und
// Stage-Timer gerade zeigen, und die Rückfrage vor „Beenden“. Die Worte wie in ihren Werkzeugen.

import type { LiveAusgabe } from '@shared/live'
import { currentItem } from '@shared/player'
import type { ChooseOptions, PlayerState, StageTimerState } from '@shared/types'
import { fmtTimer } from '@renderer/tools/stage-timer/format'
import { fmtTime } from '@renderer/tools/video-player/format'

/** Getrennt, weil bei wenig Platz nur der Titel gekürzt wird – die Zeit bleibt immer lesbar */
export interface LiveWas {
  titel: string
  zeit: string | null
}

export function playerWas(s: PlayerState): LiveWas {
  const medium = currentItem(s)
  if (!medium) {
    return { titel: s.playlist.length > 0 ? 'Nichts ausgewählt' : 'Playlist leer', zeit: null }
  }
  if (!s.playing) return { titel: medium.title, zeit: 'angehalten' }
  // Wie lange ein Bild steht, meldet erst die Ausgabe – bis dahin ist die Dauer 0
  const rest = Math.ceil(Math.max(0, s.durationSec - s.positionSec))
  return { titel: medium.title, zeit: s.durationSec > 0 ? `noch ${fmtTime(rest)}` : null }
}

export function timerWas(s: StageTimerState): LiveWas {
  if (s.displayMode === 'clock') return { titel: 'Uhr', zeit: null }
  const abschnitt = s.segments[s.current]
  if (!abschnitt) return { titel: 'Kein Abschnitt', zeit: null }
  const rest = s.remainingSec
  return {
    titel: abschnitt.title || abschnitt.speaker || `Abschnitt ${s.current + 1}`,
    zeit:
      rest < 0
        ? `${fmtTimer(-rest)} überzogen`
        : `${s.running ? 'noch' : 'angehalten bei'} ${fmtTimer(rest)}`
  }
}

/** Was endet, und was dann zu sehen oder zu hören ist */
function frageUndFolge({ id, name, wohin, was }: LiveAusgabe): [string, string] {
  if (id === 'testton:ton') return ['Testton beenden?', 'Er hört sofort auf.']
  if (id === 'jingle:ton') return ['Laufende Jingles beenden?', 'Sie blenden aus.']
  if (wohin === 'NDI') {
    return [`NDI vom ${name} beenden?`, 'Die Quelle verschwindet aus dem Netz.']
  }
  if (wohin === 'Stream') return [`Stream vom ${name} beenden?`, `Im Moment: ${was}.`]
  if (wohin === 'Fenster') {
    return [`${name} im Fenster beenden?`, 'Das Ausgabefenster schließt sich.']
  }
  return [`${name} auf ${wohin} beenden?`, 'Dort ist dann wieder der Desktop zu sehen.']
}

/**
 * Rückfrage vor „Beenden“ (Wunsch vom 26. Dezember 2026: „besser einmal nachfragen und nicht sofort
 * schließen“). Vorgewählt ist „Abbrechen“, wie bei „Wirklich beenden?“. Kein `danger`: Sonst
 * sperrte der geplante Show-Modus (F28) die Frage, und gerade in der Show muss sie gehen.
 */
export function beendenFrage(a: LiveAusgabe): ChooseOptions {
  const [message, folge] = frageUndFolge(a)
  return {
    message,
    detail: a.danach ? `${folge} ${a.danach}` : folge,
    buttons: ['Beenden', 'Abbrechen'],
    defaultId: 1,
    cancelId: 1
  }
}
