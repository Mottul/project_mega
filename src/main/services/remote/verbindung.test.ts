import { runInNewContext } from 'node:vm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CONN_SCRIPT } from './remotePwa'

// Der Verbindungs-Baustein der Steuerseiten läuft im Browser. Hier läuft er in einer kleinen
// Nachbildung: <html>, Punkte, EventSource und XMLHttpRequest zum Fernsteuern, die Uhr von
// vitest – so lassen sich Abriss, Wartezeit und Neuaufbau auf die Millisekunde prüfen.

class FakeEventSource {
  static alle: FakeEventSource[] = []
  readyState = 0
  geschlossen = false
  onopen: (() => void) | null = null
  onerror: (() => void) | null = null
  onmessage: ((e: { data: string }) => void) | null = null
  constructor(public url: string) {
    FakeEventSource.alle.push(this)
  }
  close(): void {
    this.readyState = 2
    this.geschlossen = true
  }
  oeffnen(): void {
    this.readyState = 1
    this.onopen?.()
  }
  senden(m: unknown): void {
    this.onmessage?.({ data: JSON.stringify(m) })
  }
  /** Netzfehler (EventSource versucht es selbst wieder) oder Abweisung (readyState 2). */
  scheitern(abgewiesen = false): void {
    this.readyState = abgewiesen ? 2 : 0
    this.onerror?.()
  }
}

class FakeXhr {
  static alle: FakeXhr[] = []
  status = 0
  responseText = ''
  timeout = 0
  url = ''
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  ontimeout: (() => void) | null = null
  open(_methode: string, url: string): void {
    this.url = url
  }
  send(): void {
    FakeXhr.alle.push(this)
  }
  antworten(status: number, text: string): void {
    this.status = status
    this.responseText = text
    this.onload?.()
  }
}

interface Optionen {
  staleMs?: number
  onState?: (s: unknown) => void
  onMessage?: (m: unknown) => void
  onOpen?: (wieder: boolean) => void
}

/** Startet den Baustein; `eventSource: false` spielt einen alten Fernseher ohne EventSource. */
function starten(opts: Optionen = {}, { eventSource = true } = {}) {
  const html = { className: 'pwa' }
  const punkt = {
    title: '',
    attrs: {} as Record<string, string>,
    setAttribute(k: string, v: string) {
      this.attrs[k] = v
    }
  }
  const fenster: Record<string, unknown> = {
    document: { documentElement: html, querySelectorAll: () => [punkt] },
    XMLHttpRequest: FakeXhr,
    setInterval,
    setTimeout,
    Date
  }
  fenster.window = fenster
  if (eventSource) fenster.EventSource = FakeEventSource
  runInNewContext(CONN_SCRIPT.replace(/^<script>|<\/script>$/g, ''), fenster)
  const verbinden = fenster.mbVerbindung as (o: Record<string, unknown>) => void
  verbinden({ events: 'api/events', state: 'api/state', ...opts })
  const klassen = (): string[] => html.className.split(' ')
  return {
    offline: () => klassen().includes('mb-offline'),
    online: () => klassen().includes('mb-online'),
    klassen,
    punkt,
    strom: () => FakeEventSource.alle[FakeEventSource.alle.length - 1]
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  FakeEventSource.alle = []
  FakeXhr.alle = []
})
afterEach(() => {
  vi.useRealTimers()
})

