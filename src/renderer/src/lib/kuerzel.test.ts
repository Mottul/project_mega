import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { tasteZuAktion } from '@renderer/tools/atem-control/tastatur'
import { HOTKEYS } from '@renderer/tools/jingle-player/hotkeys'
import { KUERZEL, kuerzelVon, kuerzelZeilen, tastenText, TASTEN } from './kuerzel'

const TOOLS = join(__dirname, '../tools')
const alleTasten = (id: string): string[] => kuerzelVon(id).flatMap((k) => [...k.tasten])

describe('Liste der Tastenkürzel (B20)', () => {
  it('jedes Kürzel ist je Bereich eindeutig, jeder Bereich kommt einmal vor', () => {
    for (const g of KUERZEL) {
      const tasten = alleTasten(g.id).map((t) => tastenText(t, false))
      expect(new Set(tasten).size, g.id).toBe(tasten.length)
    }
    expect(new Set(KUERZEL.map((g) => g.id)).size).toBe(KUERZEL.length)
  })

  it('was überall gilt, belegt kein Werkzeug anders – außer Esc', () => {
    const ueberall = alleTasten('app').filter((t) => t !== 'Esc')
    for (const g of KUERZEL.filter((x) => x.id !== 'app')) {
      expect(
        alleTasten(g.id).filter((t) => ueberall.includes(t)),
        g.id
      ).toEqual([])
    }
  })

  it('der Ausgang der Kundenansicht steht darin', () => {
    expect(alleTasten('app').map((t) => tastenText(t, false))).toContain('Strg+Umschalt+K')
  })

  it('am Mac mit den Zeichen des Mac; die Kundenansicht verlässt auch dort Ctrl, nicht Cmd', () => {
    expect(tastenText(TASTEN.suche, true)).toBe('⌘K')
    expect(tastenText(TASTEN.speichernUnter, true)).toBe('⌘⇧S')
    expect(tastenText(TASTEN.speichernUnter, false)).toBe('Strg+Umschalt+S')
    expect(tastenText(TASTEN.kundenansichtEnde, true)).toBe('⌃⇧K')
  })

  it('als Zeilen für ein ⓘ', () => {
    expect(kuerzelZeilen('video-player').split('\n')[0]).toBe('Leertaste / K: Play/Pause')
  })
})

describe('Die Liste passt zu dem, was die Werkzeuge auswerten', () => {
  it('Video-Player: genau die Tasten aus usePlayback und dem Ausgabefenster', () => {
    const quelle =
      readFileSync(join(TOOLS, 'video-player/usePlayback.ts'), 'utf8') +
      readFileSync(join(TOOLS, 'video-player/PlayerOutput.tsx'), 'utf8')
    const code = [...quelle.matchAll(/(?:case|e\.key ===) '([^']+)'/g)].map((m) => m[1])
    const NAME: Record<string, string> = {
      ' ': 'Leertaste',
      ArrowLeft: '←',
      ArrowRight: '→',
      ArrowUp: '↑',
      ArrowDown: '↓',
      Home: 'Pos1'
    }
    expect([...new Set(code.map((k) => NAME[k] ?? k.toUpperCase()))].sort()).toEqual(
      alleTasten('video-player').sort()
    )
  })

  it('Jingle-Player: Anfang und Ende der beiden Reihen', () => {
    expect(alleTasten('jingle-player').slice(0, 2)).toEqual(['1–9', 'Q–P'])
    expect(HOTKEYS).toHaveLength(19)
  })

  it('ATEM-Steuerung: jede Taste tut, was dasteht', () => {
    const aktion = (code: string, shiftKey = false): string | undefined =>
      tasteZuAktion({
        code,
        shiftKey,
        ctrlKey: false,
        altKey: false,
        metaKey: false,
        repeat: false
      })?.art
    expect(kuerzelVon('atem-control').map((k) => [k.tasten[0], k.wirkung.toLowerCase()])).toEqual([
      ['1–9', aktion('Digit1')],
      ['Umschalt+1–9', aktion('Digit9', true)],
      ['Leertaste', aktion('Space')],
      ['Eingabe', aktion('Enter')]
    ])
  })

  it('ein Werkzeug, das auf Tasten im ganzen Fenster hört, steht in der Liste', () => {
    // Nur Esc zum Schließen eines Dialogs oder Menüs – das steht unter „Überall“
    const NUR_ESC = ['led-wall', 'mini-manual', 'netscan', 'osc-control']
    const hoert = readdirSync(TOOLS, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .filter((d) =>
        readdirSync(join(TOOLS, d.name), { recursive: true, encoding: 'utf8' })
          .filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.'))
          .some((f) =>
            readFileSync(join(TOOLS, d.name, f), 'utf8').includes("addEventListener('keydown'")
          )
      )
      .map((d) => d.name)
    expect(hoert.filter((id) => !NUR_ESC.includes(id) && kuerzelVon(id).length === 0)).toEqual([])
  })
})
