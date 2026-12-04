// Katalog der Gerätefamilien, die der Netzwerk-Scanner erkennt (Paket F21). Je Familie steht hier,
// woran sie zu erkennen ist – Antwort auf eine Rundfrage, Bonjour-Dienst mit TXT, MAC-Hersteller,
// Port – und woher das stammt. erkenne() wägt ab: Was das Gerät selbst sagt, schlägt jede Vermutung
// (Antwort vor Bonjour, vor MAC und Port, vor MAC allein, vor Port allein). Rein und ohne Netz,
// damit jede Regel einen Test mit aufgezeichneter oder nachgebauter Antwort bekommt
// (netscan/antworten/). Eine neue Familie aufnehmen: Skill „netzwerk-scanner“.
//
// Hier steht auch, welche Pakete der Scan überhaupt senden darf (RUNDFRAGEN, ATEM_HELLO): nur, was
// der Hersteller zum Finden vorsieht, und nur lesend – nie anmelden, abonnieren oder schreiben.
// Ein Test hält jedes dieser Pakete Byte für Byte fest.

import type { NetDeviceType, NetService } from '@shared/types'
import { allgemeinerTyp } from './ports'

/* ------------------------------ Rundfragen ------------------------------ */

/** Was ein Gerät auf eine Rundfrage meldet, schon gelesen. */
export interface GeraeteAntwort {
  frage: string // die Frage, z. B. „/xinfo“ – erscheint als Quelle der Erkennung
  typ: NetDeviceType
  modell: string
  name: string | null
  firmware: string | null
}

export interface Rundfrage {
  id: 'x32' | 'xair' | 'wing'
  frage: string
  port: number
  paket: Buffer
  lies: (msg: Buffer) => GeraeteAntwort | null
  quelle: string
}

/** OSC-Nachricht `/xinfo` ohne Argumente: Adresse und leere Typliste, je auf 4 Byte aufgefüllt –
 *  so, wie die osc-Bibliothek von Companion sie schickt. Fragt nur Name, Modell und Firmware ab:
 *  kein Abo (das wäre `/xremote`), keine Anmeldung. */
export const XINFO = Buffer.from('/xinfo\0\0,\0\0\0', 'latin1')

/** Suchfrage des WING (Klartext, ohne Abschluss). */
export const WING_FRAGE = Buffer.from('WING?', 'latin1')

/** Längste Zeichenkette, die aus einer Antwort übernommen wird (Anzeige, Speicher). */
const MAX_TEXT = 64

/** Text aus einer Geräteantwort säubern: Steuerzeichen weg, gekürzt; leer -> null. */
function sauber(s: string | undefined): string | null {
  if (!s) return null
  // eslint-disable-next-line no-control-regex
  const t = s.replace(/[\u0000-\u001f\u007f]/g, '').trim()
  return t ? t.slice(0, MAX_TEXT) : null
}

/** OSC-Zeichenkette ab `off` (mit NUL abgeschlossen, auf 4 Byte aufgefüllt). */
function oscString(buf: Buffer, off: number): [string, number] | null {
  if (off >= buf.length) return null
  const end = buf.indexOf(0, off)
  if (end < 0) return null
  return [buf.toString('utf8', off, end), (end + 4) & ~3]
}

/** Modell aus `/xinfo` mit Marke: M32 und MR18 sind Midas, X32 und XR18 Behringer. */
function mitMarke(modell: string): string {
  if (/^M/i.test(modell)) return `Midas ${modell}`
  if (/^X/i.test(modell)) return `Behringer ${modell}`
  return modell
}

/** Antwort auf `/xinfo` lesen: OSC `/xinfo ,ssss` mit IP, Name, Modell, Firmware (inoffizielles
 *  X32/M32-Protokoll von P.-G. Maillot; X AIR Remote Control Protocol). Alles andere -> null. */
