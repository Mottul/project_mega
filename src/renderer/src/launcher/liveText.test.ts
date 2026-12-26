import { describe, expect, it } from 'vitest'
import type { LiveAusgabe } from '@shared/live'
import { EMPTY_PLAYER_STATE } from '@shared/player'
import type { MediaItem, PlayerState, StageTimerState } from '@shared/types'
import { beendenFrage, playerWas, timerWas } from './liveText'

const medium = (title: string): MediaItem => ({ id: title, title, kind: 'video' }) as MediaItem
const player = (s: Partial<PlayerState>): PlayerState => ({
  ...EMPTY_PLAYER_STATE,
  playlist: [medium('Opener'), medium('Foto')],
  index: 0,
  playing: true,
  ...s
})
const timer = (s: Partial<StageTimerState>): StageTimerState =>
  ({
    segments: [
      { id: 'a', speaker: 'Redner A', title: 'Begrüßung', durationSec: 900 },
      { id: 'b', speaker: 'Redner B', title: '', durationSec: 300 },
      { id: 'c', speaker: '', title: '', durationSec: 300 }
    ],
    current: 0,
    running: true,
    remainingSec: 754,
    displayMode: 'timer',
    ...s
  }) as StageTimerState

describe('Was der Player zeigt', () => {
  it('Titel und Restzeit, aufgerundet wie auf der Bühne: 0:00 erst, wenn nichts mehr läuft', () => {
    expect(playerWas(player({ positionSec: 18.4, durationSec: 60 }))).toEqual({
      titel: 'Opener',
      zeit: 'noch 0:42'
    })
    expect(playerWas(player({ positionSec: 59.9, durationSec: 60 })).zeit).toBe('noch 0:01')
    expect(playerWas(player({ positionSec: 60.2, durationSec: 60 })).zeit).toBe('noch 0:00')
  })

  it('Dauer noch unbekannt (Bild, eben gestartet): nur der Titel', () => {
    expect(playerWas(player({ index: 1, durationSec: 0 }))).toEqual({ titel: 'Foto', zeit: null })
  })

  it('angehalten, nichts ausgewählt und leer sagt er so', () => {
    expect(playerWas(player({ playing: false, durationSec: 60 })).zeit).toBe('angehalten')
    expect(playerWas(player({ index: -1 })).titel).toBe('Nichts ausgewählt')
    expect(playerWas(player({ index: -1, playlist: [] })).titel).toBe('Playlist leer')
  })
})

describe('Was der Timer zeigt', () => {
  it('Abschnitt und Restzeit, überzogen und angehalten', () => {
    expect(timerWas(timer({}))).toEqual({ titel: 'Begrüßung', zeit: 'noch 12:34' })
    expect(timerWas(timer({ remainingSec: -12 })).zeit).toBe('0:12 überzogen')
    expect(timerWas(timer({ running: false })).zeit).toBe('angehalten bei 12:34')
  })

  it('ohne Titel der Redner, sonst die Nummer; als Uhr und ohne Abschnitt keine Zeit', () => {
    expect(timerWas(timer({ current: 1 })).titel).toBe('Redner B')
    expect(timerWas(timer({ current: 2 })).titel).toBe('Abschnitt 3')
    expect(timerWas(timer({ displayMode: 'clock' }))).toEqual({ titel: 'Uhr', zeit: null })
    expect(timerWas(timer({ current: -1 }))).toEqual({ titel: 'Kein Abschnitt', zeit: null })
  })
})

describe('Rückfrage vor „Beenden“', () => {
  const PLAYER = { werkzeug: 'video-player', name: 'Video-Player', was: null, danach: null }
  const TIMER = { werkzeug: 'stage-timer', name: 'Stage-Timer', was: null, danach: null }
  const text = (a: LiveAusgabe): string => {
    const f = beendenFrage(a)
    return `${f.message} ${f.detail}`
  }

  it('nennt genau die Ausgabe und was dann dort zu sehen ist', () => {
    expect(text({ ...PLAYER, id: 'player:ausgabe', wohin: 'Monitor 2' })).toBe(
      'Video-Player auf Monitor 2 beenden? Dort ist dann wieder der Desktop zu sehen.'
    )
    expect(text({ ...PLAYER, id: 'player:ausgabe', wohin: 'Fenster' })).toBe(
      'Video-Player im Fenster beenden? Das Ausgabefenster schließt sich.'
    )
    expect(text({ ...TIMER, id: 'timer:ndi', wohin: 'NDI' })).toBe(
      'NDI vom Stage-Timer beenden? Die Quelle verschwindet aus dem Netz.'
    )
    const stream = { ...PLAYER, id: 'player:stream', wohin: 'Stream', was: '2 Geräte schauen zu' }
    expect(text(stream as LiveAusgabe)).toBe(
      'Stream vom Video-Player beenden? Im Moment: 2 Geräte schauen zu.'
    )
  })

  it('sagt dazu, was mit dem Ablauf ist – das weiß der main', () => {
    const a: LiveAusgabe = { ...TIMER, id: 'timer:ausgabe', wohin: 'Monitor 3' }
    expect(text({ ...a, danach: 'Der Timer läuft weiter.' })).toBe(
      'Stage-Timer auf Monitor 3 beenden? Dort ist dann wieder der Desktop zu sehen. ' +
        'Der Timer läuft weiter.'
    )
  })

  it('fragt beim Ton nach dem Ton, nicht nach dem Werkzeug', () => {
    const ton = {
      werkzeug: 'tone-generator',
      name: 'Testton',
      wohin: 'Ton',
      was: 'läuft',
      danach: null
    }
    expect(text({ ...ton, id: 'testton:ton' })).toBe('Testton beenden? Er hört sofort auf.')
    expect(text({ ...ton, id: 'jingle:ton' })).toBe('Laufende Jingles beenden? Sie blenden aus.')
  })

  it('vorgewählt ist „Abbrechen“: Enter und Esc lassen alles, wie es ist', () => {
    const f = beendenFrage({ ...PLAYER, id: 'player:ausgabe', wohin: 'Monitor 2' })
    expect(f.buttons).toEqual(['Beenden', 'Abbrechen'])
    expect([f.defaultId, f.cancelId]).toEqual([1, 1])
    // der Show-Modus (F28) sperrt Fragen mit `danger`
    expect(f.danger).toBeUndefined()
  })
})
