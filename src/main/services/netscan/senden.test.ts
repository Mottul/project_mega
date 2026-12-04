// Was der Netzwerk-Scan ins Netz schicken darf – Byte für Byte (F21, Entscheidung 16). Der echte
// Scan läuft (Bonjour, Rundfragen, ATEM-Rückfall, TCP), UDP und TCP sind aber Attrappen: Nichts
// verlässt den Rechner. Jedes Paket muss auf der Liste stehen. Ein neues gehört erst in den Katalog
// (geraete.ts) und hierher – mit Quelle und der Begründung, dass es nur liest (Skill
// „netzwerk-scanner“).

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { NetDevice, NetScanOptions } from '@shared/types'
import { diensteListe } from './antworten/bonjour'
import { M32_XINFO } from './antworten/pulte'
import { readArpTable } from './arp'
import { ATEM_HELLO, WING_FRAGE, XINFO } from './geraete'
import { MAX_NACHFRAGEN, SERVICE_TYPES, buildPtrQuery } from './mdns'
import { setNetscanSinks, startScan } from './netscanService'
import { PROBE_PORTS } from './ports'

const ADAPTER = '192.168.77.10'
const BROADCAST = '192.168.77.255'
const ATEM_IP = '192.168.77.240' // Blackmagic-MAC, meldet sich nicht per Bonjour
const LED_IP = '192.168.77.50' // NovaStar-MAC
const PULT_IP = '192.168.77.62' // antwortet auf /xinfo

interface UdpPaket {
  paket: Buffer
  port: number
  adresse: string
  von?: string // Adresse, an die der Socket gebunden ist
}

interface Antwortend {
  emit: (ev: string, ...args: unknown[]) => boolean
}

const h = vi.hoisted(() => ({
  udp: [] as UdpPaket[],
  tcp: [] as { host?: string; port?: number; localAddress?: string }[],
  tcpGeschrieben: 0,
  antworte: (() => {}) as (s: Antwortend, u: UdpPaket) => void
}))

vi.mock('../log', () => ({ logLine: () => {} }))
vi.mock('./arp', () => ({ readArpTable: vi.fn() }))
vi.mock('./netUtil', async (original) => ({
  ...(await original<typeof import('./netUtil')>()),
  listInterfaces: () => [
    {
      address: '192.168.77.10',
      netmask: '255.255.255.0',
      mac: 'e8:6a:64:aa:7c:02',
      label: 'Ethernet',
      hosts: 254
    }
  ]
}))
vi.mock('node:dgram', async () => {
  const { EventEmitter } = await import('node:events')
  class ScheinUdp extends EventEmitter {
    private adresse?: string
    private zu = false
    bind(_port: number, a?: string | (() => void), b?: () => void): void {
      if (typeof a === 'string') this.adresse = a
      const cb = typeof a === 'function' ? a : b
      queueMicrotask(() => cb?.())
    }
    send(paket: Buffer, port: number, adresse: string, cb?: () => void): void {
      if (this.zu) throw new Error('Socket ist zu')
      const u = { paket: Buffer.from(paket), port, adresse, von: this.adresse }
      h.udp.push(u)
      h.antworte(this, u)
      cb?.()
    }
    close(): void {
      this.zu = true
    }
    setBroadcast(): void {}
    addMembership(): void {}
    setMulticastInterface(): void {}
    setMulticastTTL(): void {}
  }
  const createSocket = (): ScheinUdp => new ScheinUdp()
  return { createSocket, default: { createSocket } }
})
vi.mock('node:net', () => ({
  Socket: class {
    private onError: (e: { code: string }) => void = () => {}
    setTimeout(): void {}
    destroy(): void {}
    write(): boolean {
      h.tcpGeschrieben++
      return true
    }
    once(ev: string, cb: (e: { code: string }) => void): this {
      if (ev === 'error') this.onError = cb
      return this
    }
    connect(opts: { host?: string; port?: number; localAddress?: string }): void {
      h.tcp.push({ host: opts.host, port: opts.port, localAddress: opts.localAddress })
      queueMicrotask(() => this.onError({ code: 'ETIMEDOUT' }))
    }
  }
}))

// Ein Gerät zählt seine Diensttypen auf: Unsinn, schon Gefragtes und mehr, als nachgefragt wird.
const AUFGEZAEHLT = [
  '_ssc._udp.local',
  'drucker.local',
  '_x._tcp.example.com',
  ...Array.from({ length: 30 }, (_, i) => `_typ${i}._tcp.local`)
]

/** Die Geräte im Schein-Netz: ATEM antwortet auf das Hello, M32 auf /xinfo, ein Gerät zählt seine
 *  Diensttypen auf. Antworten kommen verzögert, wie aus dem Netz. */
function geraeteAntworten(s: Antwortend, u: UdpPaket): void {
  const zurueck = (msg: Buffer, address: string, port: number): void =>
    queueMicrotask(() => s.emit('message', msg, { address, port }))
  if (u.port === 9910 && u.adresse === ATEM_IP) zurueck(Buffer.alloc(20), ATEM_IP, 9910)
  if (u.port === 10023 && u.paket.equals(XINFO)) zurueck(M32_XINFO, PULT_IP, 10023)
  if (u.port === 5353 && u.paket.equals(buildPtrQuery('_services._dns-sd._udp.local'))) {
    zurueck(diensteListe(AUFGEZAEHLT), LED_IP, 5353)
  }
}

