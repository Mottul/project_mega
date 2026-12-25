// Upload der Player-Fernsteuerung gegen einen echten HTTP-Server – mit kleinen Grenzen,
// damit Größen-, Platz- und Abbruchfälle ohne Gigabytes prüfbar sind.
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  type WriteStream
} from 'node:fs'
import { createServer, request, type IncomingMessage, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ConvertJob } from '@shared/types'
import { createRemoteApp } from '../remote/remoteApp'
import { freierPort, holen, leitung, schicken, type Leitung } from '../remote/testLeitung'

const userData = mkdtempSync(join(tmpdir(), 'mottulbox-upload-'))
/** Der Import nimmt die Datei an und nennt die Kennung seines Auftrags */
const enqueue = vi.fn((_req: unknown) => ({ jobIds: ['auftrag-1'] }))
const auftrag = (patch: Partial<ConvertJob> = {}): ConvertJob =>
  ({ id: 'auftrag-1', status: 'queued', schritt: null, progress: 0, ...patch }) as ConvertJob
const auftraege = vi.fn(() => [auftrag()])
/** Läuft vor dem Umbenennen – etwa ein Virenscanner, der die Datei festhält */
const vorDemUmbenennen = vi.fn(async () => {})
/** Schreibt die zuletzt angenommene Datei – der Test lässt ihn scheitern */
let schreibt: WriteStream

const { kurz, mitKurzenGrenzen } = await vi.hoisted(() => import('../remote/testGrenzen'))
vi.mock('node:http', async (original) => mitKurzenGrenzen(await original()))
vi.mock('node:fs', async (original) => {
  const echt = await original<typeof import('node:fs')>()
  return {
    ...echt,
    createWriteStream: (pfad: string) => (schreibt = echt.createWriteStream(pfad))
  }
})
vi.mock('../fsAtomic', async (original) => {
  const echt = await original<typeof import('../fsAtomic')>()
  return {
    ...echt,
    renameWithRetry: async (von: string, nach: string) => {
      await vorDemUmbenennen()
      return echt.renameWithRetry(von, nach)
    }
  }
})
vi.mock('electron', () => ({ app: { getPath: () => userData, isPackaged: false } }))
vi.mock('../log', () => ({ logLine: () => {} }))
vi.mock('../store', () => ({
  getSettings: () => ({
    player: { defaultFit: 'blur', wallWidth: 1920, wallHeight: 1080, savedPlaylists: [] }
  })
}))
vi.mock('./convertManager', () => ({
  ALLOWED_MEDIA_EXT: new Set(['.mp4', '.mov']),
  convertManager: { enqueue: (req: unknown) => enqueue(req), list: () => auftraege() }
}))
vi.mock('./mediaLibrary', () => ({ listMedia: () => [], resolveMediaFile: () => null }))
vi.mock('./playerState', () => ({ applyCommand: () => {}, getPlayerState: () => ({}) }))

const {
  handleRemote,
  isRemoteRunning,
  laufendeUploads,
  pushRemoteImport,
  receiveUpload,
  startRemote,
  stopRemote,
  UPLOAD_LIMITS
} = await import('./remoteServer')
const { raeumeHalbeUploads } = await import('./uploads')
type Limits = Parameters<typeof receiveUpload>[2]

let limits: NonNullable<Limits>
let server: Server
let port = 0
const uploads = join(userData, 'player-uploads')
const leftovers = (): string[] => (existsSync(uploads) ? readdirSync(uploads) : [])
let beimEmpfang: (req: IncomingMessage) => void

