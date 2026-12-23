import { EventEmitter } from 'node:events'
import { createServer, request, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { freierPort, holen, leitung, schicken, type Leitung } from './testLeitung'

const { kurz, mitKurzenGrenzen } = await vi.hoisted(() => import('./testGrenzen'))
vi.mock('node:http', async (original) => mitKurzenGrenzen(await original()))
// remoteHttp loggt über log.ts -> zieht `electron` (app.getPath) herein.
vi.mock('electron', () => ({
  app: { getPath: () => '/tmp', isPackaged: false }
}))

const {
  createRemoteHost,
  createSnapshotServer,
  nurEigeneHerkunft,
  readBody,
  safeHandler,
  sendJson,
  verbundeneGeraete,
  zuEndeLassen
} = await import('./remoteHttp')

describe('readBody – Befehl vom Handy lesen', () => {
  /** Schickt `teile` als einzelne Blöcke (ohne Content-Length) und liefert, was readBody liest */
  async function lies(teile: Buffer[], maxBytes?: number): Promise<string> {
    let gelesen = ''
    const http = createServer((req, res) => {
      void readBody(req, maxBytes).then((body) => {
        gelesen = body
        res.end('ok')
      })
    })
    await new Promise<void>((r) => http.listen(0, '127.0.0.1', r))
    const port = (http.address() as AddressInfo).port
    try {
      await new Promise<void>((resolve, reject) => {
        const req = request(
          { host: '127.0.0.1', port, path: '/api/command', method: 'POST' },
          (res) => {
            res.resume()
            res.on('end', resolve)
          }
        )
        req.on('error', reject)
        // jeder Teil mit Abstand: so kommen sie beim Server sicher als eigene Blöcke an
        teile.forEach((teil, i) => {
          setTimeout(() => (i === teile.length - 1 ? req.end(teil) : req.write(teil)), i * 30)
        })
      })
    } finally {
      await new Promise((r) => http.close(r))
    }
    return gelesen
  }

  it('setzt einen Umlaut wieder zusammen, der auf der Grenze zweier Blöcke liegt', async () => {
    const ganz = Buffer.from('{"type":"message","text":"Bühne frei"}', 'utf8')
    // „ü“ sind zwei Bytes (C3 BC) – mitten hindurch teilen
    const schnitt = ganz.indexOf(0xc3) + 1
    expect(ganz[schnitt]).toBe(0xbc)
    const text = await lies([ganz.subarray(0, schnitt), ganz.subarray(schnitt)])
    expect(text).toBe('{"type":"message","text":"Bühne frei"}')
  })

  it('auch ein Zeichen aus vier Bytes, über drei Blöcke verteilt', async () => {
    const ganz = Buffer.from('a🎬b', 'utf8')
    const text = await lies([ganz.subarray(0, 2), ganz.subarray(2, 4), ganz.subarray(4)])
    expect(text).toBe('a🎬b')
  })

  it('kappt an der Obergrenze, statt beliebig viel anzunehmen', async () => {
    const text = await lies([Buffer.from('x'.repeat(500)), Buffer.from('y'.repeat(500))], 600)
    expect(text).toHaveLength(600)
    expect(text.endsWith('y')).toBe(true)
  })
})

describe('nurEigeneHerkunft – der Wächter vor jedem Fernsteuer-Server', () => {
  /** Server mit Wächter; `befehle` zählt, was beim Handler ankommt */
  async function mitWaechter(
    lauf: (
      frage: (
        kopf: Record<string, string>,
        method?: string
      ) => Promise<{ status: number; text: string }>,
      port: number
    ) => Promise<void>
  ): Promise<number> {
    let befehle = 0
    const http = createServer(
      nurEigeneHerkunft('test', (_req, res) => {
        befehle++
        res.writeHead(200)
        res.end('ok')
      })
    )
    await new Promise<void>((r) => http.listen(0, '127.0.0.1', r))
    const port = (http.address() as AddressInfo).port
    // http.request statt fetch: fetch übergeht eine gesetzte Host-Kopfzeile
    const frage = (
      kopf: Record<string, string>,
      method = 'POST'
    ): Promise<{ status: number; text: string }> =>
      new Promise((resolve, reject) => {
        const req = request(
          { host: '127.0.0.1', port, path: '/api/command', method, headers: kopf },
          (res) => {
            let text = ''
            res.setEncoding('utf8')
            res.on('data', (d: string) => (text += d))
            res.on('end', () => resolve({ status: res.statusCode ?? 0, text }))
          }
        )
        req.on('error', reject)
        req.setTimeout(5_000, () => req.destroy(new Error('Zeitlimit')))
        req.end(method === 'POST' ? '{"type":"x"}' : undefined)
      })
    try {
      await lauf(frage, port)
    } finally {
      await new Promise((r) => http.close(r))
    }
    return befehle
  }

  it('weist fremde Websites mit 403 ab, bevor der Handler den Befehl sieht', async () => {
    const befehle = await mitWaechter(async (frage) => {
      for (const origin of ['http://boese.example', 'null', 'http://127.0.0.1:1']) {
        const r = await frage({ Origin: origin })
        expect(r.status, origin).toBe(403)
        expect(r.text).toContain('fremden Website')
      }
    })
    expect(befehle).toBe(0)
  })

  it('weist einen fremden Namen ab – auch beim Lesen – und sagt, welche Adresse geht', async () => {
    const befehle = await mitWaechter(async (frage, port) => {
      const r = await frage({ Host: `boese.example:${port}` }, 'GET')
      expect(r.status).toBe(403)
      expect(r.text).toContain('QR-Code')
    })
    expect(befehle).toBe(0)
  })

  it('lässt die eigene Seite und Programme ohne Origin durch', async () => {
    const befehle = await mitWaechter(async (frage, port) => {
      expect((await frage({ Origin: `http://127.0.0.1:${port}` })).status).toBe(200)
      expect((await frage({})).status).toBe(200)
      expect((await frage({}, 'GET')).status).toBe(200)
    })
    expect(befehle).toBe(3)
  })
})

describe('safeHandler', () => {
  it('beantwortet eine Anfrage mit 500, wenn der Handler wirft – statt sie hängen zu lassen', async () => {
    const http = createServer(
      safeHandler('test', (req) => {
        // wie eine Medien-Adresse mit kaputter %-Kodierung vom Handy
        decodeURIComponent(req.url ?? '')
      })
    )
    await new Promise<void>((r) => http.listen(0, '127.0.0.1', r))
    try {
      const port = (http.address() as AddressInfo).port
      const res = await fetch(`http://127.0.0.1:${port}/media/x%E0.mp4`, {
        signal: AbortSignal.timeout(5_000)
      })
      expect(res.status).toBe(500)
      // der Server läuft weiter und beantwortet auch die nächste
      const zweite = await fetch(`http://127.0.0.1:${port}/media/y%FF`, {
        signal: AbortSignal.timeout(5_000)
      })
      expect(zweite.status).toBe(500)
    } finally {
      await new Promise((r) => http.close(r))
    }
  })

  it('reicht Anfragen sonst unverändert durch', async () => {
    const http = createServer(
      safeHandler('test', (_req, res) => {
        res.writeHead(204)
        res.end()
      })
    )
    await new Promise<void>((r) => http.listen(0, '127.0.0.1', r))
    try {
      const port = (http.address() as AddressInfo).port
      expect((await fetch(`http://127.0.0.1:${port}/`)).status).toBe(204)
    } finally {
      await new Promise((r) => http.close(r))
    }
  })
})

// Paket B21: Die Seiten halten einen Strom, der 3 s schweigt, für tot (staleMs) – auch wenn der
// Browser ihn nach einem WLAN-Aussetzer noch für offen hält. Also darf kein Strom so lange schweigen.
describe('Lebenszeichen – kein Strom schweigt länger als eine Sekunde', () => {
  type Host = ReturnType<typeof createRemoteHost>
  let host: Host

  beforeEach(() => {
    vi.useFakeTimers()
    host = createRemoteHost('test')
  })
  afterEach(() => {
    host.stop()
    vi.useRealTimers()
  })

  /** Öffnet einen Strom wie ein Handy; `arten()` = Art jeder Meldung, die onmessage sähe. */
  function strom(): {
    arten: () => string[]
    leeren: () => void
    weg: () => void
    kaputt: () => void
  } {
    const req = new EventEmitter()
    let zeilen: string[] = []
    let schreiben = (d: string): boolean => {
      zeilen.push(d)
      return true
    }
    const res = { writeHead: () => res, write: (d: string) => schreiben(d), end: () => {} }
    host.openSse(req as unknown as IncomingMessage, res as unknown as ServerResponse, () => ({}))
    return {
      // Nur `data:`-Zeilen – Kommentare (`: ping`) und `retry:` sieht die Seite nicht
      arten: () =>
        zeilen
          .filter((z) => z.startsWith('data: ') && z.endsWith('\n\n'))
          .map((z) => (JSON.parse(z.slice(6)) as { type: string }).type),
      leeren: () => {
        zeilen = []
      },
      weg: () => void req.emit('close'),
      kaputt: () => {
        schreiben = () => {
          throw new Error('Verbindung weg')
        }
      }
    }
  }

  it('ein ruhiger Strom bekommt jede Sekunde eins', () => {
    const s = strom()
    expect(s.arten()).toEqual(['state'])
    s.leeren()
    vi.advanceTimersByTime(999)
    expect(s.arten()).toEqual([])
    vi.advanceTimersByTime(1)
    expect(s.arten()).toEqual(['ping'])
    vi.advanceTimersByTime(4000)
    expect(s.arten()).toEqual(['ping', 'ping', 'ping', 'ping', 'ping'])
  })

  it('ein belebter bekommt keins zusätzlich – erst wieder, wenn er eine Sekunde ruht', () => {
    const s = strom()
    s.leeren()
    // wie ein laufender Timer: fünfmal je Sekunde
    for (let i = 0; i < 20; i++) {
      vi.advanceTimersByTime(200)
      host.broadcast('tick', i)
    }
    expect(s.arten()).toEqual(Array(20).fill('tick'))
    s.leeren()
    vi.advanceTimersByTime(999)
    expect(s.arten()).toEqual([])
    vi.advanceTimersByTime(1)
    expect(s.arten()).toEqual(['ping'])
  })

  it('jeder Strom zählt für sich', () => {
    const a = strom()
    vi.advanceTimersByTime(600)
    const b = strom()
    a.leeren()
    b.leeren()
    vi.advanceTimersByTime(400)
    expect([a.arten(), b.arten()]).toEqual([['ping'], []])
    vi.advanceTimersByTime(600)
    expect([a.arten(), b.arten()]).toEqual([['ping'], ['ping']])
  })

  it('ein geschlossener bekommt keins mehr, ein kaputter hält die anderen nicht auf', () => {
    const zu = strom()
    const kaputt = strom()
    const gut = strom()
    zu.leeren()
    gut.leeren()
    zu.weg()
    kaputt.kaputt()
    vi.advanceTimersByTime(2000)
    expect(zu.arten()).toEqual([])
    expect(gut.arten()).toEqual(['ping', 'ping'])
  })

  it('nach dem Stoppen läuft keine Uhr weiter', () => {
    strom()
    strom()
    vi.advanceTimersByTime(1500)
    host.stop()
    expect(vi.getTimerCount()).toBe(0)
  })
})

// Paket B42: Ein Passwort gibt es nicht, „aus“ ist der einzige Riegel. server.close() schließt aber nur
// Verbindungen, die ruhen. Browser benutzen ihre wieder: Lud die Steuerseite beim Ausschalten noch
// Vorschaubilder, war sie 2 s später über eine davon zurück und steuerte weiter (in Chromium
// nachgestellt), während die App „aus“ zeigte. Nur ein laufender Upload darf noch fertig werden.
describe('stop() – über eine Verbindung von vorher geht nichts mehr', () => {
  /** Eingeschaltete Fernsteuerung, ein Handy daran und was von ihm durchkommt */
  async function eingeschaltet(): Promise<{
    host: ReturnType<typeof createRemoteHost>
    wiederAn: () => Promise<unknown>
    handy: Leitung
    befehl: () => Promise<Response>
    bild: () => ServerResponse | undefined
    durch: () => { befehle: number; uploads: string[]; stroeme: number; geraete: object }
  }> {
    const host = createRemoteHost('test-aus')
    const port = await freierPort()
    let befehle = 0
    let bild: ServerResponse | undefined
    const uploads: string[] = []
    const handle = (req: IncomingMessage, res: ServerResponse): void => {
      if (req.url === '/api/events') return host.openSse(req, res, () => ({}))
      if (req.url === '/bild') {
        bild = res
        return void res.write('halb')
      }
      if (req.url === '/api/upload') zuEndeLassen(req, 60_000, () => {})
      void readBody(req).then((body) => {
        if (req.url === '/api/upload') uploads.push(body)
        if (req.url === '/api/command' && body) befehle++
        sendJson(res, {})
      })
    }
    await host.start(port, handle)
    return {
      host,
      wiederAn: () => host.start(port, handle),
      handy: await leitung(port),
      befehl: () =>
        fetch(`http://127.0.0.1:${port}/api/command`, { method: 'POST', body: '{"type":"x"}' }),
      bild: () => bild,
      durch: () => ({ befehle, uploads, stroeme: host.clients.size, geraete: verbundeneGeraete() })
    }
  }
  const NICHTS = { befehle: 0, uploads: [], stroeme: 0, geraete: {} }
  const BEFEHL = schicken('/api/command', '{}')

  it.each([
    ['ein Vorschaubild ist unterwegs', holen('/bild'), ''],
    ['ein Befehl ist erst halb da', BEFEHL.slice(0, -1), '}'],
    ['der Browser hält sie nur in Reserve', '', '']
  ])('%s: kein Befehl, kein neuer Strom, kein Gerät', async (_lage, anfang, rest) => {
    const f = await eingeschaltet()
    try {
      f.handy.schreibe(anfang)
      // Der Befehl kommt später und über eine andere Verbindung: Ist er da, ist es der Anfang auch
      await f.befehl()
      expect(f.durch()).toEqual({ ...NICHTS, befehle: 1 })

      f.host.stop()
      f.bild()?.end('ganz')
      f.handy.schreibe(rest + BEFEHL + holen('/api/events'))
      await f.handy.bisZu()
      expect(f.durch()).toEqual({ ...NICHTS, befehle: 1 })
      expect(f.handy.offen()).toBe(false)
    } finally {
      f.handy.trenne()
    }
  })

  it('ein laufender Upload kommt noch ganz an, danach geht auch dort nichts mehr', async () => {
    const f = await eingeschaltet()
    try {
      f.handy.schreibe(schicken('/api/upload', 'halb', 8))
      await f.befehl()

      f.host.stop()
      f.handy.schreibe('ganz')
      await vi.waitFor(() => expect(f.handy.antwort()).toContain('200 OK'))
      f.handy.schreibe(BEFEHL + holen('/api/events'))
      await f.handy.bisZu()
      expect(f.durch()).toEqual({ ...NICHTS, befehle: 1, uploads: ['halbganz'] })
      expect(f.handy.offen()).toBe(false)
    } finally {
      f.handy.trenne()
    }
  })

  it('aus und gleich wieder an: Der Upload wird fertig, und Befehle gehen wieder', async () => {
    const f = await eingeschaltet()
    try {
      f.handy.schreibe(schicken('/api/upload', 'halb', 8))
      await f.befehl()

      f.host.stop()
      await f.wiederAn()
      expect((await f.befehl()).status).toBe(200)
      // Der Browser nimmt danach gern dieselbe Verbindung – sie gehört noch zum alten Server
      f.handy.schreibe('ganz' + BEFEHL)
      await vi.waitFor(() =>
        expect(f.durch()).toEqual({ ...NICHTS, befehle: 3, uploads: ['halbganz'] })
      )
    } finally {
      f.handy.trenne()
      f.host.stop()
    }
  })
})

// Paket B44: Node beendet jede Anfrage, die nach fünf Minuten nicht ganz da ist – auch ein Video, das
// noch lädt. Der Upload ist davon ausgenommen (zuEndeLassen), für alles andere muss die Grenze halten.
describe('Zeitgrenzen – nur ein Upload darf dauern', () => {
  let host: ReturnType<typeof createRemoteHost>
  let port = 0
  let ganz: string[] = []

  beforeEach(async () => {
    kurz.ms = 300
    ganz = []
    host = createRemoteHost('test-zeit')
    port = await freierPort()
    await host.start(port, (req, res) => {
      if (req.url === '/api/events') return host.openSse(req, res, () => ({}))
      if (req.url === '/api/upload') zuEndeLassen(req, 60_000, () => {})
      void readBody(req).then((body) => {
        // eine abgebrochene Anfrage liest readBody leer – sie löst nichts aus
        if (body) ganz.push(`${req.url} ${body}`)
        sendJson(res, {})
      })
    })
  })
  afterEach(() => {
    host.stop()
    kurz.ms = Infinity
  })

  it('ein Befehl, der nicht fertig wird, endet – auch tröpfelnd und neben einem Upload', async () => {
    const laedt = await leitung(port)
    const tropft = await leitung(port)
    laedt.schreibe(schicken('/api/upload', 'halb', 8))
    tropft.schreibe(schicken('/api/command', '{', 1000))
    const tropfen = setInterval(() => tropft.schreibe(' '), 50)
    try {
      await tropft.bisZu(3000)
      expect(tropft.offen()).toBe(false)
      // Der Upload begann davor und ist noch da: Für ihn gilt die Grenze nicht
      laedt.schreibe('ganz')
      await vi.waitFor(() => expect(laedt.antwort()).toContain('200 OK'))
      expect(ganz).toEqual(['/api/upload halbganz'])
    } finally {
      clearInterval(tropfen)
      tropft.trenne()
      laedt.trenne()
    }
  })

  it('halbe Kopfzeilen enden wie bisher', async () => {
    const handy = await leitung(port)
    handy.schreibe(schicken('/api/command', '{}').slice(0, 30))
    await handy.bisZu(3000)
    expect(handy.offen()).toBe(false)
  })

  it('ein Live-Strom bleibt offen: Die Anfrage ist da, nur die Antwort dauert', async () => {
    const handy = await leitung(port)
    try {
      handy.schreibe(holen('/api/events'))
      await handy.bisZu(900)
      expect(handy.offen()).toBe(true)
      expect(host.clients.size).toBe(1)
    } finally {
      handy.trenne()
    }
  })
})

interface Snap {
  connected: boolean
  name: string
}
const EMPTY: Snap = { connected: false, name: '' }

function setup(): {
  srv: ReturnType<typeof createSnapshotServer<Snap, { type: string }>>
  state: () => Promise<Snap>
  command: () => Promise<void>
  close: () => Promise<void>
} {
  const srv = createSnapshotServer<Snap, { type: string }>({
    logTag: 'test',
    page: '<html></html>',
    empty: EMPTY,
    defaultPort: 1,
    parseCommand: (b) => JSON.parse(b) as { type: string }
  })
  const http = createServer(srv.handle)
  const ready = new Promise<void>((r) => http.listen(0, '127.0.0.1', r))
  const base = async (): Promise<string> => {
    await ready
    return `http://127.0.0.1:${(http.address() as AddressInfo).port}`
  }
  return {
    srv,
    state: async () => (await fetch(`${await base()}/api/state`)).json() as Promise<Snap>,
    command: async () => {
      await fetch(`${await base()}/api/command`, { method: 'POST', body: '{"type":"x"}' })
    },
    close: () => new Promise((r) => http.close(() => r()))
  }
}

describe('Snapshot-Server – Stand je Fenster', () => {
  it('ein schließendes Fenster überschreibt kein anderes, das verbunden ist', async () => {
    const t = setup()
    try {
      t.srv.publish({ connected: true, name: 'A' }, 1) // Fenster 1 zeigt das Werkzeug
      t.srv.publish({ connected: true, name: 'B' }, 2) // Fenster 2 öffnet es auch
      t.srv.publish({ connected: false, name: '' }, 2) // Fenster 2 wechselt weg
      expect(await t.state()).toEqual({ connected: true, name: 'A' })
      t.srv.publish({ connected: false, name: '' }, 1)
      expect((await t.state()).connected).toBe(false)
    } finally {
      await t.close()
    }
  })

  it('zeigt den zuletzt veröffentlichten verbundenen Stand und vergisst tote Fenster', async () => {
    const t = setup()
    try {
      t.srv.publish({ connected: true, name: 'A' }, 1)
      t.srv.publish({ connected: true, name: 'B' }, 2)
      expect((await t.state()).name).toBe('B')
      t.srv.publish({ connected: true, name: 'A2' }, 1)
      expect((await t.state()).name).toBe('A2')
      t.srv.forget(1)
      expect((await t.state()).name).toBe('B')
    } finally {
      await t.close()
    }
  })

  it('schickt Befehle an das Fenster, dessen Stand das Handy sieht', async () => {
    const t = setup()
    const got: (number | null)[] = []
    t.srv.setCommandSink((_cmd, source) => got.push(source))
    try {
      await t.command()
      t.srv.publish({ connected: true, name: 'A' }, 7)
      t.srv.publish({ connected: false, name: '' }, 8)
      await t.command()
      expect(got).toEqual([null, 7])
    } finally {
      await t.close()
    }
  })
})
