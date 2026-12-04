import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { NetDevice, NetScanOptions, NetScanProgress, NetService } from '@shared/types'
import { M32_XINFO } from './antworten/pulte'
import { readArpTable } from './arp'
import { probeAtem } from './atem'
import { liesXinfo } from './geraete'
import { browseMdns } from './mdns'
import { setNetscanSinks, startScan, stopScan } from './netscanService'
import { PROBE_PORTS } from './ports'
import { rundfragen } from './rundfrage'

// Der echte Fall: Kabel zum ATEM ohne DHCP, beide mit Link-Local-Adresse im /16. Abgetastet wird
// nur 169.254.164.x, der Mischer sitzt auf 169.254.36.88.
const ADAPTER = '169.254.164.96'
const ATEM_IP = '169.254.36.88'
const ATEM_MAC = '7c:2e:0d:16:29:1c'
const PULT_IP = '169.254.20.62' // ebenfalls außerhalb des abgetasteten Bereichs
const LED_IP = '169.254.164.50'
const LED_MAC = '54:b5:6c:01:02:03' // NovaStar

const ATEM_BONJOUR: NetService = {
  type: '_blackmagic._tcp',
  name: 'ATEM Mini Extreme ISO',
  port: 9910,
  txt: { class: 'AtemSwitcher', name: 'ATEM Mini Extreme ISO' }
}

const { connects } = vi.hoisted(() => ({
  connects: [] as { host?: string; port?: number; localAddress?: string }[]
}))

vi.mock('../log', () => ({ logLine: () => {} }))
vi.mock('./arp', () => ({ readArpTable: vi.fn() }))
vi.mock('./atem', () => ({ probeAtem: vi.fn() }))
vi.mock('./mdns', () => ({ browseMdns: vi.fn() }))
vi.mock('./rundfrage', () => ({ rundfragen: vi.fn() }))
vi.mock('./netUtil', async (original) => ({
  ...(await original<typeof import('./netUtil')>()),
  listInterfaces: () => [
    {
      address: '169.254.164.96',
      netmask: '255.255.0.0',
      mac: 'e8:6a:64:aa:7c:02',
      label: 'Ethernet',
      hosts: 254
    }
  ]
}))
// Keine echten Verbindungen: Jeder Port bleibt stumm.
vi.mock('node:net', () => ({
  Socket: class {
    private onError: (e: { code: string }) => void = () => {}
    setTimeout(): void {}
    destroy(): void {}
    once(ev: string, cb: (e: { code: string }) => void): this {
      if (ev === 'error') this.onError = cb
      return this
    }
    connect(opts: { host?: string; port?: number; localAddress?: string }): void {
      connects.push(opts)
      queueMicrotask(() => this.onError({ code: 'ETIMEDOUT' }))
    }
  }
}))

const stoppRundfrage = vi.fn()
const stoppMdns = vi.fn()

/** Scan durchlaufen lassen; liefert den letzten Stand je Gerät und alle Fortschritte. */
async function scan(
  options?: NetScanOptions
): Promise<{ geraete: Map<string, NetDevice>; stand: NetScanProgress[] }> {
  const geraete = new Map<string, NetDevice>()
  const stand: NetScanProgress[] = []
  setNetscanSinks(
    (p) => stand.push({ ...p }),
    (d) => geraete.set(d.ip, structuredClone(d))
  )
  await startScan(ADAPTER, options)
  return { geraete, stand }
}

/** mDNS meldet das Gerät gleich nach dem Start. */
function mdnsMeldet(ip: string, hostname: string, services: NetService[] = []): void {
  vi.mocked(browseMdns).mockImplementation((_local, onUpdate) => {
    queueMicrotask(() => onUpdate(ip, { hostname, services }))
    return stoppMdns
  })
}

