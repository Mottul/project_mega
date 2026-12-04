// Bonjour-Antworten (mDNS, RFC 6762/6763) von Geräten im Veranstaltungsnetz – für die Tests, nicht
// für die App. Alle nachgebaut: Diensttyp und TXT-Schlüssel aus den Bonjour-Abfragen der
// Companion-Module (siehe Quelle je Gerät), Namen und Adressen erfunden. Aufzeichnungen echter
// Geräte kommen dazu, statt die nachgebauten zu ersetzen.

const u16 = (n: number): Buffer => {
  const b = Buffer.alloc(2)
  b.writeUInt16BE(n)
  return b
}

const u32 = (n: number): Buffer => {
  const b = Buffer.alloc(4)
  b.writeUInt32BE(n)
  return b
}

export const A = 1
export const PTR = 12
export const TXT = 16
export const SRV = 33

/** DNS-Name aus Labels: „ATEM Mini._blackmagic._tcp.local“ hat den Instanznamen als ein Label,
 *  auch wenn er Punkte enthielte – deshalb Labels statt eines Strings. */
export function dnsName(...labels: string[]): Buffer {
  const teile: Buffer[] = []
  for (const l of labels) {
    const b = Buffer.from(l, 'utf8')
    teile.push(Buffer.from([b.length]), b)
  }
  teile.push(Buffer.from([0]))
  return Buffer.concat(teile)
}

const name = (n: string | Buffer): Buffer => (typeof n === 'string' ? dnsName(...n.split('.')) : n)

/** Ein Eintrag (Klasse IN, TTL 120). Ein Name als String wird an den Punkten geteilt. */
export function rr(n: string | Buffer, typ: number, rdata: Buffer): Buffer {
  return Buffer.concat([name(n), u16(typ), u16(1), u32(120), u16(rdata.length), rdata])
}

export const ipDaten = (ip: string): Buffer => Buffer.from(ip.split('.').map(Number))

export const srvDaten = (port: number, ziel: string | Buffer): Buffer =>
  Buffer.concat([u16(0), u16(0), u16(port), name(ziel)])

/** TXT-Daten: je Eintrag ein Längenbyte und „schlüssel=wert“. */
export function txtDaten(eintraege: string[]): Buffer {
  return Buffer.concat(
    eintraege.flatMap((e) => {
      const b = Buffer.from(e, 'utf8')
      return [Buffer.from([b.length]), b]
    })
  )
}

/** Antwort-Nachricht: der erste Eintrag als Antwort, die übrigen als Zusatz – so schicken Geräte
 *  den PTR mit SRV, TXT und A. */
export function antwort(eintraege: Buffer[]): Buffer {
  const kopf = Buffer.concat([
    u16(0), // Kennung
    u16(0x8400), // Antwort, maßgeblich
    u16(0), // Fragen
    u16(eintraege.length ? 1 : 0), // Antworten
    u16(0), // Autorität
    u16(Math.max(0, eintraege.length - 1)) // Zusatz
  ])
  return Buffer.concat([kopf, ...eintraege])
}

export interface Dienst {
  typ: string // mit „.local“
  instanz: string
  host: string // mit „.local“
  ip: string
  port: number
  txt?: string[]
}

/** Vollständige Antwort auf die PTR-Frage nach dem Diensttyp: PTR, SRV, TXT, A. */
export function dienstAntwort(d: Dienst): Buffer {
  const instanz = dnsName(d.instanz, ...d.typ.split('.'))
  return antwort([
    rr(d.typ, PTR, instanz),
    rr(instanz, SRV, srvDaten(d.port, d.host)),
    rr(instanz, TXT, txtDaten(d.txt ?? [])),
    rr(d.host, A, ipDaten(d.ip))
  ])
}

/** Antwort auf `_services._dns-sd._udp.local`: Das Gerät zählt seine Diensttypen auf. */
export function diensteListe(typen: string[]): Buffer {
  return antwort(typen.map((t) => rr('_services._dns-sd._udp.local', PTR, name(t))))
}

/** ATEM Mini Extreme ISO. Quelle: Companion bmd-atem (`_blackmagic._tcp`, class=AtemSwitcher). */
export const ATEM_MINI_EXTREME: Dienst = {
  typ: '_blackmagic._tcp.local',
  instanz: 'ATEM Mini Extreme ISO',
  host: 'ATEM-Mini-Extreme-ISO.local',
  ip: '192.168.10.240',
  port: 9910,
  txt: ['txtvers=1', 'name=ATEM Mini Extreme ISO', 'class=AtemSwitcher']
}

/** HyperDeck – auch `_blackmagic._tcp`, aber eine andere Klasse: Video, kein Mischer. */
export const HYPERDECK: Dienst = {
  typ: '_blackmagic._tcp.local',
  instanz: 'HyperDeck Studio HD Mini',
  host: 'HyperDeck-Studio-HD-Mini.local',
  ip: '192.168.10.241',
  port: 9993,
  txt: ['txtvers=1', 'name=HyperDeck Studio HD Mini', 'class=HyperDeck']
}

/** Sennheiser EM 6000 (Digital 6000). Quelle: Companion sennheiser-digital6000 (`_ssc._udp`,
 *  TXT „Model“ mit großem M – Schlüssel zählen ohne Groß/klein). */
export const SENNHEISER_EM6000: Dienst = {
  typ: '_ssc._udp.local',
  instanz: 'EM 6000 Rack 1',
  host: 'EM6000-1.local',
  ip: '192.168.10.31',
  port: 45,
  txt: ['Model=EM6000']
}

/** Sennheiser TeamConnect Ceiling 2: spricht auch SSC, ist aber ein Deckenmikrofon, kein Funk. */
export const SENNHEISER_TCC2: Dienst = {
  typ: '_ssc._udp.local',
  instanz: 'TCC2 Saal',
  host: 'TCC2-Saal.local',
  ip: '192.168.10.32',
  port: 45,
  txt: ['model=TCC2']
}

/** Shure SCM820 (Automischer). Quelle: Companion shure-scm820 (`_shure._tcp`, TXT model). */
export const SHURE_SCM820: Dienst = {
  typ: '_shure._tcp.local',
  instanz: 'SCM820-Buehne',
  host: 'SCM820-Buehne.local',
  ip: '192.168.10.41',
  port: 2202,
  txt: ['model=SCM820']
}
