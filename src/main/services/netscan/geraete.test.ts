import { describe, expect, it } from 'vitest'
import type { NetService } from '@shared/types'
import {
  M32_XINFO,
  WING_COMPACT,
  WING_FULL,
  X32_INFO,
  X32_XINFO,
  XR18_XINFO
} from './antworten/pulte'
import {
  ATEM_HELLO,
  BONJOUR,
  BONJOUR_DIENSTE,
  RUNDFRAGEN,
  WING_FRAGE,
  XINFO,
  erkenne,
  hatBlackmagicBonjour,
  istBlackmagic,
  liesWing,
  liesXinfo,
  type Merkmale
} from './geraete'

const ohne: Merkmale = { ports: [], vendor: null, services: [] }

const dienst = (type: string, txt?: Record<string, string>, name = 'Gerät'): NetService => ({
  type,
  name,
  port: 0,
  ...(txt ? { txt } : {})
})

const osc = (...teile: string[]): Buffer => Buffer.from(teile.join(''), 'latin1')

describe('geraete – Pakete, die der Scan senden darf', () => {
  it('/xinfo ohne Argumente: 12 Byte, kein Abo, keine Anmeldung', () => {
    expect(XINFO.toString('hex')).toBe('2f78696e666f00002c000000')
  })

  it('WING? als Klartext, 5 Byte', () => {
    expect(WING_FRAGE.toString('hex')).toBe('57494e473f')
  })

  it('ATEM-Hello, 20 Byte, wie bisher', () => {
    expect(ATEM_HELLO.toString('hex')).toBe('101453ab00000000003a00000100000000000000')
  })

  it('Rundfragen an die Ports der Hersteller', () => {
    expect(RUNDFRAGEN.map((r) => [r.id, r.port, r.paket])).toEqual([
      ['x32', 10023, XINFO],
      ['xair', 10024, XINFO],
      ['wing', 2222, WING_FRAGE]
    ])
  })
})

describe('geraete – Antwort auf /xinfo', () => {
  it('Midas M32 mit Name und Firmware', () => {
    expect(liesXinfo(M32_XINFO)).toEqual({
      frage: '/xinfo',
      typ: 'mixer',
      modell: 'Midas M32',
      name: 'FOH',
      firmware: '4.06'
    })
  })

  it('X32 und XR18 tragen die Marke Behringer', () => {
    expect(liesXinfo(X32_XINFO)).toMatchObject({ modell: 'Behringer X32', name: 'X32-02-4A-53' })
    expect(liesXinfo(XR18_XINFO)).toMatchObject({ modell: 'Behringer XR18', firmware: '1.17' })
  })

  it('andere Frage, abgeschnitten, falsche Typliste oder ohne Modell: keine Antwort', () => {
    expect(liesXinfo(X32_INFO)).toBeNull()
    expect(liesXinfo(M32_XINFO.subarray(0, 30))).toBeNull()
    expect(liesXinfo(osc('/xinfo\0\0', ',sss\0\0\0\0', 'a\0\0\0', 'b\0\0\0', 'c\0\0\0'))).toBeNull()
    expect(
      liesXinfo(osc('/xinfo\0\0', ',ssss\0\0\0', '1.2.3.4\0', 'FOH\0', '\0\0\0\0', '4.06\0\0\0\0'))
    ).toBeNull()
    expect(liesXinfo(WING_COMPACT)).toBeNull()
    expect(liesXinfo(Buffer.from([1, 2, 3]))).toBeNull()
    expect(liesXinfo(Buffer.alloc(0))).toBeNull()
  })

  it('Steuerzeichen fallen weg, lange Namen werden gekürzt', () => {
    const lang = 'A'.repeat(99) // 99 + NUL = 100 Byte, schon auf 4 aufgefüllt
    const a = liesXinfo(
      osc('/xinfo\0\0', ',ssss\0\0\0', '1.2.3.4\0', lang + '\0', 'M\x0732\0\0\0\0', '4.06\0\0\0\0')
    )
    expect(a?.modell).toBe('Midas M32')
    expect(a?.name).toHaveLength(64)
  })
})