export function liesXinfo(msg: Buffer): GeraeteAntwort | null {
  const adresse = oscString(msg, 0)
  if (!adresse || adresse[0] !== '/xinfo') return null
  const typen = oscString(msg, adresse[1])
  if (!typen || !/^,ssss/.test(typen[0])) return null
  const werte: string[] = []
  let off = typen[1]
  for (let i = 0; i < 4; i++) {
    const s = oscString(msg, off)
    if (!s) return null
    werte.push(s[0])
    off = s[1]
  }
  const modell = sauber(werte[2])
  if (!modell) return null
  return {
    frage: '/xinfo',
    typ: 'mixer',
    modell: mitMarke(modell),
    name: sauber(werte[1]),
    firmware: sauber(werte[3])
  }
}

/** Antwort auf `WING?` lesen: `WING,<ip>,<name>,<model>,<serial>,<firmware>`, evtl. mit NUL am
 *  Ende (WING Remote Protocols; wing-routing-monitor; libwing). Modell-Kennungen: `wing-compact`,
 *  `wing-rack`, für das große Pult `ngc-full`, `wing` oder `wing-bk`. Die Seriennummer bleibt
 *  ungelesen; von der Firmware („3.0.5-0-g0c2b9d4a:release“) nur die Versionsnummer. */
export function liesWing(msg: Buffer): GeraeteAntwort | null {
  const text = msg.toString('utf8').replace(/\0+$/, '')
  if (!text.startsWith('WING,')) return null
  const teile = text.split(',')
  if (teile.length < 6) return null
  const roh = teile[3] ?? ''
  const modell = /compact/i.test(roh)
    ? 'Behringer WING Compact'
    : /rack/i.test(roh)
      ? 'Behringer WING Rack'
      : 'Behringer WING'
  const firmware = sauber(teile.slice(5).join(','))
  return {
    frage: 'WING?',
    typ: 'mixer',
    modell,
    name: sauber(teile[2]),
    firmware: firmware ? (/^\d+(\.\d+)+/.exec(firmware)?.[0] ?? firmware) : null
  }
}

/** Die Rundfragen eines Scans: je einmal (mit einer Wiederholung) an die Broadcast-Adresse des
 *  gewählten Adapters. X32 und WING antworten an den Absender-Port (rundfrage.ts). */
export const RUNDFRAGEN: readonly Rundfrage[] = [
  {
    id: 'x32',
    frage: '/xinfo',
    port: 10023,
    paket: XINFO,
    lies: liesXinfo,
    quelle: 'Inoffizielles X32/M32-Protokoll (Maillot); Companion behringer-x32'
  },
  {
    id: 'xair',
    frage: '/xinfo',
    port: 10024,
    paket: XINFO,
    lies: liesXinfo,
    quelle: 'X AIR Remote Control Protocol (Music Tribe); Companion behringer-xair'
  },
  {
    id: 'wing',
    frage: 'WING?',
    port: 2222,
    paket: WING_FRAGE,
    lies: liesWing,
    quelle: 'WING Remote Protocols (Music Tribe); wing-routing-monitor'
  }
]

/** Verbindungs-Handshake eines ATEM-Clients (UDP 9910). Ein ATEM antwortet darauf, schaltet aber
 *  nichts: Befehle nimmt er nur in einer bestätigten Sitzung an, und der Scan bestätigt nie. */
export const ATEM_HELLO = Buffer.from([
  0x10, 0x14, 0x53, 0xab, 0x00, 0x00, 0x00, 0x00, 0x00, 0x3a, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00,
  0x00, 0x00, 0x00, 0x00
])

/* -------------------------------- Bonjour -------------------------------- */

export interface BonjourRegel {
  dienst: string // Diensttyp ohne „.local“
  /** Bedingung an einen TXT-Eintrag (Schlüssel klein) */
  txt?: { key: string; wert: RegExp }
  typ: NetDeviceType | ((modell: string | null) => NetDeviceType)
  /** TXT-Schlüssel mit dem Modell, der erste vorhandene gilt */
  modellAus?: string[]
  /** Dienst sagt, was ein Gerät kann, nicht was es ist (NDI, Dante): zählt erst nach Ports */
  schwach?: boolean
  quelle: string
}

