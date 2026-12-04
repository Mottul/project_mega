import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  SENNHEISER_EM6000,
  SRV,
  TXT,
  antwort,
  dienstAntwort,
  diensteListe,
  dnsName,
  rr,
  txtDaten
} from './antworten/bonjour'
import { BONJOUR_DIENSTE } from './geraete'
import {
  MAX_NACHFRAGEN,
  SERVICE_TYPES,
  browseMdns,
  buildPtrQuery,
  parseMdnsMessage,
  type MdnsInfo
} from './mdns'

const ADAPTER = '192.168.10.5'
const MDNS = { address: '192.168.10.31', port: 5353 }

// UDP als Attrappe: zählt Binden, Gruppenbeitritt und jedes gesendete Paket; nichts geht ins Netz.
interface ScheinSocket {
  gebunden: { port: number; adresse?: string } | null
  beitritt: [string, string | undefined][]
  gesendet: { paket: Buffer; port: number; adresse: string }[]
  zu: boolean
  emit: (ev: string, ...args: unknown[]) => boolean
}

const h = vi.hoisted(() => ({
  sockets: [] as ScheinSocket[],
  bindFehler5353: false,
  beitrittFehler: false
}))

vi.mock('node:dgram', async () => {
  const { EventEmitter } = await import('node:events')
  class Schein extends EventEmitter implements ScheinSocket {
    gebunden: { port: number; adresse?: string } | null = null
    beitritt: [string, string | undefined][] = []
    gesendet: { paket: Buffer; port: number; adresse: string }[] = []
    zu = false
    constructor() {
      super()
      h.sockets.push(this)
    }
    bind(port: number, a?: string | (() => void), b?: () => void): void {
      const cb = typeof a === 'function' ? a : b
      queueMicrotask(() => {
        if (port === 5353 && h.bindFehler5353) {
          this.emit('error', new Error('EADDRINUSE'))
          return
        }
        this.gebunden = { port, adresse: typeof a === 'string' ? a : undefined }
        cb?.()
      })
    }
    send(paket: Buffer, port: number, adresse: string): void {
      if (this.zu) throw new Error('Socket ist zu')
      this.gesendet.push({ paket: Buffer.from(paket), port, adresse })
    }
    addMembership(gruppe: string, adapter?: string): void {
      if (h.beitrittFehler) throw new Error('kein Beitritt')
      this.beitritt.push([gruppe, adapter])
    }
    setMulticastInterface(): void {}
    setMulticastTTL(): void {}
    close(): void {
      this.zu = true
    }
  }
  const createSocket = (): Schein => new Schein()
  return { createSocket, default: { createSocket } }
})

const u16 = (n: number): Buffer => {
  const b = Buffer.alloc(2)
  b.writeUInt16BE(n)
  return b
}
const encName = (s: string): Buffer => dnsName(...s.split('.'))
const ticks = (): Promise<void> => new Promise((r) => setTimeout(r, 0))

