// Minimaler, abhängigkeitsfreier Bonjour/mDNS-Browser (DNS-SD). Fragt gängige Diensttypen und die
// der Gerätefamilien (Katalog geraete.ts) per Multicast ab und wertet A-, PTR-, SRV- und
// TXT-Antworten aus, um je IP einen Hostnamen und die angebotenen Dienste mit ihren TXT-Einträgen
// (Geräteklasse, Modell) zu ermitteln. Reine Anzeige-Anreicherung: alles ist defensiv gekapselt und
// darf den restlichen Scan nie stören.
//
// Jede Frage geht einmal ins Netz. Diensttypen, die die Abfrage `_services._dns-sd._udp` aufzählt,
// fragt er je einmal nach (gedeckelt). Hält das System Port 5353, fragt er ersatzweise von einem
// freien Port – dann antworten die Geräte direkt an diesen (RFC 6762, 6.7).

import { createSocket, type Socket } from 'node:dgram'
import type { NetService } from '@shared/types'
import { BONJOUR_DIENSTE } from './geraete'

const MDNS_ADDR = '224.0.0.251'
const MDNS_PORT = 5353

// Allgemeine Diensttypen (Kameras, AirPlay/Cast, Drucker, Web), dazu die der Gerätefamilien.
const ALLGEMEINE_DIENSTE = [
  '_services._dns-sd._udp',
  '_http._tcp',
  '_https._tcp',
  '_rtsp._tcp',
  '_workstation._tcp',
  '_ssh._tcp',
  '_googlecast._tcp',
  '_airplay._tcp',
  '_raop._tcp',
  '_ipp._tcp',
  '_printer._tcp',
  '_axis-video._tcp',
  '_pdl-datastream._tcp'
]

/** Abgefragte Diensttypen (PTR), je einmal. Exportiert für den Test der gesendeten Pakete. */
export const SERVICE_TYPES: readonly string[] = [
  ...new Set([...ALLGEMEINE_DIENSTE, ...BONJOUR_DIENSTE].map((t) => `${t}.local`))
]

/** Höchstens so viele Diensttypen aus `_services._dns-sd._udp` werden nachgefragt. */
export const MAX_NACHFRAGEN = 20

// TXT-Einträge kommen vom Gerät: gedeckelt, damit ein gesprächiges Gerät die Anzeige nicht flutet.
const MAX_TXT_KEYS = 16
const MAX_TXT_KEY = 32
const MAX_TXT_WERT = 100

type MdnsData =
  | { kind: 'a'; ip: string }
  | { kind: 'ptr'; ptr: string }
  | { kind: 'srv'; target: string; port: number }
  | { kind: 'txt'; txt: Record<string, string> }
  | { kind: 'other' }

export interface MdnsRecord {
  name: string
  type: number
  data: MdnsData
}

/** DNS-Namen ab `off` lesen (mit 0xC0-Kompression). Liefert [name, nextOffset]. */
function readName(buf: Buffer, off: number): [string, number] {
  const labels: string[] = []
  let pos = off
  let next = -1
  let jumped = false
  let guard = 0
  while (guard++ < 128) {
    if (pos < 0 || pos >= buf.length) break
    const len = buf[pos]
    if (len === 0) {
      if (!jumped) next = pos + 1
      break
    }
    if ((len & 0xc0) === 0xc0) {
      if (pos + 1 >= buf.length) break
      const ptr = ((len & 0x3f) << 8) | buf[pos + 1]
      if (!jumped) next = pos + 2
      jumped = true
      pos = ptr
      continue
    }
    const start = pos + 1
    const end = start + len
    if (end > buf.length) break
    labels.push(buf.toString('utf8', start, end))
    pos = end
  }
  if (next < 0) next = pos + 1
  return [labels.join('.'), next]
}

/** TXT-Daten: Folge von Zeichenketten mit Längenbyte, je „schlüssel=wert“ (RFC 6763, 6). Schlüssel
 *  klein (Groß/klein zählt dort nicht); kommt einer doppelt vor, gilt der erste. */
function readTxt(buf: Buffer, start: number, len: number): Record<string, string> {
  const txt: Record<string, string> = {}
  let pos = start
  const end = start + len
  let n = 0
  while (pos < end && n < MAX_TXT_KEYS) {
    const l = buf[pos]
    const s = buf.toString('utf8', pos + 1, Math.min(pos + 1 + l, end))
    pos += 1 + l
    const eq = s.indexOf('=')
    const key = (eq < 0 ? s : s.slice(0, eq)).trim().toLowerCase().slice(0, MAX_TXT_KEY)
    if (!key || key in txt) continue
    txt[key] = eq < 0 ? '' : s.slice(eq + 1).slice(0, MAX_TXT_WERT)
    n++
  }
  return txt
}