// Sennheiser spricht SSC auch in Konferenz-Geräten (TeamConnect Ceiling, TC Bar) – das ist kein Funk.
const sennheiserTyp = (modell: string | null): NetDeviceType =>
  modell && /^(TCC|TC ?Bar|TCB)/i.test(modell) ? 'audio' : 'wireless'

// Shure meldet sich ebenso aus Automischern und Deckenmikrofonen; im Veranstaltungsnetz sind es
// meist Funkempfänger.
const shureTyp = (modell: string | null): NetDeviceType =>
  modell && /^(SCM|MXA|MXN|P300|DCA|ANI|IMX)/i.test(modell) ? 'audio' : 'wireless'

/** Bonjour-Dienste der Familien. Reihenfolge zählt: die Regel mit TXT-Bedingung vor der allgemeinen
 *  desselben Dienstes. Quellen: Manifeste der Companion-Module (bonjourQueries) u. a., siehe
 *  docs/WERKZEUGE.md. */
export const BONJOUR: readonly BonjourRegel[] = [
  {
    dienst: '_blackmagic._tcp',
    txt: { key: 'class', wert: /^AtemSwitcher$/i },
    typ: 'switcher',
    modellAus: ['name'],
    quelle: 'Companion bmd-atem'
  },
  { dienst: '_switcher_ctrl._udp', typ: 'switcher', quelle: 'Companion bmd-atem' },
  {
    dienst: '_blackmagic._tcp',
    txt: { key: 'class', wert: /^(Videohub|SmartView|MultiView)$/i },
    typ: 'video',
    modellAus: ['name'],
    quelle: 'Companion bmd-videohub, bmd-smartview, bmd-multiview4'
  },
  // Jede andere Blackmagic-Klasse (HyperDeck, Web Presenter, Teranex …): Video, aber kein Mischer.
  { dienst: '_blackmagic._tcp', typ: 'video', modellAus: ['name'], quelle: 'Blackmagic Bonjour' },
  { dienst: '_hyperdeck_ctrl._tcp', typ: 'video', quelle: 'Companion bmd-hyperdeck' },
  { dienst: '_ypa-scp._tcp', typ: 'mixer', quelle: 'Companion yamaha-rcp' },
  {
    dienst: '_ssc._udp',
    typ: sennheiserTyp,
    modellAus: ['model'],
    quelle: 'Companion sennheiser-digital6000; Sennheiser SSC'
  },
  {
    dienst: '_ssc._tcp',
    typ: sennheiserTyp,
    modellAus: ['model'],
    quelle: 'pyssc (SSCv2, an der Aufzeichnung prüfen)'
  },
  { dienst: '_shure._tcp', typ: shureTyp, modellAus: ['model'], quelle: 'Companion shure-scm820' },
  { dienst: '_shure._udp', typ: shureTyp, modellAus: ['model'], quelle: 'Companion shure-dca901' },
  {
    dienst: '_riedel._tcp',
    typ: 'audio',
    modellAus: ['devicetype'],
    quelle: 'Companion riedel-smartpanel'
  },
  { dienst: '_luminex._tcp', typ: 'router', quelle: 'Companion luminex' },
  { dienst: '_epiphan._tcp', typ: 'video', quelle: 'Companion epiphan' },
  { dienst: '_oseectrl._tcp', typ: 'switcher', quelle: 'Companion osee' },
  { dienst: '_ember._tcp', typ: 'audio', schwach: true, quelle: 'Companion emberplus' },
  { dienst: '_netaudio-arc._udp', typ: 'audio', schwach: true, quelle: 'netaudio (Dante)' },
  { dienst: '_netaudio-cmc._udp', typ: 'audio', schwach: true, quelle: 'netaudio (Dante)' },
  { dienst: '_netaudio-dbc._udp', typ: 'audio', schwach: true, quelle: 'netaudio (Dante)' },
  { dienst: '_ndi._tcp', typ: 'video', schwach: true, quelle: 'NDI: mDNS' }
]