/** Name aus einer PTR-Anfrage (ab Byte 12, ohne Kompression). */
function frageName(paket: Buffer): string {
  const labels: string[] = []
  let pos = 12
  while (pos < paket.length && paket[pos] !== 0) {
    labels.push(paket.toString('utf8', pos + 1, pos + 1 + paket[pos]))
    pos += 1 + paket[pos]
  }
  return labels.join('.')
}

const NACHGEFRAGT = new Set(AUFGEZAEHLT.filter((t) => /^_typ\d+\._tcp\.local$/.test(t)))

/** Warum ein UDP-Paket erlaubt ist – oder null, wenn es nicht auf der Liste steht. */
function erlaubt(u: UdpPaket): string | null {
  if (u.paket.equals(XINFO) && (u.port === 10023 || u.port === 10024) && u.adresse === BROADCAST) {
    return `xinfo:${u.port}`
  }
  if (u.paket.equals(WING_FRAGE) && u.port === 2222 && u.adresse === BROADCAST) return 'wing'
  if (u.paket.equals(ATEM_HELLO) && u.port === 9910 && u.adresse === ATEM_IP) return 'atem'
  if (u.port === 5353 && u.adresse === '224.0.0.251') {
    const name = frageName(u.paket)
    const bekannt = SERVICE_TYPES.includes(name) || NACHGEFRAGT.has(name)
    if (bekannt && u.paket.equals(buildPtrQuery(name))) return `ptr:${name}`
  }
  return null
}

async function scan(options?: NetScanOptions): Promise<Map<string, NetDevice>> {
  const geraete = new Map<string, NetDevice>()
  setNetscanSinks(
    () => {},
    (d) => geraete.set(d.ip, structuredClone(d))
  )
  await startScan(ADAPTER, options)
  return geraete
}

describe('Netzwerk-Scan – was gesendet werden darf', () => {
  beforeEach(() => {
    h.udp.length = 0
    h.tcp.length = 0
    h.tcpGeschrieben = 0
    h.antworte = geraeteAntworten
    vi.mocked(readArpTable).mockResolvedValue(
      new Map([
        [ATEM_IP, '7c:2e:0d:16:29:1c'],
        [LED_IP, '54:b5:6c:01:02:03']
      ])
    )
    // Wiederholung, Antwortfenster und Nachlaufen warten per Timer – der Test sitzt das nicht aus.
    const real = globalThis.setTimeout
    vi.stubGlobal('setTimeout', (fn: () => void) => real(fn, 0))
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('normaler Scan: nur Pakete von der Liste, jede Rundfrage höchstens zweimal', async () => {
    const geraete = await scan()

    expect(h.udp.filter((u) => !erlaubt(u))).toEqual([])
    const zahl = (grund: string): number => h.udp.filter((u) => erlaubt(u) === grund).length
    expect(zahl('xinfo:10023')).toBe(2)
    expect(zahl('xinfo:10024')).toBe(2)
    expect(zahl('wing')).toBe(2)
    // Handshake nur an die Blackmagic-MAC ohne Bonjour, einmal
    expect(zahl('atem')).toBe(1)
    // jede Bonjour-Frage einmal, Nachfragen gedeckelt
    const ptr = h.udp.map(erlaubt).filter((g) => g?.startsWith('ptr:'))
    expect(new Set(ptr).size).toBe(ptr.length)
    expect(ptr.length).toBe(SERVICE_TYPES.length + MAX_NACHFRAGEN)
    // Rundfragen und Handshake über den gewählten Adapter
    const gezielt = h.udp.filter((u) => u.port !== 5353)
    expect(gezielt.every((u) => u.von === ADAPTER)).toBe(true)

    // TCP: nur die abgetasteten Ports, über den Adapter, kein Byte Inhalt
    expect(h.tcp.length).toBeGreaterThan(0)
    expect(h.tcp.every((c) => PROBE_PORTS.includes(c.port ?? -1))).toBe(true)
    expect(h.tcp.every((c) => c.localAddress === ADAPTER)).toBe(true)
    expect(h.tcpGeschrieben).toBe(0)

    expect(geraete.get(ATEM_IP)?.type).toBe('switcher')
    expect(geraete.get(PULT_IP)?.type).toBe('mixer')
    expect(geraete.get(LED_IP)?.type).toBe('led')
  })

  it('Nur zuhören: kein TCP, kein Handshake – nur Bonjour und Rundfragen', async () => {
    const geraete = await scan({ listenOnly: true })

    expect(h.tcp).toEqual([])
    expect(h.udp.filter((u) => !erlaubt(u))).toEqual([])
    expect(h.udp.some((u) => erlaubt(u) === 'atem')).toBe(false)
    expect(h.udp.filter((u) => erlaubt(u) === 'wing')).toHaveLength(2)

    expect(geraete.get(PULT_IP)?.type).toBe('mixer')
    expect(geraete.get(ATEM_IP)).toMatchObject({ type: 'video', evidence: 'MAC Blackmagic' })
  })
})
