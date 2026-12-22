// Hilfen für die Tests der Fernsteuer-Server: ein freier Port und eine Verbindung, auf der der Test
// selbst schreibt. `fetch` und `http.request` suchen sich ihre Verbindung aus – ob nach dem
// Ausschalten DIESELBE noch etwas kann (B42), zeigt nur eine eigene.

import { createServer } from 'node:http'
import { connect, type AddressInfo } from 'node:net'

/** Freien Port finden (createRemoteHost nimmt keinen Port 0). */
export async function freierPort(): Promise<number> {
  const s = createServer()
  await new Promise<void>((resolve) => s.listen(0, '127.0.0.1', resolve))
  const { port } = s.address() as AddressInfo
  await new Promise((resolve) => s.close(resolve))
  return port
}

/** GET als Text, wie es über die Leitung geht */
export const holen = (pfad: string): string => `GET ${pfad} HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n`

/** POST als Text. Ist `laenge` größer als der Körper, fehlt der Rest noch: Die Anfrage läuft. */
export const schicken = (
  pfad: string,
  koerper: string,
  laenge = koerper.length,
  kopf = ''
): string =>
  `POST ${pfad} HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Length: ${laenge}\r\n${kopf}\r\n${koerper}`

export interface Leitung {
  schreibe(text: string): void
  /** Alles, was der Server bisher geantwortet hat (mit Kopfzeilen) */
  antwort(): string
  offen(): boolean
  /** Wartet, bis der Server die Verbindung schließt – höchstens `ms`. */
  bisZu(ms?: number): Promise<void>
  trenne(): void
}

/** Verbindung öffnen, ohne etwas anzufragen – so hält sie ein Browser in Reserve. */
export function leitung(port: number): Promise<Leitung> {
  return new Promise((resolve, reject) => {
    const s = connect(port, '127.0.0.1')
    const zu = new Promise<void>((r) => s.once('close', () => r()))
    // Schließt der Server, während wir schreiben, meldet das System einen Fehler – hier gewollt
    s.on('error', reject)
    let gelesen = ''
    s.on('data', (d) => (gelesen += d.toString()))
    s.once('connect', () =>
      resolve({
        schreibe: (text) => void (s.writable && s.write(text)),
        antwort: () => gelesen,
        offen: () => !s.destroyed,
        bisZu: async (ms = 1000) => {
          let uhr: ReturnType<typeof setTimeout> | undefined
          await Promise.race([zu, new Promise<void>((r) => (uhr = setTimeout(r, ms)))])
          clearTimeout(uhr)
        },
        trenne: () => s.destroy()
      })
    )
  })
}