/** Diensttypen, nach denen der Scan fragt (ohne „.local“), je einmal. */
export const BONJOUR_DIENSTE: readonly string[] = [...new Set(BONJOUR.map((r) => r.dienst))]

/** Dienste, an denen ein Blackmagic-Gerät schon sagt, was es ist: dann kein ATEM-Handshake. */
const BLACKMAGIC_DIENSTE = ['_blackmagic._tcp', '_switcher_ctrl._udp', '_hyperdeck_ctrl._tcp']

export function hatBlackmagicBonjour(services: Pick<NetService, 'type'>[]): boolean {
  return services.some((s) => BLACKMAGIC_DIENSTE.includes(s.type))
}

function bonjourRegel(s: NetService): BonjourRegel | null {
  for (const r of BONJOUR) {
    if (r.dienst !== s.type) continue
    if (r.txt && !r.txt.wert.test(s.txt?.[r.txt.key] ?? '')) continue
    return r
  }
  return null
}

/* ------------------------------ MAC und Port ------------------------------ */

interface MacRegel {
  hersteller: RegExp // auf den Herstellernamen aus dem Register
  typ: NetDeviceType
  familie: string
}

/** Die MAC allein setzt den Typ nur bei Herstellern, deren Geräte im Netz fast immer einer Art
 *  sind. Eingebaute Module bringen ihren eigenen Hersteller mit (eine Dante-Karte meldet Audinate),
 *  deshalb hier kein Audinate. */
const MAC_TYP: readonly MacRegel[] = [
  { hersteller: /novastar/i, typ: 'led', familie: 'NovaStar' },
  { hersteller: /colorlight/i, typ: 'led', familie: 'Colorlight' },
  { hersteller: /megapixel vr/i, typ: 'led', familie: 'Megapixel' },
  // Allen & Heath und Brompton stehen (Dezember 2026) nicht unter eigenem Namen im Register – die
  // Regeln greifen erst, wenn sie dort auftauchen; bis dahin finden sie die Abfragen aus F22.
  { hersteller: /brompton/i, typ: 'led', familie: 'Brompton' },
  { hersteller: /allen\s*(&|and)\s*heath/i, typ: 'mixer', familie: 'Allen & Heath' },
  { hersteller: /sennheiser/i, typ: 'wireless', familie: 'Sennheiser' },
  { hersteller: /shure/i, typ: 'wireless', familie: 'Shure' },
  // Ob Mischer, Recorder oder Konverter, sagt erst Bonjour oder der Handshake.
  { hersteller: /blackmagic/i, typ: 'video', familie: 'Blackmagic' }
]

export function istBlackmagic(vendor: string | null): boolean {
  return !!vendor && /blackmagic/i.test(vendor)
}

interface PortRegel {
  port: number
  typ: NetDeviceType
  familie: string
}

/** Ports, die eine Familie verraten. 8001 (NovaStar COEX) bewusst nicht: allein kein Beleg (auch
 *  Samsung-Displays), und mit NovaStar-MAC steht der Typ schon fest. */
const PORT_TYP: readonly PortRegel[] = [
  { port: 5200, typ: 'led', familie: 'NovaStar' },
  { port: 15200, typ: 'led', familie: 'NovaStar' },
  { port: 4352, typ: 'projector', familie: 'PJLink' }
]

/* -------------------------------- Abwägen -------------------------------- */

/** Stärke eines Hinweises: höher schlägt niedriger (Festlegung 4 in F21). */
const STAERKE = {
  antwort: 100,
  handshake: 90,
  bonjour: 80,
  macPort: 60,
  mac: 50,
  port: 40,
  allgemein: 30,
  bonjourSchwach: 20,
  web: 10
} as const

