import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TimerCommand, TimerSegment } from '@shared/types'
import {
  applyTimerCommand,
  disposeTimer,
  getTimerState,
  restoreTimerSetup,
  sanitizeTimerSetup,
  setTimerSetupSink,
  setTimerSinks
} from './stageTimer'

const seg = (id: string, durationSec: number): TimerSegment => ({
  id,
  speaker: '',
  title: id,
  durationSec
})
const st = getTimerState

// Der Timer-Zustand ist ein Modul-Singleton -> vor jedem Test auf eine bekannte
// Basis zurücksetzen (es gibt keinen kompletten Reset-Export).
beforeEach(() => {
  setTimerSinks(
    () => {},
    () => {}
  )
  applyTimerCommand({ type: 'setEndBehavior', behavior: 'overtime' })
  applyTimerCommand({ type: 'setThresholds', warnSec: 120, alertSec: 60 })
  applyTimerCommand({ type: 'clearMessage' })
  applyTimerCommand({ type: 'setSegments', segments: [] })
})
afterEach(() => {
  disposeTimer()
  vi.useRealTimers()
})

describe('stageTimer – Befehlslogik', () => {
  it('setSegments rundet/klemmt Dauer und setzt den ersten Abschnitt', () => {
    applyTimerCommand({ type: 'setSegments', segments: [seg('a', 10.6), seg('b', 0)] })
    expect(st().segments.map((s) => s.durationSec)).toEqual([11, 1]) // gerundet, min 1
    expect(st().current).toBe(0)
    expect(st().remainingSec).toBe(11)
    expect(st().running).toBe(false)
  })

  it('setSegments behält die Restzeit, wenn der laufende Abschnitt (id) bleibt', () => {
    applyTimerCommand({ type: 'setSegments', segments: [seg('a', 100)] })
    applyTimerCommand({ type: 'adjust', deltaSec: -40 })
    expect(st().remainingSec).toBe(60)
    // Neue Liste mit derselben id 'a' -> Restzeit NICHT zurücksetzen.
    applyTimerCommand({ type: 'setSegments', segments: [seg('a', 100), seg('b', 30)] })
    expect(st().current).toBe(0)
    expect(st().remainingSec).toBe(60)
  })

  it('start/pause/toggle schalten „läuft" korrekt', () => {
    applyTimerCommand({ type: 'setSegments', segments: [seg('a', 60)] })
    applyTimerCommand({ type: 'start' })
    expect(st().running).toBe(true)
    applyTimerCommand({ type: 'toggle' })
    expect(st().running).toBe(false)
    applyTimerCommand({ type: 'toggle' })
    expect(st().running).toBe(true)
    applyTimerCommand({ type: 'pause' })
    expect(st().running).toBe(false)
  })

  it('next/prev/goto wechseln Abschnitt + setzen die Restzeit; Ränder sind No-ops', () => {
    applyTimerCommand({ type: 'setSegments', segments: [seg('a', 60), seg('b', 30), seg('c', 90)] })
    applyTimerCommand({ type: 'next' })
    expect(st().current).toBe(1)
    expect(st().remainingSec).toBe(30)
    applyTimerCommand({ type: 'goto', index: 2 })
    expect(st().current).toBe(2)
    expect(st().remainingSec).toBe(90)
    applyTimerCommand({ type: 'next' }) // über das Ende hinaus -> No-op
    expect(st().current).toBe(2)
    applyTimerCommand({ type: 'goto', index: 99 }) // außerhalb -> No-op
    expect(st().current).toBe(2)
  })

  it('reset/resetAll/adjust wirken auf die Restzeit', () => {
    applyTimerCommand({ type: 'setSegments', segments: [seg('a', 60), seg('b', 30)] })
    applyTimerCommand({ type: 'next' }) // -> b, 30
    applyTimerCommand({ type: 'adjust', deltaSec: -5 })
    expect(st().remainingSec).toBe(25)
    applyTimerCommand({ type: 'reset' }) // aktuellen Abschnitt voll
    expect(st().remainingSec).toBe(30)
    applyTimerCommand({ type: 'resetAll' }) // zurück zum ersten, gestoppt
    expect(st().current).toBe(0)
    expect(st().remainingSec).toBe(60)
    expect(st().running).toBe(false)
  })

  it('setThresholds klemmt Alarm <= Warnung', () => {
    applyTimerCommand({ type: 'setThresholds', warnSec: 30, alertSec: 90 })
    expect(st().warnSec).toBe(30)
    expect(st().alertSec).toBe(30)
  })

  it('message setzt eine aufsteigende seq, clearMessage löscht', () => {
    applyTimerCommand({ type: 'message', text: 'Bitte zum Ende kommen', flash: true })
    const first = st().message
    expect(first?.text).toBe('Bitte zum Ende kommen')
    applyTimerCommand({ type: 'message', text: 'Zeit!', flash: false })
    expect(st().message!.seq).toBeGreaterThan(first!.seq)
    applyTimerCommand({ type: 'clearMessage' })
    expect(st().message).toBeNull()
  })
})

