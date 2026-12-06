import { describe, expect, it, vi } from 'vitest'

// remoteHttp loggt über log.ts -> zieht `electron` (app.getPath) herein.
vi.mock('electron', () => ({
  app: { getPath: () => '/tmp', isPackaged: false }
}))

const { parseTimerCommand, handleTimerRemote } = await import('./timerRemoteServer')
import type { IncomingMessage, ServerResponse } from 'node:http'
const parse = (v: unknown): ReturnType<typeof parseTimerCommand> =>
  parseTimerCommand(JSON.stringify(v))

describe('Timer-Fernsteuerung – Befehlsprüfung', () => {
  it('lässt Bedienbefehle durch', () => {
    for (const type of ['start', 'pause', 'toggle', 'reset', 'resetAll', 'next', 'prev']) {
      expect(parse({ type, extra: 1 })).toEqual({ type })
    }
    expect(parse({ type: 'goto', index: 2 })).toEqual({ type: 'goto', index: 2 })
    expect(parse({ type: 'setDisplayMode', mode: 'clock' })).toEqual({
      type: 'setDisplayMode',
      mode: 'clock'
    })
    expect(parse({ type: 'clearMessage' })).toEqual({ type: 'clearMessage' })
  })

  it('begrenzt Korrekturen und Nachrichten', () => {
    expect(parse({ type: 'adjust', deltaSec: 60.4 })).toEqual({ type: 'adjust', deltaSec: 60 })
    expect(parse({ type: 'adjust', deltaSec: 1e9 })).toEqual({ type: 'adjust', deltaSec: 3600 })
    expect(parse({ type: 'message', text: '  Hallo  ', flash: 'ja' })).toEqual({
      type: 'message',
      text: 'Hallo',
      flash: false
    })
    const long = parse({ type: 'message', text: 'x'.repeat(500), flash: true })
    expect(long).toEqual({ type: 'message', text: 'x'.repeat(200), flash: true })
  })

  it('verwirft ungültige oder am Handy nicht erlaubte Befehle', () => {
    expect(parseTimerCommand('kein json')).toBeNull()
    expect(parse(null)).toBeNull()
    expect(parse({ type: 'goto', index: -1 })).toBeNull()
    expect(parse({ type: 'goto', index: 1.5 })).toBeNull()
    expect(parse({ type: 'adjust', deltaSec: 'viel' })).toBeNull()
    expect(parse({ type: 'message', text: '   ' })).toBeNull()
    expect(parse({ type: 'setDisplayMode', mode: 'disco' })).toBeNull()
    // Abschnitte/Schwellen werden nur am Rechner bearbeitet
    expect(parse({ type: 'setSegments', segments: [] })).toBeNull()
    expect(parse({ type: 'setThresholds', warnSec: 1, alertSec: 1 })).toBeNull()
  })
})

// Minimaler Request/Response-Ersatz: hält Status, Kopf und Inhalt fest
function call(url: string): { status: number; type: string; body: string; location: string } {
  const out = { status: 0, type: '', body: '', location: '' }
  const res = {
    writeHead(status: number, headers?: Record<string, string>) {
      out.status = status
      out.type = headers?.['Content-Type'] ?? ''
      out.location = headers?.Location ?? ''
      return res
    },
    setHeader(name: string, value: string) {
      if (name.toLowerCase() === 'content-type') out.type = value
    },
    end(body?: string) {
      out.body = body ?? ''
      if (!out.status) out.status = 200
    }
  }
  handleTimerRemote(
    { url, method: 'GET', headers: {} } as unknown as IncomingMessage,
    res as unknown as ServerResponse
  )
  return out
}

describe('Timer-Fernsteuerung – Bühnen-Anzeige im Browser', () => {
  it('liefert die Anzeigeseite mit relativen API-Pfaden (läuft auch unter /timer/)', () => {
    const r = call('/anzeige')
    expect(r.status).toBe(200)
    expect(r.type).toContain('text/html')
    expect(r.body).toContain("events:'api/events'")
    expect(r.body).toContain("state:'api/state'")
    expect(r.body).toContain("'api/time'")
    expect(r.body).not.toMatch(/['"]\/api\//) // nie absolut
    // reine Anzeige: schickt keine Befehle
    expect(r.body).not.toContain('api/command')
  })

  it('enthält gültige Skripte und das Schild PAUSE in der Kopfzeile', () => {
    const r = call('/anzeige')
    // Template-Literale verschlucken Backslashes still – hier fiele ein kaputtes Skript auf.
    // Zwei Skripte: der Verbindungs-Baustein (remotePwa.ts) und die Anzeige selbst
    const skripte = [...r.body.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1])
    expect(skripte).toHaveLength(2)
    for (const js of skripte) expect(() => new Function(js)).not.toThrow()
    expect(r.body).toMatch(/<div id="head">.*<span id="pause">PAUSE<\/span>.*<\/div>/)
    expect(r.body).toContain("el('head').className=S.pausiert?'paused':''")
  })

  it('mit Schrägstrich: relative Umleitung (sonst zeigten die API-Pfade ins Leere)', () => {
    const r = call('/anzeige/')
    expect(r.status).toBe(301)
    expect(r.location).toBe('../anzeige')
    // auch unter der Fernsteuer-App (/timer/anzeige/) landet sie richtig
    expect(new URL(r.location, 'http://h:8090/timer/anzeige/').pathname).toBe('/timer/anzeige')
    expect(new URL(r.location, 'http://h:8092/anzeige/').pathname).toBe('/anzeige')
  })

  it('nennt Uhrzeit und Zeitzone des Rechners', () => {
    const before = Date.now()
    const r = call('/api/time')
    const { now, tz } = JSON.parse(r.body) as { now: number; tz: number }
    expect(now).toBeGreaterThanOrEqual(before)
    expect(now).toBeLessThanOrEqual(Date.now())
    expect(tz).toBe(-new Date().getTimezoneOffset() || 0) // UTC: -0 kommt als 0 an
  })
})
