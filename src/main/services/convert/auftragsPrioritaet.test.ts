import { describe, expect, it } from 'vitest'
import type { LaufendStand } from '../beenden/laufendText'
import { AUFTRAG_THREADS_LIVE, auftragsPrioritaet, mitWenigThreads } from './auftragsPrioritaet'

const ruhig: LaufendStand = {
  player: { ausgabe: false, spielt: false, ndi: false, stream: false },
  timer: { ausgabe: false, laeuft: false, ndi: false, stream: false },
  testbild: false,
  auftraege: 0,
  vorschau: false,
  fernsteuerung: {},
  renderer: []
}

describe('Priorität der Aufträge – ffmpeg steht zurück, solange etwas live hinausgeht (ST9)', () => {
  it('nichts live: normal, auch wenn Aufträge laufen, der Player im Werkzeug spielt oder der Timer läuft', () => {
    for (const s of [
      ruhig,
      { ...ruhig, auftraege: 3, vorschau: true },
      { ...ruhig, player: { ...ruhig.player, spielt: true } },
      { ...ruhig, timer: { ...ruhig.timer, laeuft: true } },
      { ...ruhig, fernsteuerung: { remote: 2 }, renderer: ['testton' as const] }
    ]) {
      expect(auftragsPrioritaet(s)).toEqual({ niedrig: false, grund: [] })
    }
  })

  it('Stream, NDI oder ein Ausgabefenster: niedrig, mit Grund fürs Protokoll', () => {
    const faelle: [Partial<LaufendStand>, string][] = [
      [{ player: { ...ruhig.player, stream: true } }, 'Video-Player: Stream fürs Heimnetz'],
      [{ player: { ...ruhig.player, ndi: true } }, 'Video-Player: NDI'],
      // auch pausiert: Das nächste Video soll sofort und ohne Ruckeln starten
      [{ player: { ...ruhig.player, ausgabe: true } }, 'Video-Player: Ausgabe'],
      [{ timer: { ...ruhig.timer, stream: true } }, 'Stage-Timer: Stream fürs Heimnetz'],
      [{ timer: { ...ruhig.timer, ndi: true } }, 'Stage-Timer: NDI'],
      [{ timer: { ...ruhig.timer, ausgabe: true } }, 'Stage-Timer: Ausgabe'],
      [{ testbild: true }, 'Testbild-Ausgabe']
    ]
    for (const [teil, grund] of faelle) {
      expect(auftragsPrioritaet({ ...ruhig, ...teil }), grund).toEqual({
        niedrig: true,
        grund: [grund]
      })
    }
  })

  it('mehreres zugleich: alle Gründe in fester Reihenfolge (wie am 6.12.: Player-Stream und NDI)', () => {
    const lage = auftragsPrioritaet({
      ...ruhig,
      player: { ausgabe: false, spielt: true, ndi: true, stream: true },
      timer: { ausgabe: false, laeuft: true, ndi: true, stream: true },
      auftraege: 1
    })
    expect(lage.niedrig).toBe(true)
    expect(lage.grund).toEqual([
      'Video-Player: Stream fürs Heimnetz',
      'Video-Player: NDI',
      'Stage-Timer: Stream fürs Heimnetz',
      'Stage-Timer: NDI'
    ])
  })
})

describe('wenige Threads für Aufträge, die während einer Ausgabe beginnen (ST9)', () => {
  it('Decoder je Eingang, Filter einzeln, Encoder vor der Ausgabe', () => {
    const args = ['-hide_banner', '-nostdin', '-i', 'C:/a.mp4', '-vf', 'scale=1920:1080']
    args.push('-c:v', 'h264_nvenc', '-progress', 'pipe:1', '-y', 'C:/b.mp4')
    expect(mitWenigThreads(args, 2)).toEqual([
      '-hide_banner',
      '-nostdin',
      ...['-filter_threads', '1', '-filter_complex_threads', '1'],
      ...['-threads', '2', '-i', 'C:/a.mp4'],
      ...['-vf', 'scale=1920:1080', '-c:v', 'h264_nvenc', '-progress', 'pipe:1', '-y'],
      ...['-threads', '2', 'C:/b.mp4']
    ])
  })

  it('mehrere Eingänge (Video-Generator, Testbild): jeder bekommt die Grenze', () => {
    const args = [
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      'liste.txt',
      '-i',
      'mix.wav',
      '-f',
      'null',
      '-'
    ]
    const out = mitWenigThreads(args)
    expect(out.filter((a) => a === '-threads')).toHaveLength(3)
    expect(out.slice(out.indexOf('liste.txt') + 1, out.indexOf('mix.wav') + 1)).toEqual([
      '-threads',
      String(AUFTRAG_THREADS_LIVE),
      '-i',
      'mix.wav'
    ])
    // die Ausgabe „-“ (Messlauf) bleibt das letzte Argument
    expect(out.slice(-3)).toEqual(['-threads', String(AUFTRAG_THREADS_LIVE), '-'])
  })

  it('ohne Eingang (nur -version o. ä.) unverändert', () => {
    expect(mitWenigThreads(['-hide_banner', '-version'])).toEqual(['-hide_banner', '-version'])
  })
})