/** Eine DNS/mDNS-Nachricht in Resource Records zerlegen (A/PTR/SRV/TXT genau, Rest als 'other').
 *  Exportiert für Tests. */
export function parseMdnsMessage(buf: Buffer): MdnsRecord[] {
  const records: MdnsRecord[] = []
  if (buf.length < 12) return records
  const qd = buf.readUInt16BE(4)
  const total = buf.readUInt16BE(6) + buf.readUInt16BE(8) + buf.readUInt16BE(10)
  let off = 12
  for (let i = 0; i < qd; i++) {
    const [, next] = readName(buf, off)
    off = next + 4 // QTYPE + QCLASS
    if (off > buf.length) return records
  }
  for (let i = 0; i < total; i++) {
    if (off + 10 > buf.length) break
    const [name, afterName] = readName(buf, off)
    let p = afterName
    if (p + 10 > buf.length) break
    const type = buf.readUInt16BE(p)
    p += 8 // TYPE(2) + CLASS(2) + TTL(4)
    const rdlen = buf.readUInt16BE(p)
    p += 2
    const rdStart = p
    if (rdStart + rdlen > buf.length) break
    let data: MdnsData = { kind: 'other' }
    if (type === 1 && rdlen === 4) {
      data = {
        kind: 'a',
        ip: `${buf[rdStart]}.${buf[rdStart + 1]}.${buf[rdStart + 2]}.${buf[rdStart + 3]}`
      }
    } else if (type === 12) {
      const [ptr] = readName(buf, rdStart)
      data = { kind: 'ptr', ptr }
    } else if (type === 33 && rdlen >= 7) {
      const port = buf.readUInt16BE(rdStart + 4)
      const [target] = readName(buf, rdStart + 6)
      data = { kind: 'srv', target, port }
    } else if (type === 16) {
      data = { kind: 'txt', txt: readTxt(buf, rdStart, rdlen) }
    }
    records.push({ name, type, data })
    off = rdStart + rdlen
  }
  return records
}

/** PTR-Anfrage nach `name` (QM, Kennung 0 – RFC 6762, 18.1). Exportiert für den Test der
 *  gesendeten Pakete: Mehr als solche Fragen schickt der Browser nie. */
export function buildPtrQuery(name: string): Buffer {
  const bufs: Buffer[] = [Buffer.from([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0])] // Kopf, 1 Frage
  for (const part of name.split('.')) {
    const b = Buffer.from(part, 'utf8')
    bufs.push(Buffer.from([b.length]), b)
  }
  bufs.push(Buffer.from([0, 0, 12, 0, 1])) // Wurzel, QTYPE=PTR(12), QCLASS=IN(1)
  return Buffer.concat(bufs)
}

// Nur echte Diensttypen nachfragen („_name._tcp.local“), nichts, was ein Gerät sonst meldet.
// Unterstriche im Namen kommen vor (Blackmagic _switcher_ctrl, Genelec _smart_ip).
const DIENSTTYP = /^_[a-z0-9_-]{1,40}\._(tcp|udp)\.local$/i

const stripLocal = (n: string): string => n.replace(/\.?local\.?$/i, '').replace(/\.$/, '')

/** Instanzname ohne den Diensttyp dahinter („FOH._ssc._udp.local“ -> „FOH“); Punkte im Namen
 *  bleiben erhalten. */
function instanceName(instance: string, service: string): string {
  return instance.endsWith(`.${service}`)
    ? instance.slice(0, -(service.length + 1))
    : instance.split('.')[0] || instance
}

export interface MdnsInfo {
  hostname?: string
  services: NetService[]
}

/** Startet einen mDNS-Browse über den Adapter `localAddress`. `onUpdate(ip, info)` wird für
 *  Hostnamen und Dienste aufgerufen (mehrfach möglich). Liefert eine Stopp-Funktion. */