describe('netscanService', () => {
  beforeEach(() => {
    connects.length = 0
    vi.mocked(readArpTable).mockResolvedValue(new Map())
    vi.mocked(probeAtem).mockImplementation(async (ip) => ip === ATEM_IP)
    vi.mocked(browseMdns).mockReturnValue(stoppMdns)
    vi.mocked(rundfragen).mockReturnValue({ fertig: Promise.resolve(), stopp: stoppRundfrage })
    // Nur das Nachlaufen von mDNS und das Zuhören warten per Timer – die Tests sitzen das nicht aus.
    const real = globalThis.setTimeout
    vi.stubGlobal('setTimeout', (fn: () => void) => real(fn, 0))
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  describe('ATEM: Bonjour zuerst, Handshake nur als Rückfall', () => {
    it('Blackmagic-MAC ohne Bonjour: Handshake über den gewählten Adapter', async () => {
      vi.mocked(readArpTable).mockResolvedValue(new Map([[ATEM_IP, ATEM_MAC]]))
      const d = (await scan()).geraete.get(ATEM_IP)
      expect(readArpTable).toHaveBeenCalledWith(ADAPTER)
      expect(probeAtem).toHaveBeenCalledWith(ATEM_IP, ADAPTER)
      expect(d).toMatchObject({
        mac: ATEM_MAC,
        vendor: 'Blackmagic Design',
        type: 'switcher',
        evidence: 'ATEM-Handshake'
      })
    })

    it('meldet er sich per Bonjour, gibt es keinen Handshake', async () => {
      vi.mocked(readArpTable).mockResolvedValue(new Map([[ATEM_IP, ATEM_MAC]]))
      mdnsMeldet(ATEM_IP, 'ATEM-Mini-Extreme-ISO', [ATEM_BONJOUR])
      const d = (await scan()).geraete.get(ATEM_IP)
      expect(probeAtem).not.toHaveBeenCalled()
      expect(d).toMatchObject({
        hostname: 'ATEM-Mini-Extreme-ISO',
        type: 'switcher',
        model: 'ATEM Mini Extreme ISO',
        evidence: 'Bonjour _blackmagic._tcp (class=AtemSwitcher)'
      })
    })

    it('Geräte ohne Blackmagic-MAC bekommen keinen Handshake', async () => {
      vi.mocked(readArpTable).mockResolvedValue(
        new Map([
          [ATEM_IP, 'aa:bb:cc:dd:ee:ff'],
          [LED_IP, LED_MAC]
        ])
      )
      mdnsMeldet(PULT_IP, 'pult')
      const { geraete } = await scan()
      expect(probeAtem).not.toHaveBeenCalled()
      expect(geraete.get(ATEM_IP)?.type).toBe('unknown')
      expect(geraete.get(LED_IP)).toMatchObject({ type: 'led', evidence: 'MAC NovaStar' })
    })

    it('prüft dieselbe Adresse aus ARP und mDNS nur einmal', async () => {
      vi.mocked(readArpTable).mockResolvedValue(new Map([[ATEM_IP, ATEM_MAC]]))
      mdnsMeldet(ATEM_IP, 'ATEM-Extreme')
      await scan()
      expect(vi.mocked(probeAtem).mock.calls.filter(([ip]) => ip === ATEM_IP)).toHaveLength(1)
      expect(connects.filter((c) => c.host === ATEM_IP)).toHaveLength(PROBE_PORTS.length)
    })
  })

  describe('Rundfragen', () => {
    it('ein Pult, das antwortet, erscheint mit Modell, Name und Firmware', async () => {
      const m32 = liesXinfo(M32_XINFO)
      vi.mocked(rundfragen).mockImplementation((_local, _ziel, onAntwort) => {
        if (m32) queueMicrotask(() => onAntwort(PULT_IP, m32))
        return { fertig: Promise.resolve(), stopp: stoppRundfrage }
      })
      const d = (await scan()).geraete.get(PULT_IP)
      expect(rundfragen).toHaveBeenCalledWith(ADAPTER, '169.254.255.255', expect.any(Function))
      expect(d).toMatchObject({
        type: 'mixer',
        model: 'Midas M32',
        name: 'FOH',
        firmware: '4.06',
        evidence: 'Antwort auf /xinfo'
      })
      // außerhalb des abgetasteten Bereichs: gezielt nachgeprüft
      expect(connects.some((c) => c.host === PULT_IP)).toBe(true)
    })
  })

  describe('Nur zuhören', () => {
    it('kein Anklopfen, kein Handshake – Bonjour, Rundfragen und ARP schon', async () => {
      vi.mocked(readArpTable).mockResolvedValue(new Map([[ATEM_IP, ATEM_MAC]]))
      const m32 = liesXinfo(M32_XINFO)
      vi.mocked(rundfragen).mockImplementation((_local, _ziel, onAntwort) => {
        if (m32) queueMicrotask(() => onAntwort(PULT_IP, m32))
        return { fertig: Promise.resolve(), stopp: stoppRundfrage }
      })
      const { geraete, stand } = await scan({ listenOnly: true })

      expect(connects).toEqual([])
      expect(probeAtem).not.toHaveBeenCalled()
      expect(browseMdns).toHaveBeenCalledWith(ADAPTER, expect.any(Function))
      expect(geraete.get(PULT_IP)?.type).toBe('mixer')
      expect(geraete.get(ATEM_IP)).toMatchObject({ type: 'video', evidence: 'MAC Blackmagic' })
      expect(stand[0]).toMatchObject({ running: true, phase: 'listen', total: 0 })
      expect(stand.at(-1)).toMatchObject({ running: false, phase: 'done', found: 2 })
      expect(stoppMdns).toHaveBeenCalled()
      expect(stoppRundfrage).toHaveBeenCalled()
    })
  })

  describe('Netz und Adapter', () => {
    it('lässt Broadcast und fremde Netze aus ARP, mDNS und Rundfragen weg', async () => {
      vi.mocked(readArpTable).mockResolvedValue(
        new Map([
          ['169.254.255.255', 'ff:ff:ff:ff:ff:ff'],
          ['192.168.178.1', '98:9b:cb:6d:22:30'],
          ['224.0.0.251', '01:00:5e:00:00:fb']
        ])
      )
      mdnsMeldet('192.168.178.20', 'drucker')
      const m32 = liesXinfo(M32_XINFO)
      vi.mocked(rundfragen).mockImplementation((_local, _ziel, onAntwort) => {
        if (m32) queueMicrotask(() => onAntwort('10.0.0.62', m32))
        return { fertig: Promise.resolve(), stopp: stoppRundfrage }
      })
      expect((await scan()).geraete.size).toBe(0)
    })

    it('tastet alles über den gewählten Adapter ab', async () => {
      vi.mocked(readArpTable).mockResolvedValue(new Map([[ATEM_IP, ATEM_MAC]]))
      await scan()
      expect(browseMdns).toHaveBeenCalledWith(ADAPTER, expect.any(Function))
      expect(connects.length).toBeGreaterThan(0)
      expect(connects.every((c) => c.localAddress === ADAPTER)).toBe(true)
      expect(connects.every((c) => PROBE_PORTS.includes(c.port ?? -1))).toBe(true)
      expect(vi.mocked(probeAtem).mock.calls.every(([, local]) => local === ADAPTER)).toBe(true)
    })

    it('Stopp beendet Bonjour und Rundfragen', async () => {
      // Das Antwortfenster läuft noch und endet erst mit dem Stopp – wie in rundfrage.ts.
      let ende: () => void = () => {}
      const fertig = new Promise<void>((r) => (ende = r))
      vi.mocked(rundfragen).mockReturnValue({
        fertig,
        stopp: () => {
          stoppRundfrage()
          ende()
        }
      })
      const lauf = startScan(ADAPTER, { listenOnly: true })
      expect(stopScan()).toMatchObject({ running: false, phase: 'done' })
      expect(stoppMdns).toHaveBeenCalled()
      expect(stoppRundfrage).toHaveBeenCalled()
      await lauf
      expect(readArpTable).not.toHaveBeenCalled()
    })
  })
})
