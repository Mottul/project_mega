// Der Stand aus den echten Diensten: Was sie melden, muss bei „Wirklich beenden?“ und beim
// Wachhalten ankommen. Nichts geht ins Netz – der ATEM läuft im Probebetrieb oder als Attrappe, der
// NovaStar-Prozessor ist ein Server auf 127.0.0.1, OSC bekommt einen nachgebauten Socket.

import { EventEmitter } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer, type AddressInfo, type Socket } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AtemMeldungen, AtemVerbindung } from '../atem/atemVerbindung'

const userData = mkdtempSync(join(tmpdir(), 'mottulbox-laufend-'))

/** Der zuletzt angelegte UDP-Socket: `sendeFehler` lässt das nächste Senden scheitern */
let udp: EventEmitter
let sendeFehler: Error | null = null

vi.mock('electron', () => ({
  app: { getPath: () => userData, isPackaged: false, on: () => {} },
  BrowserWindow: { getAllWindows: () => [] },
  screen: {},
  shell: {},
  powerMonitor: { on: () => {} }
}))
vi.mock('../log', () => ({ logLine: () => {} }))
vi.mock('node:dgram', () => ({
  default: {
    createSocket: () => {
      udp = Object.assign(new EventEmitter(), {
        send: (_d: Buffer, _port: number, _host: string, fertig: (e: Error | null) => void) =>
          fertig(sendeFehler),
        bind: (_port: number, fertig: () => void) => fertig(),
        close: () => {}
      })
      return udp
    }
  }
}))

/** Meldungen der nachgebauten Verbindung zum Mischer: Der Test entscheidet, wann sie abreißt */
let mischer: AtemMeldungen
vi.mock('../atem/atemVerbindung', () => ({
  echteVerbindung: (_host: string, m: AtemMeldungen): AtemVerbindung => {
    mischer = m
    return {
      start: async () => {},
      stopp: async () => {},
      befehl: async () => {},
      protokollBekannt: () => true
    }
  }
}))

const { laufendes, laufendStand } = await import('./laufend')
const { wachBedarf } = await import('../energie/wachBedarf')
const { atemTrennen, atemVerbinden } = await import('../atem/atemService')
const { novastarConnect, novastarDisconnect } = await import('../novastar/novastarService')
const { disposeOsc, oscSend, oscSetConfig } = await import('../osc/oscService')
const { encodeOsc } = await import('../osc/oscCodec')

const MINUTE = 60_000
/** Jeder Test hat seinen eigenen Tag: Was im einen zuletzt lief, zählt im nächsten nicht mehr */
let tag = new Date('2026-12-24T20:00:00Z').getTime()
/** Minuten seit Beginn des Tests. Nur die Uhr ist gestellt – Zeitgeber und Netz laufen echt */
const uhr = (minuten: number): void => {
  vi.setSystemTime(tag + minuten * MINUTE)
}

beforeEach(() => {
  tag += 24 * 60 * MINUTE
  vi.useFakeTimers({ toFake: ['Date'] })
  uhr(0)
  sendeFehler = null
})
afterEach(async () => {
  await atemTrennen()
  novastarDisconnect()
  oscSetConfig({ feedbackEnabled: false })
  vi.useRealTimers()
})
afterAll(() => {
  disposeOsc()
  rmSync(userData, { recursive: true, force: true })
})

/** Genau diese Zeilen, und der Rechner bleibt genau dann wach, wenn es welche gibt */
function erwarte(zeilen: string[], bedarf: 'rechner' | 'bildschirm' = 'rechner'): void {
  expect(laufendes()).toEqual(zeilen)
  expect(wachBedarf(laufendStand())).toBe(zeilen.length ? bedarf : null)
}
/** Beim ATEM bleibt auch der Bildschirm an (B58) */
const erwarteAtem = (zeile: string): void => erwarte([zeile], 'bildschirm')

describe('Verbundene Geräte zählen als „läuft“ (F26)', () => {
  it('ohne Verbindung: nichts, der Rechner darf schlafen', () => {
    erwarte([])
  })

  it('ATEM im Probebetrieb: Eintrag da, der Bildschirm bleibt an – nach „Trennen“ wieder nicht', async () => {
    await atemVerbinden({ simulator: 'mini' })
    await vi.waitFor(() => erwarteAtem('ATEM-Steuerung verbunden (Probebetrieb)'))
    await atemTrennen()
    erwarte([])
  })

  it('ATEM am Gerät: erst mit der Antwort des Mischers, nicht schon beim Verbinden', async () => {
    await atemVerbinden({ host: '127.0.0.1' })
    erwarte([])
    mischer.verbunden()
    erwarteAtem('ATEM-Steuerung verbunden')
  })

  it('Reißt die Verbindung zum ATEM ab, bleibt der Bildschirm noch zehn Minuten an: So lange kann die App sie wieder aufbauen', async () => {
    const verloren = 'ATEM-Steuerung: Verbindung verloren, wird wieder aufgebaut'
    await atemVerbinden({ host: '127.0.0.1' })
    mischer.verbunden()
    uhr(90)
    mischer.verloren()
    erwarteAtem(verloren)
    uhr(99)
    erwarteAtem(verloren)
    // Der Mischer ist aus, die Show vorbei – die Nacht über wach bliebe der Rechner sonst
    uhr(100)
    erwarte([])
    // Kommt er doch zurück, zählt er wieder
    mischer.verbunden()
    erwarteAtem('ATEM-Steuerung verbunden')
  })

  it('NovaStar-Prozessor: solange die Verbindung steht', async () => {
    const offen: Socket[] = []
    const prozessor = createServer((s) => offen.push(s))
    await new Promise<void>((fertig) => prozessor.listen(0, '127.0.0.1', fertig))
    try {
      await novastarConnect('127.0.0.1', (prozessor.address() as AddressInfo).port)
      erwarte(['NovaStar-Steuerung verbunden'])
      await vi.waitFor(() => expect(offen).toHaveLength(1))
      offen[0].destroy()
      await vi.waitFor(() => erwarte([]))
    } finally {
      prozessor.close()
    }
  })

  it('OSC kennt keine Verbindung: zehn Minuten nach der letzten Nachricht, hinaus oder herein', () => {
    const benutzt = ['OSC-Steuerung: Nachrichten in den letzten zehn Minuten']
    // Zuhören allein zählt nicht: Der Empfang ist oft dauernd eingeschaltet
    oscSetConfig({ feedbackEnabled: true })
    const empfang = udp
    erwarte([])

    oscSend({ address: '/play', args: [] })
    erwarte(benutzt)
    uhr(9.9)
    erwarte(benutzt)
    uhr(10)
    erwarte([])

    empfang.emit('message', encodeOsc({ address: '/fader', args: [] }))
    erwarte(benutzt)
  })

  it('OSC: Was nicht hinausging oder kein OSC ist, zählt nicht', () => {
    oscSetConfig({ feedbackEnabled: true })
    udp.emit('message', Buffer.from('kein OSC'))
    sendeFehler = new Error('Netz weg')
    oscSend({ address: '/play', args: [] })
    erwarte([])
  })
})
