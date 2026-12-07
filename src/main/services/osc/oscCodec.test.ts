import { describe, expect, it } from 'vitest'
import { decodeOsc, encodeOsc } from './oscCodec'
import type { OscMessage } from '@shared/types'
import { wuerfel, zufall } from '@shared/zufall'

/** decode ohne das nichtdeterministische 'at'-Feld. */
const dec = (buf: Buffer): { address: string; args: (number | string | boolean)[] }[] =>
  decodeOsc(buf).map(({ address, args }) => ({ address, args }))
const enc = (msg: OscMessage): number[] => [...encodeOsc(msg)]

describe('encodeOsc – OSC-1.0 Byte-Layout (4-Byte-Alignment)', () => {
  it('Adresse ohne Args, Länge nicht durch 4 teilbar', () => {
    // '/ab' (3B) +1 Null = 4B; ',' +3 Null = 4B
    expect(enc({ address: '/ab', args: [] })).toEqual([
      0x2f, 0x61, 0x62, 0x00, 0x2c, 0x00, 0x00, 0x00
    ])
  })
  it('Adresslänge GENAU durch 4 teilbar erzwingt vollen 4-Byte-Null-Block', () => {
    expect(enc({ address: '/abc', args: [] })).toEqual([
      0x2f, 0x61, 0x62, 0x63, 0x00, 0x00, 0x00, 0x00, 0x2c, 0x00, 0x00, 0x00
    ])
  })
  it('int32 big-endian', () => {
    expect(enc({ address: '/x', args: [{ type: 'i', value: 1 }] })).toEqual([
      0x2f, 0x78, 0x00, 0x00, 0x2c, 0x69, 0x00, 0x00, 0x00, 0x00, 0x00, 0x01
    ])
  })
  it('float32 1.0 = IEEE-754 0x3f800000', () => {
    const b = encodeOsc({ address: '/x', args: [{ type: 'f', value: 1 }] })
    expect([...b.subarray(b.length - 4)]).toEqual([0x3f, 0x80, 0x00, 0x00])
  })
  it('String-Argument einzeln 4-Byte-aufgefüllt', () => {
    expect(enc({ address: '/s', args: [{ type: 's', value: 'hi' }] })).toEqual([
      0x2f, 0x73, 0x00, 0x00, 0x2c, 0x73, 0x00, 0x00, 0x68, 0x69, 0x00, 0x00
    ])
  })
  it('T/F erzeugen nur Typetag-Zeichen, keine Datenbytes', () => {
    expect(enc({ address: '/b', args: [{ type: 'T' }, { type: 'F' }] })).toEqual([
      0x2f, 0x62, 0x00, 0x00, 0x2c, 0x54, 0x46, 0x00
    ])
  })
  it('Ausgabelänge ist IMMER ein Vielfaches von 4', () => {
    const msgs: OscMessage[] = [
      { address: '/a', args: [] },
      { address: '/abcd', args: [{ type: 'i', value: 9 }] },
      { address: '/s', args: [{ type: 's', value: 'xyz' }] },
      { address: '/t', args: [{ type: 'T' }] }
    ]
    for (const m of msgs) expect(encodeOsc(m).length % 4).toBe(0)
  })
})

describe('Roundtrips encode → decode', () => {
  it('int32 erhalten', () => {
    expect(dec(encodeOsc({ address: '/fader', args: [{ type: 'i', value: 42 }] }))).toEqual([
      { address: '/fader', args: [42] }
    ])
  })
  it('negativer int32 (Vorzeichen-Erhalt)', () => {
    expect(dec(encodeOsc({ address: '/x', args: [{ type: 'i', value: -1 }] }))[0].args).toEqual([
      -1
    ])
  })
  it('String erhalten (inkl. Padding-Skip beim Lesen)', () => {
    expect(
      dec(encodeOsc({ address: '/name', args: [{ type: 's', value: 'hello' }] }))[0].args
    ).toEqual(['hello'])
  })
  it('leerer String roundtrippt zu ""', () => {
    expect(dec(encodeOsc({ address: '/x', args: [{ type: 's', value: '' }] }))[0].args).toEqual([
      ''
    ])
  })
  it('T/F → true/false', () => {
    expect(
      dec(encodeOsc({ address: '/btn', args: [{ type: 'T' }, { type: 'F' }] }))[0].args
    ).toEqual([true, false])
  })
  it('float32-exakter Wert (0.5) bleibt exakt', () => {
    expect(dec(encodeOsc({ address: '/x', args: [{ type: 'f', value: 0.5 }] }))[0].args[0]).toBe(
      0.5
    )
  })
  it('gemischte Args behalten Reihenfolge; T (datenlos) stört Alignment nicht', () => {
    const msg: OscMessage = {
      address: '/m',
      args: [
        { type: 'i', value: 7 },
        { type: 'T' },
        { type: 'f', value: 0.5 },
        { type: 's', value: 'ok' }
      ]
    }
    expect(dec(encodeOsc(msg))[0].args).toEqual([7, true, 0.5, 'ok'])
  })
})