export function browseMdns(
  localAddress: string,
  onUpdate: (ip: string, info: MdnsInfo) => void
): () => void {
  const aByName = new Map<string, string>() // Name -> IP (A-Record)
  const srvByInstance = new Map<string, { target: string; port: number }>()
  const txtByInstance = new Map<string, Record<string, string>>()
  const ptrs = new Map<string, { service: string; instance: string }>()
  const sentHost = new Set<string>()
  const sentService = new Map<string, string>() // Instanz -> zuletzt gemeldeter Stand
  const gefragt = new Set<string>(SERVICE_TYPES.map((t) => t.toLowerCase()))
  let nachgefragt = 0
  let primaer: Socket | null = null // Port 5353
  let ersatz: Socket | null = null // freier Port, nur wenn 5353 nicht geht
  let aktiv: Socket | null = null // der Socket, über den gefragt wurde
  let gestoppt = false

  const recompute = (): void => {
    for (const [name, ip] of aByName) {
      const host = stripLocal(name)
      const key = ip + '|' + host
      if (host && !sentHost.has(key)) {
        sentHost.add(key)
        onUpdate(ip, { hostname: host, services: [] })
      }
    }
    for (const { service, instance } of ptrs.values()) {
      const srv = srvByInstance.get(instance)
      if (!srv) continue
      const ip = aByName.get(srv.target)
      if (!ip) continue
      const txt = txtByInstance.get(instance)
      const svc: NetService = {
        type: stripLocal(service),
        name: instanceName(instance, service),
        port: srv.port,
        ...(txt ? { txt } : {})
      }
      // Nur Neues melden: Sonst ginge jede Antwort für jeden Dienst erneut an den Renderer.
      const stand = `${ip}|${svc.port}|${JSON.stringify(txt ?? null)}`
      if (sentService.get(instance) === stand) continue
      sentService.set(instance, stand)
      onUpdate(ip, { services: [svc] })
    }
  }

  const fragen = (s: Socket, name: string): void => {
    try {
      s.send(buildPtrQuery(name), MDNS_PORT, MDNS_ADDR, () => {
        /* Senden best effort */
      })
    } catch {
      /* Socket schon zu */
    }
  }

  const alleFragen = (s: Socket): void => {
    aktiv = s
    for (const t of SERVICE_TYPES) fragen(s, t)
  }

  // Ein Gerät zählt seine Diensttypen auf: je Typ einmal nachfragen, gedeckelt.
  const nachfragen = (typ: string): void => {
    const key = typ.toLowerCase()
    if (gefragt.has(key) || nachgefragt >= MAX_NACHFRAGEN || !DIENSTTYP.test(typ)) return
    gefragt.add(key)
    nachgefragt++
    if (aktiv && !gestoppt) fragen(aktiv, typ)
  }

  const onMessage = (msg: Buffer): void => {
    if (gestoppt) return
    try {
      for (const r of parseMdnsMessage(msg)) {
        if (r.data.kind === 'a') aByName.set(r.name, r.data.ip)
        else if (r.data.kind === 'srv')
          srvByInstance.set(r.name, { target: r.data.target, port: r.data.port })
        else if (r.data.kind === 'txt') txtByInstance.set(r.name, r.data.txt)
        else if (r.data.kind === 'ptr') {
          if (/^_services\._dns-sd\._udp\.local$/i.test(r.name)) nachfragen(r.data.ptr)
          else ptrs.set(`${r.name}|${r.data.ptr}`, { service: r.name, instance: r.data.ptr })
        }
      }
      recompute()
    } catch {
      /* mDNS darf den Scan nie stören */
    }
  }

  const schliessen = (s: Socket | null): void => {
    try {
      s?.close()
    } catch {
      /* schon zu */
    }
    if (s && aktiv === s) aktiv = null
  }

  // Ersatzweg: Hält das System 5353, von einem freien Port des Adapters fragen. Die Geräte antworten
  // dann direkt an diesen Port (RFC 6762, 6.7) – nur dann, damit keine Frage doppelt ins Netz geht.
  const ersatzweg = (): void => {
    if (gestoppt || ersatz) return
    try {
      const e = createSocket('udp4')
      ersatz = e
      e.on('message', onMessage)
      e.on('error', () => schliessen(e))
      e.bind(0, localAddress, () => {
        if (gestoppt) return
        try {
          e.setMulticastInterface(localAddress)
          e.setMulticastTTL(255)
        } catch {
          /* ohne Wahl des Adapters fragt eben die Route */
        }
        alleFragen(e)
      })
    } catch {
      /* dann eben keine mDNS-Treffer */
    }
  }

  try {
    const s = createSocket({ type: 'udp4', reuseAddr: true })
    primaer = s
    let gebunden = false
    s.on('message', onMessage)
    s.on('error', () => {
      schliessen(s)
      if (!gebunden) ersatzweg()
    })
    s.bind(MDNS_PORT, () => {
      if (gestoppt) return
      gebunden = true
      try {
        // Ohne Angabe nimmt das System seinen bevorzugten Adapter – meist das WLAN, nicht das
        // Kabel zum Mischer.
        s.addMembership(MDNS_ADDR, localAddress)
        s.setMulticastInterface(localAddress)
        s.setMulticastTTL(255)
      } catch {
        // Ohne Beitritt zur Gruppe kämen keine Antworten an: also der Ersatzweg.
        schliessen(s)
        ersatzweg()
        return
      }
      alleFragen(s)
    })
  } catch {
    ersatzweg()
  }

  return () => {
    gestoppt = true
    schliessen(primaer)
    schliessen(ersatz)
  }
}