describe('stageTimer – Ablauf (Wanduhr-Tick)', () => {
  it('zählt herunter und stoppt bei 0 (endBehavior „stop")', () => {
    vi.useFakeTimers()
    applyTimerCommand({ type: 'setEndBehavior', behavior: 'stop' })
    applyTimerCommand({ type: 'setSegments', segments: [seg('a', 2)] })
    applyTimerCommand({ type: 'start' })
    vi.advanceTimersByTime(1000)
    expect(st().remainingSec).toBeCloseTo(1, 1)
    vi.advanceTimersByTime(1500) // über 0 hinaus
    expect(st().remainingSec).toBe(0)
    expect(st().running).toBe(false)
  })

  it('springt bei 0 zum nächsten Abschnitt (endBehavior „next")', () => {
    vi.useFakeTimers()
    applyTimerCommand({ type: 'setEndBehavior', behavior: 'next' })
    applyTimerCommand({ type: 'setSegments', segments: [seg('a', 1), seg('b', 50)] })
    applyTimerCommand({ type: 'start' })
    vi.advanceTimersByTime(1300)
    expect(st().current).toBe(1)
    expect(st().remainingSec).toBeCloseTo(50, 0)
    expect(st().running).toBe(true)
  })

  it('läuft bei „overtime" ins Minus weiter', () => {
    vi.useFakeTimers()
    applyTimerCommand({ type: 'setEndBehavior', behavior: 'overtime' })
    applyTimerCommand({ type: 'setSegments', segments: [seg('a', 1)] })
    applyTimerCommand({ type: 'start' })
    vi.advanceTimersByTime(2000)
    expect(st().remainingSec).toBeLessThan(0)
    expect(st().running).toBe(true)
  })
})