describe('geraete – Antwort auf WING?', () => {
  it('WING Compact (Aufzeichnung): Modell, Name, Versionsnummer', () => {
    expect(liesWing(WING_COMPACT)).toEqual({
      frage: 'WING?',
      typ: 'mixer',
      modell: 'Behringer WING Compact',
      name: 'WING-PP-93892216',
      firmware: '3.0.5'
    })
  })

  it('großes WING, NUL am Ende; Rack', () => {
    expect(liesWing(WING_FULL)).toMatchObject({ modell: 'Behringer WING', name: 'PGM' })
    expect(liesWing(Buffer.from('WING,1.2.3.4,Rack,wing-rack,S1,3.0'))?.modell).toBe(
      'Behringer WING Rack'
    )
  })

  it('zu wenige Felder oder fremde Antwort: keine Antwort', () => {
    expect(liesWing(Buffer.from('WING,1.2.3.4,PGM'))).toBeNull()
    expect(liesWing(Buffer.from('XING,1.2.3.4,PGM,ngc-full,S,1.0'))).toBeNull()
    expect(liesWing(M32_XINFO)).toBeNull()
  })
})

describe('geraete – erkenne: je Familie', () => {
  it('Mischpult aus der Antwort auf /xinfo', () => {
    const a = liesXinfo(M32_XINFO)
    expect(erkenne({ ...ohne, antworten: a ? [a] : [] })).toEqual({
      type: 'mixer',
      model: 'Midas M32',
      name: 'FOH',
      firmware: '4.06',
      evidence: 'Antwort auf /xinfo'
    })
  })

  it('ATEM aus Bonjour: Klasse AtemSwitcher, Modell aus TXT', () => {
    const e = erkenne({
      ...ohne,
      vendor: 'Blackmagic Design',
      services: [
        dienst(
          '_blackmagic._tcp',
          { class: 'AtemSwitcher', name: 'ATEM Mini Extreme ISO' },
          'ATEM Mini Extreme ISO'
        )
      ]
    })
    expect(e).toMatchObject({
      type: 'switcher',
      model: 'ATEM Mini Extreme ISO',
      evidence: 'Bonjour _blackmagic._tcp (class=AtemSwitcher)'
    })
    expect(erkenne({ ...ohne, services: [dienst('_switcher_ctrl._udp')] }).type).toBe('switcher')
  })

  it('andere Blackmagic-Geräte sind Video, keine Mischer', () => {
    expect(
      erkenne({ ...ohne, services: [dienst('_blackmagic._tcp', { class: 'HyperDeck' })] })
    ).toMatchObject({ type: 'video', evidence: 'Bonjour _blackmagic._tcp' })
    expect(
      erkenne({ ...ohne, services: [dienst('_blackmagic._tcp', { class: 'Videohub' })] }).evidence
    ).toBe('Bonjour _blackmagic._tcp (class=Videohub)')
    expect(erkenne({ ...ohne, vendor: 'Blackmagic Design' })).toMatchObject({
      type: 'video',
      evidence: 'MAC Blackmagic'
    })
  })

  it('ATEM aus dem Handshake', () => {
    expect(erkenne({ ...ohne, vendor: 'Blackmagic Design', atem: true })).toMatchObject({
      type: 'switcher',
      evidence: 'ATEM-Handshake'
    })
  })

  it('NovaStar: MAC und Port, MAC allein, Port allein', () => {
    const nova = "Xi'an NovaStar Tech Co., Ltd"
    expect(erkenne({ ...ohne, vendor: nova, ports: [80, 5200] })).toMatchObject({
      type: 'led',
      evidence: 'MAC NovaStar und Port 5200'
    })
    expect(erkenne({ ...ohne, vendor: nova, ports: [15200] }).evidence).toBe(
      'MAC NovaStar und Port 15200'
    )
    expect(erkenne({ ...ohne, vendor: nova }).evidence).toBe('MAC NovaStar')
    expect(erkenne({ ...ohne, ports: [5200] })).toMatchObject({
      type: 'led',
      evidence: 'Port 5200 (NovaStar)'
    })
  })

  it('Port 8001 allein ist kein LED-Prozessor', () => {
    expect(erkenne({ ...ohne, ports: [8001] }).type).toBe('unknown')
  })

  it('weitere LED-Hersteller aus dem Register', () => {
    expect(erkenne({ ...ohne, vendor: 'Colorlight Cloud Tech Ltd' }).type).toBe('led')
    expect(erkenne({ ...ohne, vendor: 'Megapixel VR' }).type).toBe('led')
  })

  it('Sennheiser: Funk, außer den Konferenz-Geräten', () => {
    expect(
      erkenne({ ...ohne, services: [dienst('_ssc._udp', { model: 'EM6000' }, 'EM 6000 Rack 1')] })
    ).toMatchObject({
      type: 'wireless',
      model: 'EM6000',
      name: 'EM 6000 Rack 1',
      evidence: 'Bonjour _ssc._udp'
    })
    expect(erkenne({ ...ohne, services: [dienst('_ssc._udp', { model: 'TCC2' })] }).type).toBe(
      'audio'
    )
    expect(erkenne({ ...ohne, vendor: 'Sennheiser electronic GmbH & Co. KG' })).toMatchObject({
      type: 'wireless',
      evidence: 'MAC Sennheiser'
    })
  })

  it('Shure: Automischer und Deckenmikrofone sind Audio, sonst Funk', () => {
    expect(erkenne({ ...ohne, services: [dienst('_shure._tcp', { model: 'SCM820' })] }).type).toBe(
      'audio'
    )
    expect(erkenne({ ...ohne, services: [dienst('_shure._tcp', { model: 'ULXD4Q' })] }).type).toBe(
      'wireless'
    )
  })

  it('Yamaha, Riedel, Luminex, Epiphan, OSEE', () => {
    expect(erkenne({ ...ohne, services: [dienst('_ypa-scp._tcp')] }).type).toBe('mixer')
    expect(
      erkenne({ ...ohne, services: [dienst('_riedel._tcp', { devicetype: 'RSP-1232HL' })] })
    ).toMatchObject({ type: 'audio', model: 'RSP-1232HL' })
    expect(erkenne({ ...ohne, services: [dienst('_luminex._tcp')] }).type).toBe('router')
    expect(erkenne({ ...ohne, services: [dienst('_epiphan._tcp')] }).type).toBe('video')
    expect(erkenne({ ...ohne, services: [dienst('_oseectrl._tcp')] }).type).toBe('switcher')
  })

  it('Projektor an PJLink', () => {
    expect(erkenne({ ...ohne, ports: [80, 4352] })).toMatchObject({
      type: 'projector',
      evidence: 'Port 4352 (PJLink)'
    })
  })

  it('ohne Merkmale: unbekannt, ohne Beleg', () => {
    expect(erkenne(ohne)).toEqual({
      type: 'unknown',
      model: null,
      name: null,
      firmware: null,
      evidence: null
    })
    expect(erkenne({ ...ohne, ports: [23] }).type).toBe('unknown')
  })
})