describe('Verbindungs-Baustein der Steuerseiten', () => {
  it('kommt keine Verbindung zustande: nach 2 s Banner, vorher nicht (kein Flackern)', () => {
    const s = starten()
    s.strom().scheitern()
    vi.advanceTimersByTime(1500)
    expect(s.offline()).toBe(false)
    vi.advanceTimersByTime(1000)
    expect(s.offline()).toBe(true)
    expect(s.online()).toBe(false)
    expect(s.punkt.title).toBe('Verbindung zur Mottulbox: getrennt')
    // Klassen der Seite (Web-App, Fernsteuer-App) bleiben stehen
    expect(s.klassen()).toContain('pwa')
  })

  it('Verbindung steht: Punkt grün, der Zustand geht an onState, alles andere an onMessage', () => {
    const zustaende: unknown[] = []
    const nachrichten: unknown[] = []
    const s = starten({
      onState: (z) => zustaende.push(z),
      onMessage: (m) => nachrichten.push(m)
    })
    s.strom().oeffnen()
    expect(s.online()).toBe(true)
    expect(s.punkt.title).toBe('Verbindung zur Mottulbox: besteht')
    expect(s.punkt.attrs['aria-label']).toBe('Verbindung zur Mottulbox: besteht')
    s.strom().senden({ type: 'state', payload: { a: 1 } })
    s.strom().senden({ type: 'tick', payload: { t: 2 } })
    expect(zustaende).toEqual([{ a: 1 }])
    expect(nachrichten).toEqual([{ type: 'tick', payload: { t: 2 } }])
  })

  it('Abriss und Rückkehr: Banner nach 2 s, danach weg; onOpen meldet die Rückkehr', () => {
    const offen: boolean[] = []
    const s = starten({ onOpen: (wieder) => offen.push(wieder) })
    s.strom().oeffnen()
    s.strom().scheitern()
    expect(s.online()).toBe(false)
    vi.advanceTimersByTime(2500)
    expect(s.offline()).toBe(true)
    // EventSource verbindet nach einem Netzfehler selbst neu – derselbe Strom öffnet wieder
    s.strom().oeffnen()
    expect(s.offline()).toBe(false)
    expect(s.online()).toBe(true)
    expect(offen).toEqual([false, true])
    expect(FakeEventSource.alle).toHaveLength(1)
  })

  it('abgewiesener Strom (HTTP-Fehler, fremde Antwort) wird alle 3 s neu aufgebaut', () => {
    const s = starten()
    s.strom().scheitern(true)
    vi.advanceTimersByTime(3500)
    expect(FakeEventSource.alle).toHaveLength(2)
    expect(FakeEventSource.alle[0].geschlossen).toBe(true)
    expect(s.offline()).toBe(true)
    // wieder an: der neue Strom öffnet, Banner weg
    s.strom().oeffnen()
    expect(s.offline()).toBe(false)
  })

  it('mit staleMs: ein Strom, der schweigt, gilt als tot und wird neu aufgebaut', () => {
    const s = starten({ staleMs: 3000 })
    s.strom().oeffnen()
    // Lebenszeichen jede Sekunde halten ihn am Leben
    for (let i = 0; i < 5; i++) {
      vi.advanceTimersByTime(1000)
      s.strom().senden({ type: 'tick', payload: {} })
    }
    expect(FakeEventSource.alle).toHaveLength(1)
    expect(s.online()).toBe(true)
    // ab jetzt Stille (halboffene Verbindung): nach gut 3 s neu aufgebaut, nach 2 s mehr Banner
    vi.advanceTimersByTime(3500)
    expect(FakeEventSource.alle).toHaveLength(2)
    expect(s.online()).toBe(false)
    expect(s.offline()).toBe(false)
    vi.advanceTimersByTime(2000)
    expect(s.offline()).toBe(true)
  })

  it('ein ping hält den Strom am Leben und geht an niemanden weiter', () => {
    const gemeldet: unknown[] = []
    const s = starten({
      staleMs: 3000,
      onState: (z) => gemeldet.push(z),
      onMessage: (m) => gemeldet.push(m)
    })
    s.strom().oeffnen()
    for (let i = 0; i < 10; i++) {
      vi.advanceTimersByTime(1000)
      s.strom().senden({ type: 'ping' })
    }
    expect(s.online()).toBe(true)
    expect(FakeEventSource.alle).toHaveLength(1)
    expect(gemeldet).toEqual([])
  })

  it('ohne staleMs bleibt ein stiller Strom verbunden (die Seite prüft das Lebenszeichen nicht)', () => {
    const s = starten()
    s.strom().oeffnen()
    vi.advanceTimersByTime(60_000)
    expect(s.online()).toBe(true)
    expect(FakeEventSource.alle).toHaveLength(1)
  })

  it('ohne EventSource: Zustand jede Sekunde über api/state, Fehler zeigen das Banner', () => {
    const zustaende: unknown[] = []
    const s = starten({ onState: (z) => zustaende.push(z) }, { eventSource: false })
    expect(FakeXhr.alle).toHaveLength(1)
    expect(FakeXhr.alle[0].url).toBe('api/state')
    FakeXhr.alle[0].antworten(200, '{"x":1}')
    expect(zustaende).toEqual([{ x: 1 }])
    expect(s.online()).toBe(true)
    vi.advanceTimersByTime(1000)
    expect(FakeXhr.alle).toHaveLength(2)
    FakeXhr.alle[1].antworten(404, 'not found')
    vi.advanceTimersByTime(2000)
    expect(s.offline()).toBe(true)
    // nach 2 s der nächste Versuch; gelingt er, ist das Banner weg
    expect(FakeXhr.alle).toHaveLength(3)
    FakeXhr.alle[2].antworten(200, '{"x":2}')
    expect(s.offline()).toBe(false)
    expect(zustaende).toEqual([{ x: 1 }, { x: 2 }])
  })
})
