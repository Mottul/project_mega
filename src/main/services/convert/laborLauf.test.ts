import { describe, expect, it } from 'vitest'
import { laborLauf } from './laborLauf'

const node = (skript: string, timeout?: number): Buffer =>
  laborLauf(process.execPath, ['-e', skript], { timeout })

describe('laborLauf', () => {
  it('liefert, was das Programm ausgibt', () => {
    expect(node('process.stdout.write("fertig")', 20_000).toString()).toBe('fertig')
  })

  it('beendet ein Programm, das hängt, und nennt den Aufruf', () => {
    expect(() => node('setInterval(() => {}, 1000)', 500)).toThrow(
      /hängt \(nach 0\.5 s beendet\): -e setInterval/
    )
  })

  it('ein gewöhnlicher Fehler bleibt, wie er ist', () => {
    expect(() => node('process.exit(3)', 20_000)).toThrow(/Command failed/)
  })
})