describe('geraete – erkenne: abwägen', () => {
  it('was das Gerät selbst sagt, schlägt jede Vermutung', () => {
    const a = liesXinfo(M32_XINFO)
    const e = erkenne({
      ports: [80, 5200],
      vendor: 'Blackmagic Design',
      services: [dienst('_ssc._udp', { model: 'EM6000' })],
      atem: true,
      antworten: a ? [a] : []
    })
    expect(e.type).toBe('mixer')
    expect(e.evidence).toBe('Antwort auf /xinfo')
  })

  it('Modell vom stärksten Hinweis, der eines kennt', () => {
    const e = erkenne({
      ...ohne,
      atem: true,
      services: [dienst('_blackmagic._tcp', { class: 'AtemSwitcher', name: 'ATEM Mini' })]
    })
    expect(e).toMatchObject({ type: 'switcher', evidence: 'ATEM-Handshake', model: 'ATEM Mini' })
  })

  it('MAC schlägt einen Port einer anderen Familie', () => {
    expect(
      erkenne({ ...ohne, vendor: 'Sennheiser electronic GmbH & Co. KG', ports: [5200] })
    ).toMatchObject({ type: 'wireless', evidence: 'MAC Sennheiser' })
  })

  it('NDI und Dante sagen, was ein Gerät kann – nicht, was es ist', () => {
    // Dante schlägt die Web-Oberfläche, aber nicht den Hersteller und keinen Rechner.
    expect(
      erkenne({ ...ohne, ports: [80], services: [dienst('_netaudio-arc._udp')] })
    ).toMatchObject({ type: 'audio', evidence: 'Bonjour _netaudio-arc._udp' })
    expect(
      erkenne({
        ...ohne,
        vendor: 'Sennheiser electronic GmbH & Co. KG',
        services: [dienst('_netaudio-arc._udp')]
      }).type
    ).toBe('wireless')
    expect(
      erkenne({ ...ohne, ports: [3389], services: [dienst('_ndi._tcp', undefined, 'PC (Cam 1)')] })
    ).toMatchObject({ type: 'computer', name: null })
    expect(erkenne({ ...ohne, services: [dienst('_ndi._tcp')] }).type).toBe('video')
  })

  it('Drucker bleibt Drucker, Fernseher wird keine Kamera', () => {
    expect(
      erkenne({ ...ohne, vendor: 'CANON INC.', ports: [80], services: [dienst('_ipp._tcp')] }).type
    ).toBe('printer')
    expect(erkenne({ ...ohne, vendor: 'Sony Corporation', ports: [80, 443] }).type).toBe('web')
    expect(erkenne({ ...ohne, vendor: 'Axis Communications', ports: [80] }).type).toBe('camera')
  })

  it('Steuerzeichen im TXT-Modell fallen weg', () => {
    expect(
      erkenne({ ...ohne, services: [dienst('_ssc._udp', { model: 'EM\u00076000' })] }).model
    ).toBe('EM6000')
  })

  it('gleich starke Hinweise: der zuerst gemeldete gilt', () => {
    expect(
      erkenne({ ...ohne, services: [dienst('_ypa-scp._tcp'), dienst('_ssc._udp')] }).type
    ).toBe('mixer')
  })
})