describe('Codec-Eigenheiten (dokumentiertes Verhalten)', () => {
  it('float ist 32-bit: 0.1 → Math.fround(0.1), NICHT exakt 0.1', () => {
    const v = dec(encodeOsc({ address: '/x', args: [{ type: 'f', value: 0.1 }] }))[0]
      .args[0] as number
    expect(v).toBe(Math.fround(0.1))
    expect(v).not.toBe(0.1)
  })
  it('int |0 schneidet Bruchwerte Richtung Null ab (3.9 → 3)', () => {
    expect(dec(encodeOsc({ address: '/x', args: [{ type: 'i', value: 3.9 }] }))[0].args[0]).toBe(3)
  })
  it('nicht-finiter Float (Infinity) → 0', () => {
    expect(
      dec(encodeOsc({ address: '/x', args: [{ type: 'f', value: Infinity }] }))[0].args[0]
    ).toBe(0)
  })
  it('Adresse ohne führenden / wird beim Encodieren präfigiert', () => {
    expect(dec(encodeOsc({ address: 'noSlash', args: [] }))[0].address).toBe('/noSlash')
  })
})

describe('decodeOsc – Robustheit (leeres Array statt Wurf)', () => {
  it('Adresse ohne / wird verworfen', () => {
    expect(dec(Buffer.from([0x61, 0x62, 0x00, 0x00, 0x2c, 0x00, 0x00, 0x00]))).toEqual([])
  })
  it('Paket < 4 Byte', () => {
    expect(dec(Buffer.from([0x2f, 0x78, 0x00]))).toEqual([])
  })
  it('Message ohne Typetag-Sektion → leere args', () => {
    expect(dec(Buffer.from([0x2f, 0x78, 0x00, 0x00]))).toEqual([{ address: '/x', args: [] }])
  })
})

describe('Bundle-Decode', () => {
  it('#bundle mit zwei Messages → zwei flache Einträge', () => {
    const msg1 = encodeOsc({ address: '/a', args: [{ type: 'i', value: 1 }] })
    const msg2 = encodeOsc({ address: '/b', args: [{ type: 'i', value: 2 }] })
    const len1 = Buffer.alloc(4)
    len1.writeInt32BE(msg1.length)
    const len2 = Buffer.alloc(4)
    len2.writeInt32BE(msg2.length)
    const bundle = Buffer.concat([
      Buffer.from('#bundle\0', 'binary'), // 8 B Header
      Buffer.alloc(8), // 8 B Timetag (ignoriert)
      len1,
      msg1,
      len2,
      msg2
    ])
    expect(dec(bundle)).toEqual([
      { address: '/a', args: [1] },
      { address: '/b', args: [2] }
    ])
  })
})

// Zufallstest: kein Erwartungswert je Eingabe, sondern Zusicherungen, die immer gelten müssen.
// Fester Startwert, damit ein roter Lauf wiederholbar ist.
const LAUF = 5000

describe('decodeOsc – Zufallstest', () => {
  it('wirft für kein Datagramm und überschreitet nie die Paketgrenze', () => {
    const rnd = zufall(0x0d5c0de)
    const bausteine = [
      Buffer.from('#bundle\0'),
      Buffer.from('/go\0\0\0,f\0\0', 'binary'),
      Buffer.from('/x\0\0\0,s\0\0text\0\0\0', 'binary'),
      Buffer.from([0x23, 0x00, 0x00, 0x00]),
      Buffer.alloc(8, 0xff),
      Buffer.from('/sehr/lange/adresse/' + 'a'.repeat(400) + '\0'),
      Buffer.from([0x2c, 0x69, 0x66, 0x64, 0x68, 0x73, 0x54, 0x46]) // alle Typ-Tags
    ]
    for (let i = 0; i < LAUF; i++) {
      const teile: Buffer[] = []
      const n = wuerfel(rnd, 6)
      for (let j = 0; j <= n; j++) {
        const b = bausteine[wuerfel(rnd, bausteine.length)]
        if (b) teile.push(b)
        if (rnd() < 0.3)
          teile.push(Buffer.from([wuerfel(rnd, 256), wuerfel(rnd, 256), wuerfel(rnd, 256)]))
      }
      // ein Wurf direkt an die Grenze: 64 Einträge hintereinander
      if (rnd() < 0.2) {
        const msg = Buffer.from('/z\0\0\0,T\0\0', 'binary')
        for (let k = 0; k < 80; k++) teile.push(msg)
      }
      const buf = Buffer.concat(teile)
      const out = decodeOsc(buf) // ein Wurf hier failt den Test von selbst
      expect(out.length).toBeLessThanOrEqual(64)
      for (const fb of out) {
        expect(fb.address.startsWith('/')).toBe(true)
        expect(fb.address.length).toBeLessThanOrEqual(255)
      }
    }
  })

  it('kappt lange Strings auf die Grenze', () => {
    const adresse = '/laut\0\0\0'
    const tags = ',s\0\0'
    const text = Buffer.from('x'.repeat(2000) + '\0\0\0', 'binary')
    const buf = Buffer.concat([Buffer.from(adresse, 'binary'), Buffer.from(tags, 'binary'), text])
    const out = decodeOsc(buf)
    expect(out[0]?.args[0]).toMatch(/^x{1024}…$/)
  })
})
