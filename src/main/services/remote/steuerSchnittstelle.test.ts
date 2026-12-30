// „Steuern aus eigenen Programmen“ in docs/FERNSTEUERUNG.md (F4): Jeder Befehl, den eine
// Fernsteuerung annimmt, steht dort mit einem Beispiel, das wirklich gilt – und keiner zu viel.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({
  app: { getPath: () => '', getName: () => 'Mottulbox', on: () => {}, isPackaged: false },
  BrowserWindow: { getAllWindows: () => [] },
  ipcMain: { handle: () => {}, on: () => {} },
  screen: {},
  protocol: {}
}))

import { parseJingleCommand } from '../jingle/jingleRemoteServer'
import { parseOscCommand } from '../osc/oscRemoteServer'
import { parsePlayerRemoteCommand } from '../player/remoteCommand'
import { parseTimerCommand } from '../timer/timerRemoteServer'

const WURZEL = join(__dirname, '../../../..')
const doku = readFileSync(join(WURZEL, 'docs/FERNSTEUERUNG.md'), 'utf8').replace(/\r/g, '')

/** Beispiele aus der Tabelle eines Werkzeugs; „…“ steht für eine Kennung */
function beispiele(titel: string): string[] {
  const teil = doku.split(`\n### ${titel} (`)[1]?.split(/\n##/)[0] ?? ''
  return [...teil.matchAll(/^\| `(\{.*?\})` \|/gm)].map((m) => m[1].replaceAll('…', 'abc-1'))
}

/** Namen, die der Prüfer kennt: die `case` seiner Funktion */
function imCode(datei: string, funktion: string): string[] {
  const quelle = readFileSync(join(WURZEL, 'src/main/services', datei), 'utf8')
  const rumpf = quelle.split(`function ${funktion}(`)[1]?.split(/\r?\n\}/)[0] ?? ''
  return [...rumpf.matchAll(/case '(\w+)':/g)].map((m) => m[1])
}

const WERKZEUGE: [string, string, string, 'type' | 'kind', (body: string) => object | null][] = [
  [
    'Video-Player',
    'player/remoteCommand.ts',
    'parsePlayerRemoteCommand',
    'type',
    parsePlayerRemoteCommand
  ],
  [
    'Jingle-Player',
    'jingle/jingleRemoteServer.ts',
    'parseJingleCommand',
    'type',
    parseJingleCommand
  ],
  ['OSC-Steuerung', 'osc/oscRemoteServer.ts', 'parseOscCommand', 'kind', parseOscCommand],
  ['Stage-Timer', 'timer/timerRemoteServer.ts', 'parseTimerCommand', 'type', parseTimerCommand]
]

describe('docs/FERNSTEUERUNG.md und die Prüfer der Befehle', () => {
  it.each(WERKZEUGE)('%s: dieselben Befehle', (titel, datei, funktion, feld) => {
    const namen = beispiele(titel).map((b) => (JSON.parse(b) as Record<string, string>)[feld])
    expect(namen.length).toBeGreaterThan(0)
    expect(namen.sort()).toEqual(imCode(datei, funktion).sort())
  })

  it.each(WERKZEUGE)(
    '%s: Jedes Beispiel kommt mit allen Feldern durch',
    (titel, _d, _f, _k, pruefe) => {
      for (const b of beispiele(titel)) expect(pruefe(b), b).toEqual(JSON.parse(b))
    }
  )
})