describe('geraete – Bonjour-Katalog', () => {
  it('jeder Diensttyp einmal und wohlgeformt', () => {
    expect(new Set(BONJOUR_DIENSTE).size).toBe(BONJOUR_DIENSTE.length)
    // Blackmagic nutzt Unterstriche im Namen (_switcher_ctrl), obwohl RFC 6335 sie nicht vorsieht.
    for (const t of BONJOUR_DIENSTE) expect(t).toMatch(/^_[a-z0-9_-]+\._(tcp|udp)$/)
  })

  it('die Regel mit TXT-Bedingung steht vor der allgemeinen desselben Dienstes', () => {
    BONJOUR.forEach((r, i) => {
      if (r.txt) return
      const spaeter = BONJOUR.slice(i + 1).filter((s) => s.dienst === r.dienst && s.txt)
      expect(spaeter).toEqual([])
    })
  })

  it('Blackmagic-Bonjour erspart den Handshake', () => {
    expect(hatBlackmagicBonjour([{ type: '_blackmagic._tcp' }])).toBe(true)
    expect(hatBlackmagicBonjour([{ type: '_hyperdeck_ctrl._tcp' }])).toBe(true)
    expect(hatBlackmagicBonjour([{ type: '_http._tcp' }])).toBe(false)
    expect(istBlackmagic('Blackmagic Design')).toBe(true)
    expect(istBlackmagic("Xi'an NovaStar Tech Co., Ltd")).toBe(false)
    expect(istBlackmagic(null)).toBe(false)
  })
})
