import { describe, expect, it } from 'vitest'
import { parsePlayerRemoteCommand } from './remoteCommand'

const parse = (v: unknown): ReturnType<typeof parsePlayerRemoteCommand> =>
  parsePlayerRemoteCommand(JSON.stringify(v))
const ID = '3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b'

describe('Player-Fernsteuerung – Befehlsprüfung', () => {
  it('lässt die Befehle der Steuerseite durch, nur mit erwarteten Feldern', () => {
    for (const type of ['play', 'pause', 'toggle', 'next', 'prev']) {
      expect(parse({ type, extra: 1 })).toEqual({ type })
    }
    expect(parse({ type: 'goto', index: 3 })).toEqual({ type: 'goto', index: 3 })
    expect(parse({ type: 'remove', index: 0 })).toEqual({ type: 'remove', index: 0 })
    expect(parse({ type: 'move', from: 2, to: 0 })).toEqual({ type: 'move', from: 2, to: 0 })
    expect(parse({ type: 'add', mediaIds: [ID] })).toEqual({ type: 'add', mediaIds: [ID] })
    expect(parse({ type: 'add', mediaIds: [ID], at: 1 })).toEqual({
      type: 'add',
      mediaIds: [ID],
      at: 1
    })
    expect(parse({ type: 'replace', mediaIds: [] })).toEqual({ type: 'replace', mediaIds: [] })
    expect(parse({ type: 'setLoop', loop: 'all' })).toEqual({ type: 'setLoop', loop: 'all' })
    expect(parse({ type: 'setShuffle', shuffle: true })).toEqual({
      type: 'setShuffle',
      shuffle: true
    })
    expect(parse({ type: 'setMuted', muted: false })).toEqual({ type: 'setMuted', muted: false })
    expect(parse({ type: 'setDefaultFit', fit: 'bars' })).toEqual({
      type: 'setDefaultFit',
      fit: 'bars'
    })
    // „Unverändert“: Uploads vom Handy 1:1 übernehmen
    expect(parse({ type: 'setDefaultFit', fit: 'original' })).toEqual({
      type: 'setDefaultFit',
      fit: 'original'
    })
    expect(parse({ type: 'setTransition', transition: 'cut' })).toEqual({
      type: 'setTransition',
      transition: 'cut'
    })
  })

  it('✕ nennt das Medium, auf das getippt wurde; eigene Programme dürfen es weglassen (B40)', () => {
    const mit = { type: 'remove', index: 2, mediaId: ID }
    expect(parse({ ...mit, extra: 1 })).toEqual(mit)
    expect(parse({ type: 'remove', index: 2 })).toEqual({ type: 'remove', index: 2 })
    // unbrauchbar heißt nicht „egal welches“: dann nichts entfernen
    for (const mediaId of ['../../etc/passwd', '', 7, null, [ID]]) {
      expect(parse({ type: 'remove', index: 2, mediaId })).toBeNull()
    }
  })

  it('starten nennt Playlist und Titel; eigene Programme dürfen beides weglassen (B64)', () => {
    const start = { type: 'replace', mediaIds: [ID, ID], name: 'Gala „Süd“', index: 1 }
    expect(parse({ ...start, extra: 1 })).toEqual(start)
    // ohne brauchbaren Namen startet sie trotzdem, nur ohne ▶ am Reiter
    const { name: _name, ...ohneName } = start
    for (const name of ['', 7, null, ['Gala'], 'x'.repeat(201)]) {
      expect(parse({ ...start, name })).toEqual(ohneName)
    }
    // ein unbrauchbarer Platz heißt nicht „von vorn“: dann nichts starten
    for (const index of [-1, 1.5, '1', null]) expect(parse({ ...start, index })).toBeNull()
    // den Namen der laufenden ändert nur der Rechner
    expect(parse({ type: 'setPlaylistName', name: 'Gala' })).toBeNull()
  })

  it('begrenzt Zahlenwerte auf sinnvolle Bereiche', () => {
    expect(parse({ type: 'seek', positionSec: -5 })).toEqual({ type: 'seek', positionSec: 0 })
    expect(parse({ type: 'seek', positionSec: 1e12 })).toEqual({
      type: 'seek',
      positionSec: 86_400
    })
    expect(parse({ type: 'setVolume', volume: 7 })).toEqual({ type: 'setVolume', volume: 1 })
    expect(parse({ type: 'setImageDuration', seconds: 0.2 })).toEqual({
      type: 'setImageDuration',
      seconds: 1
    })
    expect(parse({ type: 'setTransition', transition: 'crossfade', transitionMs: 99999 })).toEqual({
      type: 'setTransition',
      transition: 'crossfade',
      transitionMs: 5000
    })
  })

  it('verwirft falsche Typen und unbekannte Werte', () => {
    expect(parse({ type: 'goto', index: -1 })).toBeNull()
    expect(parse({ type: 'goto', index: 1.5 })).toBeNull()
    expect(parse({ type: 'goto', index: '2' })).toBeNull()
    expect(parse({ type: 'seek', positionSec: 'NaN' })).toBeNull()
    expect(parse({ type: 'move', from: 1 })).toBeNull()
    expect(parse({ type: 'add', mediaIds: 'abc' })).toBeNull()
    expect(parse({ type: 'add', mediaIds: ['../../etc/passwd'] })).toBeNull()
    expect(parse({ type: 'add', mediaIds: Array(1001).fill(ID) })).toBeNull()
    expect(parse({ type: 'setLoop', loop: 'forever' })).toBeNull()
    expect(parse({ type: 'setDefaultFit', fit: 'zoom' })).toBeNull()
    expect(parse({ type: 'setShuffle', shuffle: 'yes' })).toBeNull()
    expect(parse({ type: 'setTransition', transition: 'wipe' })).toBeNull()
  })

  it('behält Desktop-Befehle dem Rechner vor', () => {
    expect(parse({ type: 'setIdleMedia', url: 'file:///etc/hosts', kind: 'image' })).toBeNull()
    expect(parse({ type: 'setIdlePattern', pattern: 'off' })).toBeNull()
    expect(parse({ type: 'ended' })).toBeNull()
    expect(parse({ type: 'clear' })).toBeNull()
    expect(parsePlayerRemoteCommand('kein json')).toBeNull()
    expect(parse(null)).toBeNull()
    expect(parse([{ type: 'play' }])).toBeNull()
  })
})