beforeAll(async () => {
  server = createServer((req, res) => {
    beimEmpfang(req)
    receiveUpload(req, res, limits)
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  port = (server.address() as AddressInfo).port
})
afterAll(async () => {
  await new Promise((r) => server.close(r))
  rmSync(userData, { recursive: true, force: true })
})
beforeEach(() => {
  limits = {
    maxBytes: 1000,
    minFreeBytes: 500,
    freeBytes: () => 1_000_000,
    freeCheckBytes: 1_000_000,
    stilleMs: 60_000
  }
  beimEmpfang = () => {}
  enqueue.mockClear()
  rmSync(uploads, { recursive: true, force: true })
})

type Result =
  { status: number; body: { ok?: boolean; error?: string; auftrag?: string } } | 'abgebrochen'
/** So antwortet der Rechner auf eine Datei, die er genommen hat */
const ANGENOMMEN = { status: 200, body: { ok: true, auftrag: 'auftrag-1' } }

/** Upload senden: mit Content-Length, gestückelt (chunked) oder mittendrin abgebrochen. */
function upload(
  name: string,
  data: Buffer,
  mode: 'length' | 'chunked' | 'abort' = 'length'
): Promise<Result> {
  return new Promise((resolve) => {
    const headers: Record<string, string | number> = { 'x-filename': encodeURIComponent(name) }
    if (mode !== 'chunked') headers['content-length'] = data.length
    const req = request({ host: '127.0.0.1', port, method: 'POST', path: '/', headers }, (res) => {
      let text = ''
      res.on('data', (c: Buffer) => (text += c.toString()))
      res.on('end', () => resolve({ status: res.statusCode ?? 0, body: JSON.parse(text || '{}') }))
      res.on('error', () => resolve('abgebrochen'))
    })
    req.on('error', () => resolve('abgebrochen'))
    if (mode === 'abort') {
      req.write(data.subarray(0, data.length / 2), () => {
        setTimeout(() => {
          req.destroy()
          resolve('abgebrochen')
        }, 50)
      })
      return
    }
    // in Stücken schreiben, damit die Größenprüfung beim Streamen greift
    for (let i = 0; i < data.length; i += 256) req.write(data.subarray(i, i + 256))
    req.end()
  })
}

const waitFor = async (cond: () => boolean): Promise<void> => {
  for (let i = 0; i < 50 && !cond(); i++) await new Promise((r) => setTimeout(r, 20))
}

describe('Upload der Player-Fernsteuerung', () => {
  it('speichert eine erlaubte Datei und reiht sie zur Konvertierung ein', async () => {
    const data = Buffer.alloc(800, 7)
    const res = await upload('Clip 1.mp4', data)
    expect(res).toEqual(ANGENOMMEN)
    expect(enqueue).toHaveBeenCalledTimes(1)
    const { sources, fitMode } = enqueue.mock.calls[0][0] as { sources: string[]; fitMode: string }
    expect(fitMode).toBe('blur')
    expect(readFileSync(sources[0])).toEqual(data)
    expect(sources[0].endsWith('Clip 1.mp4')).toBe(true)
  })

  it('weist zu große Dateien schon am Content-Length ab', async () => {
    const res = await upload('gross.mp4', Buffer.alloc(1500))
    expect(res).toMatchObject({
      status: 413,
      body: { ok: false, error: expect.stringMatching(/zu groß/) }
    })
    expect(enqueue).not.toHaveBeenCalled()
    expect(leftovers()).toEqual([])
  })

  it('weist Uploads ab, wenn danach zu wenig Platz bliebe', async () => {
    limits.freeBytes = () => 1200
    const res = await upload('knapp.mp4', Buffer.alloc(800))
    expect(res).toMatchObject({
      status: 507,
      body: { ok: false, error: expect.stringMatching(/Speicher/) }
    })
    expect(enqueue).not.toHaveBeenCalled()
    expect(leftovers()).toEqual([])
  })

  it('bricht ohne Content-Length beim Überschreiten der Grenze ab und räumt auf', async () => {
    // Der Server trennt nach der Antwort – je nach Timing sieht der Client nur den Abbruch.
    const res = await upload('endlos.mp4', Buffer.alloc(5000), 'chunked')
    if (res !== 'abgebrochen') expect(res.status).toBe(413)
    await waitFor(() => leftovers().length === 0)
    expect(leftovers()).toEqual([])
    expect(enqueue).not.toHaveBeenCalled()
  })

  it('räumt halbe Dateien weg, wenn das Handy die Verbindung verliert', async () => {
    await upload('halb.mp4', Buffer.alloc(900), 'abort')
    await waitFor(() => leftovers().length === 0)
    expect(leftovers()).toEqual([])
    expect(enqueue).not.toHaveBeenCalled()
  })

  it('kommt noch ganz an, wenn man die Fernsteuerung mittendrin ausschaltet (B42)', async () => {
    const port = await freierPort()
    await startRemote(port)
    const handy = await leitung(port)
    const zuvor = laufendeUploads()
    try {
      const halb = 'x'.repeat(400)
      handy.schreibe(schicken('/api/upload', halb, 800, 'x-filename: Aufnahme.mp4\r\n'))
      await waitFor(() => leftovers().length === 1)

      stopRemote()
      expect(laufendeUploads()).toBe(zuvor + 1) // hält den Rechner weiter wach (B47)
      handy.schreibe(halb)
      await waitFor(() => handy.antwort().includes('"ok":true'))
      expect(handy.antwort()).toContain('200 OK')
      expect(laufendeUploads()).toBe(zuvor)
      expect(enqueue).toHaveBeenCalledTimes(1)
      const { sources } = enqueue.mock.calls[0][0] as { sources: string[] }
      expect(readFileSync(sources[0], 'utf8')).toBe(halb + halb)
    } finally {
      handy.trenne()
      stopRemote()
    }
  })

  it('lehnt fremde Dateitypen ab', async () => {
    const res = await upload('tool.exe', Buffer.alloc(10))
    expect(res).toEqual({ status: 415, body: { ok: false, error: 'Dateityp nicht unterstützt' } })
    expect(leftovers()).toEqual([])
  })

  it('räumt auch auf, wenn alles da, aber noch nicht alles geschrieben ist', async () => {
    // Node meldet eine Anfrage schon als ganz (complete), wenn ihr letztes Stück noch wartet
    beimEmpfang = (req) => Object.defineProperty(req, 'complete', { get: () => true, set() {} })
    await upload('halb.mp4', Buffer.alloc(900), 'abort')
    await waitFor(() => leftovers().length === 0)
    expect(leftovers()).toEqual([])
    expect(enqueue).not.toHaveBeenCalled()
  })

  it('sagt es dem Handy, wenn sich die fertige Datei nicht ablegen lässt', async () => {
    vorDemUmbenennen.mockRejectedValueOnce(new Error('EPERM'))
    const res = await upload('fest.mp4', Buffer.alloc(800))
    expect(res).toEqual({
      status: 500,
      body: { ok: false, error: 'Datei konnte nicht gespeichert werden' }
    })
    expect(leftovers()).toEqual([])
    expect(enqueue).not.toHaveBeenCalled()
  })

  it('hält das Ablegen der fertigen Datei nicht für Stille', async () => {
    limits.stilleMs = 100
    vorDemUmbenennen.mockImplementationOnce(() => new Promise((r) => setTimeout(r, 400)))
    expect(await upload('Clip.mp4', Buffer.alloc(800))).toEqual(ANGENOMMEN)
  })
})

// Paket B56: Was der Rechner mit der Datei macht, sieht auch das Handy, das sie geschickt hat.
describe('Der Import meldet sich am Handy (B56)', () => {
  const id = 'b56'
  /** Alles, was der Live-Strom über diesen Import gebracht hat – im Stand oder als Meldung */
  const meldungen = (handy: Leitung): object[] =>
    [...handy.antwort().matchAll(/^data: (.*)$/gm)]
      .map(([, json]) => JSON.parse(json) as { type: string; payload: unknown })
      .flatMap(({ type, payload }) =>
        type === 'importe' ? payload : type === 'state' ? (payload as { importe: [] }).importe : []
      )
      .map((i) => i as { id: string })
      .filter((i) => i.id === id)
  const verbunden = (handy: Leitung): Promise<void> => {
    handy.schreibe(holen('/api/events'))
    return waitFor(() => handy.antwort().includes('"type":"state"'))
  }

  it('jeder Schritt bis zum Ende – auch für ein Handy, das erst danach wieder da ist', async () => {
    const port = await freierPort()
    await startRemote(port)
    const handy = await leitung(port)
    const spaeter = await leitung(port)
    try {
      await verbunden(handy)
      enqueue.mockReturnValueOnce({ jobIds: [id] })
      auftraege.mockReturnValueOnce([auftrag(), auftrag({ id })])
      expect(await upload('Clip.mp4', Buffer.alloc(800))).toMatchObject({ body: { auftrag: id } })
      pushRemoteImport(auftrag({ id, status: 'probing', schritt: 'messen', progress: 0.5 }))
      pushRemoteImport(auftrag({ id: 'am-rechner', status: 'error', error: 'ein anderer' }))
      pushRemoteImport(auftrag({ id, status: 'error', error: 'Ton im Format PCM' }))
      await waitFor(() => meldungen(handy).length === 3)
      const ende = { id, fehler: 'Ton im Format PCM' }
      expect(meldungen(handy)).toEqual([
        { id, text: 'Warteschlange', progress: 0 },
        { id, text: 'Misst die Lautheit', progress: 0.5 },
        ende
      ])
      expect(handy.antwort()).not.toContain('ein anderer')

      await verbunden(spaeter)
      expect(meldungen(spaeter)).toEqual([ende])
    } finally {
      handy.trenne()
      spaeter.trenne()
      stopRemote()
    }
  })
})

// Paket B47: Solange eine Datei lädt, bleibt der Rechner wach, und „Wirklich beenden?“ nennt sie. Ein
// Ausgang, der nicht herunterzählt, hielte den Rechner wach, bis man die App beendet.
describe('Laufende Uploads zählen (B47)', () => {
  const haelfte = 'x'.repeat(400)
  let handys: Leitung[] = []
  /** Gezählt wird ab hier: Vergisst ein Ausgang das Abmelden, ist nur sein Test rot */
  let vorher = 0
  const dazu = (): number => laufendeUploads() - vorher

  beforeEach(() => {
    vorher = laufendeUploads()
  })
  afterEach(() => {
    for (const h of handys) h.trenne()
    handys = []
  })

  /** Ein angenommener Upload, zur Hälfte da */
  async function halb(): Promise<Leitung> {
    const handy = await leitung(port)
    handys.push(handy)
    handy.schreibe(schicken('/api/upload', haelfte, 800, 'x-filename: Clip.mp4\r\n'))
    await waitFor(() => leftovers().length === handys.length)
    expect(dazu()).toBe(handys.length)
    return handy
  }

  it.each<[string, string, (handy: Leitung) => void]>([
    ['fertig', '200 OK', (handy) => handy.schreibe(haelfte)],
    ['Verbindung abgebrochen', '', (handy) => handy.trenne()],
    ['zu lange still', '408 ', () => {}],
    [
      'zu groß',
      '413 ',
      (handy) => {
        limits.maxBytes = 500
        handy.schreibe(haelfte)
      }
    ],
    [
      'zu wenig Platz auf dem Laufwerk',
      '507 ',
      (handy) => {
        limits.freeCheckBytes = 500
        limits.freeBytes = () => 0
        handy.schreibe(haelfte)
      }
    ],
    ['Schreibfehler', '500 ', () => schreibt.destroy(new Error('ENOSPC'))],
    [
      'lässt sich nicht ablegen',
      '500 ',
      (handy) => {
        vorDemUmbenennen.mockRejectedValueOnce(new Error('EPERM'))
        handy.schreibe(haelfte)
      }
    ],
    [
      'der Import nimmt sie nicht',
      '500 ',
      (handy) => {
        enqueue.mockImplementationOnce(() => {
          throw new Error('Import')
        })
        handy.schreibe(haelfte)
      }
    ]
  ])('danach wieder null: %s', async (_ausgang, antwort, dann) => {
    if (antwort === '408 ') limits.stilleMs = 200
    const handy = await halb()
    dann(handy)
    await waitFor(() => dazu() === 0 && handy.antwort().includes(antwort))
    expect(dazu()).toBe(0)
    // sonst war es ein anderer Ausgang als der gemeinte
    expect(handy.antwort()).toContain(antwort)
  })

  it('zählt, bis der Import die Datei hat – auch während sie abgelegt wird', async () => {
    const dabei: number[] = []
    vorDemUmbenennen.mockImplementationOnce(async () => void dabei.push(dazu()))
    enqueue.mockImplementationOnce(() => {
      dabei.push(dazu())
      return { jobIds: [] }
    })
    expect(await upload('Clip.mp4', Buffer.alloc(800))).toMatchObject({ status: 200 })
    expect(dabei).toEqual([1, 1])
    expect(dazu()).toBe(0)
  })

  it('zählt erst nach der Annahme: abgewiesen wegen Dateityp, Größe oder Platz zählt nie', async () => {
    const dabei: number[] = []
    beimEmpfang = () => queueMicrotask(() => dabei.push(dazu()))
    await upload('tool.exe', Buffer.alloc(10))
    await upload('gross.mp4', Buffer.alloc(1500))
    await upload('Clip.mp4', Buffer.alloc(800))
    limits.freeBytes = () => 1200
    await upload('knapp.mp4', Buffer.alloc(800))
    expect(dabei).toEqual([0, 0, 1, 0])
  })

  it('zählt jede Datei für sich', async () => {
    const [eins, zwei] = [await halb(), await halb()]
    expect(dazu()).toBe(2)
    eins.schreibe(haelfte)
    await waitFor(() => dazu() === 1)
    expect(dazu()).toBe(1)
    zwei.trenne()
    await waitFor(() => dazu() === 0)
    expect(dazu()).toBe(0)
  })
})

// Paket B44: Nach fünf Minuten brach Node jeden Upload ab, der noch lief – bei 40 MBit/s nach 1,5 GB.
// Begrenzt ist jetzt nicht die Dauer, sondern die Stille.
describe('Dauer eines Uploads vom Handy (B44)', () => {
  const stilleSonst = UPLOAD_LIMITS.stilleMs
  let port = 0
  let handys: Leitung[] = []

  beforeEach(async () => {
    port = await freierPort()
  })
  afterEach(() => {
    for (const h of handys) h.trenne()
    handys = []
    stopRemote()
    UPLOAD_LIMITS.stilleMs = stilleSonst
    kurz.ms = Infinity
  })

  /** Beginnt einen Upload; was von den `laenge` Bytes fehlt, schickt der Test */
  async function beginne(anfang: string, laenge: number, wo = port, pfad = ''): Promise<Leitung> {
    const handy = await leitung(wo)
    handys.push(handy)
    const vorher = leftovers().length
    handy.schreibe(schicken(`${pfad}/api/upload`, anfang, laenge, 'x-filename: Aufnahme.mp4\r\n'))
    await waitFor(() => leftovers().length > vorher)
    return handy
  }

  it('darf dauern, solange etwas ankommt – direkt und über die Fernsteuer-App', async () => {
    kurz.ms = 300
    UPLOAD_LIMITS.stilleMs = 1200
    const appPort = await freierPort()
    const app = createRemoteApp(
      [
        {
          ...{ id: 'player', name: '', tool: '', description: '', icon: '' },
          isRunning: isRemoteRunning,
          handle: handleRemote
        }
      ],
      appPort
    )
    await startRemote(port)
    await app.sync()
    try {
      // 1,6 s in Stücken: länger als beide Grenzen, dazwischen nie lange still
      const stuecke = Array.from({ length: 16 }, (_, i) => `Stück ${i}. `.padEnd(20))
      const alles = Buffer.from(stuecke.join(''))
      const laden = [
        await beginne('', alles.length),
        await beginne('', alles.length, appPort, '/player')
      ]
      for (const s of stuecke) {
        await new Promise((r) => setTimeout(r, 100))
        for (const handy of laden) handy.schreibe(s)
      }
      await waitFor(() => laden.every((h) => h.antwort().includes('"ok":true')))
      for (const handy of laden) expect(handy.antwort()).toContain('200 OK')
      const quellen = enqueue.mock.calls.map(([r]) => (r as { sources: string[] }).sources[0])
      expect(quellen).toHaveLength(2)
      for (const q of quellen) expect(readFileSync(q)).toEqual(alles)
    } finally {
      app.stop()
    }
  })

  it.each([
    ['an', () => {}],
    ['inzwischen aus', stopRemote]
  ])('endet ohne Rest, wenn nichts mehr kommt – Fernsteuerung %s', async (_lage, dann) => {
    UPLOAD_LIMITS.stilleMs = 200
    await startRemote(port)
    const handy = await beginne('x'.repeat(400), 800)
    dann()
    await handy.bisZu(3000)
    expect(handy.offen()).toBe(false)
    expect(handy.antwort()).toContain('kam nichts mehr an')
    await waitFor(() => leftovers().length === 0)
    expect(leftovers()).toEqual([])
    expect(enqueue).not.toHaveBeenCalled()
  })

  it('trägt ihren Namen erst, wenn sie ganz da ist', async () => {
    const namen = (): string[] =>
      readdirSync(uploads, { recursive: true, encoding: 'utf8' }).map((n) => basename(n))
    await startRemote(port)
    const handy = await beginne('halb', 8)
    expect(namen()).toHaveLength(1)
    expect(namen()).not.toContain('Aufnahme.mp4')
    handy.schreibe('ganz')
    await waitFor(() => handy.antwort().includes('"ok":true'))
    // nur noch der Ordner und die Datei darin
    expect(namen()).toHaveLength(2)
    expect(namen()).toContain('Aufnahme.mp4')
  })

  it('beim nächsten Start ist die halbe Datei weg, die ganze bleibt', async () => {
    const daten = Buffer.alloc(800, 7)
    await upload('ganz.mp4', daten)
    const [ganz] = (enqueue.mock.calls[0][0] as { sources: string[] }).sources
    await startRemote(port)
    const handy = await beginne('halb', 8)
    // So liegt es da, wenn die App jetzt beendet wird – die Verbindung selbst räumte noch auf
    const liegtDa = join(userData, 'liegt-da')
    cpSync(uploads, liegtDa, { recursive: true })
    handy.trenne()
    await waitFor(() => leftovers().length === 1)
    rmSync(uploads, { recursive: true })
    renameSync(liegtDa, uploads)
    expect(leftovers()).toHaveLength(2)

    raeumeHalbeUploads()
    expect(leftovers()).toHaveLength(1)
    expect(readFileSync(ganz)).toEqual(daten)
  })

  it('hat noch nie jemand etwas hochgeladen, passiert beim Start nichts', () => {
    raeumeHalbeUploads()
    expect(existsSync(uploads)).toBe(false)
  })
})
