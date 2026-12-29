// Wiedergabe-Logik, die main und Fenster teilen: Wer schaltet die Playlist weiter (B60)? Was als
// Nächstes kommt (nextIndex), prüfen playerState.test.ts und video-player/layout.test.ts.
import { describe, expect, it } from 'vitest'
import { treiber, vorschauGebraucht } from './player'

describe('treiber: genau einer zählt und schaltet weiter', () => {
  const wer = (outputOpen: boolean, ndiActive: boolean, streamActive: boolean): string =>
    treiber({ outputOpen, ndiActive, streamActive })

  it('das Ausgabefenster vor allen anderen', () => {
    expect(wer(true, false, false)).toBe('ausgabe')
    expect(wer(true, true, true)).toBe('ausgabe')
  })

  it('sonst der Spiegel, sobald NDI oder der Stream läuft – ob das Werkzeug offen ist oder nicht', () => {
    expect(wer(false, true, false)).toBe('spiegel')
    expect(wer(false, false, true)).toBe('spiegel')
    expect(wer(false, true, true)).toBe('spiegel')
  })

  it('die Vorschau nur, wenn nichts gesendet wird', () => {
    expect(wer(false, false, false)).toBe('vorschau')
  })
})

describe('vorschauGebraucht: läuft sie auch im minimierten Fenster weiter?', () => {
  const nichts = {
    playing: true,
    muted: true,
    outputOpen: false,
    ndiActive: false,
    streamActive: false
  }

  it('ja, solange sie die Playlist treibt – auch stumm', () => {
    expect(vorschauGebraucht(nichts)).toBe(true)
  })

  it('neben NDI oder Stream nur, wenn sie zu hören ist', () => {
    expect(vorschauGebraucht({ ...nichts, streamActive: true })).toBe(false)
    expect(vorschauGebraucht({ ...nichts, streamActive: true, muted: false })).toBe(true)
    expect(vorschauGebraucht({ ...nichts, ndiActive: true, muted: false })).toBe(true)
  })

  it('nein, wenn das Ausgabefenster spielt oder der Player angehalten ist', () => {
    expect(vorschauGebraucht({ ...nichts, outputOpen: true, muted: false })).toBe(false)
    expect(vorschauGebraucht({ ...nichts, playing: false })).toBe(false)
  })
})