describe('mdns – parseMdnsMessage', () => {
  it('liest A/PTR/SRV inkl. übersprungener Frage', () => {
    const header = Buffer.concat([u16(0), u16(0x8400), u16(1), u16(3), u16(0), u16(0)])
    const question = Buffer.concat([encName('_http._tcp.local'), u16(12), u16(1)])
    const ptr = rr('_http._tcp.local', 12, encName('MyCam._http._tcp.local'))
    const srv = rr(
      'MyCam._http._tcp.local',
      33,
      Buffer.concat([u16(0), u16(0), u16(80), encName('mycam.local')])
    )
    const a = rr('mycam.local', 1, Buffer.from([192, 168, 1, 50]))
    const recs = parseMdnsMessage(Buffer.concat([header, question, ptr, srv, a]))

    const aRec = recs.find((r) => r.type === 1)
    expect(aRec?.data).toEqual({ kind: 'a', ip: '192.168.1.50' })
    expect(aRec?.name).toBe('mycam.local')

    const srvRec = recs.find((r) => r.type === 33)
    expect(srvRec?.data).toEqual({ kind: 'srv', target: 'mycam.local', port: 80 })

    const ptrRec = recs.find((r) => r.type === 12)
    expect(ptrRec?.name).toBe('_http._tcp.local')
    expect(ptrRec?.data).toEqual({ kind: 'ptr', ptr: 'MyCam._http._tcp.local' })
  })

  it('löst Namens-Kompression (0xC0-Zeiger) im SRV-Ziel auf', () => {
    const header = Buffer.concat([u16(0), u16(0x8400), u16(0), u16(2), u16(0), u16(0)])
    // A-Record-Name beginnt direkt nach dem 12-Byte-Header -> Offset 12.
    const a = rr('device.local', 1, Buffer.from([10, 0, 0, 5]))
    const srvRdata = Buffer.concat([u16(0), u16(0), u16(9000), Buffer.from([0xc0, 0x0c])])
    const srv = rr('svc._z._tcp.local', 33, srvRdata)
    const recs = parseMdnsMessage(Buffer.concat([header, a, srv]))

    expect(recs.find((r) => r.type === 1)?.data).toEqual({ kind: 'a', ip: '10.0.0.5' })
    expect(recs.find((r) => r.type === 33)?.data).toEqual({
      kind: 'srv',
      target: 'device.local',
      port: 9000
    })
  })

  it('liest TXT: Schlüssel klein, der erste gilt, „=“ im Wert bleibt', () => {
    const recs = parseMdnsMessage(
      antwort([
        rr(
          'x._ssc._udp.local',
          TXT,
          txtDaten(['Model=EM6000', 'model=anders', 'flag', 'url=a=b', '=leer'])
        )
      ])
    )
    expect(recs[0]?.data).toEqual({ kind: 'txt', txt: { model: 'EM6000', flag: '', url: 'a=b' } })
  })

  it('deckelt TXT: 16 Schlüssel, Schlüssel 32 und Wert 100 Zeichen', () => {
    const eintraege = [
      `${'S'.repeat(40)}=x`,
      ...Array.from({ length: 20 }, (_, i) => `k${i}=${'w'.repeat(150)}`)
    ]
    const data = parseMdnsMessage(antwort([rr('x.local', TXT, txtDaten(eintraege))]))[0]?.data
    const txt = data?.kind === 'txt' ? data.txt : {}
    expect(Object.keys(txt)).toHaveLength(16)
    expect(txt['s'.repeat(32)]).toBe('x')
    expect(txt.k0).toHaveLength(100)
  })

  it('zu kurzes SRV zählt nicht', () => {
    const recs = parseMdnsMessage(antwort([rr('x._a._tcp.local', SRV, Buffer.from([0, 0, 0, 80]))]))
    expect(recs[0]?.data).toEqual({ kind: 'other' })
  })

  it('gibt bei zu kurzem Puffer nichts zurück', () => {
    expect(parseMdnsMessage(Buffer.from([0, 1, 2]))).toEqual([])
  })
})

describe('mdns – was gefragt wird', () => {
  it('PTR-Anfrage Byte für Byte: Kopf mit einer Frage, Name, PTR, IN', () => {
    expect(buildPtrQuery('_ssc._udp.local').toString('hex')).toBe(
      '000000000001000000000000' + '045f737363' + '045f756470' + '056c6f63616c' + '00' + '000c0001'
    )
  })

  it('alle Diensttypen des Katalogs, jeder einmal', () => {
    for (const t of BONJOUR_DIENSTE) expect(SERVICE_TYPES).toContain(`${t}.local`)
    expect(new Set(SERVICE_TYPES).size).toBe(SERVICE_TYPES.length)
  })
})