export interface Merkmale {
  ports: number[]
  vendor: string | null
  services: NetService[]
  /** ATEM hat den Handshake beantwortet */
  atem?: boolean
  antworten?: GeraeteAntwort[]
}

export interface Erkennung {
  type: NetDeviceType
  model: string | null
  name: string | null
  firmware: string | null
  evidence: string | null
}

interface Kandidat {
  typ: NetDeviceType
  staerke: number
  quelle: string
  modell?: string | null
  name?: string | null
  firmware?: string | null
}

function modellAus(r: BonjourRegel, s: NetService): string | null {
  for (const key of r.modellAus ?? []) {
    const v = sauber(s.txt?.[key])
    if (v) return v
  }
  return null
}

/** Typ, Modell, Name und Firmware aus allen Hinweisen eines Geräts. Den Typ setzt der stärkste
 *  Hinweis; Modell, Name und Firmware kommen je vom stärksten, der sie kennt. */
export function erkenne(m: Merkmale): Erkennung {
  const k: Kandidat[] = []
  for (const a of m.antworten ?? []) {
    k.push({
      typ: a.typ,
      staerke: STAERKE.antwort,
      quelle: `Antwort auf ${a.frage}`,
      modell: a.modell,
      name: a.name,
      firmware: a.firmware
    })
  }
  if (m.atem) k.push({ typ: 'switcher', staerke: STAERKE.handshake, quelle: 'ATEM-Handshake' })
  for (const s of m.services) {
    const r = bonjourRegel(s)
    if (!r) continue
    const modell = modellAus(r, s)
    const bedingung = r.txt ? ` (${r.txt.key}=${s.txt?.[r.txt.key]})` : ''
    k.push({
      typ: typeof r.typ === 'function' ? r.typ(modell) : r.typ,
      staerke: r.schwach ? STAERKE.bonjourSchwach : STAERKE.bonjour,
      quelle: `Bonjour ${s.type}${bedingung}`,
      // Ein schwacher Dienst beschreibt eine Fähigkeit – sein Name ist nicht der des Geräts.
      modell: r.schwach ? null : modell,
      name: r.schwach ? null : sauber(s.name)
    })
  }
  const mac = m.vendor ? MAC_TYP.find((r) => r.hersteller.test(m.vendor ?? '')) : undefined
  const port = PORT_TYP.find((r) => m.ports.includes(r.port))
  if (mac && port && mac.familie === port.familie) {
    k.push({
      typ: mac.typ,
      staerke: STAERKE.macPort,
      quelle: `MAC ${mac.familie} und Port ${port.port}`
    })
  } else {
    if (mac) k.push({ typ: mac.typ, staerke: STAERKE.mac, quelle: `MAC ${mac.familie}` })
    if (port) {
      k.push({
        typ: port.typ,
        staerke: STAERKE.port,
        quelle: `Port ${port.port} (${port.familie})`
      })
    }
  }
  const allg = allgemeinerTyp(m)
  if (allg) {
    k.push({
      typ: allg.typ,
      staerke: allg.typ === 'web' ? STAERKE.web : STAERKE.allgemein,
      quelle: allg.quelle
    })
  }

  // sort ist stabil: Bei gleicher Stärke gewinnt der zuerst gesammelte Hinweis.
  k.sort((a, b) => b.staerke - a.staerke)
  const best = k[0]
  if (!best) return { type: 'unknown', model: null, name: null, firmware: null, evidence: null }
  const feld = (f: 'modell' | 'name' | 'firmware'): string | null =>
    k.find((c) => c[f])?.[f] ?? null
  return {
    type: best.typ,
    model: feld('modell'),
    name: feld('name'),
    firmware: feld('firmware'),
    evidence: best.quelle
  }
}
