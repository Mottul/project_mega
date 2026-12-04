// Rundfragen per UDP (Paket F21): einmal je Scan an die Broadcast-Adresse des gewählten Adapters
// fragen, wer ein Mischpult ist – `/xinfo` (X32/M32 an 10023, X-Air/MR an 10024) und `WING?`
// (2222), die Fragen aus dem Katalog (geraete.ts). Genau so suchen die Hersteller-Apps und
// Companion Pulte; gelesen werden nur Name, Modell und Firmware. Jede Frage geht höchstens zweimal
// raus (300 ms Abstand, gegen verlorene UDP-Pakete) – nie im Hintergrund, nie in Schleife.
// Die Pulte antworten an den Absender-Port; welche Frage beantwortet wurde, verrät der Port, von dem
// die Antwort kommt.

import { createSocket } from 'node:dgram'
import { RUNDFRAGEN, type GeraeteAntwort, type Rundfrage } from './geraete'

export const WIEDERHOLUNG_MS = 300
export const FENSTER_MS = 1500

export interface RundfrageOptionen {
  /** Ports je Rundfrage ersetzen – nur für Tests mit dem Schein-Gerät auf 127.0.0.1. */
  ports?: Partial<Record<Rundfrage['id'], number>>
  fensterMs?: number
  wiederholungMs?: number
}

export interface RundfrageLauf {
  /** erfüllt, sobald das Antwortfenster vorbei (oder der Lauf gestoppt) ist */
  fertig: Promise<void>
  stopp: () => void
}

/** Stellt die Rundfragen über den Adapter `localAddress` an `ziel` (Broadcast-Adresse des Netzes)
 *  und meldet jede gelesene Antwort einmal je Adresse und Frage. Fehler bleiben still: Rundfragen
 *  reichern nur an und dürfen den Scan nie stören. */
export function rundfragen(
  localAddress: string,
  ziel: string,
  onAntwort: (ip: string, a: GeraeteAntwort) => void,
  opt: RundfrageOptionen = {}
): RundfrageLauf {
  const fragen = RUNDFRAGEN.map((r) => ({ ...r, port: opt.ports?.[r.id] ?? r.port }))
  const nachPort = new Map(fragen.map((r) => [r.port, r]))
  const gemeldet = new Set<string>()
  const timer: ReturnType<typeof setTimeout>[] = []
  let ende: () => void = () => {}
  const fertig = new Promise<void>((resolve) => (ende = resolve))
  let zu = false

  const sock = createSocket('udp4')
  const stopp = (): void => {
    if (zu) return
    zu = true
    for (const t of timer) clearTimeout(t)
    try {
      sock.close()
    } catch {
      /* schon zu */
    }
    ende()
  }

  sock.on('message', (msg, rinfo) => {
    const frage = nachPort.get(rinfo.port)
    if (!frage) return
    const a = frage.lies(msg)
    if (!a) return
    const key = `${rinfo.address}|${frage.id}`
    if (gemeldet.has(key)) return
    gemeldet.add(key)
    onAntwort(rinfo.address, a)
  })
  sock.on('error', stopp)

  const senden = (): void => {
    if (zu) return
    for (const r of fragen) {
      try {
        sock.send(r.paket, r.port, ziel, () => {
          /* Fehler beim Senden (Netz weg) bleiben still */
        })
      } catch {
        /* Socket schon zu */
      }
    }
  }

  try {
    sock.bind(0, localAddress, () => {
      try {
        sock.setBroadcast(true)
      } catch {
        stopp()
        return
      }
      senden()
      timer.push(setTimeout(senden, opt.wiederholungMs ?? WIEDERHOLUNG_MS))
      timer.push(setTimeout(stopp, opt.fensterMs ?? FENSTER_MS))
    })
  } catch {
    stopp()
  }
  return { fertig, stopp }
}