// „pausiert“ zeigt auf der Bühne das Schild PAUSE: Es darf nur stehen, solange eine Zeit, die
// lief, angehalten ist – nie bei einem Abschnitt, der bereitsteht.
describe('stageTimer – Pause', () => {
  const pausiert = (): boolean => st().pausiert

  it('pause setzt „pausiert“ nur, wenn die Zeit lief', () => {
    applyTimerCommand({ type: 'setSegments', segments: [seg('a', 60)] })
    applyTimerCommand({ type: 'pause' }) // steht bereit, lief nie
    expect(pausiert()).toBe(false)
    applyTimerCommand({ type: 'start' })
    applyTimerCommand({ type: 'pause' })
    expect(pausiert()).toBe(true)
    expect(st().running).toBe(false)
    applyTimerCommand({ type: 'pause' }) // zweimal Pause bleibt Pause
    expect(pausiert()).toBe(true)
  })

  it('start und toggle heben die Pause auf, toggle pausiert auch', () => {
    applyTimerCommand({ type: 'setSegments', segments: [seg('a', 60)] })
    applyTimerCommand({ type: 'start' })
    applyTimerCommand({ type: 'pause' })
    applyTimerCommand({ type: 'start' })
    expect(pausiert()).toBe(false)
    applyTimerCommand({ type: 'toggle' }) // läuft -> Pause
    expect(pausiert()).toBe(true)
    applyTimerCommand({ type: 'toggle' }) // Pause -> läuft
    expect(pausiert()).toBe(false)
    expect(st().running).toBe(true)
  })

  it('ein Abschnittswechsel (next, prev, goto) hebt die Pause auf, der neue steht bereit', () => {
    applyTimerCommand({ type: 'setSegments', segments: [seg('a', 60), seg('b', 30), seg('c', 90)] })
    for (const cmd of [{ type: 'next' }, { type: 'prev' }, { type: 'goto', index: 2 }] as const) {
      applyTimerCommand({ type: 'start' })
      applyTimerCommand({ type: 'pause' })
      applyTimerCommand(cmd)
      expect(pausiert(), cmd.type).toBe(false)
      expect(st().running, cmd.type).toBe(false)
    }
    // über das Ende hinaus ist kein Wechsel: die Pause bleibt
    applyTimerCommand({ type: 'start' })
    applyTimerCommand({ type: 'pause' })
    applyTimerCommand({ type: 'next' })
    expect(st().current).toBe(2)
    expect(pausiert()).toBe(true)
  })

  it('reset und resetAll heben die Pause auf, die Zeit steht voll bereit', () => {
    applyTimerCommand({ type: 'setSegments', segments: [seg('a', 60), seg('b', 30)] })
    applyTimerCommand({ type: 'start' })
    applyTimerCommand({ type: 'adjust', deltaSec: -10 })
    applyTimerCommand({ type: 'pause' })
    applyTimerCommand({ type: 'reset' })
    expect(pausiert()).toBe(false)
    expect(st().running).toBe(false)
    expect(st().remainingSec).toBe(60)
    applyTimerCommand({ type: 'start' })
    applyTimerCommand({ type: 'pause' })
    applyTimerCommand({ type: 'resetAll' })
    expect(pausiert()).toBe(false)
  })

  it('setSegments: bleibt der Abschnitt, bleibt die Pause; ohne Abschnitte ist sie weg', () => {
    applyTimerCommand({ type: 'setSegments', segments: [seg('a', 60)] })
    applyTimerCommand({ type: 'start' })
    applyTimerCommand({ type: 'pause' })
    applyTimerCommand({ type: 'setSegments', segments: [seg('a', 60), seg('b', 30)] })
    expect(pausiert()).toBe(true) // derselbe Abschnitt, nur ein weiterer dazu
    applyTimerCommand({ type: 'setSegments', segments: [seg('b', 30)] })
    expect(pausiert()).toBe(false) // laufender Abschnitt entfernt: neuer steht bereit
    applyTimerCommand({ type: 'start' })
    applyTimerCommand({ type: 'pause' })
    applyTimerCommand({ type: 'setSegments', segments: [] })
    expect(pausiert()).toBe(false)
    expect(st().current).toBe(-1)
  })

  it('am Ende („stop“ und „next“) steht kein Schild, und ein Pausieren danach setzt keins', () => {
    vi.useFakeTimers()
    applyTimerCommand({ type: 'setEndBehavior', behavior: 'stop' })
    applyTimerCommand({ type: 'setSegments', segments: [seg('a', 1)] })
    applyTimerCommand({ type: 'start' })
    vi.advanceTimersByTime(1500)
    expect(st().running).toBe(false)
    expect(pausiert()).toBe(false)
    applyTimerCommand({ type: 'pause' }) // bei 0 angehalten: keine Pause
    expect(pausiert()).toBe(false)

    applyTimerCommand({ type: 'setEndBehavior', behavior: 'next' })
    applyTimerCommand({ type: 'setSegments', segments: [seg('x', 1), seg('y', 1)] })
    applyTimerCommand({ type: 'start' })
    vi.advanceTimersByTime(1300) // x -> y, läuft weiter
    expect(st().current).toBe(1)
    expect(pausiert()).toBe(false)
    vi.advanceTimersByTime(1300) // y war der letzte: steht bei 0
    expect(st().running).toBe(false)
    expect(pausiert()).toBe(false)
  })

  it('ein wiederhergestellter Ablauf ist nie pausiert', () => {
    applyTimerCommand({ type: 'setSegments', segments: [seg('a', 60)] })
    applyTimerCommand({ type: 'start' })
    applyTimerCommand({ type: 'pause' })
    restoreTimerSetup({ segments: [seg('eins', 120)] })
    expect(pausiert()).toBe(false)
    expect(st().running).toBe(false)
  })
})

