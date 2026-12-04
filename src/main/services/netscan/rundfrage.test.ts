import { createSocket } from 'node:dgram'
import { afterEach, describe, expect, it } from 'vitest'
import { M32_XINFO, WING_COMPACT, XR18_XINFO } from './antworten/pulte'
import { WING_FRAGE, XINFO, type GeraeteAntwort } from './geraete'
import { rundfragen, type RundfrageOptionen } from './rundfrage'

// Schein-Pulte auf 127.0.0.1 (Muster e2e/atemFake.mjs): je Rundfrage ein UDP-Port, der mitzählt,
// was ankommt, und eine aufgezeichnete oder nachgebaute Antwort zurückschickt – oder schweigt.
// Gefragt wird nur 127.0.0.1: Nichts verlässt den Rechner.

interface ScheinPult {
  port: number
  empfangen: Buffer[]
  zu: () => Promise<void>
}

const offen: ScheinPult[] = []

/** `antwort` null: schweigt. `vonAnderemPort`: antwortet über einen zweiten Socket. */
async function scheinPult(antwort: Buffer | null, vonAnderemPort = false): Promise<ScheinPult> {
  const sock = createSocket('udp4')
  const zweit = vonAnderemPort ? createSocket('udp4') : null
  const empfangen: Buffer[] = []
  sock.on('message', (msg, rinfo) => {
    empfangen.push(Buffer.from(msg))
    if (antwort) (zweit ?? sock).send(antwort, rinfo.port, rinfo.address)
  })
  const binden = (s: ReturnType<typeof createSocket>): Promise<void> =>
    new Promise((r) => s.bind(0, '127.0.0.1', () => r()))
  await binden(sock)
  if (zweit) await binden(zweit)
  const pult: ScheinPult = {
    port: sock.address().port,
    empfangen,
    zu: async () => {
      await new Promise<void>((r) => sock.close(() => r()))
      if (zweit) await new Promise<void>((r) => zweit.close(() => r()))
    }
  }
  offen.push(pult)
  return pult
}

type Ports = NonNullable<RundfrageOptionen['ports']>

/** Jede Rundfrage bekommt ein Schein-Pult, auch die, um die es im Test nicht geht: So geht keine
 *  Frage an einen der echten Ports, auch nicht auf 127.0.0.1. */
async function allePorts(ports: Ports): Promise<Ports> {
  const alle = { ...ports }
  for (const id of ['x32', 'xair', 'wing'] as const) alle[id] ??= (await scheinPult(null)).port
  return alle
}

/** Rundfragen an 127.0.0.1 stellen, kurzes Fenster; liefert die gemeldeten Antworten. */
async function fragen(ports: Ports): Promise<{ ip: string; a: GeraeteAntwort }[]> {
  const gemeldet: { ip: string; a: GeraeteAntwort }[] = []
  const lauf = rundfragen('127.0.0.1', '127.0.0.1', (ip, a) => gemeldet.push({ ip, a }), {
    ports: await allePorts(ports),
    fensterMs: 400,
    wiederholungMs: 50
  })
  await lauf.fertig
  return gemeldet
}

afterEach(async () => {
  await Promise.all(offen.splice(0).map((p) => p.zu()))
})

describe('rundfrage – Schein-Pulte auf 127.0.0.1', () => {
  it('liest M32, XR18 und WING – je einmal, obwohl jedes zweimal antwortet', async () => {
    const x32 = await scheinPult(M32_XINFO)
    const xair = await scheinPult(XR18_XINFO)
    const wing = await scheinPult(WING_COMPACT)
    const gemeldet = await fragen({ x32: x32.port, xair: xair.port, wing: wing.port })

    expect(gemeldet.map((g) => g.a.modell).sort()).toEqual([
      'Behringer WING Compact',
      'Behringer XR18',
      'Midas M32'
    ])
    expect(gemeldet.every((g) => g.ip === '127.0.0.1')).toBe(true)
  })

  it('fragt genau zweimal je Pult, mit genau den festgehaltenen Bytes', async () => {
    const x32 = await scheinPult(null)
    const xair = await scheinPult(null)
    const wing = await scheinPult(null)
    await fragen({ x32: x32.port, xair: xair.port, wing: wing.port })

    expect(x32.empfangen).toEqual([XINFO, XINFO])
    expect(xair.empfangen).toEqual([XINFO, XINFO])
    expect(wing.empfangen).toEqual([WING_FRAGE, WING_FRAGE])
  })

  it('ein stummes Gerät hinterlässt keinen Eintrag', async () => {
    const x32 = await scheinPult(null)
    expect(await fragen({ x32: x32.port })).toEqual([])
    expect(x32.empfangen).toHaveLength(2)
  })

  it('fremde Antworten zählen nicht: falsches Format oder anderer Port', async () => {
    const wing = await scheinPult(M32_XINFO) // antwortet auf WING? wie ein X32
    const x32 = await scheinPult(Buffer.from('Hallo'))
    const xair = await scheinPult(XR18_XINFO, true) // antwortet von einem anderen Port
    expect(await fragen({ x32: x32.port, xair: xair.port, wing: wing.port })).toEqual([])
  })

  it('stopp vor dem Binden: keine Frage geht raus', async () => {
    const x32 = await scheinPult(M32_XINFO)
    const gemeldet: GeraeteAntwort[] = []
    const lauf = rundfragen('127.0.0.1', '127.0.0.1', (_ip, a) => gemeldet.push(a), {
      ports: await allePorts({ x32: x32.port }),
      fensterMs: 400,
      wiederholungMs: 50
    })
    lauf.stopp()
    await lauf.fertig
    await new Promise((r) => setTimeout(r, 150))
    expect(x32.empfangen).toEqual([])
    expect(gemeldet).toEqual([])
  })
})