describe('mdns – browseMdns (UDP als Attrappe)', () => {
  beforeEach(() => {
    h.sockets.length = 0
    h.bindFehler5353 = false
    h.beitrittFehler = false
  })

  const alleFragen = SERVICE_TYPES.map((t) => buildPtrQuery(t))

  it('fragt jeden Diensttyp genau einmal, über Port 5353 und den gewählten Adapter', async () => {
    const stop = browseMdns(ADAPTER, () => {})
    await ticks()
    expect(h.sockets).toHaveLength(1)
    const s = h.sockets[0]
    expect(s.gebunden).toEqual({ port: 5353, adresse: undefined })
    expect(s.beitritt).toEqual([['224.0.0.251', ADAPTER]])
    expect(s.gesendet.every((g) => g.port === 5353 && g.adresse === '224.0.0.251')).toBe(true)
    expect(s.gesendet.map((g) => g.paket)).toEqual(alleFragen)
    stop()
    expect(s.zu).toBe(true)
  })

  it('meldet Hostnamen und Dienst mit TXT – Neues nur einmal', async () => {
    const updates: [string, MdnsInfo][] = []
    const stop = browseMdns(ADAPTER, (ip, info) => updates.push([ip, info]))
    await ticks()
    const s = h.sockets[0]
    s.emit('message', dienstAntwort(SENNHEISER_EM6000), MDNS)
    expect(updates).toEqual([
      ['192.168.10.31', { hostname: 'EM6000-1', services: [] }],
      [
        '192.168.10.31',
        {
          services: [
            { type: '_ssc._udp', name: 'EM 6000 Rack 1', port: 45, txt: { model: 'EM6000' } }
          ]
        }
      ]
    ])
    s.emit('message', dienstAntwort(SENNHEISER_EM6000), MDNS)
    expect(updates).toHaveLength(2)
    s.emit('message', dienstAntwort({ ...SENNHEISER_EM6000, txt: ['Model=EM6000', 'n=1'] }), MDNS)
    expect(updates).toHaveLength(3)
    stop()
  })

  it('fragt aufgezählte Diensttypen nach – gedeckelt, je einmal, nur echte', async () => {
    const stop = browseMdns(ADAPTER, () => {})
    await ticks()
    const s = h.sockets[0]
    const vorher = s.gesendet.length
    const viele = Array.from({ length: 30 }, (_, i) => `_typ${i}._tcp.local`)
    const liste = diensteListe([
      '_ssc._udp.local', // schon gefragt
      'drucker.local',
      `_${'a'.repeat(50)}._tcp.local`,
      '_x._tcp.example.com',
      ...viele
    ])
    s.emit('message', liste, MDNS)
    s.emit('message', liste, MDNS)
    expect(s.gesendet.slice(vorher).map((g) => g.paket)).toEqual(
      viele.slice(0, MAX_NACHFRAGEN).map((t) => buildPtrQuery(t))
    )
    stop()
  })

  it('hält das System 5353, fragt er von einem freien Port des Adapters – nur dort', async () => {
    h.bindFehler5353 = true
    const stop = browseMdns(ADAPTER, () => {})
    await ticks()
    expect(h.sockets).toHaveLength(2)
    const [primaer, ersatz] = h.sockets
    expect(primaer.gesendet).toEqual([])
    expect(primaer.zu).toBe(true)
    expect(ersatz.gebunden).toEqual({ port: 0, adresse: ADAPTER })
    expect(ersatz.gesendet.map((g) => g.paket)).toEqual(alleFragen)
    stop()
    expect(ersatz.zu).toBe(true)
  })

  it('ohne Beitritt zur Gruppe: ebenso der Ersatzweg', async () => {
    h.beitrittFehler = true
    const stop = browseMdns(ADAPTER, () => {})
    await ticks()
    const [primaer, ersatz] = h.sockets
    expect(primaer.gesendet).toEqual([])
    expect(primaer.zu).toBe(true)
    expect(ersatz.gesendet.map((g) => g.paket)).toEqual(alleFragen)
    stop()
  })

  it('Stopp vor dem Binden: keine Frage geht raus', async () => {
    const stop = browseMdns(ADAPTER, () => {})
    stop()
    await ticks()
    expect(h.sockets.every((s) => s.gesendet.length === 0 && s.zu)).toBe(true)
  })

  it('nach dem Stopp zählt keine Antwort mehr', async () => {
    const updates: unknown[] = []
    const stop = browseMdns(ADAPTER, (...u) => updates.push(u))
    await ticks()
    stop()
    h.sockets[0].emit('message', dienstAntwort(SENNHEISER_EM6000), MDNS)
    expect(updates).toEqual([])
  })
})