// Steht ein Abschnitt noch unberührt bereit, gilt eine neue Dauer sofort – „Start“ zählte sonst ab
// der alten (B50). In jeder anderen Lage bleibt die Zeit, die auf der Bühne steht.
describe('stageTimer – Dauer ändern', () => {
  const dauer = (durationSec: number): void =>
    applyTimerCommand({ type: 'setSegments', segments: [seg('a', durationSec), seg('b', 30)] })

  it('ein frischer Abschnitt startet mit der geänderten Dauer', () => {
    dauer(600)
    dauer(300)
    expect(st().remainingSec).toBe(300)
    applyTimerCommand({ type: 'start' })
    expect(st().running).toBe(true)
    expect(st().remainingSec).toBe(300)
  })

  it.each<[string, TimerCommand[]]>([
    [
      '„Abschnitt von vorn“ in der Pause',
      [{ type: 'start' }, { type: 'adjust', deltaSec: -100 }, { type: 'pause' }, { type: 'reset' }]
    ],
    ['„Stopp“', [{ type: 'start' }, { type: 'adjust', deltaSec: -100 }, { type: 'resetAll' }]],
    ['einem Sprung zum nächsten und zurück', [{ type: 'next' }, { type: 'prev' }]],
    [
      '„+1 min“ und „−1 min“',
      [
        { type: 'adjust', deltaSec: 60 },
        { type: 'adjust', deltaSec: -60 }
      ]
    ]
  ])('nach %s steht er wieder voll bereit: Die neue Dauer gilt sofort', (_, befehle) => {
    dauer(600)
    befehle.forEach(applyTimerCommand)
    expect(st()).toMatchObject({ current: 0, running: false, pausiert: false, remainingSec: 600 })
    dauer(300)
    expect(st().remainingSec).toBe(300)
  })

  it('ein gemerkter Ablauf steht nach dem Start der App ebenso bereit', () => {
    restoreTimerSetup({ segments: [seg('a', 600), seg('b', 30)] })
    dauer(300)
    expect(st().remainingSec).toBe(300)
  })

  it('umsortiert im selben Befehl: es gilt die Dauer des Abschnitts, nicht die des Platzes', () => {
    dauer(600)
    applyTimerCommand({ type: 'setSegments', segments: [seg('b', 30), seg('a', 300)] })
    expect(st().current).toBe(1)
    expect(st().remainingSec).toBe(300)
  })

  it('läuft er, bleibt die Restzeit – auch vor dem ersten Takt, solange sie noch voll ist', () => {
    vi.useFakeTimers()
    dauer(600)
    applyTimerCommand({ type: 'start' })
    dauer(300)
    expect(st().remainingSec).toBe(600)
    vi.advanceTimersByTime(2000)
    dauer(1200)
    expect(st().remainingSec).toBeCloseTo(598, 1)
    expect(st().running).toBe(true)
  })

  it('pausiert er, bleibt die Restzeit – auch, wenn sie noch voll ist', () => {
    dauer(600)
    applyTimerCommand({ type: 'start' })
    applyTimerCommand({ type: 'pause' })
    expect(st().remainingSec).toBe(600)
    dauer(300)
    expect(st().remainingSec).toBe(600)
    expect(st().pausiert).toBe(true)
  })

  it('eine vor dem Start verstellte Zeit bleibt („+1 min“)', () => {
    dauer(600)
    applyTimerCommand({ type: 'adjust', deltaSec: 60 })
    dauer(300)
    expect(st().remainingSec).toBe(660)
  })

  it('bei 0:00 angehalten bleibt 0:00 stehen', () => {
    vi.useFakeTimers()
    applyTimerCommand({ type: 'setEndBehavior', behavior: 'stop' })
    dauer(1)
    applyTimerCommand({ type: 'start' })
    vi.advanceTimersByTime(1500)
    expect(st()).toMatchObject({ running: false, remainingSec: 0 })
    dauer(300)
    expect(st().remainingSec).toBe(0)
  })

  it('die Dauer eines anderen Abschnitts ändert die Zeit des bereitstehenden nicht', () => {
    dauer(600)
    applyTimerCommand({ type: 'setSegments', segments: [seg('a', 600), seg('b', 900)] })
    expect(st().remainingSec).toBe(600)
    applyTimerCommand({ type: 'next' })
    expect(st().remainingSec).toBe(900)
  })
})

describe('Stage-Timer – Ablauf merken', () => {
  afterEach(() => setTimerSetupSink(() => {}))

  it('meldet Ablauf-Änderungen, nicht aber den Laufzustand', () => {
    const seen: string[] = []
    setTimerSetupSink((setup) => seen.push(setup.segments.map((x) => x.id).join(',')))
    applyTimerCommand({ type: 'setSegments', segments: [seg('a', 60), seg('b', 30)] })
    applyTimerCommand({ type: 'start' })
    applyTimerCommand({ type: 'adjust', deltaSec: 60 })
    applyTimerCommand({ type: 'pause' })
    applyTimerCommand({ type: 'setThresholds', warnSec: 90, alertSec: 30 })
    expect(seen).toEqual(['a,b', 'a,b'])
  })

  it('Überzieh-Blinken abschaltbar und gemerkt', () => {
    const seen: boolean[] = []
    setTimerSetupSink((setup) => seen.push(setup.overtimeFlash))
    applyTimerCommand({ type: 'setOvertimeFlash', flash: false })
    expect(st().overtimeFlash).toBe(false)
    applyTimerCommand({ type: 'setOvertimeFlash', flash: true })
    expect(seen).toEqual([false, true])
  })

  it('prüft gespeicherte Abläufe und übernimmt alte Felder', () => {
    const setup = sanitizeTimerSetup({
      segments: [
        { id: 'x', label: 'Begrüßung', durationSec: 300 },
        { id: 'y', speaker: 'Anna', title: 'Keynote', durationSec: 1200.4 },
        { id: 'kaputt', durationSec: 0 },
        'Unsinn'
      ],
      warnSec: 60,
      alertSec: 120,
      endBehavior: 'explodieren',
      displayMode: 'clock',
      clockShowDate: false,
      overtimeFlash: 'ja'
    })
    expect(setup?.segments).toEqual([
      { id: 'x', speaker: '', title: 'Begrüßung', durationSec: 300 },
      { id: 'y', speaker: 'Anna', title: 'Keynote', durationSec: 1200 }
    ])
    expect(setup).toMatchObject({
      warnSec: 60,
      alertSec: 60, // nie über der Warnschwelle
      endBehavior: 'overtime',
      displayMode: 'clock',
      clockShowDate: false,
      clockShowSeconds: true,
      overtimeFlash: true // Unsinn -> Vorgabe
    })
    expect(sanitizeTimerSetup(null)).toBeNull()
  })

  it('stellt einen gemerkten Ablauf gestoppt am ersten Abschnitt wieder her', () => {
    applyTimerCommand({ type: 'setSegments', segments: [seg('alt', 10)] })
    applyTimerCommand({ type: 'start' })
    restoreTimerSetup({
      segments: [seg('eins', 120), seg('zwei', 60)],
      warnSec: 30,
      alertSec: 10,
      endBehavior: 'stop',
      displayMode: 'timer',
      showClockInTimer: false,
      clockShowSeconds: true,
      clockShowDate: true,
      overtimeFlash: false
    })
    expect(st()).toMatchObject({
      overtimeFlash: false,
      running: false,
      current: 0,
      remainingSec: 120,
      warnSec: 30,
      endBehavior: 'stop',
      showClockInTimer: false
    })
    expect(st().segments.map((x) => x.id)).toEqual(['eins', 'zwei'])
  })
})
